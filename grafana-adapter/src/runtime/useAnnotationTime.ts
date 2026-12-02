import { useEffect } from 'react';
import type { Graph } from '@vaduga/mapgl-core/graph/main';
import type { GraphScene } from '@vaduga/mapgl-core/runtime';
import { applyAnnotationTimeUpdate, type AnnotationTimeInput } from './annotationTime';

export function useAnnotationTime(
  scene: GraphScene,
  time: number,
  annotationTables: AnnotationTimeInput['annotationTables'],
  hasAnnots: boolean,
  onApplied?: () => void
): void {
  // Metric commits retain annotations. A new graph generation needs them reapplied.
  const generation = scene.version;
  useEffect(() => {
    if (!hasAnnots || !annotationTables?.length) {
      return;
    }
    const { graph, edgeIndex, annotations } = scene.render;
    const annotationBuffer = annotations.slice();
    const lifetime = new AbortController();
    // Annotation application belongs to the displayed graph, independent of subscription startup.
    void applyAnnotationTimeUpdate({
      time,
      annotationTables,
      annotationGraphs: [graph, ...graph.subgraphsBreadthFirst()] as Graph[],
      annotationBuffer,
      edgeIndex,
      signal: lifetime.signal,
      onAnnotationsApplied: () => {
        if (scene.update({ annotations: annotationBuffer }, generation)) {
          onApplied?.();
        }
      },
    }).catch((error) => console.error('Failed to apply Grafana annotations', error));
    return () => lifetime.abort();
  }, [scene, time, annotationTables, generation, hasAnnots, onApplied]);
}
