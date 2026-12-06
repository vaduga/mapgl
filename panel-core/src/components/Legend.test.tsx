import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { markNodeGroupHasNodes } from '../graph/main';
import { GraphScene } from '../runtime/GraphScene';
import { Legend } from './Legend';

it('selects node groups and tags independently and toggles annotations without changing group selection', () => {
  const scene = new GraphScene();
  const groups = [
    { label: 'A', color: 'red', groupIdx: 0 },
    { label: 'B', color: 'blue', groupIdx: 1 },
  ];
  markNodeGroupHasNodes(scene.render.graph, 0);
  markNodeGroupHasNodes(scene.render.graph, 1);
  scene.setActiveGroups(new Uint8Array([1, 1]));
  scene.update({
    groups,
    features: [{ style: { group: groups[0] }, tags: ['first', 'second'] }] as unknown as typeof scene.render.features,
  });

  scene.setReadiness(true);

  render(
    <Legend scene={scene} showNodeGroups annotationItem={{ label: 'Annotations' }} edgeItems={[{ label: '5' }]} />
  );
  const button = (name: string) => screen.getByRole('button', { name });

  expect(screen.getByRole('group', { name: 'Edge thresholds' })).toHaveTextContent('5');
  expect(screen.queryByRole('button', { name: '5' })).toBeNull();
  const nodeLegend = screen.getByRole('group', { name: 'Node groups and annotations' });
  const resetGroups = within(nodeLegend).getByRole('button', { name: 'Reset selection' });
  expect(resetGroups).toBeDisabled();
  fireEvent.click(button('A'));
  expect(resetGroups).toBeEnabled();
  expect(button('A')).toHaveAttribute('aria-pressed', 'true');
  expect(button('B')).toHaveStyle({ opacity: '0.45' });
  expect([...scene.visibility.getActiveGroups()]).toEqual([1, 0]);

  fireEvent.click(button('first'));
  expect(button('first')).toHaveAttribute('aria-pressed', 'true');
  expect(button('second')).toHaveStyle({ opacity: '0.45' });
  fireEvent.click(within(screen.getByRole('group', { name: 'A tags' })).getByRole('button', { name: 'Reset selection' }));
  expect(button('first')).toHaveAttribute('aria-pressed', 'false');
  expect(button('second')).not.toHaveStyle({ opacity: '0.45' });

  fireEvent.click(button('Annotations'));
  expect(button('Annotations')).toHaveAttribute('aria-pressed', 'false');
  expect([...scene.visibility.getActiveGroups()]).toEqual([1, 0]);
  fireEvent.click(button('first'));
  fireEvent.click(button('B'));
  fireEvent.click(resetGroups);
  expect(resetGroups).toBeDisabled();
  expect(button('Annotations')).toHaveAttribute('aria-pressed', 'false');
  expect(button('first')).toHaveAttribute('aria-pressed', 'true');
  expect(button('A')).toHaveAttribute('aria-pressed', 'false');
  expect(button('B')).toHaveAttribute('aria-pressed', 'false');
  expect(button('B')).not.toHaveStyle({ opacity: '0.45' });
  expect([...scene.visibility.getActiveGroups()]).toEqual([1, 1]);
});
