import { css } from '@emotion/css';
import type { Field as DataField, GrafanaTheme2, StandardEditorProps } from '@grafana/data';
import { CollapsableSection, Field, InlineSwitch, MultiSelect, RadioButtonGroup, useStyles2 } from '@grafana/ui';
import React, { useEffect, useState } from 'react';

import { setOptionImmutably } from '../../grafana_core/app/dashboard/components/PanelEditor/utils';
import { FieldNamePicker } from '../../grafana_core/ui/components/MatchersUI/FieldNamePicker';
import { MARKERS_LAYER_ID, type MarkersOptionalConfig } from '../../layers/data/markersDefaults';
import { NsSeparatorEditor } from './NsSeparatorEditor';
import type { getQueryFields } from '../getQueryFields';

type EditorSettings = {
  isLogic: boolean;
  isExtendedEdition: boolean;
  getQueryFields: typeof getQueryFields;
};

type Props = StandardEditorProps<unknown, EditorSettings, any, any>;
type IdentityKey = keyof MarkersOptionalConfig;

const identityKeys: IdentityKey[] = [
  'edgeId',
  'wrapEdges',
  'isNestEdges',
  'vertexA_NS',
  'vertexB_NS',
  'nsSeparator',
  'searchProps',
];

const legacyLayerKeys = ['edgeIdField', 'isNestEdges', 'isWrapEdges', 'searchProperties'];
const legacyConfigKeys = ['isNestEdges', 'vertexA_NS', 'vertexB_NS', 'nsSeparator'];

const getIdentityOption = (options: Record<string, any>, key: IdentityKey) => {
  const identity = options.optional;
  if (key === 'searchProps') {
    return identity?.searchProps ?? options.searchProperties;
  }
  if (key === 'wrapEdges') {
    return identity?.wrapEdges ?? options.isWrapEdges;
  }
  if (key === 'isNestEdges') {
    return identity?.isNestEdges ?? options.isNestEdges ?? options.config?.isNestEdges;
  }
  if (identity && Object.prototype.hasOwnProperty.call(identity, key)) {
    return identity[key];
  }
  if (key === 'edgeId' && options.edgeIdField !== undefined) {
    return options.edgeIdField;
  }
  return options.config?.[key];
};

export const OptIdentityEditor = ({ context, item }: Props) => {
  const styles = useStyles2(getStyles);
  const [sectionOpen, setSectionOpen] = useState(false);
  const [searchOptions, setSearchOptions] = useState<Array<{ label: string; value: string }>>([]);
  const layerOptions = (context.instanceState as any)?.options as Record<string, any> | undefined;
  const options = layerOptions ?? context.options ?? {};
  const settings = item.settings!;

  useEffect(() => {
    let cancelled = false;
    settings.getQueryFields(context).then((nextOptions) => {
      if (!cancelled) {
        setSearchOptions(nextOptions as Array<{ label: string; value: string }>);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [context, settings]);

  const updateOption = (key: IdentityKey, value: unknown) => {
    const update = context.instanceState?.onChange;
    if (!layerOptions || !update) {
      return;
    }

    const identity = Object.fromEntries(
      identityKeys.map((identityKey) => [identityKey, getIdentityOption(layerOptions, identityKey)])
    );
    const migratedOptions = {
      ...layerOptions,
      optional: identity,
    } as any;
    for (const legacyKey of legacyLayerKeys) {
      delete migratedOptions[legacyKey];
    }
    for (const legacyKey of legacyConfigKeys) {
      delete migratedOptions.config[legacyKey];
    }

    const nextOptions = setOptionImmutably(migratedOptions, `optional.${key}`, value) as any;
    update({
      ...nextOptions,
      config: {
        ...nextOptions.config,
        groups: [...(nextOptions.config?.groups ?? [])],
      },
    });
  };

  const bindings = (['A', 'B'] as const)
    .map((side) => {
      const key = `vertex${side}_NS` as const;
      const value = getIdentityOption(options, key);
      const fields: string[] = Array.isArray(value) ? value : value ? [value] : [];
      return { side, key, fields, label: `Vertex ${side}` };
    })
    .filter(({ side }) => settings.isLogic && (side === 'A' ? options.locField : options.parField));

  return (
    <div className={styles.subsection}>
      <CollapsableSection
        label="Optional identity"
        isOpen={sectionOpen}
        onToggle={() => setSectionOpen((open) => !open)}
        className={styles.sectionHeader}
        contentClassName={styles.content}
      >
        <div className={styles.body}>
          {!!options.parField && (
            <Field label="Edge ID" description="Distinguish links between the same nodes or identify a trace.">
              <FieldNamePicker
                context={context}
                value={getIdentityOption(options, 'edgeId') ?? ''}
                onChange={(value) => updateOption('edgeId', value)}
                item={{
                  settings: {
                    filter: (field: DataField) => field.type === 'string',
                    isClearable: true,
                    noFieldsMessage: 'No string fields found',
                  },
                  id: 'edge-id-field',
                  name: 'Edge ID',
                }}
              />
            </Field>
          )}

          {settings.isExtendedEdition && (
            <>
              <Field label="Reduce parallel edges to:">
                <RadioButtonGroup
                  value={getIdentityOption(options, 'wrapEdges') ?? 0}
                  options={[
                    { label: 'Min', value: 1 },
                    { label: 'Max', value: 2 },
                    { label: 'Both', value: 3 },
                    { label: 'No wrap', value: 0 },
                  ]}
                  onChange={(value) => updateOption('wrapEdges', value)}
                />
              </Field>
              <Field
                label="Nest edges"
                description="Hide a multihop fragment when a dedicated edge connects its A–B vertices"
              >
                <InlineSwitch
                  value={getIdentityOption(options, 'isNestEdges') ?? false}
                  onChange={() => updateOption('isNestEdges', !getIdentityOption(options, 'isNestEdges'))}
                />
              </Field>
            </>
          )}

          {bindings.length > 0 && (
            <div className={styles.namespaceHint}>
              <strong>Namespaces</strong>
              <div>Group nodes into subgraphs.</div>
              <details>
                <summary>How to nest namespaces</summary>
                <ul>
                  <li>Select fields from outermost to innermost;</li>
                  <li>Select a single field for A or B and choose a levels separator symbol.</li>
                </ul>
                <div>
                  If any A field contains an array, its values match nodes in path order. B is ignored for that row.
                </div>
              </details>
            </div>
          )}
          {bindings.map(({ key, fields, label }) => (
            <Field key={key} label={label}>
              <MultiSelect
                aria-label={`${label} namespace`}
                options={searchOptions}
                value={fields}
                onChange={(selected) =>
                  updateOption(
                    key,
                    selected.map((option) => option.value!)
                  )
                }
                placeholder="Select namespace fields"
                isClearable
              />
            </Field>
          ))}
          {bindings.some(({ fields }) => fields.length === 1) && (
            <Field label="Namespace separator">
              <NsSeparatorEditor
                value={getIdentityOption(options, 'nsSeparator')}
                onChange={(value) => updateOption('nsSeparator', value)}
                context={context}
                item={item as any}
              />
            </Field>
          )}

          {options.type === MARKERS_LAYER_ID && (
            <Field label="Search by">
              <MultiSelect
                options={searchOptions}
                value={
                  Array.isArray(getIdentityOption(options, 'searchProps'))
                    ? getIdentityOption(options, 'searchProps')
                    : []
                }
                onChange={(selected) =>
                  updateOption(
                    'searchProps',
                    selected.map((option) => option.value!)
                  )
                }
                placeholder="Node ID"
                isClearable
              />
            </Field>
          )}
        </div>
      </CollapsableSection>
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  namespaceHint: css({
    marginBottom: theme.spacing(1),
    fontSize: theme.typography.size.sm,
    '& > div, details': {
      color: theme.colors.text.secondary,
    },
    summary: { cursor: 'pointer' },
    'details > ul': { margin: theme.spacing(0.5, 0), paddingLeft: theme.spacing(2) },
    'details > div': {
      marginTop: theme.spacing(0.5),
    },
  }),
  subsection: css({
    border: `1px solid ${theme.colors.border.weak}`,
    borderRadius: theme.shape.radius.default,
    marginBottom: theme.spacing(1),
    padding: theme.spacing(1),
  }),
  sectionHeader: css({
    fontSize: theme.typography.bodySmall.fontSize,
    lineHeight: theme.typography.bodySmall.lineHeight,
    '& > button': {
      marginLeft: 'auto',
      marginRight: 0,
      order: 2,
    },
    '& > div': {
      fontSize: 'inherit',
      fontWeight: theme.typography.fontWeightMedium,
      order: 1,
    },
  }),
  content: css({
    minWidth: 0,
    padding: theme.spacing(1, 0, 0),
  }),
  body: css({ minWidth: 0 }),
});
