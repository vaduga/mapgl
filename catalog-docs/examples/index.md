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
    "basemap": { "name": "Basemap", "type": "blank", "config": {} },
    "view": { "id": "fit", "allLayers": true, "zoom": 15 },
    "dataLayers": [
      {
        "name": "Services",
        "type": "markers",
        "query": { "id": "byRefId", "options": "A" },
        "locField": "src",
        "parField": "dst",
        "location": { "mode": "auto" },
        "config": {}
      }
    ]
  }
}
```

## Parallel and multi-hop links

Map **Vertex A** to `src`, **Vertex B** to `path`, and **Edge ID** to `edge_id`. The table shows JSON array strings in the path column. Leave the last two rows' path and edge ID cells empty to register the destination nodes without outgoing links.

| src | path | edge_id |
| --- | --- | --- |
| client | `["client","gateway"]` | primary |
| client | `["client","gateway"]` | backup |
| client | `["client","gateway","service","database"]` | request |
| gateway | `["gateway","service"]` | upstream |
| service | `["service","metrics"]` | telemetry |
| database | | |
| metrics | | |

Mapgl creates five nodes and five logical links. The first two links share endpoints but have distinct IDs. The `request` link passes through two intermediate nodes.

## Duplicate nodes and repeated links

Use the following rows with **Vertex A** set to `src` and **Vertex B** set to `dst`.

```csv
src,dst,label,port,bandwidth
A,B,Core,xe-0/0/0,10G
A,B,Changed,xe-0/0/1,100G
B,,Access,,
```

Both rows for `A` describe one node. Its label field keeps the first value, `Core`. The **Edge ID** setting determines how many links appear.

| Edge ID setting | Result |
| --- | --- |
| Unset | One `A-B` link with the first row's bandwidth, `10G`. |
| `port` | Two parallel links, one at `10G` and one at `100G`. |

Reuse an explicit ID only for consecutive rows that connect end-to-start. Two parallel links from A to B do not form a continuous route.

For a complete dashboard, follow [Network map cards](network-map-cards.md).

## More dashboard examples
Explore Mapgl dashboards in Grafana in either environment.

- Browse online examples in the [Mapgl Playground](https://play.mapgl.org).
- Run the provisioned dashboards locally with [Docker Compose in the Mapgl repository](https://github.com/vaduga/mapgl#readme).

The links below open dashboard JSON files on GitHub. To view a rendered dashboard, use one of the Grafana environments above.

- Place nodes on a geographic map and combine map layers. [Mapgl Geo view (JSON)](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_all_layers_geo.json)
- Explore multi-hop routes and namespaces. [Mapgl Node Graph (JSON)](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_node_graph.json)
- Build a service graph. [Mapgl Service graph (JSON)](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_service_graph.json)
- Combine site and rack fields to nest namespaces. [Mapgl Server racks (JSON)](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_server_racks.json)
