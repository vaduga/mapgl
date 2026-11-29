import type { BiColProps } from '../types/index';
import { colTypes } from '../types/index';
import { type LayerInfo, type LayerTreeInfo, type VisLayerEntry, VisLayer } from './visLayer';

export type TagLegendGroup = number | undefined | 'shared';
export type TagAxes = ReadonlyMap<number, ReadonlySet<string>>;

export function getTagAxes(tags: NonNullable<BiColProps['tags']>): readonly (readonly string[])[] {
  return typeof tags[0] === 'string' ? [tags as readonly string[]] : tags as readonly (readonly string[])[];
}

// The scene replaces the feature array when it commits new tags or group assignments.
const tagClassifications = new WeakMap<readonly BiColProps[], ReturnType<typeof classifyTags>>();

function getTagClassification(features: readonly BiColProps[]) {
  let classification = tagClassifications.get(features);
  if (!classification) {
    classification = classifyTags(features);
    tagClassifications.set(features, classification);
  }
  return classification;
}

function classifyTags(features: readonly BiColProps[]) {
  const groups = new Map<number | undefined, Map<number, Set<string>>>();
  for (const feature of features) {
    if (!feature.tags?.length) continue;
    const group = feature.style?.group?.groupIdx;
    const axes = groups.get(group) ?? new Map<number, Set<string>>();
    getTagAxes(feature.tags).forEach((tags, axis) => {
      if (!tags.length) return;
      const values = axes.get(axis) ?? new Set<string>();
      for (const tag of tags) values.add(tag);
      axes.set(axis, values);
    });
    groups.set(group, axes);
  }

  const seen = new Map<number, Set<string>>();
  const shared = new Map<number, Set<string>>();
  for (const axes of groups.values()) {
    for (const [axis, tags] of axes) {
      const previous = seen.get(axis) ?? new Set<string>();
      const common = shared.get(axis) ?? new Set<string>();
      for (const tag of tags) {
        if (previous.has(tag)) common.add(tag);
        previous.add(tag);
      }
      seen.set(axis, previous);
      shared.set(axis, common);
    }
  }
  return { groups, shared };
}

export class VisLayers {
  visLayers: VisLayer[] = [];
  activeGroups: Uint8Array = new Uint8Array();
  selectedGroups: ReadonlySet<number> = new Set();
  selectedTags: ReadonlyMap<TagLegendGroup, TagAxes> = new Map();
  annotationsVisible = true;

  snapshot(): VisLayers {
    const copy = new VisLayers();
    const clone = (layer: VisLayer): VisLayer =>
      new VisLayer(
        layer.index,
        layer.parentIndex,
        layer.label,
        layer.name,
        layer.group,
        layer.fold,
        layer.visible,
        layer.indeterminate,
        layer.children.map(clone),
        layer.combine
      );
    copy.visLayers = this.visLayers.map(clone);
    copy.activeGroups = this.activeGroups.slice();
    copy.selectedGroups = new Set(this.selectedGroups);
    copy.selectedTags = new Map(this.selectedTags);
    copy.annotationsVisible = this.annotationsVisible;
    return copy;
  }

  addLayer(
    label: string,
    name: string,
    group: string,
    fold: boolean,
    visible: boolean,
    indeterminate: boolean,
    parentIndex: number | null,
    combine: boolean | null
  ): number {
    const flat: VisLayerEntry[] = [];
    flattenLayers(this.visLayers, [], flat);

    const index = flat.length;
    const newLayer = new VisLayer(index, parentIndex, label, name, group, fold, visible, indeterminate, [], combine);

    if (parentIndex !== null && parentIndex !== undefined) {
      const parent = findLayerMutByIndex(this.visLayers, parentIndex);
      parent ? parent.children.push(newLayer) : this.visLayers.push(newLayer);
    } else {
      this.visLayers.push(newLayer);
    }

    const flatAfter: VisLayerEntry[] = [];
    flattenLayers(this.visLayers, [], flatAfter);
    return flatAfter.length - 1;
  }

  setGroupVisibility(): void {
    for (const layer of this.visLayers) {
      syncGroupVisibility(layer);
    }
  }

  setChildVisibility(): void {
    for (const layer of this.visLayers) {
      syncChildVisibility(layer, false);
    }
  }

  /** Carry selections into a rebuilt tree without retaining removed layers or positional indexes. */
  preserveSelections(previous: VisLayers): void {
    const oldEntries: VisLayerEntry[] = [];
    const newEntries: VisLayerEntry[] = [];
    flattenLayers(previous.visLayers, [], oldEntries);
    flattenLayers(this.visLayers, [], newEntries);
    const key = (layer: VisLayer) => JSON.stringify([layer.group, layer.name]);
    const oldLayers = new Map(oldEntries.map(({ layer }) => [key(layer), layer]));
    for (const { layer } of newEntries) {
      const oldLayer = oldLayers.get(key(layer));
      if (oldLayer) {
        layer.visible = oldLayer.visible;
        layer.fold = oldLayer.fold;
      }
    }
    this.selectedGroups = new Set(
      [...previous.selectedGroups].filter((id) => id < this.activeGroups.length)
    );
    this.selectedTags = previous.selectedTags;
    this.annotationsVisible = previous.annotationsVisible;
    this.refreshGroups();
    // Masks depend on the new ancestry, including newly added children of hidden groups.
    this.setChildVisibility();
  }

  hasGraph(): boolean {
    const markers = this.visLayers.find((l) => l.group === colTypes.Markers);
    return !!markers?.children.some((c) => c.visible && !c.indeterminate);
  }

  setFold(targetIndex: number | null, flag: boolean): void {
    if (targetIndex === null) {
      return;
    }
    const layer = findLayerMutByIndex(this.visLayers, targetIndex);
    if (layer) {
      layer.fold = flag;
    }
  }

  setVisible(targetIndex: number | null, name: string | null, group: string | null, flag: boolean): void {
    recurseAndSet(this.visLayers, targetIndex, name, group, flag, true);
  }

  getVisState(targetIndex: number | null, name: string | null, group: string | null): [boolean, boolean] {
    for (const layer of this.visLayers) {
      const state = tryGetVisState(layer, targetIndex, name, group);
      if (state) {
        return state;
      }
    }
    return [false, false];
  }

  getLayerTree(): LayerTreeInfo[] {
    return this.visLayers.map(toLayerTreeInfo);
  }

  setActiveGroups(groups: Uint8Array): void {
    this.activeGroups = new Uint8Array(groups);
    if (this.selectedGroups.size) {this.refreshGroups();}
  }

  toggleGroup(id: number): void {
    const next = new Set(this.selectedGroups);
    if (next.has(id)) {next.delete(id);}
    else {next.add(id);}
    this.selectedGroups = next;
    this.refreshGroups();
  }

  resetGroups(): void {
    this.selectedGroups = new Set();
    this.refreshGroups();
  }

  setAnnotationsVisible(visible: boolean): void {
    this.annotationsVisible = visible;
  }

  private refreshGroups(): void {
    if (!this.selectedGroups.size) {
      this.activeGroups = new Uint8Array(this.activeGroups.length).fill(1);
      return;
    }
    this.activeGroups = this.activeGroups.map((_value, index) => (this.selectedGroups.has(index) ? 1 : 0));
  }

  passesGroup(group: number | undefined): boolean {
    if (!this.selectedGroups.size) {return group === undefined || this.activeGroups[group] !== 0;}
    return group !== undefined && this.selectedGroups.has(group);
  }

  getTagLegendRows(features: readonly BiColProps[], activeOnly = false): Map<TagLegendGroup, TagAxes> {
    const { groups, shared } = getTagClassification(features);
    const rows = new Map<TagLegendGroup, Map<number, Set<string>>>();
    const visibleShared = new Map<number, Set<string>>();
    for (const [group, axes] of groups) {
      if (activeOnly && !this.passesGroup(group)) continue;
      const exclusive = new Map<number, Set<string>>();
      for (const [axis, tags] of axes) {
        const common = visibleShared.get(axis) ?? new Set<string>();
        const unique = new Set<string>();
        for (const tag of tags) {
          if (shared.get(axis)?.has(tag)) common.add(tag);
          else unique.add(tag);
        }
        if (common.size) visibleShared.set(axis, common);
        if (unique.size) exclusive.set(axis, unique);
      }
      if (exclusive.size) rows.set(group, exclusive);
    }
    if (visibleShared.size) rows.set('shared', visibleShared);
    return rows;
  }

  getActiveGroups(): Uint8Array {
    return this.activeGroups;
  }

  getCategories(): [Uint8Array, string[]] {
    return [this.getActiveGroupIndexes(), this.getVisibleNamespaces()];
  }

  getActiveGroupIndexes(): Uint8Array {
    const result: number[] = [];
    const groups = this.activeGroups;
    for (let i = 0; i < groups.length; i++) {
      if (groups[i] === 1) {
        result.push(i);
      }
    }
    return new Uint8Array(result);
  }

  getVisibleGraphNamespaces(): string[] {
    const out = new Set<string>();
    for (const layer of this.visLayers) {if (layer.group === 'graph') {collectVisibleNames(layer, out);}}
    return [...out];
  }

  getVisibleNamespaces(): string[] {
    const out: Set<string> = new Set();
    for (const layer of this.visLayers) {
      if (layer.group === 'graph' || layer.group === colTypes.Markers) {
        collectVisibleNames(layer, out);
      }
    }
    return Array.from(out);
  }
}

function flattenLayers(layers: VisLayer[], prefix: number[], out: VisLayerEntry[]) {
  for (const layer of layers) {
    const path = [...prefix, layer.index];
    out.push({ layer, path });
    flattenLayers(layer.children, path, out);
  }
}

function toLayerInfo(layer: VisLayer): LayerInfo {
  return {
    index: layer.index,
    parentIndex: layer.parentIndex,
    label: layer.label,
    name: layer.name,
    group: layer.group,
    fold: layer.fold,
    visible: layer.visible,
    indeterminate: layer.indeterminate,
    combine: layer.combine,
  };
}

function toLayerTreeInfo(layer: VisLayer): LayerTreeInfo {
  return {
    ...toLayerInfo(layer),
    children: layer.children.map(toLayerTreeInfo),
  };
}

function findLayerMutByIndex(layers: VisLayer[], idx: number): VisLayer | undefined {
  for (const layer of layers) {
    if (layer.index === idx) {
      return layer;
    }
    const found = findLayerMutByIndex(layer.children, idx);
    if (found) {
      return found;
    }
  }
  return;
}

function tryGetVisState(
  layer: VisLayer,
  idx: number | null,
  name: string | null,
  group: string | null
): [boolean, boolean] | null {
  if (idx !== null && layer.index === idx) {
    return [layer.visible, layer.indeterminate];
  }

  for (const child of layer.children) {
    const state = tryGetVisState(child, idx, name, child.group);
    if (state) {
      return state;
    }
  }

  if (idx === null && name) {
    if (layer.name === name && (group ? layer.group === group : true)) {
      return [layer.visible, layer.indeterminate];
    }
  }

  return null;
}

function collectVisibleNames(layer: VisLayer, out: Set<string>) {
  if (layer.visible && !layer.indeterminate) {
    out.add(layer.name);
  }
  for (const c of layer.children) {
    collectVisibleNames(c, out);
  }
}

function syncGroupVisibility(layer: VisLayer): void {
  for (const child of layer.children) {
    syncGroupVisibility(child);
  }

  if (!layer.children.length) {
    return;
  }

  const allVisible = layer.children.every((child) => child.visible && !child.indeterminate);
  const allHidden = layer.children.every((child) => !child.visible && !child.indeterminate);
  if (allVisible) {
    layer.visible = true;
    layer.indeterminate = false;
  } else if (allHidden) {
    layer.visible = false;
    layer.indeterminate = false;
  } else {
    layer.visible = true;
    layer.indeterminate = true;
  }
}

function syncChildVisibility(layer: VisLayer, maskedByAncestor: boolean): void {
  const currentMasked = maskedByAncestor || !layer.visible || layer.indeterminate;
  for (const child of layer.children) {
    child.indeterminate = false;
    if (currentMasked && child.visible) {
      child.indeterminate = true;
    }

    const childMasked = currentMasked || !child.visible || child.indeterminate;
    syncChildVisibility(child, childMasked);
  }
}

function updateDescendants(layer: VisLayer, flag: boolean, parentVisible: boolean) {
  for (const child of layer.children) {
    if (flag) {
      if (parentVisible) {
        if (child.indeterminate && child.visible) {
          child.indeterminate = false;
        }
      } else if (child.visible) {
        child.indeterminate = true;
      }
    } else {
      if (child.visible) {
        child.indeterminate = true;
      }
    }

    updateDescendants(child, flag, child.visible && !child.indeterminate);
  }
}

function recurseAndSet(
  layers: VisLayer[],
  idx: number | null,
  name: string | null,
  group: string | null,
  flag: boolean,
  ancestorsVisible: boolean
): boolean {
  for (const layer of layers) {
    const matched =
      idx !== null ? layer.index === idx : name && group ? layer.name === name && layer.group === group : false;

    if (matched) {
      layer.indeterminate = ancestorsVisible ? false : flag;
      layer.visible = flag;

      updateDescendants(layer, flag, ancestorsVisible && layer.visible && !layer.indeterminate);
      return true;
    }

    const nextAncestorsVisible = ancestorsVisible && layer.visible && !layer.indeterminate;
    if (recurseAndSet(layer.children, idx, name, group, flag, nextAncestorsVisible)) {
      return true;
    }
  }
  return false;
}
