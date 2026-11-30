import React, { useMemo, useSyncExternalStore } from 'react';
import type { GraphScene } from '../runtime/GraphScene';

import { createGroupLegend } from '../store/legend';

export interface LegendItem {
  label: string;
  color?: string;
}

interface LegendProps {
  edgeItems?: readonly LegendItem[];
  showNodeGroups?: boolean;
  annotationItem?: LegendItem;
  rowClassName?: string;
  scene: GraphScene;
  className?: string;
}

function LegendEntry({
  label,
  color,
  pressed,
  dimmed,
  onClick,
  circle,
  dash,
}: LegendItem & {
  pressed?: boolean;
  dimmed?: boolean;
  circle?: boolean;
  dash?: boolean;
  onClick?: () => void;
}) {
  const style = { '--legend-icon-color': color, opacity: dimmed ? 0.45 : undefined } as React.CSSProperties;
  return onClick ? (
    <button
      type="button"
      className="legend-entry"
      data-circle={circle}
      data-dash={dash}
      aria-pressed={pressed}
      style={style}
      onClick={onClick}
    >
      {label}
    </button>
  ) : (
    <span className="legend-entry" data-circle={circle} data-dash={dash} style={style}>
      {label}
    </span>
  );
}

function ResetSelection({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className="legend-reset"
      aria-label="Reset selection"
      title="Reset selection"
      disabled={disabled}
      onClick={onClick}
    >
      ↺
    </button>
  );
}

function getGroupLayers(features: GraphScene['render']['features']) {
  const groupLayers = new Map<number, Set<string | undefined>>();
  for (const { layerName, style } of features) {
    const group = style?.group?.groupIdx;
    if (group === undefined) continue;
    let layers = groupLayers.get(group);
    if (!layers) {
      layers = new Set();
      groupLayers.set(group, layers);
    }
    layers.add(layerName);
  }
  return groupLayers;
}

function getVisibleNodeGroups(
  { render, visibility }: GraphScene,
  groupLayers: ReturnType<typeof getGroupLayers>
) {
  const groups = createGroupLegend(render.graph, render.groups, visibility.getActiveGroups()).filter(
    ({ data }) => data.hasNodes
  );
  const hiddenLayers = new Set(
    visibility.getLayerTree().flatMap((layer) =>
      layer.group === 'markers'
        ? layer.children.filter((child) => !child.visible || child.indeterminate).map((child) => child.name)
        : []
    )
  );
  if (!hiddenLayers.size) return groups;

  return groups.filter(({ data }) => {
    const layers = groupLayers.get(data.groupIdx);
    return layers && [...layers].some((name) => name === undefined || !hiddenLayers.has(name));
  });
}

export function Legend({ scene, edgeItems, showNodeGroups, annotationItem, className, rowClassName }: LegendProps) {
  useSyncExternalStore(
    (listener) => scene.subscribe(listener),
    () => scene.revision
  );
  const features = scene.ready && showNodeGroups ? scene.render.features : undefined;
  const groupLayers = useMemo(() => getGroupLayers(features ?? []), [features]);
  if (!scene.ready) return null;

  const { visibility, render } = scene;
  const tagsByGroup = visibility.getTagLegendRows(render.features, true);
  const groups = showNodeGroups ? getVisibleNodeGroups(scene, groupLayers) : [];
  if (!tagsByGroup.size && !edgeItems?.length && !groups.length && !annotationItem) return null;
  const groupOrder = [
    { group: 'shared' as const, rule: undefined },
    ...render.groups.map((rule, index) => ({ group: rule.groupIdx ?? index, rule })),
    { group: undefined, rule: undefined },
  ];

  return (
    <div className={className}>
      {!!edgeItems?.length && (
        <div className={rowClassName} role="group" aria-label="Edge thresholds">
          {edgeItems.map((item, index) => (
            <LegendEntry key={index} {...item} dash />
          ))}
        </div>
      )}
      {groupOrder.map(({ group, rule }) => {
        const axes = tagsByGroup.get(group);
        if (!axes) return null;

        const label = group === 'shared' ? 'Shared' : rule?.label || rule?.color || 'Ungrouped';
        const selected = visibility.selectedTags.get(group);
        return (
          <div
            key={group ?? 'ungrouped'}
            role="group"
            aria-label={`${label} tags`}
            style={
              {
                '--legend-icon-color': rule?.color,
                display: 'grid',
                width: 'fit-content',
                maxWidth: '100%',
                gridTemplateColumns: 'max-content minmax(0, 1fr)',
                columnGap: 8,
                alignItems: 'start',
                background: 'var(--theme-background-secondary, #f4f5f5)',
              } as React.CSSProperties
            }
          >
            <div className={rowClassName}>
              <ResetSelection disabled={!selected?.size} onClick={() => scene.resetTags(group)} />
              <span>{label}</span>
            </div>
            <div style={{ minWidth: 0 }}>
              {[...axes]
                .sort(([a], [b]) => a - b)
                .map(([axis, tags]) => {
                  const axisSelection = selected?.get(axis);
                  const hasActiveSelection = [...tags].some((tag) => axisSelection?.has(tag));
                  const axisLabel = axis < 26 ? String.fromCharCode(65 + axis) : String(axis + 1);
                  return (
                    <div className={rowClassName} key={axis} role="group" aria-label={`Axis ${axisLabel}`}>
                      {axes.size > 1 && <span aria-hidden="true">{axisLabel} │</span>}
                      {[...tags].sort().map((tag) => {
                        const pressed = axisSelection?.has(tag) ?? false;
                        const dimmed = hasActiveSelection && !pressed;
                        return (
                          <LegendEntry
                            key={tag}
                            label={tag}
                            pressed={pressed}
                            dimmed={dimmed}
                            onClick={() => scene.toggleTag(group, tag, axis)}
                          />
                        );
                      })}
                    </div>
                  );
                })}
            </div>
          </div>
        );
      })}
      {(groups.length > 0 || annotationItem) && (
        <div className={rowClassName} role="group" aria-label="Node groups and annotations">
          {groups.length > 0 && (
            <ResetSelection disabled={!visibility.selectedGroups.size} onClick={() => scene.resetGroups()} />
          )}
          {groups.map(({ label, color, disabled, data: { groupIdx } }) => (
            <LegendEntry
              key={groupIdx}
              label={label}
              color={color}
              circle
              pressed={visibility.selectedGroups.has(groupIdx)}
              dimmed={disabled}
              onClick={() => scene.toggleGroup(groupIdx)}
            />
          ))}
          {annotationItem && (
            <LegendEntry
              {...annotationItem}
              pressed={visibility.annotationsVisible}
              dimmed={!visibility.annotationsVisible}
              onClick={() => scene.toggleAnnotations()}
            />
          )}
        </div>
      )}
    </div>
  );
}
