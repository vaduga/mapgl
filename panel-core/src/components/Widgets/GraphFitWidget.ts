import { OrbitViewport, Widget, type Viewport, type WidgetPlacement, type WidgetProps } from '@deck.gl/core';
import { _Tooltip } from '@deck.gl/widgets';
import { h, render } from 'preact';
import type { GraphScene } from '../../runtime/GraphScene';
import { fitCartesianBounds, getLogicFitBounds } from '../../utils/mapGeometry';
import { GRAPH_TOP_DOWN_ROTATION } from './GraphOrbitController';

type GraphFitWidgetProps = WidgetProps & {
  viewId: string;
  scene: GraphScene;
};

export class GraphFitWidget extends Widget<GraphFitWidgetProps> {
  className = 'deck-widget-graph-fit';
  placement: WidgetPlacement = 'top-right';
  private viewport?: OrbitViewport;

  constructor(props: GraphFitWidgetProps) {
    super(props);
    this.viewId = props.viewId;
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
    const bearing = this.viewport?.rotationOrbit ?? 0;
    const tilt = (this.viewport?.rotationX ?? GRAPH_TOP_DOWN_ROTATION) - GRAPH_TOP_DOWN_ROTATION;
    const label = bearing || tilt ? 'Reset graph orientation' : 'Fit view';
    const icon = h(
      'svg',
      {
        width: '100%',
        height: '100%',
        viewBox: '0 0 26 26',
        'aria-hidden': true,
        style: { display: 'block', transform: `perspective(100px) rotateX(${tilt}deg) rotate(${bearing}deg)` },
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
    const button = h('button', { type: 'button', 'aria-label': label, onClick: this.handleClick }, icon);
    render(
      h('div', { className: 'deck-widget-button' }, h(_Tooltip, { content: label, children: button })),
      rootElement
    );
  }

  onRemove(): void {
    if (this.rootElement) {
      render(null, this.rootElement);
    }
    this.viewport = undefined;
  }

  private handleClick = (): void => {
    const viewport = this.viewport;
    if (!viewport) {
      return;
    }
    const viewId = viewport.id;
    const viewState = this.getViewState(viewId);
    if (viewport.rotationOrbit !== 0 || viewport.rotationX !== GRAPH_TOP_DOWN_ROTATION) {
      this.setViewState(viewId, {
        ...viewState,
        rotationOrbit: 0,
        rotationX: GRAPH_TOP_DOWN_ROTATION,
        transitionDuration: 0,
      });
      return;
    }

    const { scene } = this.props;
    const { graph, positions, graphBounds } = scene.render;
    const bounds = getLogicFitBounds(
      { graph, positions, layoutGraphBounds: graphBounds, layerShift: scene.layerShift },
      scene.visibility.getVisibleNamespaces()
    );
    if (!bounds?.every(Number.isFinite)) {
      return;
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
    this.setViewState(viewId, {
      ...viewState,
      target: [longitude, latitude, 0],
      longitude,
      latitude,
      zoom,
      yZoom: zoom + 1,
      transitionDuration: 0,
    });
  };
}
