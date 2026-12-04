[//]: # ([![YOUTUBE]&#40;https://img.shields.io/youtube/channel/subscribers/UCxjo9tNt0ApLBpB46m49wvw&#41;]&#40;https://www.youtube.com/@mapgraf&#41;)
[![Downloads](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fgrafana.com%2Fapi%2Fplugins%2Fvaduga-mapgl-panel&query=%24.downloads&logo=grafana&label=downloads)](https://grafana.com/grafana/plugins/vaduga-mapgl-panel)
[![Project Site](https://img.shields.io/badge/Project-site-blue)](https://mapgl.org)
[![Discord](https://img.shields.io/discord/973739619118088232?logo=discord&logoColor=%232490D7)](https://discord.gg/DZCAfzYwjC)
[![Telegram Url](https://img.shields.io/badge/Telegram-blue?logo=telegram)](https://t.me/mapgrafana)
[✉️][email]

Mapgl Panel plugin dev environment

![Network map with node cards](src/img/screenshots/screenshot1.png)

Read the [Mapgl panel documentation](catalog-docs/index.md) for configuration, data formats, and examples.

### Get started with provisioned dashboards

1. Install dependencies

   ```bash
   npm install
   ```

2. Build plugin in development mode and run in watch mode

   ```
   npm run dev
   ```

3. Build plugin in production mode

   ```bash
   npm run build
   ```

4. Spin up a Grafana instance and run the plugin inside it (using Docker)

   ```bash
   docker compose up --build
   ```

[email]: mailto:arbitr38@gmail.com
