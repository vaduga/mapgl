---
title: "Modes and defaults"
description: "Understand how the basemap selects the panel mode and which defaults apply to new panels."
sidebar_position: 14
---

## Mode model

- **Node Graph ortho** in **Basemap layer** enables abstract node graph mode.
- Any real basemap enables network geomap mode.
- Geo coordinates are optional in graph mode.
- Auto-layout edge routing applies in graph mode.

## Fullscreen and orientation

The upper-right button toggles fullscreen. In Geo mode, rotating or tilting the map replaces it with a compass. Click the compass to point north. If the map is still tilted, click again to return to a top-down view. The fullscreen button returns without changing the map center or zoom.

In Node Graph mode, the same button resets orientation after rotation and fits the graph after a pan or zoom. After the graph fits, the button toggles fullscreen again.

## Fresh panel defaults

In node graph mode, a new panel shows a sample graph until you select a query field for **Vertex A** in **Markers and links**. That field supplies your node IDs.

- A panel without data layers initializes with one **Markers and links** layer.
- Its initial map view is **Fit to data**, with a maximum zoom of `15`.
- Panels that already contain a data layer retain their configured map view.

## Initial map view

**Node Graph ortho** fits the combined bounds of all graph layers in the panel. **Geo mode** can fit all layers, one named data layer, or the last value in that layer.

To fit all layers in either mode, select **Map view → View → Fit to data**, choose **All layers**, and set **Max Zoom**. Merge this fragment into the panel object:

```json
{
  "options": {
    "view": { "id": "fit", "allLayers": true, "lastOnly": false, "zoom": 15 }
  }
}
```

| Map view control | Panel JSON path | Saved value |
| --- | --- | --- |
| View | `options.view.id` | `"fit"` for Fit to data, `"coords"` for Coordinates, `"zero"` for the origin. |
| Max Zoom / Zoom | `options.view.zoom` | Number. In fit mode this caps the calculated zoom. For a fixed view it sets the initial zoom. |
| Data | `options.view.allLayers`, `options.view.lastOnly` | In Geo mode, to fit one layer set both to `false`. For its last value set `allLayers` to `false` and `lastOnly` to `true`. |
| Layer | `options.view.layer` | Geo mode only. String matching the chosen data layer's `name` when fitting one layer or its last value. |
| Padding | `options.view.padding` | Nonnegative number, percent beyond the data extent. Shown when Last value is off. |
| Longitude, Latitude | `options.view.lon`, `options.view.lat` | Numbers for the center of a Coordinates view. |
