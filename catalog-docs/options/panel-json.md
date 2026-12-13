---
title: "Panel JSON reference"
description: "Find the saved dashboard JSON paths for Mapgl panel editor controls."
sidebar_position: 16
---

## Find a setting

Start at the Grafana panel object whose `type` is `"vaduga-mapgl-panel"`. Paths below start at that object. In a dashboard with several Mapgl panels, select the intended panel first. In `options.dataLayers[i]`, replace `i` with the index of the intended layer. Identify a **Markers and links** layer by its `type` of `"markers"` and its `name` when several layers share that type.

| To configure | Panel JSON path | Editor controls and values |
| --- | --- | --- |
| Initial view, zoom, fit to the whole graph or a geographic layer | `options.view` | [Map view](defaults.md#initial-map-view) |
| Graph or geographic mode, layout, cards | `options.basemap` | [Basemap and layout](layout.md#saved-layout-options) |
| Frame, coordinates, vertices, namespaces, search | `options.dataLayers[i]` | [Layer field mappings](nodes-and-links.md#saved-layer-field-mappings) |
| Node labels, size, color, gauge | `options.dataLayers[i].config.style` | [Style settings](styles.md#saved-style-settings) |
| Link width, arrows, middle label | `options.dataLayers[i].config.edgeStyle` | [Style settings](styles.md#saved-style-settings) |
| Arc sides, end labels, capacity | `options.dataLayers[i].config.arcStyle`, `options.dataLayers[i].config.arcConfig` | [Style settings](styles.md#saved-style-settings) |
| Group rules and tags | `options.dataLayers[i].config.groups`, `options.dataLayers[i].config.tags` | [Group settings](node-styling-rules.md#saved-node-groups) |
| Tooltip fields, formatting, data links | `options.dataLayers[i].displayProperties`, `fieldConfig` | [Inspection settings](inspection.md#saved-tooltip-settings) |
| Legends, diagnostics, namespace highlight and animation | `options.common` | [Other panel options](index.md#other-panel-options) |

When editing an existing panel, merge the keys you need into the selected object. Preserve the other layers and their order. For a worked example with query rows and the matching JSON, refer to [Basic example](../examples/index.md#basic-example).
