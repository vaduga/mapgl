---
title: "Network map cards"
description: "Configure a Kubernetes-style graph with namespace boxes, node cards, and line labels."
sidebar_position: 1
---

Use **Node Graph ortho** to draw a Kubernetes-style network map. ELK lays out nodes across namespace boxes, node cards display metrics, and routed line labels show values along the connections.

![Network map with node cards (demo data)](../img/network-map-cards.webp)

The [demo dashboard JSON](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_network_cards.json) uses TestData CSV. To reproduce it with another data source, return the seven frames below.

## Data shape

Run **Merge series/tables** with frame C first so each node gets its properties from its node row. The dashboard then uses **Organize fields by name** for display labels. The saved mappings below use the original field names.

| Frame | Rows | Fields |
|---|---|---|
| C | one per node | `src_id`, `src_label`, `src_kind` (group), `src_box` (namespace), `src_namespace`, `src_zone`, `Value #C` (node total) |
| A | one per line | `src_id`, `dst_id`, `edge_id`, `src_box`, `dst_box`, `Value #A` in bit/s (line width) |
| B | one per line | same keys as A, `Value #B` (deny count for line color and middle label) |
| D / E | one per line | same keys as A, `Value #D` (sent by source) or `Value #E` (sent by destination) |
| F / G | one per node | `src_id`, `Value #F` (sent) or `Value #G` (received) |

Frames F and G share only `src_id` with C. Use globally unique source IDs in this example and return metrics only for nodes in C.

## Configure the panel

1. Under **Basemap layer**, choose **Node Graph ortho**. For the arrangement shown above, select **ELK**, left-to-right layout, **Rectilinear** routing and **Node cards**.
2. In **Markers and links**, map **Vertex A** to `src_id`, **Vertex B** to `dst_id` and **Edge ID** to `edge_id`. Under **Optional identity → Namespaces**, set **Vertex A** to `src_box` and **Vertex B** to `dst_box`. Keep **Layers separator** at `.` so `outside.EU` places `EU` inside `outside`.
3. In **Node Styles**, add `Value #C` as the single arc section for the gauge. Set **Text label** to **Template**. Set the traffic fields to bits per second in Grafana.
4. In **Edge Styles**, select **Forward**, size by `Value #A`, and use `Value #B` for color and the middle label. Enable **Arc styles**. Set the **Side A** text field to `Value #D` and **Side B** to `Value #E`.
5. Enable **Routed** in the layer switcher. To show labels before selecting a link, enable **Edge labels and animation always on**.

### Two-line card label

The text editor uses a single line. To put the traffic metrics below the node name, merge this fragment into `options.dataLayers[i].config.style` in the dashboard JSON.

```json
{
  "text": {
    "mode": "template",
    "fixed": "${src_label}\n↑ ${Value #F}  ↓ ${Value #G}"
  }
}
```
