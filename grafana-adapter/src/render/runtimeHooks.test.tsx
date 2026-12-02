import { from } from 'arquero';
import { Graph, Node, setNodeData } from '@vaduga/mapgl-core/graph/main';
import { GraphScene } from '@vaduga/mapgl-core/runtime';
import type { BiColProps } from '@vaduga/mapgl-core/types';
import { useAnnotationTime } from '../runtime/useAnnotationTime';
import { getGrafanaAnnotations } from '../types/annotations';
import { GrafanaRuntimeSubscriptions } from '../runtime/subscriptions';
import { act, renderHook, waitFor } from '@testing-library/react';
import { Subject } from 'rxjs';
import { dateTime, LoadingState, type PanelData } from '@grafana/data';
import { useEventState } from './runtime';
import { useDelayedHover } from '@vaduga/mapgl-core/render/runtime';

const theme = {
  visualization: { getColorByName: (color: string) => color },
} as any;

function panelData(to: number): PanelData {
  return {
    state: LoadingState.Done,
    series: [],
    timeRange: { from: dateTime(0), to: dateTime(to), raw: { from: dateTime(0), to: dateTime(to) } },
  };
}

describe('Mapgl runtime hooks', () => {
  it('tracks hover time and reads edge legend items from panel configuration', () => {
    const hover = new Subject<any>();
    const eventBus = { getStream: () => hover } as any;
    const fieldConfig = { defaults: { thresholds: { steps: [{ color: 'green', value: null }] } } } as any;
    const subscriptions = new GrafanaRuntimeSubscriptions([]);
    const data = panelData(10);
    const { result, unmount } = renderHook(() => useEventState({ subscriptions, eventBus, fieldConfig, theme, data }));
    expect(result.current.time).toBe(10);

    act(() => hover.next({ payload: { point: { time: 20 } } }));
    expect(result.current.time).toBe(20);
    expect(result.current.edgeLegend[0].label).toBe('-Inf');

    unmount();
    expect(hover.observed).toBe(false);
  });

  it('resets annotation time to the range end on refresh, even when the historical range is unchanged', () => {
    jest.useFakeTimers();
    const hover = new Subject<any>();
    const eventBus = {
      getStream: () => hover,
    } as any;
    const subscriptions = new GrafanaRuntimeSubscriptions([]);
    const fieldConfig = { defaults: {} };
    const data = panelData(100);
    const { result, rerender, unmount } = renderHook(
      ({ data }) => useEventState({ subscriptions, eventBus, fieldConfig, theme, data }),
      { initialProps: { data } }
    );
    const observedTimes: number[] = [];
    expect(result.current.time).toBe(100);
    act(() => hover.next({ payload: { point: { time: 25 } } }));
    expect(result.current.time).toBe(25);
    rerender({ data });
    expect(result.current.time).toBe(25);

    rerender({ data: panelData(100) });
    observedTimes.push(result.current.time);
    act(() => jest.advanceTimersByTime(50));
    act(() => hover.next({ payload: { point: { time: 30 } } }));
    expect(result.current.time).toBe(30);
    rerender({ data: panelData(200) });
    observedTimes.push(result.current.time);
    rerender({ data: panelData(0) });
    observedTimes.push(result.current.time);
    expect(observedTimes).toEqual([100, 200, 0]);
    unmount();
    expect(hover.observed).toBe(false);
    jest.useRealTimers();
  });

  it('cleans up a pending delayed hover action', () => {
    jest.useFakeTimers();
    const action = jest.fn();
    const { result, unmount } = renderHook(() => useDelayedHover(action, 100));
    act(() => result.current({ picked: true }));
    unmount();
    act(() => jest.runAllTimers());
    expect(action).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
});

it('applies annotations at the range end on mount without a hover event or graph subscription', async () => {
  const scene = new GraphScene();
  const cluster = new Graph('cluster');
  const node = new Node('A');
  const feature = { id: 0 } as BiColProps;
  cluster.addNode(node);
  scene.render.graph.addNode(cluster);
  setNodeData(node, { feature, wasmId: 0 });
  scene.update({ annotations: new Uint8Array(4) });
  const table = from([{ alertName: 'Test', instance: 'A', newState: 'Alerting', timeEnd: 50 }]);
  const annotationTables: Array<[typeof table, typeof table]> = [[table, table.groupby('instance')]];
  const data = panelData(100);
  const eventBus = { getStream: () => new Subject() } as any;
  const subscriptions = new GrafanaRuntimeSubscriptions([]);
  const fieldConfig = { defaults: {} };
  const onApplied = jest.fn();

  renderHook(() => {
    const { time } = useEventState({ subscriptions, eventBus, fieldConfig, theme, data });
    useAnnotationTime(scene, time, annotationTables, true, onApplied);
  });

  await waitFor(() => {
    expect(Array.from(scene.render.annotations)).toEqual([224, 34, 110, 254]);
    expect(getGrafanaAnnotations(feature)?.[0]?.newState).toBe('Alerting');
    expect(onApplied).toHaveBeenCalledTimes(1);
  });
});
