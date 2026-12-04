# Mapgl catalog documentation

Update these pages when a change affects what a Mapgl panel user can configure or observe. Check the current editor labels and behavior against the OSS source and dashboards. Put setup and configuration under `options/`, the input contract under `data-formats/`, reusable configurations under `examples/`, and diagnostics in `troubleshooting.md`.

## Behavior reference

Read the relevant pages when changing or investigating panel behavior. Check the implementation when documentation and code disagree, and update the affected pages with the behavior change.

- [Panel setup and field mappings](options/index.md) and [nodes and links](options/nodes-and-links.md) cover editor workflows.
- [Data formats](data-formats/index.md) covers field semantics, frame selection, and the dataframe contract.
- [Identity and namespaces](data-formats/identity.md) covers node deduplication and namespace resolution.
- [Links and routes](data-formats/links-and-routes.md) covers edge identity, parallel links, paths, and ordered multi-row routes.
- [Modes and defaults](options/defaults.md) and [layout](options/layout.md) cover mode selection, defaults, and graph layout.
- [Styles](options/styles.md) and [node styling rules](options/node-styling-rules.md) cover visual configuration, scaling, group matching, and precedence.
- [Selection and inspection](options/inspection.md) covers interaction and displayed graph data.
- [Troubleshooting](troubleshooting.md) covers graph diagnostics.
- [Examples](examples/index.md) and [network map cards](examples/network-map-cards.md) show input and panel configurations.

## Authoring

Give each page a title, description, and unique sidebar position within its folder. Use level-two headings for page sections and keep the **Basic example** heading in `examples/index.md`. Reference local screenshots in `img/` with relative paths and descriptive alt text. Use WebP for screenshots.

Run `npm run docs:validate` before submitting changes. Use `npm run docs:serve` to preview pages and navigation.
