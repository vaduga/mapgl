import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ReactSelectSearch from './ReactSelectSearch';

jest.mock('@vaduga/mapgl-core/graph/main', () => ({
  getGraphNodes: () => ['node1', 'node2'].map((id, rowIndex) => ({ id, feature: { rowIndex, layerName: 'sites' } })),
  getNodeData: (node) => node,
}));
jest.mock('../../types/index', () => ({ colTypes: { Markers: 'markers' } }));

function search(searchProps?: string[]) {
  const onSelect = jest.fn();
  render(
    <ReactSelectSearch
      isMainLocSearch
      graph={{ id: 'site', subgraphsBreadthFirst: () => [] } as any}
      rootStore={{ pointStore: { getSelectedNode: { id: 'node1' } } }}
      options={{ dataLayers: [{ type: 'markers', name: 'sites', optional: { searchProps } }] }}
      data={{
        series: [
          {
            fields: [
              { name: 'location', values: ['node1', 'node2'] },
              { name: 'city', values: ['Paris', 'Paris'] },
              { name: 'rack', values: [0, null] },
            ],
          },
        ],
      }}
      onSelect={onSelect}
    />
  );
  return onSelect;
}

beforeAll(() => {
  Object.assign(globalThis, {
    IntersectionObserver: class {
      observe = jest.fn();
      unobserve = jest.fn();
      disconnect = jest.fn();
    },
  });
});

it.each([undefined, [] as string[]])('defaults to the location for %j', (fields) => {
  search(fields);
  expect(screen.getByRole('combobox')).toHaveValue('node1');
});

it('matches only configured fields', async () => {
  search(['city']);
  const input = screen.getByRole('combobox');
  expect(input).toHaveValue('Paris');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: 'node2' } });
  expect(await screen.findByText(/no options|no results/i)).toBeInTheDocument();
});

it('preserves distinct nodes with matching labels', () => {
  const onSelect = search(['city']);
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: 'Par' } });
  fireEvent.keyDown(input, { key: 'End' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ nodeId: 'node2', namespaceId: 'site' }));
});

it('includes the location once in the requested order', () => {
  search(['city', 'location']);
  expect(screen.getByRole('combobox')).toHaveValue('Paris node1');
});

it('keeps zero and skips empty results without falling back to location', () => {
  search(['rack']);
  expect(screen.getByRole('combobox')).toHaveValue('0');
  expect(screen.getByRole('combobox')).toHaveAttribute('placeholder', 'Search: 1');
});
