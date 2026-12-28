import { captureEffectiveVisibility, type EffectiveVisibility } from './effectiveVisibility';
import type { PositionTransform } from '../deckLayers/positionTransform';
import type { Color, PickingInfo } from '@deck.gl/core';
import { GeoJsonLayer } from '@deck.gl/layers';
import { PathStyleExtension } from '@deck.gl/extensions';
import type { PanelController } from '../runtime/PanelController';
import type { EffectiveRenderState } from '../runtime/GraphScene';
import type { GraphFrameSnapshot } from '../graph/frame/types';
import { getGraphNsLabel, getNodeData, type Graph, type Node, type Edge } from '../graph/main';
import { splitNsId } from '../graph/utils/utils.graph';
import { getEdgesGeometry, type EdgeGeometryInput, type PreparedEdgeGeometry } from '../graph/utils/utils.graph-geom';
import {
  getLayoutSubgraphBoundaries,
  type SubgraphBoundaryRecord,
  type SubgraphBoundaryContext,
} from '../extension-points/featureContracts';
import type { VisLayers } from '../store/VisLayers';
import type { SelectedIndexes } from '../store/PointStore';
import { colTypes, type GraphBiFeatCol, type LayerDragShift } from '../types';
import { BBOX_OUTLINE_WIDTH } from '../types/defaults';
import { getDimmedGraphLayers } from '../deckLayers/focus-layers';
import { isVisible, toRGB4Array } from '../deckLayers/utils';
import {
  NodesGeojsonLayer,
  PlaceholderTextLayer,
  MainLabelTextLayer,
  NodeCardLayer,
  getNodeCards,
} from '../deckLayers/GeoJsonNodesLayer/nodes-geojson-layer';
import { EdgesGeojsonLayer, getSharedLayoutCurveSegments } from '../deckLayers/GeoJsonEdgesLayer/edges-geojson-layer';
import {
  createRouteLabelDataByGraph,
  getRouteLabelCandidates,
  getRouteLabelSpotFeature,
  type RouteLabelCandidate,
  type LabelBox,
} from '../deckLayers/GeoJsonEdgesLayer/route-labels';
import { EdgeArrowLayer } from '../deckLayers/ArrowLayer/edge-arrow-layer';
import { MyArcLayer } from '../deckLayers/ArcLayer/arc-layer';
import { LineTextLayer } from '../deckLayers/TextLayer/text-layer';
import { MyIconLayer } from '../deckLayers/IconLayer/icon-layer';
import type { SvgIconRenderState } from '../utils/SvgIconManager';
import { buildGraphBinaryCollections } from './renderData';
import type { RenderLayer, RenderLayerBundle } from './layers';

export interface RenderPresentation {
  readonly isLogic: boolean;
  readonly graphVisibilityName?: string | null;
  readonly isRouted?: boolean;
  readonly isMeters?: boolean;
  readonly isDark?: boolean;
  readonly textColor?: string;
  readonly pointType?: string;
  readonly nodeVisibilityName?: string;
  readonly nodeIdSuffix?: string;
  readonly placeholders?: boolean;
  readonly labels?: boolean;
  /** Edge text stays visible without a focused node. */
  readonly edgeLabels?: boolean;
  /** Animate every eligible edge without focus. */
  readonly animateAllEdges?: boolean;
  /** Match a full namespace label first, then fall back to the last path segment. */
  readonly focusNamespace?: string;
  /** Namespace selected by ID in the layer switcher. */
  readonly focusNamespaceId?: string;
  /** Nodes drawn as cards holding their label (the layout sized them so). */
  readonly nodeCards?: boolean;
  readonly labelsInNodes?: boolean;
  /** Scoped node keys to emphasize independently of edge styling. */
  readonly focusedNodeKeys?: Set<string>;
  readonly bounds?: boolean;
  readonly boundLabels?: boolean;
  readonly showAnnotations?: boolean;
  readonly overlayEnabled?: boolean;
  readonly pickable?: boolean;
  readonly labelPickable?: boolean;
  readonly autoHighlight?: boolean;
  readonly highlightColor?: Color;
  readonly onHover?: (info: PickingInfo) => void;
  readonly svgIconState?: SvgIconRenderState;
  readonly onSvgIconReady?: () => void;
  readonly resourceRevision?: number;
}

export interface CapturedRenderInput {
  readonly generation: number;
  readonly revision: number;
  readonly translationRevision: number;
  readonly snapshot?: GraphFrameSnapshot;
  readonly render: EffectiveRenderState;
  readonly sourceEdgeIndex: EffectiveRenderState['edgeIndex'];
  readonly edgeIndexRevision: number;
  readonly graphs: readonly Graph[];
  readonly visibility: VisLayers;
  readonly layerShift: LayerDragShift;
  readonly projection: EdgeGeometryInput['projection'];
  readonly ready: boolean;
  readonly displayReady: boolean;
  readonly layoutShift: LayerDragShift;
  readonly layoutIncludesProjection: boolean;
  readonly presentation: RenderPresentation & { readonly isRouted: boolean };
  readonly selectedNode: Node | null;
  readonly selectedIndexes: SelectedIndexes;
  readonly selectedEdges: readonly Edge[];
}

export interface RenderPositionState {
  readonly node?: PositionTransform;
  readonly edge?: PositionTransform;
  readonly geometryKey?: unknown;
  readonly edgeCoordinates?: EdgeGeometryInput['transformCoordinates'];
  readonly transformControlPoints?: (key: string, values: Float32Array, offset: number, types: Uint8Array) => void;
  update(input: CapturedRenderInput): RenderPositionState;
  bounds(bounds: BoundaryCollection, from: CapturedRenderInput, to: CapturedRenderInput): BoundaryCollection;
  routeLabel(point: [number, number], feature: any): [number, number];
}

export interface RenderPreparationOptions {
  readonly positionState?: (input: CapturedRenderInput) => RenderPositionState | undefined;
  readonly edgeOffsetStrategies?: EdgeGeometryInput['edgeOffsetStrategies'];
  readonly getBoundaries?: (context: SubgraphBoundaryContext) => SubgraphBoundaryRecord[];
  readonly boundaries?: readonly SubgraphBoundaryRecord[];
  readonly includeRootBounds?: boolean;
}

export function captureRenderInput(controller: PanelController, presentation: RenderPresentation): CapturedRenderInput {
  const scene = controller.scene;
  const render = scene.render;
  const visibility = scene.visibility.snapshot();
  return {
    generation: scene.version,
    revision: scene.renderRevision,
    translationRevision: scene.translationRevision,
    snapshot: scene.baseline?.snapshot,
    render: { ...render, edgeIndex: render.edgeIndex.snapshot() },
    sourceEdgeIndex: render.edgeIndex,
    edgeIndexRevision: render.edgeIndex.revision,
    graphs: [render.graph, ...render.graph.subgraphsBreadthFirst()] as Graph[],
    visibility,
    layerShift: presentation.isLogic ? { ...scene.layerShift } : {},
    projection: scene.projection,
    ready: scene.ready,
    displayReady: scene.displayReady,
    layoutIncludesProjection: scene.layoutIncludesProjection,
    layoutShift: presentation.isLogic ? scene.layoutShift : {},
    presentation: {
      ...presentation,
      isRouted: presentation.isRouted ?? visibility.getVisState(null, colTypes.Routed, colTypes.Routed)[0],
    },
    selectedNode: controller.stores.pointStore.getSelectedNode,
    selectedIndexes: controller.stores.pointStore.selectedIndexes(),
    selectedEdges: [...controller.stores.pointStore.getSelEdges],
  };
}

export interface BoundaryFeature {
  type: 'Polygon';
  properties: { id: string; locName: string; namespaceLabel: string; graph: Graph };
  geometry: { type: 'Polygon'; coordinates: number[][][]; center: number[] };
}
export interface BoundaryCollection {
  type: 'FeatureCollection';
  features: BoundaryFeature[];
}

function namespaceTitle(id: string): string {
  return splitNsId(id).at(-1) ?? '';
}

function focusedNamespaceIds(graphs: readonly Graph[], p: RenderPresentation): string[] {
  if (p.focusNamespaceId !== undefined) {
    return [p.focusNamespaceId];
  }
  const query = p.focusNamespace?.trim();
  if (!query) {
    return [];
  }
  const exact = graphs.filter((graph) => (getGraphNsLabel(graph) ?? graph.id) === query);
  return (exact.length ? exact : graphs.filter((graph) => namespaceTitle(graph.id) === query)).map((graph) => graph.id);
}

const FOCUS_BOX = [50, 116, 217] as const; // Grafana blue

function boxStyle(focused: boolean, p: RenderPresentation) {
  if (focused) {
    return { fill: [...FOCUS_BOX, p.isDark ? 40 : 20], line: [...FOCUS_BOX, 255], title: [...FOCUS_BOX, 255] };
  }
  return p.isDark
    ? { fill: [255, 255, 255, 8], line: [140, 146, 160, 200], title: [170, 176, 190, 255] }
    : { fill: [120, 130, 140, 10], line: [120, 130, 140, 200], title: [90, 100, 110, 255] };
}

export function createBoundaryCollection(
  input: CapturedRenderInput,
  boundaries: readonly SubgraphBoundaryRecord[]
): BoundaryCollection {
  const graphs = new Map(input.graphs.slice(1).map((graph) => [graph.id, graph]));
  return {
    type: 'FeatureCollection',
    features: boundaries.flatMap((boundary) => {
      const graph = graphs.get(boundary.namespaceId);
      if (!graph) {
        return [];
      }
      const [minX, minY, maxX, maxY] = boundary.bounds;
      return [
        {
          type: 'Polygon' as const,
          properties: { id: graph.id, locName: graph.id, namespaceLabel: getGraphNsLabel(graph) ?? graph.id, graph },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [
              [
                [minX, minY],
                [maxX, minY],
                [maxX, maxY],
                [minX, maxY],
                [minX, minY],
              ],
            ],
            center: [(minX + maxX) / 2, (minY + maxY) / 2],
          },
        },
      ];
    }),
  };
}

export interface PreparedGraphRender {
  readonly collections: GraphBiFeatCol[];
  readonly geometry: PreparedEdgeGeometry;
  readonly bounds: BoundaryCollection;
  readonly comments: readonly unknown[];
  readonly positionState?: RenderPositionState;
  readonly subgraphBoundaries?: readonly SubgraphBoundaryRecord[];
  readonly curveGroups?: EffectiveRenderState['curveGroups'];
}

export function prepareGraphRender(
  input: CapturedRenderInput,
  options: RenderPreparationOptions = {}
): PreparedGraphRender {
  const { render, presentation: p, visibility } = input;
  const positionState = options.positionState?.(input);
  const hidden = p.isLogic && !input.ready && !input.displayReady;
  const geometry = hidden
    ? { routed: {}, arcs: {}, mappings: [] }
    : getEdgesGeometry({
        graph: render.graph,
        edgeIndex: render.edgeIndex,
        positions: render.positions,
        isLogic: p.isLogic,
        isRouted: p.isRouted,
        visibleNamespaces: visibility.getVisibleNamespaces(),
        layerShift: input.layerShift,
        projection: input.projection,
        layout: render,
        layoutReady: input.ready || input.displayReady,
        layoutIncludesProjection: input.layoutIncludesProjection,
        transformCoordinates: positionState?.edgeCoordinates,
        snapshot: input.snapshot,
        edgeOffsetStrategies: options.edgeOffsetStrategies ?? [],
      });
  const computedBoundaries =
    p.bounds && p.isLogic && input.ready
      ? (options.boundaries ??
        (options.getBoundaries ?? getLayoutSubgraphBoundaries)({
          graph: render.graph,
          visibleNamespaces: new Set(visibility.getVisibleNamespaces()),
          layoutGraphBounds: render.graphBounds,
          layerShift: input.layerShift,
          includeRoot: options.includeRootBounds,
        }))
      : [];
  const boundaries = p.isRouted ? computedBoundaries : computedBoundaries.filter(({ namespaceId }) =>
    visibility.getVisibleGraphNamespaces().includes(namespaceId)
  );
  return {
    positionState,
    geometry,
    bounds: createBoundaryCollection(input, boundaries),
    subgraphBoundaries: boundaries,
    comments: hidden ? [] : (render.commentFeatures ?? []),
    collections: buildGraphBinaryCollections({
      graphs: input.graphs,
      ...render,
      showAnnotations: p.showAnnotations ?? false,
      hide: hidden,
    }),
  };
}

export interface PrimaryLayerProps {
  readonly effectiveVisibility?: EffectiveVisibility;
  readonly isLogic: boolean;
  readonly isRouted: boolean;
  readonly isMeters: boolean;
  readonly isDark: boolean;
  readonly textColor?: string;
  readonly pickable?: boolean;
  readonly autoHighlight?: boolean;
  readonly highlightColor?: Color;
  readonly onHover?: RenderPresentation['onHover'];
  readonly svgIconState?: SvgIconRenderState;
  readonly onSvgIconReady?: () => void;
  readonly resourceRevision?: number;
  readonly presentationRevision: number;
  readonly overlayEnabled?: boolean;
  readonly edgeLabels?: boolean;
  readonly animateAllEdges?: boolean;
  readonly getSelectedNode: Node | null;
  readonly getSelectedIdxs: SelectedIndexes;
  readonly getVisLayers: VisLayers;
  readonly usesRendererNamespaceFiltering: boolean;
  readonly positionTransform?: PositionTransform;
  readonly layerShift: LayerDragShift;
  readonly edgeIndex: EffectiveRenderState['edgeIndex'];
  readonly layoutGeometry: Pick<EffectiveRenderState, 'curveGroups' | 'edgeKeys' | 'edgeIndexes'> & {
    edgeOffsetStrategies: EdgeGeometryInput['edgeOffsetStrategies'];
  };
}

export type LayerFactoryResult = RenderLayer | readonly RenderLayer[] | null | undefined;
export interface PrimaryFactories {
  readonly onBoundLabelClick?: (namespaceId: string) => void;
  readonly additionalLayers?: (
    input: CapturedRenderInput,
    prepared: PreparedGraphRender,
    props: PrimaryLayerProps,
    positions: ReturnType<NonNullable<PreparedGraphRender['positionState']>['update']> | undefined,
    visible: boolean
  ) => { nodes: RenderLayer[]; edges: RenderLayer[] };
  readonly bounds?: (
    props: PrimaryLayerProps & { rects: BoundaryCollection; biCols: GraphBiFeatCol[]; id: string }
  ) => LayerFactoryResult;
}
export const normalizeLayers = (result: LayerFactoryResult): RenderLayer[] =>
  result ? (Array.isArray(result) ? [...result] : [result as RenderLayer]) : [];

const noEdgeOffsetStrategies: NonNullable<EdgeGeometryInput['edgeOffsetStrategies']> = [];
interface PrimaryGeometryData {
  cards: Map<GraphBiFeatCol, ReturnType<typeof getNodeCards>>;
  curves: Map<string, ReturnType<typeof getSharedLayoutCurveSegments>>;
  labels: ReturnType<typeof createRouteLabelDataByGraph>;
}
// Selection rebuilds primary presentation, but does not change label geometry.
// Weak geometry ownership also covers private contributions without retaining old frames.
const sharedCurveData = new WeakMap<
  PreparedEdgeGeometry,
  {
    inputs: readonly unknown[];
    segments: ReturnType<typeof getSharedLayoutCurveSegments>;
    candidates: RouteLabelCandidate[];
  }
>();
const nodeCardDataCache = new WeakMap<GraphBiFeatCol, ReturnType<typeof getNodeCards>>();
const primaryGeometryData = new WeakMap<
  PreparedEdgeGeometry,
  { inputs: readonly unknown[]; data: PrimaryGeometryData }
>();
function preparePrimaryGeometryData(
  input: CapturedRenderInput,
  prepared: PreparedGraphRender,
  strategies: EdgeGeometryInput['edgeOffsetStrategies'],
  visible: boolean
): PrimaryGeometryData {
  const p = input.presentation;
  const effective = captureEffectiveVisibility(input);
  const labelsVisible = isVisible(input.visibility, { index: null, name: colTypes.Label, group: colTypes.Label });
  const eligible = effective.node;
  const positionState = prepared.positionState?.update(input);
  const inputs = [
    prepared.collections,
    input.render.curveGroups,
    input.render.edgeKeys,
    input.render.edgeIndexes,
    input.edgeIndexRevision,
    strategies,
    p.isLogic,
    p.isRouted,
    p.labels,
    p.nodeCards,
    p.edgeLabels,
    effective.key,
    visible,
    labelsVisible,
    positionState,
  ];
  const cached = primaryGeometryData.get(prepared.geometry);
  if (cached && cached.inputs.every((value, index) => value === inputs[index])) {
    return cached.data;
  }
  const cards: PrimaryGeometryData['cards'] = new Map();
  const curves: PrimaryGeometryData['curves'] = new Map();
  const obstacles: LabelBox[] = [];
  for (const collection of prepared.collections) {
    let data = nodeCardDataCache.get(collection);
    if (!data) {
      data = getNodeCards(collection);
      nodeCardDataCache.set(collection, data);
    }
    if (!p.labels || !p.nodeCards) {
      data = [];
    }
    cards.set(collection, data);

    obstacles.push(
      ...data
        .filter((box) => eligible(box.d.properties))
        .map((box) => {
          const point = positionState?.node?.point([box.x, box.y], box.d.properties?.graph?.id ?? collection.graph.id);
          return point ? { ...box, x: point[0], y: point[1] } : box;
        })
    );
  }
  const candidates: Array<RouteLabelCandidate & { srcGraphId: string }> = [];
  if (p.isRouted && p.isLogic) {
    for (const [srcGraphId, features] of [['shared', sharedFeatures(prepared.geometry.routed)]] as const) {
      if (!features.length) {
        continue;
      }
      const curveInputs = [
        input.render.curveGroups,
        input.render.edgeIndexes,
        input.render.edgeKeys,
        strategies,
        positionState?.geometryKey,
      ];
      let baseline = sharedCurveData.get(prepared.geometry);
      if (!baseline || baseline.inputs.some((value, index) => value !== curveInputs[index])) {
        const segments = getSharedLayoutCurveSegments(features, input.render.edgeIndex, {
          transformControlPoints: positionState?.transformControlPoints,
          curveGroups: input.render.curveGroups,
          edgeKeys: input.render.edgeKeys,
          edgeIndexes: input.render.edgeIndexes,
          edgeOffsetStrategies: strategies,
        });
        baseline = { inputs: curveInputs, segments, candidates: getRouteLabelCandidates(segments) };
        sharedCurveData.set(prepared.geometry, baseline);
      }
      const segments = baseline.segments;
      curves.set(srcGraphId, segments);
      if (segments?.length && visible && labelsVisible) {
        candidates.push(
          ...baseline.candidates.map((c) => ({
            ...c,
            srcGraphId,
            eligible: effective.edge(c.feature),
            transformSpot: (spot: [number, number]) => {
              return positionState?.routeLabel(spot, getRouteLabelSpotFeature(spot) ?? c.feature) ?? spot;
            },
          }))
        );
      }
    }
  }
  const labels = createRouteLabelDataByGraph(candidates, obstacles, Boolean(p.edgeLabels));
  const data = { cards, curves, labels };
  primaryGeometryData.set(prepared.geometry, { inputs, data });
  return data;
}

export function buildPrimaryLayers(
  input: CapturedRenderInput,
  prepared: PreparedGraphRender,
  {
    factories = {},
    contributions = {},
    edgeOffsetStrategies = noEdgeOffsetStrategies,
    presentationRevision = 0,
  }: {
    factories?: PrimaryFactories;
    contributions?: RenderLayerBundle;
    edgeOffsetStrategies?: EdgeGeometryInput['edgeOffsetStrategies'];
    presentationRevision?: number;
  } = {}
): RenderLayerBundle {
  if (prepared.curveGroups) {
    input = { ...input, render: { ...input.render, curveGroups: prepared.curveGroups } };
  }
  const p = input.presentation;
  const selectedIndexes = new Map(input.selectedIndexes);
  const selectedEdges: Record<string, number[]> = {};
  const lineOffsets = new Map<string, number>();
  let lineOffset = 0;
  for (const [namespace, features] of Object.entries(prepared.geometry.routed)) {
    lineOffsets.set(namespace, lineOffset);
    lineOffset += features.length;
  }
  for (const edge of input.selectedEdges) {
    const ref = input.render.edgeIndex.getEdgeRef(edge);
    if (ref === undefined) {
      continue;
    }
    const record = input.render.edgeIndex.getEdgeRecordRef(ref);
    const [start, end] = input.render.edgeIndex.getRecordRange(record);
    for (let edgeRef = start; edgeRef < end; edgeRef++) {
      const mapping = prepared.geometry.mappings[edgeRef];
      if (mapping?.lineId !== undefined) {
        (selectedEdges.shared ??= []).push((lineOffsets.get(mapping.graphId) ?? 0) + mapping.lineId);
      }
    }
  }
  selectedIndexes.set(colTypes.Edges, selectedEdges);
  const boundIndex = prepared.bounds.features.findIndex((f) => f.properties.id === input.selectedNode?.id);
  if (boundIndex >= 0) {
    selectedIndexes.set(colTypes.Bboxes, [boundIndex]);
  }
  const positionState = prepared.positionState?.update(input);
  const common: PrimaryLayerProps = {
    ...p,
    effectiveVisibility: captureEffectiveVisibility(input),
    isDark: p.isDark ?? false,
    isMeters: p.isMeters ?? false,
    getSelectedNode: input.selectedNode,
    getSelectedIdxs: selectedIndexes,
    getVisLayers: input.visibility,
    presentationRevision,
    usesRendererNamespaceFiltering: !p.isRouted || !input.projection?.projectOwner,
    positionTransform: positionState?.node,
    layerShift: input.layerShift,
    edgeIndex: input.render.edgeIndex,
    layoutGeometry: {
      curveGroups: input.render.curveGroups,
      edgeKeys: input.render.edgeKeys,
      edgeIndexes: input.render.edgeIndexes,
      edgeOffsetStrategies,
    },
  };
  const showGraph =
    p.graphVisibilityName === null ||
    isVisible(input.visibility, { index: null, name: p.graphVisibilityName ?? 'graph', group: 'graph' });
  const visible =
    showGraph && isVisible(input.visibility, { index: null, name: colTypes.Edges, group: colTypes.Edges });
  const primaryData = preparePrimaryGeometryData(input, prepared, edgeOffsetStrategies, visible);
  const bundle: RenderLayerBundle = { nodes: [], bounds: [], edges: [], baseEdges: [], labels: [] };
  let nodes: RenderLayer[] = [];
  let labels: RenderLayer[] = [];
  const edges: RenderLayer[] = [],
    baseEdges: RenderLayer[] = [],
    bounds: RenderLayer[] = [];
  for (const biCol of prepared.collections) {
    const ownerVisible = showGraph && common.effectiveVisibility!.dataLayer(biCol.dataLayerId);
    const nodeCardData = primaryData.cards.get(biCol) ?? [];
    const props = {
      nodeCardData,
      ...common,
      biCol: nodeFillCollection(biCol, Boolean(p.showAnnotations)),
      visible:
        ownerVisible &&
        (!p.nodeVisibilityName ||
          isVisible(input.visibility, { index: null, name: p.nodeVisibilityName, group: p.nodeVisibilityName })),
      pointTypeOverride: p.pointType,
      idSuffix: `-${encodeURIComponent(biCol.dataLayerId ?? '')}${p.nodeIdSuffix ?? ''}`,
    };
    nodes.push(...normalizeLayers(NodesGeojsonLayer(props)));
    if (p.placeholders) {
      nodes.push(PlaceholderTextLayer(props));
    }
    if (p.labels && p.nodeCards) {
      // Same group as the label, so the label draws on top.
      (p.labelsInNodes ? nodes : labels).push(
        NodeCardLayer({ ...props, visible: ownerVisible, pickable: p.labelPickable ?? p.pickable })
      );
    }
    if (p.labels) {
      (p.labelsInNodes ? nodes : labels).push(
        MainLabelTextLayer({
          ...props,
          visible: ownerVisible,
          pickable: p.labelPickable ?? p.pickable,
        })
      );
    }
  }
  if (p.focusedNodeKeys) {
    nodes = getDimmedGraphLayers(nodes, p.focusedNodeKeys);
    labels = getDimmedGraphLayers(labels, p.focusedNodeKeys);
  }
  const extra = factories.additionalLayers?.(input, prepared, common, positionState, visible);
  if (extra) {
    nodes.push(...extra.nodes);
    edges.push(...extra.edges);
  }
  const edgeTransform = positionState?.edge;
  const geometry = p.isRouted ? prepared.geometry.routed : prepared.geometry.arcs;
  for (const [batchId, features] of [['shared', sharedFeatures(geometry)]] as const) {
    if (!features.length) {
      continue;
    }
    if (p.isRouted) {
      const segments = primaryData.curves.get(batchId);
      const props = {
        ...common,
        positionTransform: edgeTransform,
        batchId,
        visible,
        linesCollection: sharedCollection(features),
        curveSegments: segments,
      };
      edges.push(...normalizeLayers(EdgesGeojsonLayer(props)), EdgeArrowLayer(props));
    } else {
      const props = { ...common, positionTransform: edgeTransform, batchId, visible, lineFeatures: features };
      edges.push(MyArcLayer(props));
      baseEdges.push(MyArcLayer({ ...props, isBase: true }));
      labels.push(
        LineTextLayer({
          ...common,
          positionTransform: edgeTransform,
          id: batchId,
          data: features,
          visible,
          effectiveVisibility: common.effectiveVisibility,
          type: 'arcLabels',
        })
      );
    }
  }
  for (const [batchId, data] of primaryData.labels) {
    labels.push(
      LineTextLayer({
        ...common,
        id: batchId,
        data,
        visible,
        effectiveVisibility: common.effectiveVisibility,
        type: 'routeLabels',
      })
    );
  }
  if (p.bounds && prepared.bounds.features.length) {
    const focusIds = focusedNamespaceIds(input.graphs.slice(1), p);
    const focused = new Set(focusIds);
    const isFocusBox = (feature: BoundaryFeature) => focused.has(feature.properties.id);
    const focusTrigger = JSON.stringify(focusIds);
    const props = { ...common, id: 'bbox-polygons', rects: prepared.bounds, biCols: prepared.collections };
    bounds.push(
      ...normalizeLayers(
        factories.bounds
          ? factories.bounds(props)
          : new GeoJsonLayer({
              id: props.id,
              data: prepared.bounds as any,
              pickable: false,
              filled: true,
              stroked: true,
              getFillColor: (f: any) => boxStyle(isFocusBox(f), p).fill,
              getLineColor: (f: any) => boxStyle(isFocusBox(f), p).line,
              getLineWidth: (f: any) => (isFocusBox(f) ? 2 : BBOX_OUTLINE_WIDTH * 2),
              lineWidthUnits: 'pixels',
              getDashArray: (f: any) => (isFocusBox(f) ? [0, 0] : [4, 3]),
              dashUnits: 'pixels',
              dashJustified: true,
              extensions: [new PathStyleExtension({ dash: true })],
              // Fill must not hide the lines drawn over it.
              parameters: { depthWriteEnabled: false },
              updateTriggers: {
                getFillColor: [focusTrigger, p.isDark],
                getLineColor: [focusTrigger, p.isDark],
                getLineWidth: [focusTrigger],
                getDashArray: [focusTrigger],
              },
            } as any)
      )
    );
    if (p.boundLabels) {
      // Title at the top-left corner, inside the box (layouts leave room for it above the nodes).
      const data = prepared.bounds.features.map((feature) => {
        const [[minX, minY], [maxX], [, maxY]] = feature.geometry.coordinates[0];
        return {
          namespaceId: feature.properties.id,
          text: namespaceTitle(feature.properties.id),
          coordinates: [Math.min(minX, maxX) + 8, Math.max(minY, maxY) - 6],
          color: boxStyle(isFocusBox(feature), p).title,
        };
      });
      const headings: RenderLayer = LineTextLayer({ ...common, id: '-labels', data, visible: true, type: 'bbox' });
      const activate = p.pickable !== false && factories.onBoundLabelClick;
      bounds.push(
        activate
          ? headings.clone({
              pickable: true,
              background: true,
              backgroundPadding: [3, 2],
              getBackgroundColor: [0, 0, 0, 1],
              autoHighlight: true,
              highlightColor: [100, 160, 240, 65],
              onClick: ({ object }: PickingInfo) => {
                if (!object) return false;
                activate(object.namespaceId);
                return true;
              },
            })
          : headings
      );
    }
  }
  return {
    ...bundle,
    nodes,
    labels,
    edges,
    baseEdges,
    bounds,
    ...(prepared.comments.length && p.isRouted
      ? { comments: MyIconLayer({ ...common, showGraph, data: prepared.comments }) }
      : {}),
    ...contributions,
  };
}

const sharedFeatureCache = new WeakMap<object, any[]>();
function sharedFeatures(geometry: Record<string, any[]>): any[] {
  let features = sharedFeatureCache.get(geometry);
  if (!features) {
    features = Object.values(geometry).flat();
    sharedFeatureCache.set(geometry, features);
  }
  return features;
}

const collectionHeaders = new WeakMap<object, { type: 'FeatureCollection'; features: any[] }>();
function sharedCollection(features: any[]) {
  let collection = collectionHeaders.get(features);
  if (!collection) {
    collection = { type: 'FeatureCollection', features };
    collectionHeaders.set(features, collection);
  }
  return collection;
}
const fillCollections = new WeakMap<object, Map<boolean, GraphBiFeatCol>>();
function nodeFillCollection(collection: GraphBiFeatCol, annotations: boolean): GraphBiFeatCol {
  const colors = annotations ? collection.annots : collection.muted;
  if (!colors || (collection.points as any).attributes.getFillColor.value === colors) {
    return collection;
  }
  let variants = fillCollections.get(collection);
  if (!variants) {
    variants = new Map();
    fillCollections.set(collection, variants);
  }
  let result = variants.get(annotations);
  if (!result) {
    const points = collection.points as any;
    result = {
      ...collection,
      points: {
        ...points,
        attributes: { ...points.attributes, getFillColor: { ...points.attributes.getFillColor, value: colors } },
      },
    };
    variants.set(annotations, result!);
  }
  return result!;
}
