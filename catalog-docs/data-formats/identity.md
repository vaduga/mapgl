---
title: "Identity and namespaces"
description: "Look up how Mapgl identifies, deduplicates, and groups nodes in namespaces."
sidebar_position: 1
---

## Node identity

Mapgl identifies a node by its **namespace and node ID** across all frames and layers. For example, `router` in `Europe.Berlin` and `router` in `Europe.Paris` are distinct nodes. Two rows for `router` in `Europe.Berlin` describe one node. The first row supplies its properties, and later rows can add links.

## Namespace values

Under **Namespaces**, field order sets the nesting levels. An array in a query cell varies a level along the path.

| Selected fields | Query values | Namespace levels |
| --- | --- | --- |
| No selection or missing field | No value | `external` |
| `Namespace` with the default separator | `Europe.Berlin` | `Europe` → `Berlin` |
| `Region`, `City` | `Europe`, `Berlin.West` | `Europe` → `Berlin.West` (the dot is literal) |
| `Region`, `City` | `Europe`, `null` | `Europe` |

Only trailing levels can be empty. For example, a row with a city but no region leaves a gap and is invalid.

## Assign namespaces along a path

For the route `router → relay → server`, set **Vertex A** to `router` and **Vertex B** to `["router","relay","server"]`. The examples below assume the relay and server also have node records in the indicated namespaces.

Under **Namespaces**, select `Region` and `City` for **Vertex A**, and `Region` and `TargetCity` for **Vertex B**. Only the query values change between examples.

- **Scalar values.** The source and intermediate nodes use A. The final target uses B.
- **An array in any A field.** A supplies every node's namespace, including the target. Mapgl repeats scalar values at every node and ignores B for that row. B fields accept only scalar values.

| Query field | Same city until the final hop | Different city at each hop |
| --- | --- | --- |
| `Region` | `Europe` | `Europe` |
| `City` | `Berlin` | `["Berlin","Paris","London"]` |
| `TargetCity` | `London` | `Rome` (ignored) |

| Path node | Same city until the final hop | Different city at each hop |
| --- | --- | --- |
| `router` | `Europe.Berlin` | `Europe.Berlin` |
| `relay` | `Europe.Berlin` | `Europe.Paris` |
| `server` | `Europe.London` | `Europe.London` |

If the region also changes, supply arrays for both fields. With `Region = ["Europe","Europe","Asia"]` and `City = ["Berlin","Paris","Tokyo"]`, the server belongs to `Asia.Tokyo`. You can also select a single A field containing `["Europe.Berlin","Europe.Paris","Asia.Tokyo"]` for the same result.

### Namespace array requirements

Use native arrays or JSON array strings. Each array must have one entry per node in the full path, including both endpoints. The example above needs three entries. Coordinate waypoints consume no entries. A node-only row can use a one-item array.

Each position must resolve to a non-empty namespace. The final target must exist in its resolved namespace.
