---
title: "Panel options"
description: "Set up the Mapgl panel, choose a basemap, and map topology fields."
sidebar_position: 2
---

Configure these fields in the Grafana panel editor. Use the [Panel JSON reference](panel-json.md) to locate each control in a saved dashboard.

## Editor layout

Mapgl panel options are split into a few main areas:

- **Map view**: initial position and zoom.
- **Data layers**: add, select, reorder, or configure overlay layers. For topology data, use **Markers and links**.
- **Basemap layer**: the mode switch and map background settings. **Node Graph ortho** includes autolayout settings.
- **Other**: layer switcher, legends, sizing mode, and alert label options.

Most panel-specific topology work happens inside the **Markers and links** layer.

Fresh panels initialize with one **Markers and links** data layer so its configuration is available immediately in the panel editor.

## Quick setup

1. Choose the mode in **Basemap layer**.
   Use **Node Graph ortho** for automatic graph layout, or choose a map basemap for Geo placement.
2. Add or select a **Markers and links** data layer.
3. If the panel receives multiple query frames, use **Data** to choose which frame feeds the layer.
4. Set **Vertex A** to the field that contains unique node IDs.
5. For Geo mode, make sure the layer has usable location fields.
   Coordinates are not required in graph mode.
6. Set **Vertex B** when rows should create links.
7. Use a different **Edge ID** for each repeated **Vertex A -> Vertex B** link that should remain parallel.
8. Reuse one **Edge ID** only when consecutive, data source-ordered rows describe continuous portions of the same route.
9. Configure **Node Styles**, **Edge Styles**, and **Node Groups**.

New graph-mode panels start with a small mock topology until a real **Vertex A** field is configured. This lets you test styles and rendering before a data source is ready.

## Other panel options

These paths start at the panel object.

| Editor control | Panel JSON path | Value |
| --- | --- | --- |
| Layer switcher | `options.common.isShowSwitcher` | Boolean. Show the layer visibility controls and node search. |
| Highlight namespace | `options.common.focusNamespace` | String. Full namespace path, last segment, or dashboard variable. |
| Edge legend | `options.common.isShowEdgeLegend` | Boolean. Show edge thresholds. |
| Groups legend | `options.common.isShowLegend` | Boolean. Show node groups. |
| Edge labels and animation always on | `options.common.isShowEdgeLabels` | Boolean. Show idle edge labels and animate routed curves. |
| Hide diagnostic messages | `options.common.hideDiagnostics` | Boolean. Suppress graph-frame diagnostic alerts. |
| Meters for sizing | `options.common.isMeters` | Boolean. Size in meters in Geo mode. |
| VertexA name label in alert annotation | `options.common.locLabelName` | String. Name of the annotation label containing the node ID. |

## Practical advice

- Start with one **Markers and links** layer and get **Vertex A** and **Vertex B** working first.
- Use native Grafana thresholds for the base severity model.
- Use groups mainly for icon and size escalation.
- Add group color overrides where threshold color is not enough, and to make node group labeled in the legend
- Use unique **Edge ID** values for parallel links.
- If group results look unexpected, check whether multiple groups match the same node. Mixed icon/color outcomes are valid behavior in Mapgl.

## Configure the panel

- [Nodes and links](nodes-and-links.md)
- [Node and edge styles](styles.md)
- [Node Graph ortho layout](layout.md)
- [Selection and inspection](inspection.md)
- [Modes and defaults](defaults.md)
