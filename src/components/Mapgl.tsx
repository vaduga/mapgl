import { ALERTING_STATES, ANNOTS_LABEL, type ViewState, colTypes } from '@vaduga/mapgl-grafana-adapter/types';
import { LayerSwitcher, MapglViewport, Legend } from '@vaduga/mapgl-core/components';
import { getStyles, buildSecondaryLayers, useDelayedHover, useSvgIconRefresh } from '@vaduga/mapgl-core/render';
import { usePanelRenderSession } from '@vaduga/mapgl-core/render/react';
import type { DisplayedRenderFrame, PanelRenderOptions, PanelRenderSession } from '@vaduga/mapgl-core/render/session';
import { Menu, Tooltip, GraphFrameDiagnostics, RenderDiagnostics } from '@vaduga/mapgl-grafana-adapter/components';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStyles2, useTheme2 } from '@grafana/ui';
import { observer } from 'mobx-react-lite';
import type { DeckGLRef } from '@deck.gl/react';

import { useRootStore } from '@vaduga/mapgl-core/store';
import { getGraphVersion, type Graph } from '@vaduga/mapgl-core/graph/main';
import { expandTooltip } from '@vaduga/mapgl-grafana-adapter/utils';
import {
  getThemeVariables,
  PositionStatus,
  useEventState,
  useFullscreenPortalBridge,
  getMapLibreAssets,
  secondaryRenderDescriptors,
  grafanaRenderPresentation,
} from '@vaduga/mapgl-grafana-adapter/render';
import { useAnnotationTime } from '@vaduga/mapgl-grafana-adapter/runtime';
import { GraphDomObservability } from './GraphDomObservability';

const Mapgl = ({
  panel,
  subscriptions,
  annots,
  initMapRef,
  fieldConfig,
  source,
  options,
  data,
  replaceVariables,
  eventBus,
  editing,
}) => {
  const rootStore = useRootStore();
  const { pointStore, viewStore } = rootStore;

  const { hideDiagnostics, isShowEdgeLegend, isShowLegend, isShowSwitcher } = options.common || {};
  const s = useStyles2(getStyles);
  const theme2 = useTheme2();
  const themeVars = useMemo(() => getThemeVariables(theme2), [theme2]);
  const { getTooltipObject, setSelCoord, setTooltipObject, getSelCoord } = pointStore;
  const { getSelectedNode, isDefDir } = rootStore.pointStore;

  const { getViewState } = rootStore.viewStore;
  const { isLogic } = panel;
  const visLayers = panel.scene.visibility;
  const graphRuntime = panel.graphState;
  const committedRender = panel.scene.render;
  const graph = committedRender.graph;
  const annotationsVisible = visLayers.annotationsVisible;
  const committedVersion = graphRuntime?.version ?? -1;
  const features = committedRender.features;
  const colors = committedRender.colors;
  const graphVersion = getGraphVersion(graph);
  const clusters = Array.from(graph.subgraphsBreadthFirst()) as Graph[];
  const graphs: Graph[] = [graph as Graph].concat(clusters);
  const [selectedNamespaceId, setSelectedNamespaceId] = useState<string>();
  const focusNamespaceId = clusters.some(({ id }) => id === selectedNamespaceId) ? selectedNamespaceId : undefined;

  // isRouted is the only 'layer' that is active even in indeterminate state
  const [isRouted = true] = visLayers.getVisState(null, colTypes.Routed, colTypes.Routed) ?? [];

  const deckRef = useRef<DeckGLRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { fullscreenContainer } = useFullscreenPortalBridge(containerRef);

  const [hoverInfo, setHoverInfo] = useState({});
  const [localViewState, setLocalViewState] = useState<ViewState>(getViewState);
  const { time, edgeLegend } = useEventState({
    data,
    subscriptions,
    eventBus,
    fieldConfig,
    theme: theme2,
  });
  const hasAnnots = !!data.annotations?.length;
  const showAnnotationStatus = hasAnnots && Boolean(options.dataLayers.length);

  useAnnotationTime(panel.scene, time, annots, hasAnnots);

  const onMapLoad = useCallback(() => {
    initMapRef(deckRef);
  }, []);

  const onSvgIconReady = useSvgIconRefresh(() => panel.scene.invalidatePresentation());

  useEffect(() => {
    if (isLogic && !source) {
      initMapRef(deckRef);
    }
  }, [isLogic]);

  const rendererRef = useRef<PanelRenderSession | undefined>(undefined);
  const dataClickProps = {
    //<editor-fold desc="dataClickProps">
    readRenderFrame: (): DisplayedRenderFrame | undefined => rendererRef.current?.frame,
    setSelCoord,
    isDefDir,
    setTooltipObject,
    setLocalViewState,
    setHoverInfo,
    getTooltipObject,
    //</editor-fold>
  };

  const focusHoveredElement = useDelayedHover((info) => {
    rendererRef.current?.focusHover(info);
  });
  const onDeckHover = useCallback(
    (info: any) => {
      setHoverInfo(info);
      focusHoveredElement(info);
    },
    [focusHoveredElement, setHoverInfo]
  );

  const renderPreparation = useMemo(
    () => ({
      edgeOffsetStrategies: panel.featureServices.edgeOffsetStrategies,
    }),
    [panel]
  );
  const renderOptions = useMemo<PanelRenderOptions>(
    () => ({
      presentation: {
        ...grafanaRenderPresentation(
          theme2,
          isLogic,
          options.common?.isMeters,
          hasAnnots && annotationsVisible
        ),
        edgeLabels: options.common?.isShowEdgeLabels ?? false,
        animateAllEdges: options.common?.isShowEdgeLabels ?? false,
        focusNamespace: replaceVariables(options.common?.focusNamespace ?? ''),
        focusNamespaceId,
        nodeCards: Boolean((options.basemap?.config as { nodeCards?: boolean } | undefined)?.nodeCards),
        onHover: onDeckHover,
        svgIconState: panel.svgIconState,
        onSvgIconReady,
      },
      preparation: renderPreparation,
      secondary: (input) =>
        buildSecondaryLayers(secondaryRenderDescriptors(isLogic, panel.layers), {
          ...dataClickProps,
          isDark: theme2.isDark,
          isMeters: options.common?.isMeters,
          getVisLayers: input.visibility,
          onHover: onDeckHover,
        }),
      onError: (error) => console.error(error),
    }),
    [
      panel,
      isLogic,
      hasAnnots,
      annotationsVisible,
      onDeckHover,
      onSvgIconReady,
      renderPreparation,
      options,
      replaceVariables,
      focusNamespaceId,
      theme2,
      time,
      panel.layers,
      panel.svgIconState,
    ]
  );
  const {
    session: renderer,
    frame,
    layers: renderedLayers,
    error: renderError,
  } = usePanelRenderSession(panel.controller, renderOptions);

  useEffect(() => {
    // Picking callbacks read the displayed frame after React commits.
    rendererRef.current = renderer;
  }, [renderer]);

  useEffect(() => {
    if (!getViewState) {
      return;
    }
    const { longitude, latitude } = getViewState;
    setLocalViewState(getViewState);
    setSelCoord({ type: 'Point', coordinates: [longitude, latitude] });
  }, [getViewState]);

  const memoLayerSwitcher = useMemo(() => {
    return (
      <LayerSwitcher
        {...{
          label: 'layers',
          className: '',
          bindings: {
            visibility: visLayers,
            namespaceFocus: isLogic
              ? {
                  ids: new Set(clusters.map(({ id }) => id)),
                  selectedId: focusNamespaceId,
                  select: (id) => setSelectedNamespaceId((current) => (current === id ? undefined : id)),
                }
              : undefined,
            readComments: () => panel.scene.render.commentFeatures,
            setVisibility: (layer, visible, style) => panel.setVisibility(layer, visible, style),
          },
          commentFeatures: panel.scene.render.commentFeatures,
        }}
      />
    );
  }, [visLayers, panel.scene.render.commentFeatures, clusters, isLogic, focusNamespaceId, panel]);

  const memoMenu = useMemo(() => {
    return (
      <Menu
        onSelect={(request) => panel.controller.selectAndNavigate(request)}
        graph={graph}
        eventBus={eventBus}
        {...{ options, data, panel, rootStore }}
      />
    );
  }, [options, panel.layers, graphVersion, data, rootStore]);

  ///// return
  return (
    <GraphDomObservability
      readRenderDebug={() => ({ deck: deckRef.current?.deck, session: rendererRef.current, controller: panel.controller })}
      className={isLogic ? s.container : `${s.container} ${s.geoContainer}`}
      style={themeVars}
      colors={colors}
      edgeRevision={committedVersion + graphVersion}
      features={features}
      graphs={graphs}
      isRouted={isRouted}
      layoutDirection={options.basemap?.config?.layoutDirection}
      nodes={panel.graphFrameInstanceState.snapshot?.nodes}
      phase={panel.scene.view.phase}
      summary={panel.scene.view.summary}
      visibleNamespaces={visLayers.getCategories()[1]}
      ref={containerRef}
      // Keep map gestures from opening Grafana's panel edit sidebar on pointer down.
      onPointerDown={(event) => event.stopPropagation()}
      onInspectNode={(index, feature) => {
        const pickingInfo = {
          picked: true,
          x: 16,
          y: 16,
          index,
          object: { index, rowIndex: feature?.rowIndex, properties: feature },
        };
        expandTooltip(pickingInfo, panel, dataClickProps);
        setHoverInfo({ ...pickingInfo, mapglPinned: true });
      }}
    >
      <MapglViewport
        mapLibreAssets={getMapLibreAssets()}
        {...{ isLogic, localViewState, fullscreenContainer, deckRef, renderedLayers, source, onMapLoad }}
        scene={panel.scene}
        layoutInProgress={panel.scene.pending}
        classes={s}
        onClick={(info) => expandTooltip(info, panel, dataClickProps)}
      />

      <div className={panel.scene.view.phase === 'empty' ? s.graphEmptyState : s.graphDiagnostics}>
        <RenderDiagnostics error={renderError} editing={editing} hidden={hideDiagnostics} />
        <GraphFrameDiagnostics state={panel.scene.view} editing={editing} hideDiagnostics={hideDiagnostics} />
      </div>

      <Tooltip
        controller={panel.controller}
        frame={frame}
        sourceResolver={panel.sourceResolver}
        featureServices={panel.featureServices}
        data={data}
        time={time}
        isRouted={isRouted}
        info={hoverInfo}
        setHoverInfo={setHoverInfo}
        dataLayers={options.dataLayers}
        replaceVariables={replaceVariables}
      />

      <Legend
        scene={panel.scene}
        className={s.legendStack}
        rowClassName={s.legendRow}
        edgeItems={isShowEdgeLegend && !isRouted ? edgeLegend : undefined}
        showNodeGroups={isShowLegend && Boolean(options.dataLayers.length)}
        annotationItem={isShowLegend && showAnnotationStatus ? { label: ANNOTS_LABEL, color: ALERTING_STATES.Alerting } : undefined}
      />

      {!panel.scene.pending && memoMenu}
      <PositionStatus
        className={s.timeNcoords}
        hasAnnotations={showAnnotationStatus}
        time={time}
        isLogic={panel.isLogic}
        selectedCoord={getSelCoord}
      />
      {isShowSwitcher && memoLayerSwitcher}
    </GraphDomObservability>
  );
};

export default observer(Mapgl);
