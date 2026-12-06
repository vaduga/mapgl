import type { Graph } from '../graph/main';
import { getLayoutSubgraphBoundaries, type SubgraphBoundaryRecord, type OwnerShiftResolver } from '../extension-points/featureContracts';
export interface FitLayer {
  isBasemap?: boolean;
  options?: { name?: string };
  layer: unknown;
}
export interface FitConfig {
  allLayers?: boolean;
  lastOnly?: boolean;
  layer?: string;
}
export type Bounds = [number, number, number, number];

export interface CartesianFitOptions {
  maxZoom: number;
  /** Relative percentage added beyond the fitted data extent. */
  padding?: number;
  /** Pixels reserved outside the viewport and absolute allowances added to the extent. */
  viewportMargin?: number;
  extentMargin?: readonly [number, number];
}

export interface CartesianFitResult {
  longitude: number;
  latitude: number;
  zoom: number;
}

export type FeatureLike = {
  geometry?: { coordinates?: unknown };
  id?: number;
};

type ViewportFitInput = {
  graph: Graph;
  positions: Float64Array;
  layers?: FitLayer[];
  layoutGraphBounds?: ReadonlyMap<string, unknown>;
  layerShift?: Record<string, [number, number]>;
  resolveOwnerShift?: OwnerShiftResolver;
};

export type ViewExtentInput = ViewportFitInput & {
  isLogic: boolean;
};

export type VisibleNamespaceSource = {
  getVisibleNamespaces(): string[];
};

export function fitCartesianBounds(
  bounds: Bounds,
  width: number,
  height: number,
  options: CartesianFitOptions
): CartesianFitResult {
  const [minX, minY, maxX, maxY] = bounds;
  const paddingFactor = 1 + Math.max(0, options.padding ?? 0) / 100;
  // OrbitView, like WebMercatorViewport, treats a zero-sized viewport as one
  // pixel while it is being initialized. Keep the Cartesian calculation on
  // the same footing so an incomplete panel size cannot turn the max zoom
  // into the fit result.
  const fitWidth = Number.isFinite(width) && width > 0 ? width : 1;
  const fitHeight = Number.isFinite(height) && height > 0 ? height : 1;
  const spanX = Math.max(0, maxX - minX);
  const spanY = Math.max(0, maxY - minY);
  const scaleX =
    spanX + (options.extentMargin?.[0] ?? 0) > 0
      ? Math.max(1, fitWidth - (options.viewportMargin ?? 0)) / (spanX + (options.extentMargin?.[0] ?? 0))
      : Infinity;
  const scaleY =
    spanY + (options.extentMargin?.[1] ?? 0) > 0
      ? Math.max(1, fitHeight - (options.viewportMargin ?? 0)) / (spanY + (options.extentMargin?.[1] ?? 0))
      : Infinity;
  const scale = Math.min(scaleX, scaleY) / paddingFactor;
  // A point extent has no scale of its own, so retain the existing max-zoom
  // behavior for that case. A non-degenerate extent always gets its zoom from
  // the available viewport scale; maxZoom is only applied as a ceiling.
  const fittedZoom =
    Number.isFinite(scale) && scale > 0 ? Math.log2(scale) : spanX === 0 && spanY === 0 ? options.maxZoom : 0;

  return {
    longitude: minX + spanX / 2,
    latitude: minY + spanY / 2,
    zoom: Math.min(options.maxZoom, fittedZoom),
  };
}

function getViewportFitBounds(
  layers: FitLayer[],
  positions: Float64Array,
  options: Pick<FitConfig, 'allLayers' | 'lastOnly' | 'layer'>,
  subgraphBoundaries: SubgraphBoundaryRecord[] = []
): Bounds | undefined {
  const namespaceBounds = combineBoundaryRecords(subgraphBoundaries);
  if (namespaceBounds) {
    return namespaceBounds;
  }

  const layerFeatures = getLayerExtentFeatures(layers, options);
  return getFeatureBounds(layerFeatures, positions);
}

function combineBoundaryRecords(records: SubgraphBoundaryRecord[]): Bounds | undefined {
  if (!records.length) {
    return undefined;
  }

  return records.reduce(
    (acc, record) => [
      Math.min(acc[0], record.bounds[0]),
      Math.min(acc[1], record.bounds[1]),
      Math.max(acc[2], record.bounds[2]),
      Math.max(acc[3], record.bounds[3]),
    ],
    [Infinity, Infinity, -Infinity, -Infinity] as Bounds
  );
}

function getLayerExtentFeatures(
  layers: FitLayer[],
  { allLayers = false, lastOnly = false, layer }: Pick<FitConfig, 'allLayers' | 'lastOnly' | 'layer'>
): FeatureLike[] {
  return layers
    .filter((item) => !item.isBasemap)
    .flatMap((item) => {
      const source = item.layer;
      const features =
        typeof source === 'object' && source !== null && 'features' in source ? (source.features as FeatureLike[]) : [];
      if (allLayers) {
        return features as FeatureLike[];
      }

      if (lastOnly && layer === item.options?.name) {
        const feature = features.at(-1);
        return feature ? [feature as FeatureLike] : [];
      }

      if (!lastOnly && layer === item.options?.name) {
        return features as FeatureLike[];
      }

      return [];
    });
}

export function getFeatureBounds(features: FeatureLike[], positions: Float64Array): Bounds | undefined {
  const coords = features.flatMap((feature) => getFeatureCoordinates(feature, positions));
  if (!coords.length) {
    return undefined;
  }

  return coords.reduce(
    (acc, [x, y]) => [Math.min(acc[0], x), Math.min(acc[1], y), Math.max(acc[2], x), Math.max(acc[3], y)],
    [Infinity, Infinity, -Infinity, -Infinity] as Bounds
  );
}

function getFeatureCoordinates(feature: FeatureLike, positions: Float64Array): Array<[number, number]> {
  if (feature.geometry?.coordinates) {
    return flattenCoordinates(feature.geometry.coordinates);
  }

  if (feature.id !== undefined) {
    const x = positions[feature.id * 2];
    const y = positions[feature.id * 2 + 1];
    return Number.isFinite(x) && Number.isFinite(y) ? [[x, y]] : [];
  }

  return [];
}

function flattenCoordinates(value: unknown): Array<[number, number]> {
  if (!Array.isArray(value)) {
    return [];
  }

  if (typeof value[0] === 'number' && typeof value[1] === 'number') {
    return Number.isFinite(value[0]) && Number.isFinite(value[1]) ? [[value[0], value[1]]] : [];
  }

  return value.flatMap((item) => flattenCoordinates(item));
}

export function getLayerFitBounds(
  input: ViewportFitInput,
  layers: FitLayer[] = [],
  config: FitConfig
): Bounds | undefined {
  return getViewportFitBounds(layers, input.positions, config);
}

export function getLogicFitBounds(input: ViewportFitInput, visNamespaces: string[]): Bounds | undefined {
  const visibleNamespaces = new Set(visNamespaces);
  const subgraphBoundaries = getLayoutSubgraphBoundaries({
    graph: input.graph,
    visibleNamespaces,
    layoutGraphBounds: input.layoutGraphBounds,
    layerShift: input.layerShift,
    padding: 0,
    includeRoot: true,
    resolveOwnerShift: input.resolveOwnerShift ?? ((id, shifts) => shifts[id] ?? [0, 0]),
  });

  return getViewportFitBounds(input.layers ?? [], input.positions, { allLayers: true }, subgraphBoundaries);
}

export function denormalizeZoom(isWebmercator: boolean, normalizedZoom: number): number {
  if (isWebmercator) {
    return normalizedZoom;
  }

  const clampedZoom = Math.max(1, Math.min(18, normalizedZoom));

  return ((clampedZoom - 1) / 17) * 10 - 5;
}

export function normalizeZoom(isWebmercator: boolean, zoom: number): number {
  if (isWebmercator) {
    return zoom;
  }

  const clampedZoom = Math.max(-5, Math.min(5, zoom));

  return ((clampedZoom + 5) / 10) * 17 + 1;
}
