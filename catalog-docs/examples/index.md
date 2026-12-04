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

Mapgl draws two nodes connected by one link.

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
