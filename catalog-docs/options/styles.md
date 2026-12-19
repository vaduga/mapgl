---
title: "Node and edge styles"
description: "Configure size, color, groups, labels, and other visual properties for nodes and links."
sidebar_position: 11
---

## Node styles

Use **Node Styles** for the base appearance of nodes:

- **Size**: fixed value or numeric field-driven sizing.
- **Color**: fixed value or field-driven color with native Grafana thresholds.
- **Fill opacity**
- **Text label**
- **Arc sections**: extra metric segments when your topology uses them.

This is the foundation for group escalation. Node groups do not replace Grafana field config. They build on top of it.

For field-driven **Size**, Min is the rendered size assigned to the lowest metric and Max is the size assigned to the highest metric. Set Min greater than Max when lower metric values should appear larger. The same direction rule applies to field-driven edge and arc line widths.

Arc sections adapt to the selected configuration:

- Two or more sections keep the existing equal-section donut around the node.
- One fixed-color section remains a full fixed-color ring.
- One field-driven section becomes a circular gradient gauge. Its compact radial bars start at 12 o'clock and fill clockwise according to the metric's effective Min and Max. Filled bars use the selected field's **Standard options -> Color scheme**; unfilled bars stay subdued. A thin outer circle shows the full configured color range, and carries the restrained glow.

The gauge supports native Grafana continuous by-value schemes and **From thresholds**. Configure Min, Max, Color scheme, and thresholds through Grafana standard field options or field overrides; Mapgl does not define a separate gauge color scale.

In both Geo and abstract node graph modes, the center of a single field-driven gauge shows the same metric through Grafana's display formatting, including units, decimals, value mappings, prefixes, suffixes, and configured no-value text. A node group without a configured icon shows the value normally. When a group has an icon, the center shows either that icon or the value: switching off the **Icon** visibility layer reveals the value.

## Node groups

Set a group color to show its label in the legend in place of the automatic threshold color group. Without a group color, matching nodes still take the configured icon or size and keep their threshold color and legend group.

Node groups are the most specific styling system in Mapgl. A group can define:

- legend label
- SVG icon
- color override
- fixed node size
- fixed line width
- dashed edge line
- icon render mode
- matching rules

Turn on **Node Groups -> Apply** to use configured group rules.

### Matching

A group without conditions matches every node. Conditions in a group must all match. A condition can target:

- any query field from your dataframe
- the special **`thrColor`** field

`thrColor` is an internal value injected by Mapgl during rendering. You do not create a dataframe field with that name.

It is derived from the current node color result, usually from the node metric field and native Grafana thresholds.

Group resolution is cascading. In short:

- **Node Styles** establish the base color, size, and label behavior
- matching groups can provide icons, fixed sizes, fixed widths, and color overrides
- matching groups can mark matching edges as dashed
- color can come from a different matching group than the icon
- if no matching group provides a color override, Grafana threshold color remains in effect

Exact precedence and matching rules are documented in [Node styling rules](node-styling-rules.md).

### Icon render mode

`icon render mode` controls whether the selected SVG icon should stay unchanged or be recolored from the resolved node color.

Available modes:

- **None**: use the original icon colors from the SVG file.
- **Markup recolor**: rewrite SVG `fill` and `stroke` values in the markup and replace them with the resolved color.
- **Canvas tint**: draw the icon to a canvas and tint the rendered pixels with the resolved color.

Use **Markup recolor** for SVG icons that should use a single color. Use **Canvas tint** when markup replacement is unreliable but rendered-pixel tinting looks correct. Use **None** when the icon should preserve its original multicolor artwork.

### Recommended pattern

For most dashboards, the cleanest setup is:

1. Use **Node Styles -> Color** with a metric field and Grafana thresholds.
2. Add node groups that match on **`thrColor`** for severity-aware behavior.
3. Add extra field matches such as site, role, vendor, or status class when you need more specific icons or sizing.
4. Set **group color** when you intentionally want to override threshold color and label the group.

### Example

Set **Node Styles → Color** to `severity`. Configure Grafana thresholds so that `0` is green, `1` is yellow, and `2` is red. Add two groups with **Node Groups → Apply** enabled.

- **Routers** matches `role=router`. Set the icon to `networking/router` and leave the group color unset.
- **Critical routers** matches both `role=router` and `thrColor=red`. Set the icon to `networking/router` and the group color to purple.

| Node | Icon | Color | Legend group |
| --- | --- | --- | --- |
| Healthy router | Router | Green | Automatic green group |
| Critical router | Router | Purple | Critical routers |
| Critical non-router | Default | Red | Automatic red group |

A critical router matches both groups. **Critical routers** takes priority, so it supplies both the icon and the purple legend entry.

### Node tags

In **Markers and links → Node Groups**, enable **Apply** and map **Tags** to a field containing a `string` or `string[]`. The legend lists tags by visible node group; tags shared between groups appear once in **Shared**. Tag selections filter nodes alongside node-group visibility; reset a row to clear its selection. Links and arcs remain visible only when both endpoints pass node filters. Layers without a **Tags** mapping do not contribute legend items and pass the tag filter.

## Edge styles

When **Edge Styles → Color** and **Node Styles → Color** select the same metric field, the source node’s group coloring also applies to its outgoing links. Select a different edge metric to color links independently.

Use **Edge Styles** when `Vertex B` is configured:

- arrow direction and flow animation
- line width
- color
- text for edge labels

Arrow direction controls flow direction. Forward moves from source to target, Reverse moves toward the source, and Both moves from the complete curve's midpoint toward both ends. Focused edges animate by default. Arc-link blob animation runs on every visible arrowed arc regardless of **Other -> Edge labels and animation always on**. That option keeps labels visible and enables idle animation for routed curves; while focus is active, only focused edges animate.

Switch off **Routed** in the layer switcher to see direct arcs. With **Arc styles** enabled, Mapgl can style side A and side B independently and use a capacity field for metric normalization. End labels also apply to routed lines. Each side has its own **Text label** and **Font size** controls: side A labels the source end and side B the target end. Fixed, Field and Template text can use a different field from the side's color. Grafana units, mappings and decimals still apply. **Edge Styles -> Text label** supplies the middle label in routed and non-routed modes.

Focusing an edge reveals and emphasizes its configured labels even when **Other -> Edge labels and animation always on** is off. The setting shows labels without focus and controls idle routed-curve animation. The Label layer and graph/group/edge visibility still apply. Dense focused labels can move or stack to stay visible; blank labels are omitted.

An Arc link tapers continuously from side A's line width at the source to side B's line width at the target.

Field-driven line width uses the same endpoint semantics as node size: Min is rendered at the normalized low end and Max at the normalized high end. A Min value greater than Max creates a descending scale.

## Saved style settings

Start at `options.dataLayers[i].config` on the intended **Markers and links** layer. The node style object is `style`, the edge style is `edgeStyle`, and the two arc end styles are `arcStyle.sideA` (source) and `arcStyle.sideB` (target). For a field-driven middle label, set `edgeStyle.text` to `{"mode":"field","field":"latency_ms"}`.

| Control | Key within the style object | Saved value |
| --- | --- | --- |
| Size or line width | `size.fixed` | Number. For fixed sizing, clear any prior `size.field`. |
| Field-driven size or line width | `size.field`, `size.min`, `size.max` | Numeric field name and the two numeric output sizes. |
| Color | `color.fixed`, `color.field` | A color string for fixed color, or a field name for Grafana field color. Clear a prior field binding when switching to fixed. |
| Fill opacity | `opacity` | Number from 0 to 1. |
| Text label | `text.mode`, `text.fixed`, `text.field` | Use `"fixed"` with literal text in `fixed`, `"field"` with a field name in `field`, or `"template"` with a template in `fixed`. |
| Font size | `textConfig.fontSize` | Number. Each label can have its own font size. |
| Arrow direction | `arrow` | Edge: `0` None, `1` Forward, `-1` Reverse, `2` Both. Arc sides support `0`, `1`, `-1`. |

For a **node gauge**, set `options.dataLayers[i].config.style.arcs` to an array with one metric section. This fragment belongs inside the layer's `config.style` object:

```json
{
  "arcs": [{ "field": "severity", "fixed": "green" }],
  "arcOptions": { "gradient": false }
}
```

For the gauge geometry, set `barWidthFactor` (0.1 to 1), `segments` (integer, 1 to 100), and `segmentSpacing` (0 to 1) under `options.dataLayers[i].config.style.arcOptions`. The booleans `showThresholds` and `gradient` are in that same object. The Gradient control appears for a single metric section using **From thresholds**.

A single section containing only `fixed` draws a solid ring. Set the metric's range and colors in Grafana at `fieldConfig.defaults.min`, `fieldConfig.defaults.max`, `fieldConfig.defaults.color.mode`, and `fieldConfig.defaults.thresholds`, or apply those properties to the metric with a [field override](inspection.md#saved-tooltip-settings).

For **Arc styles** on links, set `options.dataLayers[i].config.showStat2` to `true`. Bind the capacity metric at `options.dataLayers[i].config.arcConfig.capacity.field`, or use `{"fixed":1}` as the capacity object for **Calculated**. The height multiplier is `options.dataLayers[i].config.arcConfig.height` (0 to 1). The switch for idle labels and routed animation is `options.common.isShowEdgeLabels`.
