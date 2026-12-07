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

## Fresh panel defaults

In node graph mode, a new panel shows a sample graph until you select a query field for **Vertex A** in **Markers and links**. That field supplies your node IDs.

- A panel without data layers initializes with one **Markers and links** layer.
- Its initial map view is **Fit to data**, with a maximum zoom of `15`.
- Panels that already contain a data layer retain their configured map view.
