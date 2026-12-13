---
title: "Examples"
description: "Build a basic graph, model repeated links, or configure a network map with node cards."
sidebar_position: 4
---

## Basic example

Select **Node Graph ortho** and feed a **Markers and links** layer a table with the rows below. Map **Vertex A** to `src` and **Vertex B** to `dst`.

```csv
src,dst
api,db
db,
```

Mapgl draws two nodes connected by one link. For a new panel receiving that table from query A, the corresponding panel JSON fragment is:

```json
{
  "type": "vaduga-mapgl-panel",
  "options": {
    "basemap": { "name": "Basemap", "type": "blank" },
    "view": { "id": "fit", "allLayers": true, "zoom": 15 },
    "dataLayers": [
      {
        "name": "Services",
        "type": "markers",
        "query": { "id": "byRefId", "options": "A" },
        "locField": "src",
        "parField": "dst",
        "config": {}
      }
    ]
  }
}
```

## Parallel and multi-hop links

Configure **Vertex A** as `src`, **Vertex B** as `path`, and **Edge ID** as `edge_id`. Each node also needs its own row. The link rows are:

| src | path | edge_id |
| --- | --- | --- |
| client | [client, gateway] | primary |
| client | [client, gateway] | backup |
| client | [client, gateway, service, database] | request |
| gateway | [gateway, service] | upstream |
| service | [service, metrics] | telemetry |

## More input examples

### Example: threshold-driven group match

Record:

```text
Vertex A=node-1, severity=2, role=router
```

Config:

- **Node Styles -> Color** uses `severity`
- Grafana thresholds resolve `severity=2` to red
- Group `Routers` matches `role=router` and sets icon `router`
- Group `Critical` matches `thrColor=red` and sets color `red`

Result:

- node icon comes from `Routers`
- node color comes from `Critical`

If you configure only the router icon, the router stays in its threshold color group in the legend. Set a color on `Routers` to show that group label instead. To use its color for outgoing links too, select `severity` under **Edge Styles → Color**.

### Example: duplicate node

Records:

```text
1. Vertex A=node-1, role=router, label=Core
2. Vertex A=node-1, role=switch, label=Changed
```

Result:

- one node is created
- node properties come from record `1`
- record `2` can still create a link if it has **Vertex B**

### Example: repeated link without `Edge ID`

Records:

```text
1. Vertex A=A, Vertex B=B, bandwidth=10G
2. Vertex A=A, Vertex B=B, bandwidth=100G
```

Result:

- one logical link is created
- link properties come from record `1`

### Example: repeated link with unique `Edge ID`

Records:

```text
1. Vertex A=A, Vertex B=B, Edge ID=xe-0/0/0, bandwidth=10G
2. Vertex A=A, Vertex B=B, Edge ID=xe-0/0/1, bandwidth=100G
```

Result:

- two parallel links are created
- each link keeps properties from its own record

### Example: repeated `Edge ID`

Records:

```text
1. Vertex A=A, Vertex B=B, Edge ID=xe-0/0/0, bandwidth=10G
2. Vertex A=A, Vertex B=B, Edge ID=xe-0/0/0, bandwidth=100G
```

Result:

- one logical link is created
- link properties come from record `1`


For a complete dashboard, follow [Network map cards](network-map-cards.md).

## More dashboard examples
Explore Mapgl dashboards in Grafana in either environment.

- Browse online examples in the [Mapgl Playground](https://play.mapgl.org).
- Run the provisioned dashboards locally with [Docker Compose in the Mapgl repository](https://github.com/vaduga/mapgl#readme).

The links below open dashboard JSON files on GitHub. To view a rendered dashboard, use one of the Grafana environments above.

- Place nodes on a geographic map and combine map layers. [Mapgl Geo view (JSON)](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_all_layers_geo.json)
- Explore multi-hop routes and namespaces. [Mapgl Node Graph (JSON)](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_node_graph.json)
- Build a service graph. [Mapgl Service graph (JSON)](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_service_graph.json)
- Explore a topology with multiple rack namespaces and multi-hop links. [Mapgl Server racks (JSON)](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_server_racks.json)
