import { FeatSource, Graph } from '@vaduga/mapgl-core/graph/main';
import type { GraphFrameInstanceState } from '@vaduga/mapgl-core/graph/frame';

import { LayerElement } from '../grafana_core/app/core/components/Layers/types';

export interface MapLayerActions {
  selectLayer(uid: string): void;
  deleteLayer(uid: string): void;
  addlayer(type: string): void;
  reorder(src: number, dst: number): void;
  canRename(v: string): boolean;
}

import type { DeckGLRefWithViewManager } from '@vaduga/mapgl-core/types';

export interface MapInstanceState {
  map?: DeckGLRefWithViewManager;
  graph: Graph;
  isLogic: boolean;
  layers: MapLayerState[];
  selected: number;
  actions: MapLayerActions;
  graphFrame?: GraphFrameInstanceState;
}

//-------------------
// Runtime model
//-------------------

export interface MapLayerState<TConfig = unknown> extends LayerElement {
  options: ExtendMapLayerOptions<TConfig>;
  handler: ExtendMapLayerHandler;
  layer: FeatSource | libreSource | string; // the openlayers instance
  onChange(cfg: ExtendMapLayerOptions<TConfig>): void;
  isBasemap?: boolean;
}

import { ExtendMapLayerHandler, ExtendMapLayerOptions } from '../extension';

import type { libreSource } from './index';

export type EdgeRoutingConfig = 'Splines' | 'Rectilinear';
export type LayoutEngineConfig = 'MSAGL' | 'ELK';
export type LayoutDirectionConfig = 'TB' | 'LR' | 'BT' | 'RL';

export interface Options {
  isEditable?: boolean;
  basemap: ExtendMapLayerOptions; //ui.MapLayerOptions;
  //layers: Array<ExtendMapLayerOptions>;
  tooltip: TooltipOptions;
  view: MapViewConfig;

  /// my custom options
  common: {
    nsPrefix?: string;
    jitterPoints?: boolean;
    locLabelName?: string;
    isShowLegend?: boolean;
    isShowEdgeLegend?: boolean;
    isShowEdgeLabels?: boolean;
    focusNamespace?: string;
    isShowSwitcher?: boolean;
    isMeters?: boolean;
    hideDiagnostics?: boolean;
  };
  dataLayers: ExtendMapLayerOptions[];
}

export const defaultOptions: Partial<Options> = {
  //layers: [],
  dataLayers: [],
};

export interface MapViewConfig {
  allLayers?: boolean;
  id: string;
  lastOnly?: boolean;
  lon?: number;
  lat?: number;
  layer?: string;
  maxZoom?: number;
  minZoom?: number;
  padding?: number;
  shared?: boolean;
  zoom?: number;
}

export const defaultMapViewConfig: Partial<MapViewConfig> = {
  allLayers: true,
  id: 'zero',
  lon: 0,
  lat: 0,
  zoom: 1,
};

export interface TooltipOptions {
  mode: TooltipMode;
}

export enum TooltipMode {
  Details = 'details',
  None = 'none',
}
