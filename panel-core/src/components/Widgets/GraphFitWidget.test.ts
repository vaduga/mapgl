import { OrbitViewport } from '@deck.gl/core';
import { GraphScene } from '../../runtime/GraphScene';
import { GraphFitWidget } from './GraphFitWidget';
import { GRAPH_TOP_DOWN_ROTATION } from './GraphOrbitController';

it('resets the graph orientation before fitting the current layout bounds', () => {
  const viewId = '3d-scene';
  const scene = new GraphScene();
  const widget = new GraphFitWidget({ viewId, scene });
  widget.rootElement = document.createElement('div');
  let viewState = { target: [12, 24, 0] as [number, number, number], zoom: 2, rotationX: -45, rotationOrbit: 30 };
  const initial = viewState;
  const setViewState = jest.fn((_id, next) => {
    viewState = next;
  });
  Object.assign(widget, { getViewState: () => viewState, setViewState });
  const button = () => widget.rootElement!.querySelector('button')!;
  const viewportOptions = { id: viewId, width: 800, height: 600 };

  widget.onViewportChange(new OrbitViewport({ ...viewportOptions, ...initial }));
  expect(button().ariaLabel).toBe('Enter Fullscreen');
  widget.onViewStateChange({ viewId, viewState: initial, interactionState: {} });
  expect(button().ariaLabel).toBe('Enter Fullscreen');
  widget.onViewStateChange({
    viewId,
    viewState: initial,
    oldViewState: { ...initial, rotationOrbit: 0 },
    interactionState: { isRotating: true },
  });
  expect(button().ariaLabel).toBe('Reset graph orientation');
  button().click();
  expect(setViewState).toHaveBeenLastCalledWith(viewId, {
    ...initial,
    rotationX: GRAPH_TOP_DOWN_ROTATION,
    rotationOrbit: 0,
    transitionDuration: 0,
  });

  widget.onViewportChange(new OrbitViewport({ ...viewportOptions, ...viewState }));
  expect(button().ariaLabel).toBe('Fit view');
  button().click();
  expect(setViewState).toHaveBeenCalledTimes(1);

  const graphId = scene.render.graph.id;
  scene.update({ graphBounds: new Map([[graphId, { id: graphId, minX: 100, minY: 200, maxX: 500, maxY: 300 }]]) });
  button().click();
  expect(setViewState).toHaveBeenLastCalledWith(
    viewId,
    expect.objectContaining({ target: [300, 250, 0], zoom: Math.log2((800 - 48) / 400 / 1.05) })
  );
  expect(button().ariaLabel).toBe('Enter Fullscreen');
  widget.onRemove();
});
