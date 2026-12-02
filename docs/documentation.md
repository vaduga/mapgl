# Panel configuration

This page focuses on configuring the Mapgl panel in Grafana after your query already returns node and edge data.

Mapgl is a **dual-mode topology panel**:

- use **abstract node graph mode** when you want automatic topology layout without coordinates
- use **network geomap mode** when you want to place that topology on real map coordinates

The selected **Basemap layer** controls the mode. **Node Graph ortho** means graph mode with no geographic basemap. Any real basemap means Geo mode.

For the new Kubernetes-aligned network map and its node cards, see [Network map cards](network-map-cards.md).

For exact dataframe semantics, deduplication, path handling, namespaces, and precedence rules, see [Reference](reference.md).

## Editor layout

Mapgl panel options are split into a few main areas:

- **Map view**: initial position and zoom.
- **Data layers**: add, select, reorder, or configure overlay layers. For topology data, use **Markers and links**.
- **Basemap layer**: the mode switch and map background settings. **Node Graph ortho** includes autolayout settings.
- **Other**: layer switcher, legends, sizing mode, and alert label options.

Most panel-specific topology work happens inside the **Markers and links** layer.

Fresh panels initialize with one **Markers and links** data layer so its configuration is available immediately in the panel editor.

## Selection

Click nodes or links to select and inspect them. Node search selects a node and moves the view to it. Clicking empty map space clears the selection and pinned inspection.

Selection is local to the Mapgl panel and requires no event-bus configuration. Mapgl does not publish or receive Grafana `DataSelectEvent` selections, and selecting a marker does not automatically select a row in another panel. The former custom `selectNode` event integration has been removed.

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
8. Reuse one **Edge ID** only when consecutive, datasource-ordered rows describe continuous portions of the same route.
9. Configure **Node Styles**, **Edge Styles**, and **Node Groups**.

New graph-mode panels start with a small mock topology until a real **Vertex A** field is configured. This lets you test styles and rendering before a datasource is ready.

## Markers and links layer

This layer renders:

- nodes with colors from **Node Styles**, node groups, and Grafana thresholds
- optional donut-chart sections for multiple node metrics
- auto-layout routed links in graph mode
- direct Arc links with optional side A and side B metrics

### Data model

Mapgl builds nodes and links from the same input records. It does not require one table for nodes and a separate table for edges.

Mapgl is datasource-agnostic. It can work with any Grafana datasource, as long as the final dataframe contains the fields selected in the layer editor.

In practice, this usually means:

- query any datasource supported by Grafana
- use Grafana transformations when needed
- produce a dataframe with node IDs, optional link targets, and optional coordinate fields
- include any additional fields you want to use as node or link properties, metrics, labels, tooltip fields, search fields, or node group match conditions

The processing flow is:

1. Mapgl reads the dataframe and collects nodes from **Vertex A**.
2. After nodes are known, Mapgl makes links from **Vertex B**.
3. Styling, labels, and tooltips are then applied from the properties carried by each record.

This is why a single row can both define a node and create a link from that node to another node.

When several **Markers and links** layers are configured, Mapgl composes them
in data-layer order into one graph. Each layer keeps its own **Data** matcher,
field mappings, styles, and LayerSwitcher entry. A link in one layer can target
a node supplied by another layer because link validation runs after nodes from
all configured graph layers are collected.

### Location and identity

These fields define how Mapgl builds the topology:

- **Vertex A**: unique node ID.
- **Vertex B**: target node ID or path array. If set, Mapgl draws links.
- **Edge ID**: optional link identity. Use a unique value for every parallel link that should stay separate. Reuse a value only for consecutive rows that form one continuous route; fields from each row remain available on its displayed route portion.
- **Vertex A namespace**: optional namespace for source nodes in graph mode.
- **Vertex B namespace**: optional namespace for target nodes in graph mode. It can be configured independently; an unset source namespace uses `external`.
- **Namespace layers separator**: one or two symbols used to split nested namespace values. Choose `.`, `,`, or `-`, or enter a custom separator. It appears when either namespace field is configured and defaults to `.`.
- Geo mode uses one shared `external` namespace; namespace field selections are ignored there.
- **Search by**: extra fields included in the panel search text.

Coordinates are not required for graph mode. They are only needed when you want Geo placement instead of auto-layout.

### Links and paths

For a simple link, set **Vertex B** to the target node ID.

For routed paths, **Vertex B** can contain a path array. Use this when the link should pass through intermediate nodes or coordinate waypoints. Exact path grammar is documented in [Reference](reference.md).

Examples:

```text
# Direct link
Vertex A=A, Vertex B=B

# One routed graph link
Vertex A=A, Vertex B=["A", "B", "C"], Edge ID=route-1

# One routed Geo link through a longitude/latitude waypoint
Vertex A=A, Vertex B=["A", [15, 55], "B"], Edge ID=geo-route-1
```

If an intermediate node ID does not exist, Mapgl skips that waypoint and keeps
the route between the remaining valid nodes. Missing source or final target
nodes still prevent the link from being created.

### Parallel links

Use **Edge ID** when the same **Vertex A -> Vertex B** pair can appear more than once and should stay as separate links.

Each parallel link needs its own **Edge ID** value. If repeated rows use the same edge key, Mapgl treats them as the same logical link.

In the open-source panel, parallel edge offset rendering is available in **abstract node graph** mode.

### Trace and service graph edges

For service dependency graphs and trace-like data, use **Vertex B** as the service path and **Edge ID** as the trace or branch key. Rows that share an **Edge ID** must be consecutive, remain in datasource order, and connect end-to-start. Mapgl displays them as one routed link, while styling and tooltip fields from each row remain associated with the corresponding route portion.

For example, a trace layer can use:

- **Vertex A**: source service
- **Vertex B**: service path, such as `["api-gateway", "order-service", "payment-service"]`
- **Edge ID**: trace branch ID shared by the consecutive span rows for that branch
- extra fields: duration, status, span IDs, method, cost, or other per-span properties

For example:

```text
Vertex A        Vertex B            Edge ID   duration_ms
api-gateway     payment-service     trace-42  18
payment-service postgres-primary    trace-42  41
```

The two rows are adjacent and the second begins where the first ends, so `trace-42` is displayed as one ordered route. Fields such as duration or cost remain available for the matching route portion in the edge tooltip.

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

Each group contains one or more match conditions. A condition can target:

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

Exact precedence and matching rules are documented in [Reference](reference.md).

### Icon render mode

`icon render mode` controls whether the selected SVG icon should stay unchanged or be recolored from the resolved node color.

Available modes:

- **None**: use the original icon colors from the SVG file.
- **Markup recolor**: rewrite SVG `fill` and `stroke` values in the markup and replace them with the resolved color.
- **Canvas tint**: draw the icon to a canvas and tint the rendered pixels with the resolved color.

Use **Markup recolor** for simple SVG icons that should become clean single-color icons. Use **Canvas tint** when markup replacement is unreliable but rendered-pixel tinting looks correct. Use **None** when the icon should preserve its original multicolor artwork.

### Recommended pattern

For most dashboards, the cleanest setup is:

1. Use **Node Styles -> Color** with a metric field and Grafana thresholds.
2. Add node groups that match on **`thrColor`** for severity-aware behavior.
3. Add extra field matches such as site, role, vendor, or status class when you need more specific icons or sizing.
4. Only set **group color** when you intentionally want to override threshold color.

### Example

Assume:

- node color metric is `severity`
- Grafana thresholds make `severity=0` green, `1` yellow, `2` red
- group `Routers` matches `role=router` and sets icon `router`
- group `Critical` matches `thrColor=red` and sets color `red`

Result:

- a healthy router gets the **router icon** from `Routers`
- a critical router gets the **router icon** from `Routers`
- the same critical router gets the **red color** from `Critical`
- a non-router critical node still stays **red** because thresholds already resolved it red

### Node tags

In **Markers and links → Node Groups**, enable **Apply** and map **Tags** to a field containing a `string` or `string[]`. The legend lists tags by visible node group; tags shared between groups appear once in **Shared**. Tag selections filter nodes alongside node-group visibility; reset a row to clear its selection. Links and arcs remain visible only when both endpoints pass node filters. Layers without a **Tags** mapping do not contribute legend items and pass the tag filter.

## Edge styles

Use **Edge Styles** when `Vertex B` is configured:

- arrow direction and flow animation
- line width
- color
- text for edge labels

Arrow direction controls flow direction. Forward moves from source to target, Reverse moves toward the source, and Both moves from the complete curve's midpoint toward both ends. Focused edges animate by default. Arc-link blob animation runs on every visible arrowed arc regardless of **Other -> Edge labels and animation always on**. That option keeps labels visible and enables idle animation for routed curves; while focus is active, only focused edges animate.

If you enable **Arc styles**, Mapgl can style side A and side B independently and use a capacity field for metric normalization. Each side has its own **Text label** and **Font size** controls: side A labels the source end and side B the target end. Fixed, Field and Template text can use a different field from the side's color. Grafana units, mappings and decimals still apply. **Edge Styles -> Text label** supplies the middle label in routed and non-routed modes.

Focusing an edge reveals and emphasizes its configured labels even when **Other -> Edge labels and animation always on** is off. The setting shows labels without focus and controls idle routed-curve animation. The Label layer and graph/group/edge visibility still apply. Dense focused labels can move or stack to stay visible; blank labels are omitted.

An Arc link tapers continuously from side A's line width at the source to side B's line width at the target.

Field-driven line width uses the same endpoint semantics as node size: Min is rendered at the normalized low end and Max at the normalized high end. A Min value greater than Max creates a descending scale.

For paths crossing several namespaces, select a namespace array field in **Vertex A namespace**. Each array lists one namespace per path node in order, including both endpoints; coordinate waypoints do not consume entries. JSON string arrays are supported. **Vertex B namespace** remains visible when Vertex B is configured; array rows ignore its value. Existing scalar namespace fields keep their A/B behavior and saved configuration paths.

If an array names an unknown namespace, all path nodes fall back to the first entry's namespace. Ensure those node IDs exist there; invalid array shapes and unresolved nodes appear in graph diagnostics.

## Inspect nodes and links

Node group legend items toggle independently: click A, then B, to show both groups. Click an item again to remove only that selection. When the final group selection is cleared, all groups are eligible again. Annotations has a separate toggle that only shows or hides the annotation overlay.

Layer and namespace visibility still apply. A connection appears only when both logical endpoints pass those controls and the legend selection. 

Hover a node or link to read its displayed data properties. Click it to pin the tooltip so you can copy values, follow configured data links or expand its incoming/outgoing connection lists. Selecting a listed connection inspects that link; hovering it temporarily highlights the relation. Close the tooltip or click empty canvas to dismiss pinned inspection.

Tooltip values keep Grafana's native field display names, units, decimals, mappings and visibility settings. A picked route portion shows that portion's data; a whole-link arc shows the link's primary row.

## Other panel options

Outside the layer editor:

- **Layer switcher**: show or hide the layer toggle UI.
- **Edge legend**: show legend for edge thresholds.
- **Groups legend**: show legend for node groups.
- **Hide diagnostic messages**: suppress graph-frame diagnostic alerts in dashboard and panel edit mode.
- **Meters for sizing**: scale sizes in Geo mode by map zoom.
- **VertexA name label in alert annotation**: field name used in alert annotation labels.

## Node Graph ortho autolayout options

These settings are shown in **Basemap layer** when **Node Graph ortho** is selected:

- **Layout engine**: MSAGL (default) or ELK. The selected engine loads on demand.
- **Node cards**: draw labels as cards above node circles, with edges attached to the card borders. Off by default.
- **Edge routing**: choose **Splines** for `SugiyamaSplines` or **Rectilinear**.
- **Layout direction**: choose the layer flow direction: right-to-left, left-to-right, top-to-bottom, or bottom-to-top.
- **Layer separation**: distance between adjacent layout layers. In the default right-to-left layout this mostly changes horizontal spacing and edge length.
- **Node separation**: distance between nodes within the same layout layer. In the default right-to-left layout this mostly changes vertical spacing.

### ELK layout tradeoffs

Choose **ELK** when you need coordinated flow across namespace boundaries. It lays out namespace children together using `INCLUDE_CHILDREN`; MSAGL remains the default engine.

ELK uses Brandes–Köpf node placement with Coffman–Graham layering to reduce layout time while retaining bounded columns and cross-namespace flow. Compared with the former Network Simplex placement, some topologies may have longer edges, more whitespace, or a taller layout, especially with many edges spanning several layers, differently sized cards, or converging and diverging branches. These are potential visual tradeoffs, not guaranteed regressions; layout quality and runtime depend on the graph.

If an ELK layout looks too spread out, try **Layer separation** and **Node separation**, or compare the same graph with **MSAGL**. Changing spacing does not restore Network Simplex optimization; the placement strategy is internal and is not an editor option.

## Practical advice

- Start with one **Markers and links** layer and get **Vertex A** and **Vertex B** working first.
- Use native Grafana thresholds for the base severity model.
- Use groups mainly for icon and size escalation.
- Add group color overrides where threshold color is not enough, and to make node group labeled in the legend
- Use unique **Edge ID** values for parallel links.
- If group results look unexpected, check whether multiple groups match the same node. Mixed icon/color outcomes are valid behavior in Mapgl.
