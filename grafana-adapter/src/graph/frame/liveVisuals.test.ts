import { getGrafanaAnnotations } from '../../types/annotations';

import type { BiColProps } from '../../types/index';
import { AttributeRegistry, Edge, GraphEdgeIndex, Node } from '@vaduga/mapgl-core/graph/main';

import { syncGraphNodeAnnotationsToEdges } from '../../runtime/annotationEdges';

function edge(id: string, source: Node, target: Node, feature: BiColProps): Edge {
  const edge = new Edge(id, source, target);
  edge.setAttr(AttributeRegistry.EdgeDataIndex, { dataRecord: feature });
  return edge;
}

function feature(): BiColProps {
  return {
    id: 0,
    locName: 'A',
    layerName: 'test',
    frameRefId: 'A',
    rowIndex: 0,

    featSource: {} as BiColProps['featSource'],
    style: {},
    edgeStyle: {},
    arcStyle: {},
  };
}

describe('live graph visual synchronization', () => {
  it('propagates node annotations only to edges originating at that node', () => {
    const source = new Node('source');
    const other = new Node('other');
    const outgoing = feature();
    const incoming = feature();
    const edgeIndex = new GraphEdgeIndex();
    edgeIndex.appendRecord({
      recordRef: 0,
      units: [{ unitRef: 0, edges: [edge('outgoing', source, other, outgoing)] }],
      vertexRefs: [],
      layerIndex: 0,
      wrap: 0,
      nest: false,
    });
    edgeIndex.appendRecord({
      recordRef: 1,
      units: [{ unitRef: 1, edges: [edge('incoming', other, source, incoming)] }],
      vertexRefs: [],
      layerIndex: 0,
      wrap: 0,
      nest: false,
    });
    edgeIndex.finalize();
    const annotations = [
      {
        alertName: 'node alert',
        newState: 'Alerting',
        instance: 'A',
        timeEnd: 1,
        data: {},
      },
    ];

    syncGraphNodeAnnotationsToEdges(edgeIndex, source, annotations);

    expect(getGrafanaAnnotations(outgoing)).toBe(annotations);
    expect(getGrafanaAnnotations(incoming)).toBeUndefined();
  });
});
