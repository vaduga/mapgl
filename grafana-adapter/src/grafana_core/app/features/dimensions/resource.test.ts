import { getPublicOrAbsoluteUrl, isBundledIconUrl } from './resource';

const pluginId = 'vaduga-mapgl-panel';
const runtime = globalThis as typeof globalThis & { __webpack_public_path__?: string };
const cdnRoot = 'https://assets.example.test/plugins/vaduga-mapgl-panel/2.13.6/';

describe('bundled icon preview URLs', () => {
  afterEach(() => {
    delete runtime.__webpack_public_path__;
  });

  it('recognizes the local catalog without a runtime asset base', () => {
    const src = getPublicOrAbsoluteUrl('cisco/ace', pluginId);
    expect(isBundledIconUrl(src, pluginId)).toBe(true);
  });

  it('recognizes the exact runtime CDN catalog and preserves CDN URLs', () => {
    runtime.__webpack_public_path__ = cdnRoot;
    const src = `${cdnRoot}img/icons/cisco/ace.svg?version=1`;

    expect(isBundledIconUrl(src, pluginId)).toBe(true);
    expect(getPublicOrAbsoluteUrl(src, pluginId)).toBe(src);
    expect(isBundledIconUrl(getPublicOrAbsoluteUrl('cisco/ace', pluginId), pluginId)).toBe(true);
  });

  it.each([
    'https://other.example.test/plugins/vaduga-mapgl-panel/2.13.6/img/icons/cisco/ace.svg',
    'https://assets.example.test/other-plugin/img/icons/cisco/ace.svg',
    `${cdnRoot}img/icons-extra/cisco/ace.svg`,
    `${cdnRoot}img/icons/cisco/not-in-catalog.svg`,
  ])('keeps %s on the custom preview path', (src) => {
    runtime.__webpack_public_path__ = cdnRoot;
    expect(isBundledIconUrl(src, pluginId)).toBe(false);
  });
});
