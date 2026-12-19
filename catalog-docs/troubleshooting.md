---
title: "Troubleshooting"
description: "Diagnose missing nodes, dropped links, unexpected merging, and graph layout issues."
sidebar_position: 5
---

## The panel shows sample nodes

Check `options.dataLayers[i].locField` and `options.dataLayers[i].query` on the intended markers layer. Refer to [saved layer field mappings](options/nodes-and-links.md#saved-layer-field-mappings).

In the **Markers and links** layer, select the intended frame under **Data** and map **Vertex A** to your node ID field. New graph panels display a mock topology until you configure a real **Vertex A** field.

## Nodes do not appear on the map

For a geographic basemap, check the layer's [location fields](options/nodes-and-links.md#saved-layer-field-mappings). For a coordinate-free graph, select **Node Graph ortho** under **Basemap layer**.

## A link is missing or repeated links merge

Check that the final target ID exists in the expected namespace in one of the configured layers. Give parallel links distinct **Edge ID** values. If an ID intentionally spans multiple rows, check the [route ordering rules](data-formats/links-and-routes.md).

## All nodes on a path use the first namespace

Mapgl checks each namespace in the array against node records across all layers. If any namespace is missing, Mapgl reports a graph data issue and uses the first namespace for the entire path. Check the spelling and level order, then add any missing node records.

## A node and its outgoing link show the same tooltip properties

When the same data frame row first defines a node and creates an outgoing link, both tooltips use that row's properties. To give them different properties, use one of these approaches.

- **Use separate rows in your data source.** Put node rows before link rows. Map the node ID to **Vertex A** and leave **Vertex B** blank on node rows. On each link row, repeat the source node ID in **Vertex A** and provide the destination in **Vertex B**. The first occurrence registers the node and supplies its tooltip properties. Mapgl deduplicates later occurrences of that ID in the same namespace and uses the repeated ID as the source for any links on those rows. Each link row supplies its own link tooltip properties.
- **Use separate data layers.** Put node and link data in separate **Markers and links** layers. List the node layer first so it supplies the node properties, and set **Tooltip properties** in each layer to the fields you want to display.

## The layout is crowded

Adjust spacing or direction under [Node Graph ortho layout](options/layout.md). Use node or namespace filtering to reduce the visible graph.

Custom integrations can use Mapgl's extension points to offset parallel links in Geo mode, reduce multiple links to a representative link, show links through ports at subgraph boundaries, aggregate metrics across those links, or cluster nodes.

## Graph diagnostics

When **Graph data contains issues** appears, open the panel editor to see which fields or rows triggered the alert. To hide diagnostic alerts, enable **Other → Hide diagnostic messages** (`options.common.hideDiagnostics`).
