import MapLibre, { useControl, type MapInstance } from '@vis.gl/react-maplibre';
import React, { useMemo, type CSSProperties } from 'react';
import { createClassicWorkerBootstrapSource } from '../workers/layoutWorker';
import type { GeoBasemapProps } from './GeoBasemap';

type GeoBasemapRendererProps = GeoBasemapProps & { attributionStyle: CSSProperties };

const classicWorkerUrls = new Map<string, string>();

function CollapsedAttributionControl({ style }: { style: CSSProperties }) {
  useControl(({ mapLib }) => {
    class CollapsedControl extends mapLib.AttributionControl {
      onAdd(map: MapInstance): HTMLElement {
        const container = super.onAdd(map);
        // Attribution can arrive after onAdd. Mark it compact now so MapLibre
        // does not expand it when source attribution first appears.
        container.classList.add('maplibregl-compact');
        container.classList.remove('maplibregl-compact-show');
        container.removeAttribute('open');
        Object.assign(container.style, style);
        return container;
      }
    }
    return new CollapsedControl({ compact: true });
  });
  return null;
}

function getMapLibreWorkerUrl(workerModuleUrl: string): string {
  if (globalThis.origin !== 'null') {
    return workerModuleUrl;
  }

  const cachedUrl = classicWorkerUrls.get(workerModuleUrl);
  if (cachedUrl) {
    return cachedUrl;
  }

  const source = createClassicWorkerBootstrapSource(workerModuleUrl);
  const blobUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  // Grafana Pages runs the plugin app in an opaque-origin sandbox. Chrome
  // rejects module workers started from Blob URLs there (see Chromium issue
  // 40067939 and MapLibre GL JS PR #8912). The .cjs suffix selects MapLibre
  // v6's classic-worker path, avoiding its data: worker path. Keep the Blob URL
  // alive for worker-pool restarts.
  const workerUrl = `${blobUrl}#maplibre-gl-worker.cjs`;
  classicWorkerUrls.set(workerModuleUrl, workerUrl);
  return workerUrl;
}

function GeoBasemapRenderer({ assets, attributionStyle, mapStyle, onLoad, style, viewState }: GeoBasemapRendererProps) {
  const mapLib = useMemo(
    () => import(/* webpackIgnore: true */ assets.moduleUrl) as Promise<typeof import('maplibre-gl')>,
    [assets.moduleUrl]
  );
  return (
    <MapLibre
      mapLib={mapLib}
      workerUrl={getMapLibreWorkerUrl(assets.workerUrl)}
      mapStyle={mapStyle}
      onLoad={onLoad}
      style={style}
      viewState={viewState}
      attributionControl={false}
    >
      <CollapsedAttributionControl style={attributionStyle} />
    </MapLibre>
  );
}

export default GeoBasemapRenderer;
