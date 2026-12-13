---
title: "Network map cards"
description: "Configure a Kubernetes-style graph with namespace boxes, node cards, and line labels."
sidebar_position: 1
---

Use **Node Graph ortho** to draw a Kubernetes-style network map. ELK lays out nodes across namespace boxes, node cards display metrics, and routed line labels show values along the connections.

![Network map with node cards (demo data)](../img/network-map-cards.webp)

The [demo dashboard JSON](https://github.com/vaduga/mapgl/blob/main/provisioning/dashboards/mapgl_network_cards.json) uses TestData CSV. It has the same seven frames a Prometheus-backed map returns.

## Data shape

One `merge` transformation joins the frames. Node rows come first: a node takes its values
from its first row.

| Frame | Rows | Fields |
|---|---|---|
| C | one per node | `src_id`, `src_label`, `src_kind` (group), `src_box` (namespace box; `.` nests, as in `outside.EU`), value |
| A | one per line | `src_id`, `dst_id`, `edge_id`, `src_box`, `dst_box`, bit/s (line width) |
| B | one per line | same keys, deny count (line colour and middle badge) |
| D / E | one per line | same keys, what the source / destination sent (sideA / sideB text) |
| F / G | one per node | `src_id`, what the node sent / received (card text) |

F and G rows carry only `src_id`, so merge adds them to the node's row. Return them only for
nodes in C, or merge makes a new node for each extra row.

## Configure the panel

Use the [layout paths](../options/layout.md#saved-layout-options), [layer field mappings](../options/nodes-and-links.md#saved-layer-field-mappings), and [style settings](../options/styles.md#saved-style-settings) when editing the dashboard JSON.

1. Under **Basemap layer**, choose **Node Graph ortho**. For the arrangement shown above, select **ELK**, left-to-right layout, **Rectilinear** routing and **Node cards**.
2. In **Markers and links**, map **Vertex A** to `src_id`, **Vertex B** to `dst_id` and **Edge ID** to `edge_id`. Map the two namespace fields to `src_box` and `dst_box`. The dot separator nests boxes such as `outside.EU`.
3. In **Node Styles**, select **Template** for the text. The editor is single-line and sanitizes newline characters. To create a two-line card label, set `options.dataLayers[i].config.style.text.fixed` directly in the saved dashboard JSON, with `\n` between the lines, for example `${src_label}\n↑ ${Value #F}  ↓ ${Value #G}`. Within the same layer’s `config`, edge label templates use `edgeStyle.text.fixed` or `arcStyle.sideA.text.fixed` / `sideB.text.fixed`. Set the traffic fields’ units in Grafana so each card displays formatted rates.
4. In **Edge Styles**, select Forward arrows, size by `Value #A`, and use the deny count (`Value #B`) for color and the middle label. In **Arc styles**, use `Value #D` for the source label and `Value #E` for the target label.
5. Enable routed links in the layer switcher and focus a link to read its labels. To show them before selection, enable **Edge labels and animation always on**.
