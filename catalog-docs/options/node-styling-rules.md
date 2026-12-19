---
title: "Node styling rules"
description: "Look up how Mapgl resolves node styles, groups, arcs, gauges, and tags."
sidebar_position: 15
---

## Node style base

**Node Styles** define the initial node appearance:

- size
- color
- opacity
- text
- arc sections

Node group matching and escalation happen after this base style is resolved.

## Node arc and gradient-gauge rules

In **Node Styles → Arc sections**, one fixed color draws a ring, one metric field draws a gauge, and multiple sections draw equal slices. The gauge uses the field’s Grafana Min, Max, color scheme and formatted value. With **From thresholds**, turn off **Gradient** for distinct threshold colors.

A group icon takes the place of the gauge value. Hide **Icon** in the layer switcher to reveal the value while **Label** is visible.

## Field-driven size scaling

- **Min** is the rendered size or line width at normalized percentage `0`.
- **Max** is the rendered size or line width at normalized percentage `1`.
- For ordinary field scaling, those percentages correspond to the selected metric field's minimum and maximum.
- For capacity-relative arc scaling, they correspond to zero and the row's capacity.
- When Min is less than Max, lower metrics render smaller and higher metrics render larger.
- When Min is greater than Max, lower metrics render larger and higher metrics render smaller.
- When Min equals Max, the rendered size is constant.
- Min and Max are independently limited to the style editor's allowed size range; they are not reordered.

## `thrColor`

- `thrColor` is injected by Mapgl during rendering.
- Users do not add a dataframe column named `thrColor`.
- `thrColor` is derived from the current node color result.
- If **Node Styles -> Color** uses a metric field, `thrColor` usually comes from native Grafana thresholds for that field.
- Use a field-driven node color for threshold matches.

## Node groups

### Ephemeral and non-ephemeral groups

Mapgl evaluates two kinds of groups during node styling:

- **Non-ephemeral groups** are the groups users configure in **Node Groups**.
- **Ephemeral groups** are internal groups Mapgl creates while rendering.

A matching user-created group becomes the **non-ephemeral color source** only when its **group color** is set. That single group color covers every node matched by the group.

An **ephemeral `thrColor` match** means Mapgl created an internal threshold or fixed-color group for the node's resolved color. These groups are not stored in panel configuration and are not edited in **Node Groups**. They exist so threshold/fixed colors can still participate in fallback coloring, group indexing, legends, and filtering when no user-created group provides an explicit override.

If a user-created group matches but does not set a group color, the node can still take non-color properties from that group, such as icon, size, width, or tint mode. Its color falls back to the resolved ephemeral threshold color. In that case, the user-created group label does not appear in the groups legend because Mapgl does not have a stable defined color to show for that group.

Priority rule of thumb:

- user-created groups are preferred for icons, sizes, widths, and tint behavior
- a matching user-created group with an explicit color is preferred over internal threshold groups for color
- internal threshold groups preserve Grafana threshold color as the fallback

### Node tag filtering

When `config.style.useGroups` is enabled and `config.tags` names a dataframe field, a `string` or `string[]` value is normalized into the node's `tags` array. Nodes without tag data pass the tag filter. Edges and arcs remain visible only when both endpoints pass all node filters.

### Node group matching

Each node group can match on:

- any query field
- the special `thrColor` value

Matching behavior:

- Conditions inside one group are combined with AND.
- A group with no conditions matches every node with lowest priority.
- String values are comma-separated.
- Number values are comma-separated and parsed as integers.
- `thrColor` values are selected from threshold colors.

Node groups can define:

- label
- icon
- color override
- fixed size
- fixed width
- dashed edge line
- icon render mode

For node-group rules, `isDashed: true` renders matching edge strokes with the current `[4, 2]` dash pattern, relative to stroke width. An absent value leaves the edge solid unless another matching rule supplies the dashed flag.

### Node group priority

Matching groups are sorted by priority before style resolution.

Highest priority signals:

1. **Vertex A** field match plus `thrColor`
2. **Vertex A** field match plus additional field matches
3. **Vertex A** field match only
4. multiple matched properties including `thrColor`
5. user-created `thrColor` condition match
6. internally generated `thrColor` fallback match
7. catch-all or other lowest-priority match

The **Vertex A** field match means a group condition whose field name is the field selected in **Vertex A**.

### Node group precedence

Resolution is cascading:

1. Resolve the node's base color, size, opacity, and text from **Node Styles**.
2. Find all matching node groups.
3. Choose the base group from the highest-priority non-ephemeral match with a visual property.
4. If no such group exists, use the highest-priority non-ephemeral match.
5. If no non-ephemeral group matches, use the highest-priority matching group.
6. Resolve color separately from the highest-priority matching user-created group that has an explicit group color.
7. If no group color override matches, fall back to the original node color from **Node Styles**.
8. Resolve icon tint mode from the highest-priority matching group that defines one.

Implication:

- icon can come from one matching group
- color can come from another matching group
- size and width can come from the base group
- dashed edge line can come from the base group
- if no group color override applies, color falls back to Grafana threshold output

### Icon render mode

`icon render mode` controls whether a custom SVG icon uses its original artwork or inherits the resolved node color.

Tint source:

- matching group color override, if present
- otherwise resolved threshold color

Modes:

- **None**: keep original SVG colors
- **Markup recolor**: rewrite SVG `fill` and `stroke`
- **Canvas tint**: tint the rendered icon image after drawing

Use:

- **Markup recolor** for SVGs that recolor cleanly through markup
- **Canvas tint** for SVGs that do not recolor reliably through markup but look correct when tinted as rendered pixels
- **None** when the original SVG artwork should stay unchanged

## Saved node groups

Merge this fragment into `options.dataLayers[i].config` on a **Markers and links** layer. The query needs a string field named `role` and a numeric field named `severity`. Set the Grafana color scheme for `severity` to **From thresholds** with green as the base, yellow at `1`, and red at `2`.

```json
{
  "style": { "useGroups": true, "color": { "field": "severity" } },
  "groups": [
    {
      "label": "Routers",
      "iconName": "networking/router",
      "overrides": [{ "name": "role", "type": "string", "value": "router" }]
    },
    {
      "label": "Critical routers",
      "iconName": "networking/router",
      "color": "purple",
      "overrides": [
        { "name": "role", "type": "string", "value": "router" },
        { "name": "thrColor", "type": "enum", "value": ["red"] }
      ]
    }
  ]
}
```

**Apply** maps to `style.useGroups`. If you also use **Tags**, set `tags` alongside `groups` to the name of the field containing the tags.

| Group control | Key on the group object | Saved value |
| --- | --- | --- |
| Legend label, SVG icon, color override | `label`, `iconName`, `color` | Strings. Omit `color` to inherit the resolved node color. |
| Fixed node size, line width | `size`, `width` | Numbers. |
| Dashed edge line | `isDashed` | Boolean. |
| Icon render mode | `svgTintMode` | `"none"`, `"markup"`, or `"canvasTint"`. |
| Match conditions | `overrides` | Array. Each condition stores the field name, field type and match value. For string and number fields, enter a comma-separated string. For `thrColor`, use an array of threshold color names. |
