---
title: "Selection and inspection"
description: "Select nodes and links and inspect their properties and contributing rows."
sidebar_position: 13
---

## Inspect a node or link

Hover to preview its properties. Click to pin the tooltip, copy a value or follow a configured Grafana data link. From a node, expand its incoming or outgoing connections. Hover a connection to highlight it or select it to inspect its metrics. Click empty space to clear the selection.

A routed segment shows the data for that portion of the path. A direct arc shows the connection’s primary row. The tooltip uses the field’s Grafana display name, units, decimals and value mappings.

## Find and filter

Open the layer switcher in the upper left to reveal node search on its right. Turning off **Layer switcher** under **Other** hides both controls.

Select legend groups to show their combined nodes. Clear the group selection to show all eligible groups. Links appear when both endpoints pass the active filters. The **Annotations** toggle controls the annotation overlay.

## Saved tooltip settings

Enable tooltips with `options.dataLayers[i].isShowTooltip` and choose fields with `options.dataLayers[i].displayProperties` on the intended layer. For example, merge this fragment into a markers layer to show two properties:

```json
{ "isShowTooltip": true, "displayProperties": ["hostname", "latency_ms"] }
```

Grafana formatting and data links live on the panel's `fieldConfig`. The default keys include `displayName`, `unit`, `decimals`, `mappings`, `noValue`, and `links` under `fieldConfig.defaults`. To format a single metric, add an entry to `fieldConfig.overrides`. For example, this override displays latency in milliseconds with one decimal place:

```json
{
  "matcher": { "id": "byName", "options": "latency_ms" },
  "properties": [
    { "id": "unit", "value": "ms" },
    { "id": "decimals", "value": 1 }
  ]
}
```

Hover, pinned selection and active legend filters are dashboard interactions. Configure the fields available to node search with the layer's `optional.searchProps`.
