---
title: "Troubleshooting"
description: "Diagnose missing nodes, dropped links, unexpected merging, and graph layout issues."
sidebar_position: 5
---

## The panel shows sample nodes

In the **Markers and links** layer, select the intended frame under **Data** and map **Vertex A** to your node ID field. New graph panels display a mock topology until you configure a real **Vertex A** field.

## Nodes do not appear on the map

For a geographic basemap, check the layer's [location fields](options/nodes-and-links.md#location-and-identity). For a coordinate-free graph, select **Node Graph ortho** under **Basemap layer**.

## A link is missing or repeated links merge

Check that **Vertex B** identifies a node in one of the configured layers. Give parallel links distinct **Edge ID** values. If an ID intentionally spans multiple rows, check the [route ordering rules](data-formats/links-and-routes.md).

## The layout is crowded

Adjust spacing or direction under [Node Graph ortho layout](options/layout.md). Use node or namespace filtering to reduce the visible graph.

## Graph diagnostics

- Fatal and recoverable graph-frame diagnostic alerts remain visible for two seconds in dashboard mode and ten seconds in panel edit mode.
- The recoverable alert uses the neutral heading **Graph data contains issues** because a diagnostic may represent a skipped row or edge, or an adjustment such as removing only an unresolved intermediate path node.
- A new diagnostic result starts a new display interval for the current mode.
- Dashboard mode shows a count-only summary. Panel edit mode shows each diagnostic and its total as an outer bullet, with retained frame, field, row, and value examples as nested bullets. A final nested bullet reports additional occurrences beyond the bounded examples.
- Entering or exiting panel edit mode shows the current diagnostic again with the content and timeout for the new mode; reloading is not required.
- **Other -> Hide diagnostic messages** suppresses graph-frame diagnostic alerts in both modes. It does not hide the dedicated **No graph data** state.
