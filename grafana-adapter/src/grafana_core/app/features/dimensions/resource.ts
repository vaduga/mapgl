import { DataFrame } from '@grafana/data';
import { ResourceDimensionConfig, ResourceDimensionMode } from '@grafana/schema';

import { DimensionSupplier, ResourceFolderName } from './types';
import { findField, getLastNotNullFieldValue } from './utils';
import { CiscoIcons, DatabaseIcons, NetworkingIcons } from '../../../../editor/Groups/data/iconOptions';

declare const __webpack_public_path__: string;
export function getPublicOrAbsoluteUrl(v: string, pluginId = 'vaduga-mapgl-panel'): string {
  if (!v) {
    return '';
  }

  if (/^https?:\/\//i.test(v) || isBundledIconUrl(v, pluginId)) {
    return v;
  }
  if (v.includes(':')) {
    return '';
  }
  return v.startsWith(ResourceFolderName.Custom) ? v : `public/plugins/${pluginId}/img/icons/${v}.svg`;
}

export function getResourceDisplayName(name: string): string {
  return name.replace(/\.(svg|png|gif)$/i, '') || name;
}

export function isBundledIcon(value: string): boolean {
  const [folder, name, extra] = value.split('/');
  if (!name || extra !== undefined) {
    return false;
  }

  switch (folder) {
    case 'cisco':
      return CiscoIcons.includes(name);
    case 'databases':
      return DatabaseIcons.includes(name);
    case 'networking':
      return NetworkingIcons.includes(name);
    default:
      return false;
  }
}

export function isBundledIconUrl(src: string, pluginId: string): boolean {
  if (!src) {
    return false;
  }

  try {
    const url = new URL(src, document.baseURI);
    if (!/^https?:$/.test(url.protocol) || !url.pathname.endsWith('.svg')) {
      return false;
    }

    const catalogs = [new URL(`public/plugins/${pluginId}/img/icons/`, document.baseURI)];
    if (typeof __webpack_public_path__ === 'string' && __webpack_public_path__) {
      const pluginAssets = new URL(__webpack_public_path__, document.baseURI);
      catalogs.push(new URL('img/icons/', pluginAssets));
    }

    return catalogs.some(
      (catalog) =>
        url.origin === catalog.origin &&
        url.pathname.startsWith(catalog.pathname) &&
        isBundledIcon(url.pathname.slice(catalog.pathname.length, -4))
    );
  } catch {
    return false;
  }
}
