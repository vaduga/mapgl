---
title: "Node Graph ortho layout"
description: "Set the graph layout engine, routing, spacing, and direction."
sidebar_position: 12
---

## Node Graph ortho autolayout options

These settings are shown in **Basemap layer** when **Node Graph ortho** is selected:

- **Layout engine**: MSAGL (default) or ELK. The selected engine loads on demand.
- **Node cards**: draw labels as cards above node circles, with edges attached to the card borders. Off by default.
- **Edge routing**: choose **Splines** for `SugiyamaSplines` or **Rectilinear**.
- **Layout direction**: choose the layer flow direction: right-to-left, left-to-right, top-to-bottom, or bottom-to-top.
- **Layer separation**: distance between adjacent layout layers. In the default right-to-left layout this mostly changes horizontal spacing and edge length.
- **Node separation**: distance between nodes within the same layout layer. In the default right-to-left layout this mostly changes vertical spacing.

## Choosing an engine

MSAGL is the established default and is generally faster for larger graphs. Try ELK for an alternative layered arrangement. Adjust **Layer separation** (default 60) to change the gap along the flow direction and **Node separation** (default 40) to change the gap within a layer.

Custom integrations can use the subgraph boundary and layer interfaces to implement contracted subgraphs and ports that summarize metrics for links crossing namespace boundaries.

## Saved layout options

Set `options.basemap.type` to `"blank"` for **Node Graph ortho**. For a geographic map, choose a geographic basemap type such as `"osm-standard"` and supply [location fields](nodes-and-links.md#saved-layer-field-mappings).

| Node Graph ortho control | Panel JSON path | Saved values (default first) |
| --- | --- | --- |
| Layout engine | `options.basemap.config.layoutEngine` | `"MSAGL"`, `"ELK"` |
| Node cards | `options.basemap.config.nodeCards` | `false`, `true` |
| Edge routing | `options.basemap.config.edgeRouting` | `"Splines"`, `"Rectilinear"` |
| Layout direction | `options.basemap.config.layoutDirection` | `"RL"` (right to left), `"LR"`, `"TB"` (top to bottom), `"BT"` |
| Layer separation | `options.basemap.config.layerSeparation` | Positive integer, default `60` |
| Node separation | `options.basemap.config.nodeSeparation` | Positive integer, default `40` |
