import React, { useLayoutEffect, useMemo, useState } from 'react';
import { FullscreenWidget, CompassWidget, LoadingWidget } from '@deck.gl/widgets';
import { MapView, OrbitView, type Layer, type Widget } from '@deck.gl/core';
import DeckGL, { type DeckGLRef } from '@deck.gl/react';
import type { ViewState } from '../types';
import type { GraphScene } from '../runtime/GraphScene';
import { GraphFitWidget } from './Widgets/GraphFitWidget';
import { GraphOrbitController, GRAPH_MAX_TILT, GRAPH_TOP_DOWN_ROTATION } from './Widgets/GraphOrbitController';
import GeoBasemap, { type GeoBasemapProps } from './GeoBasemap';

class AutolayoutLoadingWidget extends LoadingWidget {
  onRedraw(): void {}
}

export interface MapglViewportProps {
  isLogic: boolean;
  scene: GraphScene;
  layoutInProgress: boolean;
  localViewState: ViewState;
  fullscreenContainer?: HTMLElement | null;
  deckRef: React.RefObject<DeckGLRef | null>;
  renderedLayers: Layer[];
  source: any;
  mapLibreAssets: GeoBasemapProps['assets'];
  onMapLoad: () => void;
  onClick: (info: any) => void;
  classes: Record<string, string>;
  host?: { controlled: boolean; onViewStateChange?: (change: any) => void; onAfterRender?: () => void };
  inertia?: boolean;
}

export function MapglViewport({
  isLogic,
  scene,
  layoutInProgress,
  localViewState,
  fullscreenContainer,
  deckRef,
  renderedLayers,
  source,
  mapLibreAssets,
  onMapLoad,
  onClick,
  classes: s,
  host,
  inertia = true,
}: MapglViewportProps) {
  const viewId = isLogic ? '3d-scene' : 'geo-view';
  const views = useMemo(
    () => [isLogic ? new OrbitView({ id: viewId, controller: true }) : new MapView({ id: viewId, controller: true })],
    [isLogic, viewId]
  );
  const deckViewState = useMemo(
    () => ({
      [viewId]: isLogic
        ? {
            rotationX: GRAPH_TOP_DOWN_ROTATION,
            ...localViewState,
            minRotationX: GRAPH_TOP_DOWN_ROTATION - GRAPH_MAX_TILT,
            maxRotationX: GRAPH_TOP_DOWN_ROTATION + GRAPH_MAX_TILT,
          }
        : localViewState,
    }),
    [isLogic, viewId, localViewState]
  );

  const [graphFit] = useState(() => new GraphFitWidget({ viewId: '3d-scene', scene, _container: 'root' }));
  useLayoutEffect(() => {
    graphFit.setProps({ scene, container: fullscreenContainer ?? undefined, className: s.fullscreen });
  }, [graphFit, scene, fullscreenContainer, s.fullscreen]);
  const widgets: Widget[] = isLogic
    ? [graphFit]
    : [
        new FullscreenWidget({
          id: 'myfull',
          container: fullscreenContainer ?? undefined,
          placement: 'top-right',
          className: s.fullscreen,
        }),
        new CompassWidget({ id: 'compass', placement: 'top-right', className: s.compass }),
      ];
  if (layoutInProgress) {
    widgets.push(
      new AutolayoutLoadingWidget({
        id: 'autolayout-loading',
        placement: 'top-left',
        className: s.layoutLoading,
        label: 'Computing layout',
      })
    );
  }

  return (
    <DeckGL
      onLoad={onMapLoad}
      widgets={widgets}
      views={views}
      ref={deckRef}
      layers={renderedLayers}
      initialViewState={host?.controlled ? null : deckViewState}
      viewState={host?.controlled ? deckViewState : null}
      onViewStateChange={(change) => {
        if (isLogic) {
          graphFit.onViewStateChange(change);
        }
        return host?.onViewStateChange?.(change);
      }}
      onAfterRender={host?.onAfterRender ?? (() => {})}
      eventRecognizerOptions={{
        click: { interval: 0 },
      }}
      controller={{
        ...(isLogic && { type: GraphOrbitController }),
        dragMode: 'pan',
        dragRotate: true,
        doubleClickZoom: false,
        scrollZoom: { smooth: false, speed: 0.005 },
        inertia,
      }}
      onClick={onClick}
      getCursor={(state) => (state.isHovering ? 'pointer' : 'grab')}
    >
      {!isLogic && !host?.controlled && source !== 'yamaps' && (
        <GeoBasemap assets={mapLibreAssets} onLoad={onMapLoad} mapStyle={source} />
      )}
    </DeckGL>
  );
}
