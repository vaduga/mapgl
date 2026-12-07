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
