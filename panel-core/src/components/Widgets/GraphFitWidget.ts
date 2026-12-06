import { OrbitViewport, type Viewport, type ViewStateChangeParameters } from '@deck.gl/core';
import { FullscreenWidget, type FullscreenWidgetProps, _Tooltip } from '@deck.gl/widgets';
import { h, render } from 'preact';
import type { GraphScene } from '../../runtime/GraphScene';
import { fitCartesianBounds, getLogicFitBounds } from '../../utils/mapGeometry';
import { GRAPH_TOP_DOWN_ROTATION } from './GraphOrbitController';

export type GraphFitWidgetProps = FullscreenWidgetProps & {
  viewId: string;
  scene?: GraphScene;
  fit?: () => boolean;
  fitLabel?: string;
  topDownRotation?: number;
  onFit?: (viewState: Record<string, unknown>) => void;
};

export class GraphFitWidget extends FullscreenWidget {
  private viewport?: OrbitViewport;
  private viewChanged = false;
  private readonly fullscreenListener = () => this.onFullscreenChange();
  declare props: FullscreenWidget['props'] &
    Pick<GraphFitWidgetProps, 'scene' | 'fit' | 'fitLabel' | 'topDownRotation' | 'onFit'>;

  constructor(props: GraphFitWidgetProps) {
    super({ id: 'graph-fit', placement: 'top-right', ...props });
  }

  setProps(props: Partial<GraphFitWidgetProps>): void {
    super.setProps(props);
  }

  onAdd(): void {
    document.addEventListener('fullscreenchange', this.fullscreenListener);
    this.onFullscreenChange();
  }

  /** Forward Deck's view changes so programmatic camera updates and resizes stay in fullscreen mode. */
  onViewStateChange({ viewId, viewState, oldViewState, interactionState }: ViewStateChangeParameters): void {
    if (viewId !== this.viewId || this.viewChanged) {
      return;
    }
    const { isPanning, isZooming, isRotating } = interactionState;
    if (!isPanning && !isZooming && !isRotating) {
      return;
    }
    if (
      oldViewState &&
      viewState.zoom === oldViewState.zoom &&
      viewState.rotationX === oldViewState.rotationX &&
      viewState.rotationOrbit === oldViewState.rotationOrbit &&
      viewState.target?.every((value: number, index: number) => value === oldViewState.target?.[index])
    ) {
      return;
    }
    this.viewChanged = true;
    this.updateHTML();
  }

  resetFitMode(): void {
    this.viewChanged = false;
    this.updateHTML();
  }

  protected canToggleFullscreen(): boolean {
    return true;
  }

  protected get showFit(): boolean {
    return this.viewChanged || !this.canToggleFullscreen();
  }

  onViewportChange(viewport: Viewport): void {
    if (!(viewport instanceof OrbitViewport)) {
      return;
    }
    const previous = this.viewport;
    this.viewport = viewport;
    if (previous?.rotationOrbit !== viewport.rotationOrbit || previous?.rotationX !== viewport.rotationX) {
      this.updateHTML();
    }
  }

  onRenderHTML(rootElement: HTMLElement): void {
    if (!this.showFit) {
      super.onRenderHTML(rootElement);
      return;
    }
    const bearing = this.viewport?.rotationOrbit ?? 0;
    const topDownRotation = this.props.topDownRotation ?? GRAPH_TOP_DOWN_ROTATION;
    const tilt = (this.viewport?.rotationX ?? topDownRotation) - topDownRotation;
    const label = bearing || tilt ? 'Reset graph orientation' : (this.props.fitLabel ?? 'Fit view');
    const icon = h(
      'svg',
      {
        width: '100%',
        height: '100%',
        viewBox: '0 0 26 26',
        'aria-hidden': true,
        style: { display: 'block', transform: `perspective(100px) rotateX(${-tilt}deg) rotate(${-bearing}deg)` },
      },
      h('path', {
        d: 'M6 10V6h4m6 0h4v4m0 6v4h-4m-6 0H6v-4M13 10l3 5h-6z',
        fill: 'none',
        stroke: 'var(--button-icon-idle, #616166)',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      })
    );
    const button = h('button', { type: 'button', 'aria-label': label, onClick: this.handleFitClick }, icon);
    render(
      h('div', { className: 'deck-widget-button' }, h(_Tooltip, { content: label, children: button })),
      rootElement
    );
  }

  onRemove(): void {
    document.removeEventListener('fullscreenchange', this.fullscreenListener);
    if (this.rootElement) {
      render(null, this.rootElement);
    }
    this.viewport = undefined;
    this.viewChanged = false;
  }

  private handleFitClick = (): void => {
    const viewport = this.viewport;
    if (!viewport) {
      return;
    }
    const viewId = viewport.id;
    const viewState = this.getViewState(viewId);
    const topDownRotation = this.props.topDownRotation ?? GRAPH_TOP_DOWN_ROTATION;
    if (viewport.rotationOrbit !== 0 || viewport.rotationX !== topDownRotation) {
      this.setViewState(viewId, {
        ...viewState,
        rotationOrbit: 0,
        rotationX: topDownRotation,
        transitionDuration: 0,
      });
      return;
    }

    if (!this.props.scene) {
      if (this.props.fit?.()) this.resetFitMode();
      return;
    }

    this.fitToGraph();
  };

  /** Fit the current graph scene through Deck's widget view-state API. */
  fitToGraph(): boolean {
    const viewport = this.viewport;
    const scene = this.props.scene;
    if (!viewport || !scene) return false;

    const viewId = viewport.id;
    const viewState = this.getViewState(viewId);
    const topDownRotation = this.props.topDownRotation ?? GRAPH_TOP_DOWN_ROTATION;
    const { graph, positions, graphBounds } = scene.render;
    const bounds = getLogicFitBounds(
      {
        graph,
        positions,
        layoutGraphBounds: graphBounds,
        layerShift: scene.layerShift,
        resolveOwnerShift: scene.projection?.resolveOwnerShift,
      },
      scene.visibility.getVisibleNamespaces()
    );
    if (!bounds?.every(Number.isFinite)) {
      return false;
    }
    const maxZoom = typeof viewState.maxZoom === 'number' && Number.isFinite(viewState.maxZoom) ? viewState.maxZoom : 5;
    const {
      longitude,
      latitude,
      zoom: fittedZoom,
    } = fitCartesianBounds(bounds, viewport.width, viewport.height, {
      maxZoom,
      padding: 5,
      viewportMargin: 48,
    });
    const zoom = typeof viewState.minZoom === 'number' ? Math.max(viewState.minZoom, fittedZoom) : fittedZoom;
    const fittedViewState = {
      ...viewState,
      target: [longitude, latitude, 0],
      longitude,
      latitude,
      zoom,
      yZoom: zoom + 1,
      rotationX: topDownRotation,
      rotationOrbit: 0,
      transitionDuration: 0,
    };
    this.setViewState(viewId, fittedViewState);
    this.props.onFit?.(fittedViewState);
    this.resetFitMode();
    return true;
  };
}
