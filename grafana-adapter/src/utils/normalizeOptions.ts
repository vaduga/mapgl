import { defaultMapViewConfig, type Options } from '../types/panel';
import { createDefaultMarkersConfig } from '../layers/data/markersDefaults';
import { MapCenterID } from '../view';

export type PartialMapglOptions = Omit<Partial<Options>, 'common' | 'view'> & {
  /** Accepted from older dashboards, but no longer used or emitted. */
  controls?: unknown;
  /** Ignored if present in saved panel options; tooltip rendering has no mode setting. */
  tooltip?: unknown;
  common?: Partial<Options['common']> & Record<string, unknown>;
  view?: Partial<Options['view']>;
};

const DEFAULT_BASEMAP: Options['basemap'] = {
  type: 'blank',
  name: '',
  config: {},
};

const FRESH_PANEL_VIEW: Partial<Options['view']> = {
  id: MapCenterID.Fit,
  zoom: 15,
};

export function normalizeOptions(options: PartialMapglOptions | undefined | null): Options {
  const source = options ?? {};
  const { controls: _controls, tooltip: _tooltip, ...savedOptions } = source;
  const common = source.common ?? {};
  const isFreshPanel = !source.dataLayers?.length;

  return {
    ...savedOptions,
    basemap: cloneLayerOptions(source.basemap ?? DEFAULT_BASEMAP),
    view: {
      ...defaultMapViewConfig,
      ...source.view,
      ...(isFreshPanel ? FRESH_PANEL_VIEW : {}),
    } as Options['view'],
    common,
    dataLayers: isFreshPanel ? [createDefaultMarkersConfig()] : source.dataLayers!.map(cloneLayerOptions),
  } as Options;
}

/** Persist defaults that must exist in Grafana's panel model for a fresh panel. */
export function persistFreshPanelOptions(
  options: PartialMapglOptions | undefined | null,
  onOptionsChange: (options: Options) => void
): boolean {
  if (options?.dataLayers?.length) {
    return false;
  }

  onOptionsChange(normalizeOptions(options));
  return true;
}

function cloneLayerOptions<T extends object>(layer: T): T {
  const layerOptions = layer as any;

  return {
    ...layerOptions,
    ...(layerOptions.config ? { config: { ...layerOptions.config } } : {}),
    ...(layerOptions.location ? { location: { ...layerOptions.location } } : {}),
  };
}
