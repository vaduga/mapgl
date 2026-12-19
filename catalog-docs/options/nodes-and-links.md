---
title: "Nodes and links"
description: "Configure the Markers and links layer and map the fields that build your topology."
sidebar_position: 10
---

## Markers and links layer

This layer renders:

- nodes with colors from **Node Styles**, node groups, and Grafana thresholds
- optional donut-chart sections for multiple node metrics
- auto-layout routed links in graph mode
- direct Arc links with optional side A and side B metrics

### Data model

Mapgl builds nodes and links from the same input records. It does not require one table for nodes and a separate table for edges.

Mapgl works with any Grafana data source that returns the fields selected in the layer editor.

In practice, this usually means:

- query any data source supported by Grafana
- use Grafana transformations when needed
- produce a dataframe with node IDs, optional link targets, and optional coordinate fields
- include any additional fields you want to use as node or link properties, metrics, labels, tooltip fields, search fields, or node group match conditions

The processing flow is:

1. Mapgl reads the dataframe and collects nodes from **Vertex A**.
2. After nodes are known, Mapgl makes links from **Vertex B**.
3. Styling, labels, and tooltips are then applied from the properties carried by each record.

This is why a single row can both define a node and create a link from that node to another node.

When several **Markers and links** layers are configured, Mapgl composes them
in data-layer order into one graph. Each layer keeps its own **Data** matcher,
field mappings, styles, and LayerSwitcher entry. A link in one layer can target
a node supplied by another layer because link validation runs after nodes from
all configured graph layers are collected.

### Node and link identity

These fields define how Mapgl builds the topology:

- **Vertex A**: source node ID. IDs must be unique within a namespace.
- **Vertex B**: target node ID or path array. If set, Mapgl draws links.
- **Edge ID**: optional link identity. Use a unique value for every parallel link that should stay separate. Reuse a value only for consecutive rows that form one continuous route; fields from each row remain available on its displayed route portion.
- **Search by**: uses only the selected fields, or the node ID if none are selected.

Coordinates are not required for graph mode. They are only needed when you want Geo placement instead of auto-layout.

### Namespaces

In **Node Graph ortho**, open **Optional identity → Namespaces**. Use **Vertex A** to group source nodes and **Vertex B** to group targets.

Leave either selector empty to use `external` for that endpoint. Geo mode ignores these settings and puts all nodes in `external`.

- **One field per endpoint.** If the field already contains a namespace such as `site.rack`, use **Layers separator** to split it. Choose `.` (default), `,`, `-`, or a custom separator of one or two characters.
- **Multiple fields per endpoint.** Select fields from the outermost group to the innermost. Each field supplies one level. To reorder the levels, clear the selection and select the fields again.

You can mix the two approaches. **Layers separator** appears when either selector has exactly one field and applies only to single-field selections.

For example, the Server Racks dashboard connects two racks at one site. Both selectors start with the same site field.

| Under **Namespaces** | Fields in selection order | Values in one row | Result |
| --- | --- | --- | --- |
| **Vertex A** | `RemoteLocation`, `VertexANamespace` | `abc1_srv1`, `1-5` | `abc1_srv1.1-5` |
| **Vertex B** | `RemoteLocation`, `VertexBNamespace` | `abc1_srv1`, `1-1` | `abc1_srv1.1-1` |

For paths that cross groups, a **Vertex A** namespace field can contain [one value per path node](../data-formats/identity.md#assign-namespaces-along-a-path). This overrides the **Vertex B** namespace for that row.

### Links and paths

Map **Vertex B** to the target ID for direct links or to the full path for routed links. For example, with **Vertex A** set to `A`, use `["A", "B", "C"]` to reach `C` through `B`.

### Parallel links

Custom integrations can use the edge rendering extension interface to offset parallel edges, reduce them to a representative link, or display nested edges.

Use **Edge ID** when the same **Vertex A -> Vertex B** pair can appear more than once and should stay as separate links.

Each parallel link needs its own **Edge ID** value. Without an explicit ID, repeated links with the same inferred key share the first row’s route and properties.

In the open source panel, parallel edge offset rendering is available in **abstract node graph** mode.

### Trace and service graph edges

For service dependency graphs and trace-like data, use **Vertex B** as the service path and **Edge ID** as the trace or branch key. Rows that share an **Edge ID** must be consecutive, remain in data source order, and connect end-to-start. Mapgl displays them as one routed link, while styling and tooltip fields from each row remain associated with the corresponding route portion.

In the routed node graph, Mapgl places each row’s middle and endpoint labels across the full path supplied by that row, including any intermediate services and cross-namespace fragments.

For a trace layer, use these mappings.

- **Vertex A**: source service
- **Vertex B**: destination service or full service path
- **Edge ID**: trace branch ID shared by the consecutive span rows for that branch
- extra fields: duration, status, span IDs, method, cost, or other per-span properties

The final row registers the destination node. Leave its remaining fields empty.

```text
Vertex A        Vertex B            Edge ID   duration_ms
api-gateway     payment-service     trace-42  18
payment-service postgres-primary    trace-42  41
postgres-primary
```

The first two rows are adjacent and the second begins where the first ends, so `trace-42` is displayed as one ordered route. Fields such as duration or cost remain available for the matching route portion in the edge tooltip.

## Saved layer field mappings

Each path below is relative to the selected **Markers and links** layer at `options.dataLayers[i]` (`type: "markers"`). Field selectors store names from the query result after Grafana transformations.

For a direct link from `api` in `frontend` to `db` in `backend`, use one string field per endpoint namespace.

| src | dst | src_ns | dst_ns |
| --- | --- | --- | --- |
| `api` | `db` | `frontend` | `backend` |
| `db` | | `backend` | |

The second row registers `db` in the same namespace that the first row targets. The namespace selectors save a single selection as a one-item array. Both `["src_ns"]` and `"src_ns"` read `frontend` on the first row and `backend` on the second.

```json
{
  "name": "Services",
  "type": "markers",
  "locField": "src",
  "parField": "dst",
  "config": {},
  "optional": {
    "vertexA_NS": "src_ns",
    "vertexB_NS": "dst_ns"
  }
}
```

| Layer control | Key on the layer | Saved value |
| --- | --- | --- |
| Data | `query` | Frame matcher object, for example `{"id":"byRefId","options":"A"}` for query A. Omit for no frame filter. |
| Vertex A | `locField` | Source node ID field name. |
| Vertex B | `parField` | Target ID or path field name. |
| Edge ID | `optional.edgeId` | Link identity field name. |
| Namespaces → Vertex A | `optional.vertexA_NS` | Source namespace field `"src_ns"` or ordered fields such as `["site","rack"]`. |
| Namespaces → Vertex B | `optional.vertexB_NS` | Target namespace field `"dst_ns"` or ordered fields such as `["site","targetRack"]`. |
| Namespaces → Layers separator | `optional.nsSeparator` | One- or two-symbol string, default `"."`. |
| Search by | `optional.searchProps` | Array of field names, for example `["hostname","site"]`. |
| Location mode | `location.mode` | `"auto"` for automatic detection or `"coords"` to select coordinate fields. Other modes are `"geojson"`, `"geohash"`, and `"lookup"`. |
| Longitude, Latitude | `location.longitude`, `location.latitude` | Field names in Coords mode, for example `"lon"` and `"lat"`. |
| GeoJSON, Geohash | `location.geojson`, `location.geohash` | Name of the point geometry or geohash field for the selected mode. |
| Lookup | `location.lookup`, `location.gazetteer` | Name of the lookup field and path to the gazetteer. |
