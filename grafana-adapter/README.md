# @vaduga/mapgl-grafana-adapter

Public Grafana integration for `@vaduga/mapgl-core`, shared by OSS and extended plugin shells. This package depends on core; core never imports the adapter. Extension code is supplied through feature registration and host service closures.

## Data binding and graph updates

`GrafanaGraphPipeline` captures datasource values under a revision and processes **Markers and links** layers in panel order. It binds neutral topology sources, compiles each layer’s visual channels once, and updates its core controller. Its accepted `sourceResolver` resolves primary and contributing rows only for the committed revision.

The adapter owns frame matching, location discovery, field configuration, display processors, mappings, thresholds, theme colors, and gauge formatting. Display processing leaves source fields unchanged. Core receives indexed sources and compiled channels.

## Panel lifetime

`MapPanelRuntime` starts source work before viewport attachment. It supplies visibility and a synchronous graph commit hook to the controller. The runtime owns panel resources, including workers and icons. The controller publishes the accepted scene and status.

Subscriptions and store connections start after React commit. `GrafanaRuntimeSubscriptions.stopGraphSubscriptions()` cancels graph-bound providers while retaining selection bindings and panel transports. Full disposal releases all three. Setup after disposal recreates panel features and resources.

## Grafana presentation

The adapter provides the plugin factory, editors, tooltip and data-link UI, legends, native events, Grafana-served resources, and fullscreen portal relocation. Each plugin shell owns its saved-panel settings.

Grafana annotation/time behavior remains optional and platform-specific. It produces `overlayColor` plus opaque `metadata.grafanaAnnotations`; shared render primitives consume only prepared colors. The adapter publishes copied annotation buffers for the captured scene generation.

Render orchestration belongs to core. The Grafana adapter translates native layers into neutral secondary descriptors, translates legend actions into scene commands, and resolves tooltip/source rows through native provenance. Both Grafana shells use `PanelRenderSession` and `render/react` directly.

## Development and packaging

Run `npm run build` from the OSS repository root to build the plugin directly from both workspace packages. See the [core integration guide](../panel-core/docs/core-integration.md) for the shared runtime and rendering contracts.

Use `npm run core:pack` only when preparing versioned archives. It builds core first, then the adapter, and produces a content-hashed archive for each package.
