---
title: "Identity and namespaces"
description: "Look up how Mapgl identifies, deduplicates, and groups nodes in namespaces."
sidebar_position: 1
---

## Deduplication rules

- Duplicate node IDs do not create additional nodes.
- Node properties come from the first record that introduced the node.
- Duplicate node rows may still contribute link data.
- Repeated links with the same edge key are coalesced.
- Link display properties, metrics, labels, widths, and colors come from the first record that created that edge key.
- Later rows with an explicit Edge ID can extend the route when they form a continuous path. For an inferred edge key, Mapgl keeps the first row's route and link properties.
- Empty **Edge ID** values fall back to the default `source-target` edge key.

## Namespace rules

In graph mode, choose fields under **Optional identity**. The order of the selected fields determines the levels of the hierarchy. An array **inside a query cell** determines how a value changes along a path.

- **Vertex A namespace** sets the namespace for the source and intermediate nodes. If any selected A field contains an array, A assigns namespaces to the entire path, including the final target.
- **Vertex B namespace** takes scalar values and sets the namespace for the final target. Mapgl ignores this selector on rows where A supplies an array.
- An unset or unresolved field selection defaults to `external` for that side. Geo mode always uses `external` and ignores both selectors.

For panel JSON, refer to [saved layer field mappings](../options/nodes-and-links.md#saved-layer-field-mappings).

## Build a namespace from fields

In the Server Racks dashboard, a link connects two racks at the same location. The query row provides three fields.

| RemoteLocation | VertexANamespace | VertexBNamespace |
| --- | --- | --- |
| `abc1_srv1` | `1-5` | `1-1` |

Select the location first in both controls.

| Control | Selected fields in order | Result |
| --- | --- | --- |
| **Vertex A namespace** | `RemoteLocation`, `VertexANamespace` | `abc1_srv1.1-5` |
| **Vertex B namespace** | `RemoteLocation`, `VertexBNamespace` | `abc1_srv1.1-1` |

With multiple fields, each value is one literal level. A dot inside a rack name stays part of that name. A blank rack places the node directly under `abc1_srv1`. Only trailing levels can be blank. A missing location followed by a populated rack is invalid.

If your query already returns `abc1_srv1.1-5` in one field, select just that field. **Layers separator** defaults to `.` and splits the value into the same two levels. For `abc1_srv1,1-5`, choose `,` instead. The separator appears when either selector has exactly one field and applies only to single-field selections.

## Assign namespaces along a path

Suppose **Vertex A** is `router` and **Vertex B** is `["relay","server"]`. Mapgl adds the source to the beginning, so the full path is `router → relay → server`. The examples below assume the relay and server also have node records in the indicated namespaces.

Select `Region` followed by `City` for **Vertex A namespace**, and `Region` followed by `TargetCity` for **Vertex B namespace**. Keep those selections for both examples.

| Query field | Same city until the final hop | Different city at each hop |
| --- | --- | --- |
| `Region` | `Europe` | `Europe` |
| `City` | `Berlin` | `["Berlin","Paris","London"]` |
| `TargetCity` | `London` | `London` (ignored) |

| Path node | Same city until the final hop | Different city at each hop |
| --- | --- | --- |
| `router` | `Europe.Berlin` | `Europe.Berlin` |
| `relay` | `Europe.Berlin` | `Europe.Paris` |
| `server` | `Europe.London` | `Europe.London` |

In the first example, the relay inherits the source namespace. In the second, Mapgl repeats the scalar `Region` for all three nodes and reads the corresponding `City` entry for each one. The last entry supplies the server's city even if `TargetCity` contains a different value.

If the region also changes, supply arrays for both fields. With `Region = ["Europe","Europe","Asia"]` and `City = ["Berlin","Paris","Tokyo"]`, the server belongs to `Asia.Tokyo`. You can also select a single A field containing `["Europe.Berlin","Europe.Paris","Asia.Tokyo"]` for the same result.

### Check path data

- Use native arrays or JSON array strings. Each array needs one entry per node in the full path, including the source even when **Vertex B** omits it. Coordinate waypoints consume no entries. A node-only row can use a one-item array.
- Each node needs a non-empty namespace after combining the levels. Mapgl reports invalid lengths and gaps as graph-data issues.
- Mapgl checks namespaces across all frames and configured layers. If any namespace in the array is absent from all node records, Mapgl reports the fallback and uses the first namespace for the entire path.
- The final target must exist in its resolved namespace. Refer to [Vertex B path rules](links-and-routes.md#vertex-b-path-rules) for how Mapgl handles missing nodes.
