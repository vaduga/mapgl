import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { toDataFrame, FieldType } from '@grafana/data';
import { OptIdentityEditor } from './OptIdentityEditor';

jest.mock('@grafana/ui', () => ({
  useStyles2: () => ({}),
  CollapsableSection: ({ children }) => <div>{children}</div>,
  Field: ({ label, description, children }) => (
    <div>
      <span>{label}</span>
      <span>{description}</span>
      {children}
    </div>
  ),
  MultiSelect: ({ 'aria-label': label, options, onChange }) => (
    <button data-fields={options.map((option) => option.value).join(',')} onClick={() => onChange(options)}>
      {label}
    </button>
  ),
  RadioButtonGroup: () => null,
  InlineSwitch: () => null,
}));
jest.mock('./NsSeparatorEditor', () => ({ NsSeparatorEditor: () => null }));
jest.mock('../../grafana_core/ui/components/MatchersUI/FieldNamePicker', () => ({
  FieldNamePicker: ({ item, context, onChange }) => (
    <button
      onClick={() => onChange('pathNs')}
      data-fields={context.data[0].fields
        .filter(item.settings.filter)
        .map((field) => field.name)
        .join(',')}
    >
      {item.name}
    </button>
  ),
}));

it.each([[['shop', 'data']], ['["shop","data"]']])(
  'keeps B visible for both scalar and array namespace fields (%j)',
  async (value) => {
    const frame = toDataFrame({
      fields: [
        { name: 'sourceNs', type: FieldType.string, values: ['shop'] },
        { name: 'pathNs', type: Array.isArray(value) ? FieldType.other : FieldType.string, values: [value] },
      ],
    });
    const onChange = jest.fn();
    const options = {
      type: 'markers',
      locField: 'node',
      parField: 'target',
      config: {},
      optional: { vertexA_NS: 'sourceNs', vertexB_NS: 'targetNs' },
    };
    const props = (options: any) =>
      ({
        context: { data: [frame], options, instanceState: { options, onChange } },
        item: {
          settings: {
            isLogic: true,
            isExtendedEdition: false,
            getQueryFields: async () => frame.fields.map((field) => ({ value: field.name })),
          },
        },
      }) as any;
    const view = render(<OptIdentityEditor {...props(options)} />);
    expect(screen.getByRole('button', { name: 'Vertex B namespace' })).toBeInTheDocument();
    expect(screen.getByText('Namespace separator')).toBeInTheDocument();
    expect(screen.getByText('Group nodes into subgraphs.')).toBeVisible();
    const help = screen.getByText(/How to nest namespaces/);
    expect(help.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(help);
    expect(screen.getByText(/outermost to innermost/)).toBeVisible();
    expect(screen.getByText(/single field for A or B and choose a levels separator symbol/)).toBeVisible();
    expect(screen.getByText(/B is ignored for that row/)).toBeVisible();
    const selector = screen.getByRole('button', { name: 'Vertex A namespace' });
    await waitFor(() => expect(selector).toHaveAttribute('data-fields', 'sourceNs,pathNs'));
    fireEvent.click(selector);
    expect(onChange.mock.calls[0][0].optional).toMatchObject({
      vertexA_NS: ['sourceNs', 'pathNs'],
      vertexB_NS: 'targetNs',
    });
    view.rerender(<OptIdentityEditor {...props(onChange.mock.calls[0][0])} />);
    expect(screen.getByRole('button', { name: 'Vertex B namespace' })).toBeInTheDocument();
    expect(screen.getByText('Namespace separator')).toBeInTheDocument();
    view.rerender(
      <OptIdentityEditor
        {...props({ ...options, optional: { vertexA_NS: ['sourceNs', 'pathNs'], vertexB_NS: ['sourceNs', 'pathNs'] } })}
      />
    );
    expect(screen.queryByText('Namespace separator')).not.toBeInTheDocument();
    view.rerender(<OptIdentityEditor {...props({ ...options, locField: undefined })} />);
    expect(screen.getByRole('button', { name: 'Vertex B namespace' })).toBeInTheDocument();
    view.rerender(<OptIdentityEditor {...props({ ...options, parField: undefined })} />);
    expect(screen.queryByRole('button', { name: 'Vertex B namespace' })).not.toBeInTheDocument();
    view.rerender(<OptIdentityEditor {...props({ ...options, locField: undefined, parField: undefined })} />);
    expect(screen.queryByText('Namespaces')).not.toBeInTheDocument();
    view.rerender(<OptIdentityEditor {...props(options)} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Vertex B namespace' })).toBeInTheDocument());
  }
);
