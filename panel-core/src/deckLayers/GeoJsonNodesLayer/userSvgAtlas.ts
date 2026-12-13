import { getNodeIconAtlasSourceSize, getPackedSvgIcon } from './svgIconAtlas';
import { getMaxNodeIconSizesByVariant } from './nodeGeometry';
import { toRgbaString } from '../utils/color';
import { decodeAtlasImage, getTintedSvgIcon, resolveSvgTintMode, type SvgIconRecord, type SvgTintMode } from '../utils/svg';

export type UserSvgVariantKeyInput = {
  iconName?: string;
  tintMode: string;
  tintColor?: string;
  revision: number;
};

export type UserSvgAtlasDiagnostics = {
  ownershipGeneration: string;
  activeKeys: readonly string[];
  entryCount: number;
  sourceTier: number;
  width: number;
  height: number;
  estimatedRgbaBytes: number;
};

export type UserSvgAtlasPlan = {
  sourceTier: number;
  diagnostics: UserSvgAtlasDiagnostics;
};

export type UserSvgAtlasEntry = {
  key: string;
  url: string;
  width: number;
  height: number;
};

export type UserSvgIconMapping = Record<string, { x: number; y: number; width: number; height: number; mask: boolean }>;

export type UserSvgAtlas = {
  width: number;
  height: number;
  images: Array<{ url: string; x: number; y: number; width: number; height: number }>;
  iconMapping: UserSvgIconMapping;
};

export const BLANK_USER_SVG_ICON = '__blank_user_svg__';

const ICON_ATLAS_BUFFER = 4;
const ICON_ATLAS_WIDTH = 1024;

export const getUserSvgVariantKey = ({
  iconName,
  tintMode,
  tintColor,
  revision,
}: UserSvgVariantKeyInput): string | undefined => {
  if (!iconName) {
    return undefined;
  }

  return `svg:${iconName}:${revision}:${tintMode}:${tintColor ?? 'base'}`;
};

export const createUserSvgAtlasPlan = (
  maxSizesByVariant: ReadonlyMap<string, number>,
  options: { revision: number; devicePixelRatio?: number; qualityMargin?: number }
): UserSvgAtlasPlan => {
  const activeKeys = [...maxSizesByVariant.keys()].sort();
  if (!activeKeys.length) {
    return {
      sourceTier: 0,
      diagnostics: {
        ownershipGeneration: `${options.revision}:empty`,
        activeKeys,
        entryCount: 0,
        sourceTier: 0,
        width: 0,
        height: 0,
        estimatedRgbaBytes: 0,
      },
    };
  }

  const entryCount = activeKeys.length;
  const requiredDisplaySize = Math.max(1, ...maxSizesByVariant.values());
  const sourceTier = getNodeIconAtlasSourceSize(entryCount, {
    requiredDisplaySize,
    devicePixelRatio: options.devicePixelRatio,
    qualityMargin: options.qualityMargin,
  });
  const cellSize = sourceTier + ICON_ATLAS_BUFFER;
  const width = ICON_ATLAS_WIDTH;
  const columns = Math.max(1, Math.floor(width / cellSize));
  const height = Math.ceil(entryCount / columns) * cellSize;

  return {
    sourceTier,
    diagnostics: {
      ownershipGeneration: `${options.revision}:${sourceTier}:${activeKeys.join('|')}`,
      activeKeys,
      entryCount,
      sourceTier,
      width,
      height,
      estimatedRgbaBytes: width * height * 4,
    },
  };
};

export const createUserSvgAtlas = (plan: UserSvgAtlasPlan, entries: readonly UserSvgAtlasEntry[]): UserSvgAtlas => {
  const { width: atlasWidth, height: atlasHeight } = plan.diagnostics;
  if (!plan.sourceTier || !plan.diagnostics.entryCount) {
    return { width: 0, height: 0, images: [], iconMapping: {} };
  }

  const entriesByKey = new Map(entries.map((entry) => [entry.key, entry]));
  const cellSize = plan.sourceTier + ICON_ATLAS_BUFFER;
  const columns = Math.max(1, Math.floor(plan.diagnostics.width / cellSize));
  const iconMapping: UserSvgIconMapping = {
    [BLANK_USER_SVG_ICON]: { x: plan.sourceTier + 2, y: 1, width: 1, height: 1, mask: false },
  };
  const images: UserSvgAtlas['images'] = [];

  plan.diagnostics.activeKeys.forEach((key, keyIndex) => {
    const entry = entriesByKey.get(key);
    if (!entry) {
      iconMapping[key] = iconMapping[BLANK_USER_SVG_ICON];
      return;
    }

    const slotIndex = keyIndex;
    const slotX = (slotIndex % columns) * cellSize;
    const slotY = Math.floor(slotIndex / columns) * cellSize;
    const width = Math.max(1, Math.min(plan.sourceTier, Math.round(entry.width)));
    const height = Math.max(1, Math.min(plan.sourceTier, Math.round(entry.height)));
    const x = slotX + Math.floor((plan.sourceTier - width) / 2);
    const y = slotY + Math.floor((plan.sourceTier - height) / 2);

    iconMapping[key] = { x, y, width, height, mask: false };
    images.push({ url: entry.url, x, y, width, height });
  });

  return { width: atlasWidth, height: atlasHeight, images, iconMapping };
};

const isCanvasTintPending = (
  svgIcon: SvgIconRecord | undefined,
  tintColor: string | undefined,
  resolvedTintMode: SvgTintMode,
  renderSize: number
) => {
  if (resolvedTintMode !== 'canvasTint' || !svgIcon || !tintColor) {
    return false;
  }

  return !svgIcon.colorVariants?.[`canvasTint:${tintColor}:${renderSize}`];
};

export function createNodeSvgAtlas(
  activePointProperties: any[] | Record<string, any> | undefined,
  svgIcons: Readonly<Record<string, SvgIconRecord>>,
  svgIconRevision: number,
  onSvgIconReady?: () => void
) {
  const resolveUserSvgVariant = (properties: any) => {
    const { group } = properties?.style || {};
    const iconName = group?.iconName;
    const svgIcon = iconName && svgIcons[iconName];
    const requestedTintMode = group?.svgTintMode ?? 'none';
    const tintMode = resolveSvgTintMode(svgIcon, requestedTintMode);
    const requestedTintColor = group?.color ? toRgbaString(group.color) : properties?.thrColor;
    const tintColor = tintMode === 'none' ? undefined : requestedTintColor;
    const key = svgIcon
      ? getUserSvgVariantKey({ iconName, tintMode, tintColor, revision: svgIconRevision })
      : undefined;

    return { key, svgIcon, tintMode, tintColor };
  };

  const maxIconSizesByVariant = getMaxNodeIconSizesByVariant(activePointProperties, (properties) => {
    return resolveUserSvgVariant(properties).key;
  });
  const userSvgAtlasPlan = createUserSvgAtlasPlan(maxIconSizesByVariant, {
    revision: svgIconRevision,
    devicePixelRatio: globalThis.devicePixelRatio ?? 1,
  });
  const packedIconSize = userSvgAtlasPlan.sourceTier;
  const activeProperties = Object.values(activePointProperties ?? {}) as any[];
  const userSvgAtlasEntries: UserSvgAtlasEntry[] = [];
  const collectedUserSvgKeys = new Set<string>();

  for (const properties of activeProperties) {
    const { key, svgIcon, tintMode, tintColor } = resolveUserSvgVariant(properties);
    if (!key || collectedUserSvgKeys.has(key)) {
      continue;
    }
    collectedUserSvgKeys.add(key);

    const tintedSvgIcon = getTintedSvgIcon(svgIcon, tintColor, {
      mode: tintMode,
      onReady: onSvgIconReady,
      renderSize: tintMode === 'canvasTint' ? packedIconSize : undefined,
    });
    const canvasTintPending = isCanvasTintPending(svgIcon, tintColor, tintMode, packedIconSize);
    const packedSvgIcon =
      tintMode === 'canvasTint' && !canvasTintPending ? tintedSvgIcon : getPackedSvgIcon(tintedSvgIcon, packedIconSize);

    if (packedSvgIcon?.svgDataUrl && packedSvgIcon.width && packedSvgIcon.height) {
      userSvgAtlasEntries.push({
        key,
        url: packedSvgIcon.svgDataUrl,
        width: packedSvgIcon.width,
        height: packedSvgIcon.height,
      });
    }
  }
  const userSvgAtlas = createUserSvgAtlas(userSvgAtlasPlan, userSvgAtlasEntries);

  return {
    atlas: userSvgAtlas,
    getIcon: (feature: { properties: any }) => resolveUserSvgVariant(feature.properties).key ?? BLANK_USER_SVG_ICON,
  };
}

export type DecodedUserSvgAtlas = {
  key: string;
  image: Promise<HTMLCanvasElement>;
  mapping: Promise<UserSvgIconMapping | undefined>;
};

async function paintUserSvgAtlas(atlas: UserSvgAtlas): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = atlas.width;
  canvas.height = atlas.height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Unable to paint the node SVG atlas');
  }

  // Firefox can finish decoding an SVG atlas while its nested SVG images are
  // still blank. Decode each cell directly and preserve the planned geometry.
  const sources = await Promise.all(atlas.images.map(({ url }) => decodeAtlasImage(url).catch(() => undefined)));
  atlas.images.forEach(({ x, y, width, height }, index) => {
    const source = sources[index];
    if (!source?.naturalWidth || !source.naturalHeight) {
      return;
    }
    const scale = Math.min(width / source.naturalWidth, height / source.naturalHeight);
    const fittedWidth = source.naturalWidth * scale;
    const fittedHeight = source.naturalHeight * scale;
    context.drawImage(source, x + (width - fittedWidth) / 2, y + (height - fittedHeight) / 2, fittedWidth, fittedHeight);
  });
  return canvas;
}

export function createDecodedUserSvgAtlas(
  atlas: UserSvgAtlas,
  previous?: DecodedUserSvgAtlas
): DecodedUserSvgAtlas | undefined {
  if (!atlas.width || !atlas.height) {
    return undefined;
  }

  const key = JSON.stringify(atlas);
  if (previous?.key === key) {
    return previous;
  }

  const image = paintUserSvgAtlas(atlas);
  return {
    key,
    image,
    mapping: image.then(() => atlas.iconMapping, () => undefined),
  };
}
