import type { RouteLabelData } from './GeoJsonEdgesLayer/route-labels';
import { EdgeLabelLayer } from './TextLayer/edge-label-layer';
import type { ArcLabelData } from './TextLayer/text-layer';
import { IconLayer, TextLayer } from '@deck.gl/layers';
import type { Layer } from '@deck.gl/core';
import type { RGBAColor } from '../types/index';
import { toRGB4Array } from './utils/color';
import AnimatedBlobsLayer from './ArcLayer/animated-blobs-layer';
import GradientArcLayer from './ArcLayer/gradient-arc-layer';
import { getArrowColor } from './ArrowLayer/edge-arrow-layer';
import { CurveEdgeLayer } from './GeoJsonEdgesLayer/curve-edge-layer';
import { getCurveFlowDirection } from './GeoJsonEdgesLayer/curve-flow';
import { makeScopedKey, type ConnectedEdgeIndex } from './GraphHighlighter';

type DimmedGraphLayerOptions = {
  connectedNodeIds: Set<string>;
  connectedEdgeIndexes?: ConnectedEdgeIndex[];
  focusedEdgeId?: string | null;
  isRouted?: boolean;
};

const widthMultiplier = 1.3;

export function getDimmedGraphLayers(layers: Layer[], opts: DimmedGraphLayerOptions | Set<string>) {
  const connectedNodeIds = opts instanceof Set ? opts : opts.connectedNodeIds;
  const edgeDepthsByGraph =
    opts instanceof Set ? {} : getEdgeDepthsByGraph(opts.connectedEdgeIndexes ?? [], Boolean(opts.isRouted));

  const focusedEdgeId = opts instanceof Set ? undefined : opts.focusedEdgeId;
  return flattenDeckLayers(layers).map((layer) => {
    const custom = layer as Layer & { applyEdgeFocus?: (edgeId?: string | null) => Layer };
    if (custom.applyEdgeFocus) {return custom.applyEdgeFocus(focusedEdgeId);}
    // Namespace boundary titles stay legible while unrelated graph content dims.
    if (layer.id === 'text-bbox-labels') {return layer;}
    if ((layer?.id ?? '').startsWith('icon-cluster')) {
      return layer.clone({ opacity: 0.18 });
    }

    const dimmedEdgeLayer = getDimmedEdgeLayer(layer, edgeDepthsByGraph);
    if (dimmedEdgeLayer) {
      return dimmedEdgeLayer;
    }

    const dimmedNodeTextLayer = getDimmedNodeTextLayer(layer, connectedNodeIds);
    if (dimmedNodeTextLayer) {
      return dimmedNodeTextLayer;
    }

    if (layer.id.includes('-view-node-card')) {
      const props = layer.props as any;
      const dim = (accessor: any) => (d: any, info: any) => {
        const value = getAccessorResult(accessor, d, info, [0, 0, 0, 255]);
        return isConnectedNode(d.properties, connectedNodeIds) ? value : getDimmedRgba(value, 0.18);
      };
      return layer.clone({
        // Reveal highlighted circles; opaque idle cards cover their dimmed circles.
        getFillColor: (d: any, info: any) => {
          const value = getAccessorResult(props.getFillColor, d, info, [0, 0, 0, 255]);
          return isConnectedNode(d.properties, connectedNodeIds) ? getDimmedRgba(value, 0.18) : value;
        },
        getLineColor: dim(props.getLineColor),
        updateTriggers: {
          ...props.updateTriggers,
          getFillColor: [...connectedNodeIds],
          getLineColor: [...connectedNodeIds],
        },
      } as any);
    }

    const data = layer?.props?.data as any;
    if (data?.points) {
      return layer.clone({
        data: getDimmedNodeBiCol(data, connectedNodeIds),
        ...getDimmedNodeCircleProps(layer, connectedNodeIds),
      });
    }
    return layer.clone({ opacity: 0.18 });
  });
}

function getDimmedNodeCircleProps(layer: Layer, connectedNodeIds: Set<string>) {
  const subLayerProps = (layer.props as any)?._subLayerProps;
  const circleProps = subLayerProps?.['points-circle'];
  if (!circleProps?.getDonutState) {
    return {};
  }

  const pointProperties = (layer.props as any)?.data?.points?.properties;
  const featureIds = (layer.props as any)?.data?.points?.featureIds?.value;
  const highlightTrigger = Array.from(connectedNodeIds);
  return {
    _subLayerProps: {
      ...subLayerProps,
      'points-circle': {
        ...circleProps,
        getDonutState: (d: any, info: any) => {
          const featureId = Number.isInteger(info?.index) ? featureIds?.[info.index] : undefined;
          const properties = d?.properties?.locName ? d.properties : pointProperties?.[featureId ?? info?.index];
          const state = getAccessorResult(circleProps.getDonutState, d, info, [-1, 1, -1]);
          return [state[0], isConnectedNode(properties, connectedNodeIds) ? 1 : 0.18, state[2]];
        },
        updateTriggers: {
          ...circleProps.updateTriggers,
          getDonutState: [circleProps.updateTriggers?.getDonutState, highlightTrigger],
        },
      },
    },
  };
}

function flattenDeckLayers(layers: unknown[]): Layer[] {
  return layers.flatMap((layer) => {
    if (Array.isArray(layer)) {
      return flattenDeckLayers(layer);
    }

    return isCloneableLayer(layer) ? [layer] : [];
  });
}

function isCloneableLayer(layer: unknown): layer is Layer {
  return typeof (layer as Layer | undefined)?.clone === 'function';
}

function getEdgeDepthsByGraph(connectedEdgeIndexes: ConnectedEdgeIndex[], isRouted: boolean) {
  return connectedEdgeIndexes.reduce<Record<string, Map<number, number>>>(
    (acc, { graphId, lineId, arcId, arcGraphId, lineBatchIndex, arcBatchIndex, depth }) => {
      const batchIndex = isRouted ? lineBatchIndex : arcBatchIndex;
      const index = batchIndex ?? (isRouted ? lineId : arcId);
      if (index === undefined) {
        return acc;
      }

      const depths = (acc[batchIndex !== undefined ? 'shared' : isRouted ? graphId : (arcGraphId ?? graphId)] ??=
        new Map<number, number>());
      const nextDepth = depth ?? 0;
      const prevDepth = depths.get(index);
      if (prevDepth === undefined || nextDepth < prevDepth) {
        depths.set(index, nextDepth);
      }
      return acc;
    },
    {}
  );
}

function getDimmedEdgeLayer(layer: Layer, edgeDepthsByGraph: Record<string, Map<number, number>>) {
  const graphId = getGraphIdFromEdgeLayer(layer);
  if (graphId === undefined) {
    return null;
  }

  // Keep shader dimming consistent across namespaces; Deck's layer opacity applies gamma correction.
  const connectedFeatureDepths = edgeDepthsByGraph[graphId] ?? new Map<number, number>();
  // Deck treats an empty trigger like an absent one; invalidate even when every edge is unrelated.
  const highlightDepthTrigger = [connectedFeatureDepths.size, ...connectedFeatureDepths.entries()];
  if ((layer as any) instanceof CurveEdgeLayer) {
    const curveLayer = layer as any;
    return curveLayer.clone({
      highlightOnly: false,
      focusedWidthMinPixels: 3.9,
      highlightMaxDepth: getMaxMapValue(connectedFeatureDepths),
      highlightDimOpacity: 0.18,
      skipVisibleMaxDepth: getMaxMapValue(connectedFeatureDepths),
      getHighlightDepth: (d: any) => connectedFeatureDepths.get(d.featureIndex) ?? Number.MAX_SAFE_INTEGER,
      getWidth: (d: any, info: any) => {
        const width = getAccessorValue(curveLayer.props.getWidth, d, info, 1);
        return connectedFeatureDepths.has(d.featureIndex) ? Math.max(3, width * widthMultiplier) : width;
      },
      updateTriggers: {
        ...layer.props.updateTriggers,
        getHighlightDepth: highlightDepthTrigger,
        getWidth: [curveLayer.props.updateTriggers?.getWidth, highlightDepthTrigger],
      },
      animate: hasFocusedCurveFlow(curveLayer.props.data, connectedFeatureDepths, curveLayer.props.getFilterCategory),
      // Focus takes precedence over the global always-on mode.
      animateAllEdges: false,
    });
  }

  if (isArcLayer(layer)) {
    const arcLayer = layer as any;
    return layer.clone({
      getHighlightDepth: (_d: any, info: any) => (connectedFeatureDepths.has(info.index) ? 0 : 1),
      getHighlightDimOpacity: 0.18,
      getWidths: (d: any, info: any): [number, number] => {
        const widths = getAccessorResult(arcLayer.props.getWidths, d, info, [1, 1]);
        if (!connectedFeatureDepths.has(info.index)) {
          return widths;
        }
        const maxWidth = Math.max(widths[0], widths[1]);
        const scale = maxWidth > 0 ? Math.max(widthMultiplier, 3 / maxWidth) : 1;
        return [widths[0] * scale, widths[1] * scale];
      },
      updateTriggers: {
        ...layer.props.updateTriggers,
        getHighlightDepth: highlightDepthTrigger,
        getHighlightDimOpacity: highlightDepthTrigger,
        getWidths: [arcLayer.props.updateTriggers?.getWidths, highlightDepthTrigger],
      },
      ...(layer instanceof AnimatedBlobsLayer
        ? {
            animate: hasFocusedArcFlow(arcLayer.props.data, connectedFeatureDepths, arcLayer.props.getFilterCategory),
            animateAllEdges: false,
          }
        : {}),
    } as any);
  }

  if (layer instanceof EdgeLabelLayer) {
    const routed = layer.id.startsWith('text-routeLabels');
    const positions =
      routed && layer.props.visible
        ? (layer.props.data as RouteLabelData).placement?.resolve(edgeDepthsByGraph)
        : undefined;
    return layer.clone({
      ...(positions
        ? {
            getPosition: (d: any) => positions.get(d) ?? d.position,
            getIdleVisible: (d: any) => positions.has(d),
          }
        : {}),
      highlightMaxDepth: getMaxMapValue(connectedFeatureDepths),
      highlightDimOpacity: 0.18,
      getHighlightDepth: (d: any, info: any) =>
        connectedFeatureDepths.get(
          routed ? d.featureIndex : ((layer.props.data as ArcLabelData).featureIndexes?.[info.index] ?? info.index)
        ) ?? Number.MAX_SAFE_INTEGER,
      updateTriggers: {
        ...layer.props.updateTriggers,
        getHighlightDepth: highlightDepthTrigger,
        ...(positions ? { getPosition: [positions], getIdleVisible: [positions] } : {}),
      },
    });
  }

  if (isArrowLayer(layer)) {
    const arrowLayer = layer as any;
    return layer.clone({
      getColor: (d: any, info: any) => {
        if (connectedFeatureDepths.has(d.lineIndex)) {
          return d.feature?.skip
            ? getArrowColor(d.feature)
            : getAccessorResult(arrowLayer.props.getColor, d, info, [0, 0, 0, 255]);
        }

        if (d.feature?.skip) {
          return [0, 0, 0, 0];
        }

        const color = getAccessorResult(arrowLayer.props.getColor, d, info, [0, 0, 0, 255]);
        return getDimmedRgba(color, 0.18);
      },
      updateTriggers: {
        ...layer.props.updateTriggers,
        getColor: [arrowLayer.props.updateTriggers?.getColor, highlightDepthTrigger],
      },
    } as any);
  }

  return null;
}

function getGraphIdFromEdgeLayer(layer: Layer): string | undefined {
  const id = layer?.id ?? '';
  if (id.startsWith('edges-view')) {
    const graphId = id.slice('edges-view'.length);
    return graphId.endsWith('-geometry') ? graphId.slice(0, -'-geometry'.length) : graphId;
  }
  if (id.startsWith('edges-arc-base')) {
    return id.slice('edges-arc-base'.length);
  }
  if (id.startsWith('edges-arc-blobs')) {
    return id.slice('edges-arc-blobs'.length);
  }
  if (id.startsWith('edges-arrow-')) {
    return id.slice('edges-arrow-'.length);
  }
  if (id.startsWith('text-routeLabels')) {
    return id.slice('text-routeLabels'.length);
  }
  if (id.startsWith('text-arcLabels')) {
    return id.slice('text-arcLabels'.length);
  }
  return undefined;
}

function isArcLayer(layer: Layer): boolean {
  return layer instanceof GradientArcLayer || layer instanceof AnimatedBlobsLayer;
}

function isArrowLayer(layer: Layer): boolean {
  return layer instanceof IconLayer && (layer?.id ?? '').startsWith('edges-arrow-');
}

function getAccessorResult(accessor: any, object: any, info: any, fallback: any) {
  const value = typeof accessor === 'function' ? accessor(object, info) : accessor;
  return value ?? fallback;
}

function getDimmedRgba(color: any, opacity: number): RGBAColor {
  const rgba = Array.isArray(color) ? ([...color] as RGBAColor) : toRGB4Array(color, 1);
  rgba[3] = Math.round((rgba[3] ?? 255) * opacity);
  return rgba;
}

function getDimmedNodeTextLayer(layer: Layer, connectedNodeIds: Set<string>) {
  if (!isNodeTextLayer(layer)) {
    return null;
  }

  const data = layer.props.data as any;
  if (!Array.isArray(data)) {
    return null;
  }

  const textLayer = layer as any;
  const textData = data as any[] & { attributes?: Record<string, any> };
  const getColorAttribute = textData.attributes?.getColor;
  let nextData = textData;

  if (getColorAttribute?.value) {
    nextData = [...textData] as any[] & { attributes?: Record<string, any> };
    nextData.attributes = {
      ...textData.attributes,
      getColor: {
        ...getColorAttribute,
        value: getDimmedTextColorArray(getColorAttribute.value, textData, connectedNodeIds),
      },
    };
  }

  return layer.clone({
    data: nextData,
    getColor: (d: any, info: any) => {
      const color = getAccessorResult(textLayer.props.getColor, d, info, [0, 0, 0, 200]);
      return isConnectedNode(d?.properties, connectedNodeIds) ? color : getDimmedRgba(color, 0.18);
    },
    updateTriggers: {
      ...layer.props.updateTriggers,
      getColor: [textLayer.props.updateTriggers?.getColor, Array.from(connectedNodeIds)],
    },
  } as any);
}

function isNodeTextLayer(layer: Layer): boolean {
  const id = layer?.id ?? '';
  return id.includes('-view-placeholder-text') || id.includes('-view-label-text');
}

function getDimmedTextColorArray(colors, data: any[], connectedNodeIds: Set<string>) {
  const nextColors = new colors.constructor(colors.length);
  nextColors.set(colors);

  data.forEach((d, index) => {
    if (!isConnectedNode(d?.properties, connectedNodeIds)) {
      const alphaIndex = index * 4 + 3;
      nextColors[alphaIndex] = Math.round((nextColors[alphaIndex] ?? 255) * 0.18);
    }
  });
  return nextColors;
}

function getAccessorValue(accessor: any, object: any, info: any, fallback: number): number {
  const value = typeof accessor === 'function' ? accessor(object, info) : accessor;
  return Number.isFinite(value) ? value : fallback;
}

function hasFocusedCurveFlow(data: any, focused: Map<number, number>, getFilterCategory: any): boolean {
  const features = data?.features as any[] | undefined;
  if (!features) {
    return false;
  }

  for (const featureIndex of focused.keys()) {
    const feature = features[featureIndex];
    if (
      feature &&
      (typeof getFilterCategory !== 'function' || getFilterCategory(feature) === 1) &&
      getCurveFlowDirection(feature)
    ) {
      return true;
    }
  }
  return false;
}

function hasFocusedArcFlow(data: any[], focused: Map<number, number>, getFilterCategory: any): boolean {
  for (const index of focused.keys()) {
    const feature = data?.[index];
    if (
      feature &&
      (typeof getFilterCategory !== 'function' || getFilterCategory(feature) === 1) &&
      ((feature?.properties?.arcStyle?.sideA?.arrow ?? 0) !== 0 ||
        (feature?.properties?.arcStyle?.sideB?.arrow ?? 0) !== 0)
    ) {
      return true;
    }
  }
  return false;
}

function getDimmedNodeBiCol(data, connectedNodeIds: Set<string>) {
  const points = data.points;
  const featureIds = points?.featureIds?.value;
  const properties = points?.properties;
  const attributes = points?.attributes;
  const fillColors = attributes?.getFillColor?.value;
  const textColors = attributes?.getColor?.value;

  if (!featureIds?.length || !properties) {
    return data;
  }

  return {
    ...data,
    points: {
      ...points,
      attributes: {
        ...attributes,
        ...(fillColors
          ? {
              getFillColor: {
                ...attributes.getFillColor,
                value: getDimmedColorArray(fillColors, featureIds, properties, connectedNodeIds),
              },
            }
          : {}),
        ...(textColors
          ? {
              getColor: {
                ...attributes.getColor,
                value: getDimmedColorArray(textColors, featureIds, properties, connectedNodeIds),
              },
            }
          : {}),
      },
    },
  };
}

function getDimmedColorArray(colors, featureIds, properties, connectedNodeIds: Set<string>) {
  const nextColors = new colors.constructor(colors.length);
  nextColors.set(colors);

  for (let i = 0; i < featureIds.length; i++) {
    if (isConnectedNode(properties[featureIds[i]], connectedNodeIds)) {
      continue;
    }

    const alphaIndex = i * 4 + 3;
    nextColors[alphaIndex] = Math.round((nextColors[alphaIndex] ?? 255) * 0.18);
  }

  return nextColors;
}

function isConnectedNode(props: any, connectedNodeIds: Set<string>): boolean {
  const locName = props?.locName;
  if (!locName) {
    return false;
  }

  const graphId = props?.graph?.id;
  return connectedNodeIds.has(graphId ? makeScopedKey(String(graphId), locName) : locName);
}

function getMaxMapValue(map: Map<number, number>): number {
  let max = 0;
  for (const value of map.values()) {
    max = Math.max(max, value);
  }
  return max;
}
