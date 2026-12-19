import { testFrame } from '../../../test/frames';
import { toDataFrame } from '@grafana/data';

import { graphFrameKey, normalizeGraphFrames } from './normalize';
import {
  decodeRouteRef,
  isCoordinateToken,
  type GraphFrameSnapshot,
  type GraphStageResult,
} from '@vaduga/mapgl-core/graph/frame';
import { createGraphCompatibilityFixtures, getGraphNodePosition } from './testFixtures';
import type { GraphFrameOptions } from './types';

let backendResults: unknown = {};

jest.mock('@grafana/runtime', () => ({
  ...(jest.requireActual('@grafana/runtime') as object),
  getBackendSrv: () => ({
    get: jest.fn().mockImplementation(async () => backendResults),
  }),
}));

const logicOptions: GraphFrameOptions = {
  layerName: 'test graph',
  nodeIdField: 'source',
  targetField: 'target',
  edgeIdField: 'edgeId',
  isLogic: true,
};

function snapshot(result: GraphStageResult<GraphFrameSnapshot>): GraphFrameSnapshot {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error('Expected successful graph normalization');
  }
  return result.value;
}

function nodeIds(result: GraphFrameSnapshot) {
  return result.nodes.map(({ id }) => id);
}

function pathNodeIds(result: GraphFrameSnapshot, edgeIndex = 0) {
  const start = result.relations.getRecordRouteStart(edgeIndex);
  const length = result.relations.getRecordRouteLength(edgeIndex);
  return Array.from({ length }, (_, offset) => result.relations.getRouteToken(start + offset)).flatMap((token) =>
    isCoordinateToken(token) ? [] : [result.nodes[token].id]
  );
}

function recordRefs(result: GraphFrameSnapshot): number[] {
  return Array.from({ length: result.relations.recordCount }, (_, recordRef) => recordRef);
}

function recordRows(result: GraphFrameSnapshot, recordRef: number) {
  const start = result.relations.getRecordUnitStart(recordRef);
  const count = result.relations.getRecordUnitCount(recordRef);
  return Array.from({ length: count }, (_, offset) => result.relations.getUnitRow(start + offset));
}

describe('graph frame normalization', () => {
  it('combines literal endpoint levels independently and omits trailing blanks', async () => {
    const frame = testFrame('Racks', {
      source: ['A', 'B'], target: ['B', null], site: ['a.b', 'a.b'], rack: ['1', null], dest: [null, null],
    });
    const result = await normalizeGraphFrames({ data: { series: [frame] }, options: {
      ...logicOptions, edgeIdField: undefined, sourceNamespaceField: ['site','rack'], targetNamespaceField: ['site','dest'],
    } });
    const value = snapshot(result);
    expect(result.diagnostics).toEqual([]);
    expect(value.relations.recordCount).toBe(1);
    expect(value.nodes.map(n => n.namespaceId)).toEqual(['a%2Eb.1','a%2Eb']);
  });

  it('combines scalar levels with native and JSON arrays across a routed path', async () => {
    const frame = testFrame('Racks', {
      source: ['A', 'B', 'C'],
      target: ['["A",[104,52],"B","C"]', null, null],
      site: ['a.b', 'a.b', 'a.b'],
      rack: [['1','2','3'], '2', '3'],
      slot: ['["x","y",null]', 'y', null],
    });
    const result = await normalizeGraphFrames({ data: { series: [frame] }, options: {
      ...logicOptions, edgeIdField: undefined, sourceNamespaceField: ['site','rack','slot'], targetNamespaceField: ['site'],
    } });
    const value = snapshot(result);
    expect(result.diagnostics).toEqual([]);
    expect(value.relations.recordCount).toBe(1);
    expect(value.nodes.map(n => n.namespaceId)).toEqual(['a%2Eb.1.x','a%2Eb.2.y','a%2Eb.3']);
  });

  it.each([['', 'x'], ['["one","two"]','["x"]']])('reports missing levels or unequal arrays (%s, %s)', async (rack, slot) => {
    const frame = testFrame('Invalid', {source:['A'], target:['B'], rack:[rack], slot:[slot]});
    const result = await normalizeGraphFrames({ data: { series: [frame] }, options: {
      ...logicOptions, edgeIdField: undefined, sourceNamespaceField: ['rack','slot'],
    } });
    expect(result.diagnostics).toContainEqual(expect.objectContaining({code:'invalid-path'}));
  });

  it.each([false, true])('counts only node IDs when assigning namespace arrays around coordinates (JSON=%s)', async encoded => {
    const namespaces = ['shop', 'data', 'outside.EU'];
    const frame = testFrame('CoordinatesInGraph', {
      source: ['A', 'B', 'C'],
      target: ['["A",[104,52],"B",[105,53],"C"]', null, null],
      sourceNs: [encoded ? JSON.stringify(namespaces) : namespaces, 'data', 'outside.EU'],
    });
    const result = await normalizeGraphFrames({ data: { series: [frame] }, options: {
      ...logicOptions, edgeIdField: undefined, sourceNamespaceField: 'sourceNs',
    } });
    const value = snapshot(result);
    expect(result.diagnostics).toEqual([]);
    expect(value.relations.recordCount).toBe(1);
    expect(value.relations.getRecordRouteLength(0)).toBe(3);
    const start = value.relations.getRecordRouteStart(0);
    expect(Array.from({ length: 3 }, (_, i) => value.nodes[value.relations.getRouteToken(start + i)])
      .map(node => [node.id, node.namespaceId])).toEqual([['A', 'shop'], ['B', 'data'], ['C', 'outside.EU']]);
  });

  it('rejects namespace entries added for coordinate waypoints', async () => {
    const frame = testFrame('ExtraNamespaces', {
      source: ['A', 'B'], target: ['["A",[104,52],"B"]', null],
      sourceNs: ['["shop","shop","data"]', 'data'],
    });
    const result = await normalizeGraphFrames({ data: { series: [frame] }, options: {
      ...logicOptions, edgeIdField: undefined, sourceNamespaceField: 'sourceNs',
    } });
    expect(snapshot(result).relations.recordCount).toBe(0);
    expect(result.diagnostics).toContainEqual(expect.objectContaining({ code: 'invalid-path' }));
  });

  it.each([false, true])('resolves every namespace in a routed path (JSON string=%s)', async (encoded) => {
    const namespaces = ['shop', 'data', 'outside.EU'];
    const frame = testFrame('Supervision', {
      source: ['shop/order-supervisor', 'data/audit-relay', 'partner-api'],
      target: ['["shop/order-supervisor","data/audit-relay","partner-api"]', null, null],
      sourceNs: [encoded ? JSON.stringify(namespaces) : namespaces, 'data', 'outside.EU'],
      targetNs: ['ignored-for-array', null, null],
      edgeId: ['order-compliance-supervision', null, null],
    });
    const result = await normalizeGraphFrames({
      data: { series: [frame] },
      options: {
        ...logicOptions,
        sourceNamespaceField: 'sourceNs',
        targetNamespaceField: 'targetNs',
      },
    });
    const value = snapshot(result);
    expect(result.diagnostics).toEqual([]);
    expect(value.relations.recordCount).toBe(1);
    const start = value.relations.getRecordRouteStart(0);
    const count = value.relations.getRecordRouteLength(0);
    expect(
      Array.from({ length: count }, (_, index) => value.nodes[value.relations.getRouteToken(start + index)]).map(
        (node) => [node.id, node.namespaceId]
      )
    ).toEqual([
      ['shop/order-supervisor', 'shop'],
      ['data/audit-relay', 'data'],
      ['partner-api', 'outside.EU'],
    ]);
  });

  it('falls back every path node to the first namespace when any listed namespace is unknown', async () => {
    const frame = testFrame('Fallback', {
      source: ['A', 'B', 'C'],
      target: ['["A","B","C"]', null, null],
      sourceNs: ['["shop","typo","data"]', 'shop', 'shop'],
    });
    const result = await normalizeGraphFrames({
      data: { series: [frame] },
      options: {
        ...logicOptions,
        edgeIdField: undefined,
        sourceNamespaceField: 'sourceNs',
      },
    });
    const value = snapshot(result);
    expect(pathNodeIds(value)).toEqual(['A', 'B', 'C']);
    expect(value.nodes.map((node) => node.namespaceId)).toEqual(['shop', 'shop', 'shop']);
    expect(value.namespaces).toEqual(['shop']);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'invalid-path',
        message: 'Route contains an unknown namespace; all path nodes use the first namespace',
      })
    );
  });

  it('normalizes node-only rows with logic placeholders', async () => {
    const fixtures = createGraphCompatibilityFixtures();
    const result = snapshot(
      await normalizeGraphFrames({ data: { series: [fixtures.nodeOnly] }, options: logicOptions })
    );

    expect(nodeIds(result)).toEqual(['A', 'B', 'C']);
    expect(result.relations.recordCount).toBe(0);
    expect(result.nodes.map(({ primaryRow }) => primaryRow.rowIndex)).toEqual([0, 1, 2]);
    expect(result.positions).toEqual(new Float64Array([7, 7, 7, 7, 7, 7]));
    expect(result.nodes.map(({ index }) => index)).toEqual([0, 1, 2]);
  });

  it('coalesces implicit identities and retains contributing source rows', async () => {
    const fixtures = createGraphCompatibilityFixtures();
    const result = snapshot(
      await normalizeGraphFrames({ data: { series: [fixtures.implicitEdges] }, options: logicOptions })
    );

    expect(nodeIds(result)).toEqual(['A', 'B', 'C']);
    expect(recordRefs(result).map((ref) => result.relations.getRecordId(ref))).toEqual(['A-B', 'C-B']);
    expect(recordRefs(result).map((ref) => result.relations.getRecordPrimaryRow(ref).rowIndex)).toEqual([0, 3]);
    expect(recordRefs(result).map((ref) => recordRows(result, ref).map(({ rowIndex }) => rowIndex))).toEqual([
      [0, 2],
      [3],
    ]);
  });

  it('appends tail-contiguous explicit units and keeps parallel IDs separate', async () => {
    const fixtures = createGraphCompatibilityFixtures();
    const result = snapshot(
      await normalizeGraphFrames({ data: { series: [fixtures.explicitUnits] }, options: logicOptions })
    );

    expect(recordRefs(result).map((ref) => result.relations.getRecordId(ref))).toEqual([
      'trace-1',
      'parallel-a',
      'parallel-b',
    ]);
    expect(recordRefs(result).map((ref) => recordRows(result, ref).map(({ rowIndex }) => rowIndex))).toEqual([
      [0, 1],
      [2],
      [3],
    ]);
    expect(recordRefs(result).map((index) => pathNodeIds(result, index))).toEqual([
      ['A', 'B', 'C'],
      ['A', 'B'],
      ['A', 'B'],
    ]);
    expect(result.relations.getRecordUnitCount(0)).toBe(2);
    expect(result.relations.getRecordRefsById('trace-1')).toEqual(new Uint32Array([0]));
  });

  it('retains a non-contiguous explicit unit and diagnoses the conflict', async () => {
    const frame = testFrame('Disjoint', {
      source: ['A', 'C', 'B', 'D'],
      target: ['B', 'D', null, null],
      edgeId: ['shared', 'shared', null, null],
    });
    const result = await normalizeGraphFrames({ data: { series: [frame] }, options: logicOptions });
    const value = snapshot(result);

    expect(value.relations.recordCount).toBe(1);
    expect(pathNodeIds(value)).toEqual(['A', 'B']);
    expect(value.relations.getRecordUnitCount(0)).toBe(2);
    expect(result.diagnostics).toContainEqual(expect.objectContaining({ code: 'conflicting-edge', count: 1 }));
  });

  it('keeps equal local IDs distinct across namespaces', async () => {
    const fixtures = createGraphCompatibilityFixtures();
    const options: GraphFrameOptions = {
      ...logicOptions,
      sourceNamespaceField: 'sourceNs',
      targetNamespaceField: 'targetNs',
    };
    const result = snapshot(await normalizeGraphFrames({ data: { series: [fixtures.namespaces] }, options }));

    expect(result.nodes.map(({ namespaceId, id }) => [namespaceId, id])).toEqual([
      ['site.one', 'A'],
      ['site.one', 'B'],
      ['site.two', 'A'],
      ['site.two', 'B'],
    ]);
    expect(recordRefs(result).map((ref) => result.relations.getRecordId(ref))).toEqual(['A-B', 'A-B']);
    expect(recordRefs(result).map((ref) => result.relations.getRecordKey(ref))).toHaveLength(2);
    expect(result.relations.getRecordRefsById('A-B')).toEqual(new Uint32Array([0, 1]));
  });

  it('uses one shared external namespace in Geo mode even when namespace fields are configured', async () => {
    const frame = testFrame('GeoNamespaces', {
      source: ['A', 'B'],
      target: ['B', null],
      sourceNs: ['site.one', 'site.two'],
      targetNs: ['site.one', 'site.two'],
      longitude: [104.28, 104.31],
      latitude: [52.29, 52.31],
    });
    const result = snapshot(
      await normalizeGraphFrames({
        data: { series: [frame] },
        options: {
          ...logicOptions,
          sourceNamespaceField: 'sourceNs',
          targetNamespaceField: 'targetNs',
          defaultNamespace: 'configured-default',
          isLogic: false,
        },
      })
    );

    expect(result.namespaces).toEqual(['external']);
    expect(result.nodes.map(({ namespaceId, id }) => [namespaceId, id])).toEqual([
      ['external', 'A'],
      ['external', 'B'],
    ]);
    expect(result.relations.recordCount).toBe(1);
  });

  it('merges multiple frames in order and preserves primary and contributing rows', async () => {
    const fixtures = createGraphCompatibilityFixtures();
    const result = snapshot(
      await normalizeGraphFrames({ data: { series: fixtures.multipleFrames }, options: logicOptions })
    );
    const nodeA = result.nodeByKey.get(graphFrameKey.node('external', 'A'));

    expect(result.frames.map(({ sourceKey }) => sourceKey)).toEqual(['MultiNodes', 'MultiEdges']);
    expect(nodeA?.primaryRow).toEqual({
      sourceIndex: 0,
      sourceKey: 'MultiNodes',
      rowIndex: 0,
      revision: result.frames[0].revision,
    });
    expect(nodeA?.rows).toEqual([
      { sourceIndex: 0, sourceKey: 'MultiNodes', rowIndex: 0, revision: result.frames[0].revision },
      { sourceIndex: 1, sourceKey: 'MultiEdges', rowIndex: 0, revision: result.frames[1].revision },
      { sourceIndex: 1, sourceKey: 'MultiEdges', rowIndex: 1, revision: result.frames[1].revision },
    ]);
    expect(recordRefs(result).map((ref) => result.relations.getRecordId(ref))).toEqual(['A-B', 'A-C']);
  });

  it('normalizes coordinate, GeoJSON, and geohash locations through existing helpers', async () => {
    const fixtures = createGraphCompatibilityFixtures();
    const result = snapshot(
      await normalizeGraphFrames({
        data: { series: fixtures.geographic },
        options: { ...logicOptions, isLogic: false },
      })
    );

    expect(nodeIds(result)).toEqual(['geo-a', 'geo-b', 'geo-c', 'geo-d']);
    expect(getGraphNodePosition(result, result.nodes[0])).toEqual([10, 50]);
    expect(getGraphNodePosition(result, result.nodes[1])).toEqual([20, 60]);
    expect(getGraphNodePosition(result, result.nodes[2])).toEqual([30, 70]);
    expect(getGraphNodePosition(result, result.nodes[3])[0]).toBeCloseTo(10.40744, 4);
    expect(getGraphNodePosition(result, result.nodes[3])[1]).toBeCloseTo(57.64911, 4);
  });

  it.each(['array', 'JSON'])('binds %s coordinate routes with elevation and annotations', async (format) => {
    const route = ['A', [15, 55, 0, 'handoff', 'green'], 'B'];
    const frame = testFrame('Route', {
      source: ['A', 'B'],
      target: [format === 'array' ? route : JSON.stringify(route), null],
      longitude: [10, 20],
      latitude: [50, 60],
    });
    const value = snapshot(
      await normalizeGraphFrames({
        data: { series: [frame] },
        options: { ...logicOptions, isLogic: false },
      })
    );
    const coordinateRef = decodeRouteRef(value.relations.getRouteToken(value.relations.getRecordRouteStart(0) + 1));
    const annotationRef = value.relations.getCoordinateAnnotationRef(coordinateRef);

    expect([
      value.relations.getCoordinateLongitude(coordinateRef),
      value.relations.getCoordinateLatitude(coordinateRef),
      value.relations.getCoordinateElevation(coordinateRef),
      annotationRef === undefined ? undefined : value.relations.getAnnotationText(annotationRef),
      annotationRef === undefined ? undefined : value.relations.getAnnotationColor(annotationRef),
    ]).toEqual([15, 55, 0, 'handoff', 'green']);
  });

  it('ignores geographic waypoints in logic paths while retaining their node endpoints', async () => {
    const frame = testFrame('Logic route', {
      source: ['10.250.2.24', 'external2'],
      target: ['["10.250.2.24",[37.558399,55.551787],"external2"]', null],
    });
    const value = snapshot(
      await normalizeGraphFrames({
        data: { series: [frame] },
        options: logicOptions,
      })
    );

    expect(pathNodeIds(value)).toEqual(['10.250.2.24', 'external2']);
    expect(value.relations.coordinateCount).toBe(0);
    expect(value.relations.materializeUnitRoute(0, (ref) => value.nodes[ref]?.id)).toEqual(
      value.relations.materializeRecordRoute(0, (ref) => value.nodes[ref]?.id)
    );
  });

  it('keeps a routed edge while skipping unresolved intermediate nodes', async () => {
    const frame = testFrame('Partial route', { source: ['A', 'B'], target: ['["A","missing","B"]', null] });
    const result = await normalizeGraphFrames({ data: { series: [frame] }, options: logicOptions });
    const value = snapshot(result);

    expect(value.relations.recordCount).toBe(1);
    expect(pathNodeIds(value)).toEqual(['A', 'B']);
    expect(value.relations.materializeUnitRoute(0, (ref) => value.nodes[ref]?.id)).toEqual(['A', 'B']);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'invalid-path',
        count: 1,
        examples: [
          expect.objectContaining({
            value: 'missing',
          }),
        ],
      })
    );
  });

  it('normalizes configured lookup locations through the existing gazetteer helper', async () => {
    backendResults = {
      type: 'FeatureCollection',
      features: [
        {
          id: 'HQ',
          geometry: { type: 'Point', coordinates: [33, 44] },
        },
      ],
    };
    const frame = testFrame('Lookup', { source: ['lookup-node'], place: ['HQ'] });
    const result = snapshot(
      await normalizeGraphFrames({
        data: { series: [frame] },
        options: {
          ...logicOptions,
          isLogic: false,
          location: {
            mode: 'lookup',
            lookup: 'place',
            gazetteer: 'graph-frame-lookup-test',
          },
        },
      })
    );

    expect(getGraphNodePosition(result, result.nodes[0])).toEqual([33, 44]);
  });

  it('retains valid nodes while diagnosing invalid paths and dangling targets', async () => {
    const frame = testFrame('Partial', { source: ['A', 'B', 'C'], target: ['[broken', 'missing', null] });
    const result = await normalizeGraphFrames({ data: { series: [frame] }, options: logicOptions });
    const value = snapshot(result);

    expect(nodeIds(value)).toEqual(['A', 'B', 'C']);
    expect(value.relations.recordCount).toBe(0);
    expect(result.diagnostics.map(({ code }) => code)).toEqual(
      expect.arrayContaining(['invalid-path', 'dangling-target'])
    );
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'invalid-path',
        count: 1,
        examples: [
          {
            context: {
              layerName: 'test graph',
              sourceIndex: 0,
              sourceKey: 'Partial',
              fieldName: 'target',
              rowIndex: 0,
            },
            value: '[broken',
          },
        ],
      })
    );
    expect(result.diagnostics).toContainEqual(expect.objectContaining({ code: 'dangling-target', count: 1 }));
  });

  it('translates packed capacity failure to a fatal native stage result', async () => {
    const frame = testFrame(undefined, { source: ['A', 'B'], target: ['B', null] });
    const result = await normalizeGraphFrames(
      { data: { series: [frame] }, options: logicOptions },
      { packedMaxRef: 1 }
    );
    expect(result.ok).toBe(false);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'pipeline-failed',
        severity: 'fatal',
        count: 1,
        examples: [{ context: {}, value: expect.stringMatching(/^Packed \w+ cardinality \d+ exceeds 1$/) }],
      })
    );
  });

  it('keeps the primary coordinate and reports conflicting repeated node definitions', async () => {
    const frame = testFrame('Conflict', { source: ['A', 'A'], longitude: [10, 11], latitude: [20, 21] });
    const result = await normalizeGraphFrames({
      data: { series: [frame] },
      options: { ...logicOptions, isLogic: false },
    });
    const value = snapshot(result);

    expect(getGraphNodePosition(value, value.nodes[0])).toEqual([10, 20]);
    expect(value.nodes[0].rows).toHaveLength(2);
    expect(result.diagnostics).toContainEqual(expect.objectContaining({ code: 'conflicting-node', count: 1 }));
  });

  it('bounds repeated diagnostic examples while retaining the total count', async () => {
    const frame = testFrame('Invalid', { source: [null, '', false, null] });
    const result = await normalizeGraphFrames({
      data: { series: [frame] },
      options: { ...logicOptions, diagnosticExampleLimit: 2 },
    });
    const value = snapshot(result);
    const diagnostic = result.diagnostics.find(({ code }) => code === 'invalid-node-id');

    expect(value.nodes).toEqual([]);
    expect(result.ok && result.empty).toBe(true);
    expect(diagnostic?.count).toBe(4);
    expect(diagnostic?.examples).toHaveLength(2);
    expect(result.diagnostics.map(({ code }) => code)).toEqual(
      expect.arrayContaining(['invalid-node-id', 'empty-graph'])
    );
  });

  it('returns a non-mutating fatal result for a missing required node field', async () => {
    const frame = testFrame('Broken', { other: ['A'] });
    const result = await normalizeGraphFrames({ data: { series: [frame] }, options: logicOptions });

    expect(result.ok).toBe(false);
    expect(result.diagnostics[0]).toMatchObject({
      code: 'missing-node-id-field',
      severity: 'fatal',
    });
  });

  it('returns a dedicated empty result when no frame matches', async () => {
    const fixtures = createGraphCompatibilityFixtures();
    const result = await normalizeGraphFrames({
      data: { series: [fixtures.nodeOnly] },
      options: {
        ...logicOptions,
        query: { id: 'byRefId', options: 'missing' },
      },
    });
    const value = snapshot(result);

    expect(result.ok && result.empty).toBe(true);
    expect(value.nodes).toEqual([]);
    expect(result.diagnostics.map(({ code }) => code)).toEqual(['no-matching-frames']);
  });
});

describe('graph topology signatures', () => {
  async function signatures(
    fields: Array<{ name: string; values: unknown[] }>,
    options: Partial<GraphFrameOptions> = {},
    refId = 'Topology'
  ) {
    const frame = toDataFrame({ refId, fields });
    return snapshot(
      await normalizeGraphFrames({
        data: { series: [frame] },
        options: { ...logicOptions, ...options },
      })
    );
  }

  it('keeps topology stable across visual, layout, and Geo coordinate changes', async () => {
    const first = await signatures([
      { name: 'source', values: ['A', 'B'] },
      { name: 'target', values: ['B', null] },
      { name: 'metric', values: [1, 2] },
    ]);
    const second = await signatures([
      { name: 'source', values: ['A', 'B'] },
      { name: 'target', values: ['B', null] },
      { name: 'metric', values: [100, 200] },
    ]);

    expect(second.topologySignature).toBe(first.topologySignature);
    expect(
      (
        await signatures(
          [
            { name: 'source', values: ['A', 'B'] },
            { name: 'target', values: ['B', null] },
          ],
          { layoutSignature: 'layout:TB' }
        )
      ).topologySignature
    ).toBe(
      (
        await signatures(
          [
            { name: 'source', values: ['A', 'B'] },
            { name: 'target', values: ['B', null] },
          ],
          { layoutSignature: 'layout:LR' }
        )
      ).topologySignature
    );

    const firstGeo = await signatures(
      [
        { name: 'source', values: ['A', 'B'] },
        { name: 'longitude', values: [10, 20] },
        { name: 'latitude', values: [30, 40] },
      ],
      { isLogic: false }
    );
    const movedGeo = await signatures(
      [
        { name: 'source', values: ['A', 'B'] },
        { name: 'longitude', values: [11, 20] },
        { name: 'latitude', values: [30, 40] },
      ],
      { isLogic: false }
    );
    expect(movedGeo.topologySignature).toBe(firstGeo.topologySignature);
    expect(movedGeo.geometrySignature).not.toBe(firstGeo.geometrySignature);
  });

  it('changes topology for node, edge, node-hop path, namespace, and entity-order changes', async () => {
    const baseFields = [
      { name: 'source', values: ['A', 'B', 'C'] },
      { name: 'target', values: ['B', null, null] },
      { name: 'edgeId', values: ['edge-1', null, null] },
      { name: 'sourceNs', values: ['one', 'one', 'one'] },
      { name: 'targetNs', values: ['one', 'one', 'one'] },
    ];
    const baseOptions = {
      sourceNamespaceField: 'sourceNs',
      targetNamespaceField: 'targetNs',
    };
    const base = (await signatures(baseFields, baseOptions)).topologySignature;

    expect(
      (await signatures([{ ...baseFields[0], values: ['A', 'B', 'D'] }, ...baseFields.slice(1)], baseOptions))
        .topologySignature
    ).not.toBe(base);
    expect(
      (
        await signatures(
          baseFields.map((field) => (field.name === 'edgeId' ? { ...field, values: ['edge-2', null, null] } : field)),
          baseOptions
        )
      ).topologySignature
    ).not.toBe(base);
    expect(
      (
        await signatures(
          baseFields.map((field) =>
            field.name === 'target' ? { ...field, values: ['["A","C","B"]', null, null] } : field
          ),
          baseOptions
        )
      ).topologySignature
    ).not.toBe(base);
    expect(
      (
        await signatures(
          baseFields.map((field) => (field.name === 'sourceNs' ? { ...field, values: ['two', 'one', 'one'] } : field)),
          baseOptions
        )
      ).topologySignature
    ).not.toBe(base);

    const frameA = testFrame('A', { source: ['A'] });
    const frameB = testFrame('B', { source: ['B'] });
    const ordered = snapshot(
      await normalizeGraphFrames({ data: { series: [frameA, frameB] }, options: logicOptions })
    ).topologySignature;
    const reversed = snapshot(
      await normalizeGraphFrames({ data: { series: [frameB, frameA] }, options: logicOptions })
    ).topologySignature;
    expect(reversed).not.toBe(ordered);
  });

  it('tracks Geo waypoint positions but ignores waypoint metadata', async () => {
    const route = (waypoint: string) =>
      signatures(
        [
          { name: 'source', values: ['A', 'B'] },
          { name: 'target', values: [waypoint, null] },
          { name: 'longitude', values: [10, 20] },
          { name: 'latitude', values: [50, 60] },
        ],
        { isLogic: false }
      );
    const first = await route('["A",[15,55,0,"first"],"B"]');
    const moved = await route('["A",[16,55,0,"first"],"B"]');
    const relabeled = await route('["A",[15,55,1,"second"],"B"]');

    expect(moved.topologySignature).toBe(first.topologySignature);
    expect(moved.geometrySignature).not.toBe(first.geometrySignature);
    expect(relabeled.topologySignature).toBe(first.topologySignature);
    expect(relabeled.geometrySignature).toBe(first.geometrySignature);
  });
});
