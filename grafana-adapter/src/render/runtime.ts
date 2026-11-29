import type { LegendItem } from '@vaduga/mapgl-core/components';
import { DataHoverEvent, type EventBus, type GrafanaTheme2, type PanelData } from '@grafana/data';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { throttleTime } from 'rxjs';
import type { GrafanaRuntimeSubscriptions } from '../runtime/subscriptions';

interface EdgeThresholdStep {
  color: string;
  value: number | null;
}

interface MapglFieldConfig {
  defaults: { thresholds?: { steps?: EdgeThresholdStep[] } };
}

function edgeLegendItems(steps: EdgeThresholdStep[] | undefined, theme: GrafanaTheme2): LegendItem[] {
  return (steps ?? []).map((step) => ({
    color: theme.visualization.getColorByName(step.color),
    label: [null, undefined, -Infinity].includes(step.value) ? '-Inf' : String(step.value),
  }));
}

export function useEventState({
  eventBus,
  subscriptions,
  fieldConfig,
  theme,
  data,
}: {
  eventBus: EventBus;
  subscriptions: GrafanaRuntimeSubscriptions;
  fieldConfig: MapglFieldConfig;
  theme: GrafanaTheme2;
  data: PanelData;
}) {
  const latestData = useRef(data);
  useEffect(() => {
    latestData.current = data;
  }, [data]);
  const [hoverTime, setHoverTime] = useState<{ data: PanelData; time: number }>();
  // A hover belongs to one data refresh; new data returns annotations to the range end immediately.
  const time = hoverTime?.data === data ? hoverTime.time : data.timeRange.to.valueOf();
  const configuredLegend = useMemo(
    () => edgeLegendItems(fieldConfig.defaults.thresholds?.steps, theme),
    [fieldConfig.defaults.thresholds?.steps, theme]
  );
  useEffect(
    () =>
      subscriptions.bindPanel({
        id: 'grafana.hover-time',
        keys: [eventBus],
        start: (signal) => {
          const hoverSub = eventBus
            .getStream(DataHoverEvent)
            .pipe(throttleTime(50))
            .subscribe((event) => {
              const nextTime = event.payload?.point?.time;
              if (!signal.aborted && nextTime != null) {
                setHoverTime({ data: latestData.current, time: nextTime });
              }
            });
          return () => hoverSub.unsubscribe();
        },
      }),
    [subscriptions, eventBus]
  );

  return { time, edgeLegend: configuredLegend };
}
