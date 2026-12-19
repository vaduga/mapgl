import type { ValueColumn } from './sources';

/** Datasources may supply namespace paths as native arrays or JSON string cells. */
function parseNamespaceValue(value: unknown): unknown {
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

export class NamespaceParts {
  constructor(readonly parts: string[]) {}
}

export const invalidNamespace = Symbol('invalid namespace');

function compose(values: unknown[]) {
  const parts: string[] = [];
  for (const [index, value] of values.entries()) {
    if (value == null || (typeof value === 'string' && !value.trim())) {
      continue;
    }
    if (parts.length !== index || !['string', 'number', 'bigint'].includes(typeof value)) {
      return invalidNamespace;
    }
    parts.push(String(value).trim());
  }
  return parts.length ? new NamespaceParts(parts) : undefined;
}

/** Column order is depth. Array cells vary by route node, skipping coordinate waypoints. */
export function namespaceColumn(columns: ValueColumn[], allowPath: boolean): ValueColumn {
  return {
    key: columns.map((column) => column.key).join(', '),
    length: columns[0].length,
    get(row) {
      const values = columns.map((column) => parseNamespaceValue(column.get(row)));
      const arrays = values.filter(Array.isArray);
      if (arrays.length && !allowPath) {
        return invalidNamespace;
      }
      if (values.length === 1) {
        return values[0];
      }
      if (!arrays.length) {
        return compose(values);
      }
      if (arrays.some((array) => array.length !== arrays[0].length)) {
        return invalidNamespace;
      }
      return Array.from({ length: arrays[0].length }, (_, index) =>
        compose(values.map((value) => (Array.isArray(value) ? value[index] : value)))
      );
    },
  };
}
