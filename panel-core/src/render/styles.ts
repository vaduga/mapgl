import { css, keyframes } from '@emotion/css';
import { getDeckWidgetSkin } from '../components/Widgets/deck-widget-skin';

const layoutLoadingSpin = keyframes({
  to: {
    transform: 'rotate(360deg)',
  },
});

const dropdown = 'var(--theme-z-index-dropdown, 1000)';
const backgroundSecondary = 'var(--theme-background-secondary, #f4f5f5)';
const spacing = 'var(--theme-spacing-1, 8px)';
const spacingHalf = 'var(--theme-spacing-0-5, 4px)';
const spacingQuarter = 'var(--theme-spacing-0-25, 2px)';
const spacingThreeQuarters = 'var(--theme-spacing-0-75, 6px)';
const spacingTwo = 'var(--theme-spacing-2, 16px)';
const buttonSize = 'var(--button-size, 28px)';

const legendFontSize = 'var(--theme-font-size-small, 12px)';

export const getStyles = () => ({
  container: css({
    // Allow DeckGL widgets to stack independently of the map canvas.
    '> #deckgl-wrapper': {
      zIndex: 'auto !important',
    },
    '.deck-widget-container': {
      zIndex: `calc(${dropdown} + 1)`,
    },
    backgroundColor: backgroundSecondary,
  }),
  geoContainer: css({
    backgroundColor: 'transparent',
    '.maplibregl-map': {
      zIndex: 'auto !important',
      fontFamily: 'inherit',
    },
    '.maplibregl-ctrl-attrib': {
      fontSize: legendFontSize,
      background: backgroundSecondary,
      borderRadius: 4,
      paddingLeft: spacingHalf,
    },
    '.maplibregl-ctrl-attrib-button': {
      float: 'right',
      listStyle: 'none',
      cursor: 'pointer',
      textAlign: 'center',
      width: 20,
      '&::before': { content: '"ⓘ"' },
    },
    '.maplibregl-ctrl-attrib-inner': {
      display: 'inline',
    },
    '#deckgl-overlay': {
      zIndex: 1,
    },
  }),
  graphDiagnostics: css({
    position: 'absolute',
    top: spacing,
    left: '50%',
    zIndex: dropdown,
    width: 'min(560px, calc(100% - ' + spacingTwo + '))',
    transform: 'translateX(-50%)',
    display: 'grid',
    gap: spacing,
  }),
  graphEmptyState: css({
    position: 'absolute',
    top: '50%',
    left: '50%',
    zIndex: dropdown,
    width: 'min(560px, calc(100% - ' + spacingTwo + '))',
    transform: 'translate(-50%, -50%)',
  }),
  yamap: css({
    width: '100%',
    height: '100%',
    zIndex: -1,
    position: 'absolute',
    isolation: 'isolate',
    inset: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
  }),
  geocoder: css({
    display: 'flex',
    flexDirection: 'row-reverse',
    position: 'absolute',
    right: 'var(--theme-spacing-1-7, 14px)',
    top: spacingTwo,
  }),
  fullscreen: css({
    ...getDeckWidgetSkin(),
    zIndex: dropdown,
    position: 'absolute',
    top: spacing,
    right: spacing,
  }),
  layoutLoading: css({
    ...getDeckWidgetSkin(),
    zIndex: dropdown,
    position: 'absolute',
    top: spacing,
    left: spacing,
    'button.deck-widget-spinner': {
      cursor: 'default',
    },
    'button.deck-widget-spinner .deck-widget-icon': {
      animation: layoutLoadingSpin + ' 1s linear infinite',
      mask: "url(\"data:image/svg+xml,%3Csvg%20viewBox%3D'0%200%2024%2024'%20xmlns%3D'http://www.w3.org/2000/svg'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'M21%2012a9%209%200%201%201-6.219-8.56'%2F%3E%3C%2Fsvg%3E\") center / 70% 70% no-repeat",
      WebkitMask:
        "url(\"data:image/svg+xml,%3Csvg%20viewBox%3D'0%200%2024%2024'%20xmlns%3D'http://www.w3.org/2000/svg'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'M21%2012a9%209%200%201%201-6.219-8.56'%2F%3E%3C%2Fsvg%3E\") center / 70% 70% no-repeat",
    },
  }),
  layerSwitcher: css({
    zIndex: dropdown,
    position: 'absolute',
    top: 'var(--theme-spacing-7, 56px)',
    left: 0,
    overflow: 'hidden',
    pointerEvents: 'all',
  }),
  legendStack: css({
    zIndex: dropdown,
    position: 'absolute',
    bottom: spacingQuarter,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    pointerEvents: 'none',
  }),
  legendRow: css({
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    fontSize: legendFontSize,
    columnGap: spacingQuarter,
    rowGap: spacingQuarter,
    padding: spacingQuarter,
    pointerEvents: 'all',
    background: backgroundSecondary,
    '& .legend-entry': {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 'calc(' + spacingQuarter + ' * 1.3)',
      padding: spacingQuarter + ' ' + spacingThreeQuarters,
      paddingLeft: spacingHalf,
      border: 0,
      borderRadius: 4,
      background: 'transparent',
      color: 'inherit',
      fontSize: legendFontSize,
      '&::before': {
        content: '""',
        width: 8,
        height: 8,
        backgroundColor: 'var(--legend-icon-color, currentColor)',
        opacity: 0.55,
        clipPath: 'polygon(0 50%, 50% 0, 100% 0, 100% 50%, 50% 100%)',
        maskImage: 'radial-gradient(circle at 75% 25%, transparent 0 0.75px, black 1px)',
      },
      '&[data-circle="true"]::before': { borderRadius: '50%', clipPath: 'none', maskImage: 'none' },
      '&[data-dash="true"]::before': {
        width: 14,
        height: 4,
        flexBasis: 14,
        borderRadius: 2,
        opacity: 0.85,
        clipPath: 'none',
        maskImage: 'none',
      },
      '&[aria-pressed="true"]': {
        background: 'color-mix(in srgb, var(--legend-icon-color, currentColor) 16%, transparent)',
        '&::before': { opacity: 1 },
      },
    },
    '& button': { cursor: 'pointer' },
    '& .legend-reset': {
      display: 'inline-grid',
      placeItems: 'center',
      width: spacingTwo,
      height: spacingTwo,
      padding: 0,
      border: 0,
      borderRadius: '50%',
      background: 'color-mix(in srgb, currentColor 8%, transparent)',
      color: 'inherit',
      fontSize: 10,
      lineHeight: 1,
      opacity: 0.7,
      '&:enabled:hover': { opacity: 1 },
      '&:disabled': { background: 'transparent', opacity: 0.7, cursor: 'default' },
    },
  }),
  timeNcoords: css({
    position: 'absolute',
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    gap: spacing,
    fontSize: 'calc(var(--theme-font-size-small, 12px) * 0.85)',
    lineHeight: 1,
    top: spacing,
    right: 'calc(' + spacing + ' + ' + buttonSize + ' + ' + spacing + ')',
    whiteSpace: 'nowrap',
    pointerEvents: 'all',
  }),
});
