import { css } from '@emotion/css';
import React from 'react';

import {
  type DataFrame,
  type Field,
  formattedValueToString,
  getFieldDisplayName,
  type GrafanaTheme2,
  type InterpolateFunction,
  type LinkModel,
  type ScopedVars,
  dateTime,
  arrayUtils,
} from '@grafana/data';
import { SortOrder, TooltipDisplayMode } from '@grafana/schema';
import { TextLink, useStyles2 } from '@grafana/ui';
import { TooltipPropertyTable } from '@vaduga/mapgl-core/components/Tooltips/GraphTooltip';
import { getFieldDisplayLinksCompat } from '../Compat/getFieldDisplayLinksCompat';

export interface Props {
  data?: DataFrame; // source data
  rowIndex?: number | null; // the hover row
  columnIndex?: number | null; // the hover column
  header?: string;
  padding?: number;
  displayProps: string[];
  baseProps: string[];
  extraFields: Field[];
  all_annots: [];
  time: number;
  sortOrder?: SortOrder;
  mode?: TooltipDisplayMode | null;
  scopedVars?: ScopedVars;
  replaceVariables?: InterpolateFunction;
}

export interface DisplayValue {
  name: string;
  value: unknown;
  valueString: string;
  highlight: boolean;
}

function sortAnnotations(annotations: any[]) {
  return annotations.sort((a, b) => {
    const stateOrder = { Alerting: 1, Pending: 2, Normal: 3 };
    const stateA = a.newState?.startsWith('Alerting')
      ? 'Alerting'
      : a.newState?.startsWith('Pending')
        ? 'Pending'
        : 'Normal';
    const stateB = b.newState?.startsWith('Alerting')
      ? 'Alerting'
      : b.newState?.startsWith('Pending')
        ? 'Pending'
        : 'Normal';
    return stateOrder[stateA] - stateOrder[stateB];
  });
}

export function getDisplayValuesAndLinks(
  data: DataFrame,
  displayProps,
  baseProps,
  extraFields,
  all_annots,
  time,
  rowIndex: number,
  columnIndex?: number | null,
  sortOrder?: SortOrder,
  mode?: TooltipDisplayMode | null,
  scopedVars?: ScopedVars,
  replaceVariables?: InterpolateFunction
) {
  const fields = data.fields.concat(extraFields);
  const hoveredField = columnIndex != null ? fields[columnIndex] : null;

  const visibleFields = fields.filter((f) => !Boolean(f.config.custom?.hideFrom?.tooltip));
  const traceIDField = visibleFields.find((field) => field.name === 'traceID') || fields[0];
  const orderedVisibleFields: Field[] = [];

  // Only include traceID if it's visible and put it in front.
  if (visibleFields.filter((field) => traceIDField === field).length > 0) {
    orderedVisibleFields.push(traceIDField);
  }

  orderedVisibleFields.push(...visibleFields.filter((field) => traceIDField !== field));

  if (orderedVisibleFields.length === 0) {
    return null;
  }

  const displayValues: DisplayValue[] = [];
  const links: Array<LinkModel<Field>> = [];
  const linkLookup = new Set<string>();

  const annotations = sortAnnotations([...(all_annots ?? [])].filter(Boolean)).map(
    ({ data, alertName, instance, newState, timeEnd }) => {
      const time = timeEnd ? dateTime(timeEnd).format('MM-DD HH:mm:ss') : undefined;
      return `alertname: ${alertName}, newState: ${newState}, timeEnd: ${time}, instance: ${instance}, ${JSON.stringify(data?.values)}`;
    }
  );

  for (const field of orderedVisibleFields) {
    //if (mode === TooltipDisplayMode.Single && field !== hoveredField) {
    //continue;
    //}

    const isGeoJsonField = field.config.description === 'GeoJson';
    const value = field.values[baseProps.includes(field.name) || isGeoJsonField ? 0 : rowIndex];

    const fieldDisplay = field.display ? field.display(value) : { text: `${value}`, numeric: +value };

    getFieldDisplayLinksCompat(
      field,
      rowIndex,
      scopedVars && replaceVariables ? { frame: data, scopedVars, replaceVariables } : undefined
    ).forEach((link) => {
      const key = `${link.title}/${link.href}`;
      if (!linkLookup.has(key) && mode === TooltipDisplayMode.Single && field === hoveredField) {
        /// me ->> && mode === TooltipDisplayMode.Single && field === hoveredField
        links.push(link);
        linkLookup.add(key);
      }
    });

    if (
      field.name !== 'all_annots' &&
      (displayProps.length === baseProps.length || displayProps.includes(field.name))
    ) {
      displayValues.push({
        name: getFieldDisplayName(field, data),
        value,
        valueString: formattedValueToString(fieldDisplay),
        highlight: field === hoveredField,
      });
    }

    if (field.name === 'all_annots') {
      field.values.forEach((value) => {
        annotations.push(field.display ? formattedValueToString(field.display(value)) : String(value));
      });
    }
  }

  if (sortOrder && sortOrder !== SortOrder.None) {
    displayValues.sort((a, b) => arrayUtils.sortValues(sortOrder)(a.value, b.value));
  }

  return { displayValues, links, annotations };
}

export function AnnotationList({ annotations }: { annotations: readonly string[] }) {
  if (!annotations.length) {
    return null;
  }
  return (
    <ul
      style={{ listStyle: 'disc outside', paddingInlineStart: '1.4em', margin: '0.25em 0 0', overflowWrap: 'anywhere' }}
      className={css`
        li + li {
          margin-top: 0.25em;
        }
      `}
    >
      {annotations.map((text, index) => (
        <li key={index}>{text}</li>
      ))}
    </ul>
  );
}

export const DataHoverView = ({
  data,
  rowIndex,
  displayProps,
  baseProps,
  extraFields,
  all_annots,
  time,
  columnIndex,
  sortOrder,
  mode,
  scopedVars,
  replaceVariables,
  header,
  padding = 0,
}: Props) => {
  const styles = useStyles2(getStyles, padding);

  if (!data || rowIndex == null) {
    return null;
  }

  const dispValuesAndLinks = getDisplayValuesAndLinks(
    data,
    displayProps,
    baseProps,
    extraFields,
    all_annots,
    time,
    rowIndex,
    columnIndex,
    sortOrder,
    mode,
    scopedVars,
    replaceVariables
  );

  if (dispValuesAndLinks == null) {
    return null;
  }

  const { displayValues, links } = dispValuesAndLinks;

  return (
    <div className={styles.wrapper}>
      {header && (
        <div className={styles.header}>
          <span className={styles.title}>{header}</span>
        </div>
      )}
      <TooltipPropertyTable
        renderLink={(link) => (
          <TextLink
            href={link.href}
            external={link.target === '_blank'}
            weight="medium"
            inline={false}
            onClick={link.onClick}
          >
            {link.label}
          </TextLink>
        )}
        properties={displayValues.map((value, index) => ({
          key: `${index}/${value.name}`,
          label: value.name,
          text: value.valueString,
          highlight: value.highlight,
        }))}
        links={links.map((link, index) => ({
          key: String(index),
          label: link.title,
          href: link.href,
          target: link.target,
          onClick: link.onClick,
        }))}
      />
      <AnnotationList annotations={dispValuesAndLinks.annotations} />
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2, padding = 0) => {
  return {
    wrapper: css({
      padding: theme.spacing(padding),
      background: theme.components.tooltip.background,
      borderRadius: theme.shape.radius.default,
    }),
    header: css({
      background: theme.colors.background.secondary,
      alignItems: 'center',
      alignContent: 'center',
      display: 'flex',
      paddingBottom: theme.spacing(1),
    }),
    title: css({
      fontWeight: theme.typography.fontWeightMedium,
      overflow: 'hidden',
      display: 'inline-block',
      whiteSpace: 'nowrap',
      textOverflow: 'ellipsis',
      flexGrow: 1,
    }),
    infoWrap: css({
      padding: theme.spacing(1),
      background: 'transparent',
      border: 'none',
      th: {
        fontWeight: theme.typography.fontWeightMedium,
        padding: theme.spacing(0.25, 2, 0.25, 0),
      },

      tr: {
        borderBottom: `${theme.spacing(0.125)} solid ${theme.colors.border.weak}`,
        '&:last-child': {
          borderBottom: 'none',
        },
      },
    }),
    link: css({
      color: theme.colors.text.link,
    }),
  };
};
