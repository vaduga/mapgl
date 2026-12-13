import React, { useEffect, useState, type CSSProperties } from 'react';
import { textUtil } from '@grafana/data';
import { addSVGattributes, svgToDataURL } from '@vaduga/mapgl-core/deckLayers/utils';
import { t } from '@vaduga/mapgl-core/utils/i18n';

interface Props {
  src: string;
  bundled?: boolean;
  className: string;
  style?: CSSProperties;
}

type Preview = { source: string; image?: string };

function sanitizePreview(markup: string): string | undefined {
  const { svgText } = addSVGattributes(markup, true);
  const sanitized = textUtil.sanitizeSVGContent(svgText);
  const svg = new DOMParser().parseFromString(sanitized, 'text/html').body.querySelector(':scope > svg');
  const shapes = svg?.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon, text, image, use');
  if (svg && Array.from(shapes ?? []).some((shape) => !shape.closest('defs, symbol, clipPath, mask, pattern, marker'))) {
    return svgToDataURL(new XMLSerializer().serializeToString(svg));
  }
  return undefined;
}

export function ResourceIconPreview({ src, bundled, className, style }: Props) {
  const [preview, setPreview] = useState<Preview>();
  const [failedSrc, setFailedSrc] = useState<string>();
  const image = bundled ? src : preview?.source === src ? preview.image : undefined;

  useEffect(() => {
    if (bundled || !src) {
      return undefined;
    }

    const controller = new AbortController();
    fetch(src, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error('SVG preview request failed');
        }
        return response.text();
      })
      .then((markup) => {
        if (!controller.signal.aborted) {
          setPreview({ source: src, image: sanitizePreview(markup) });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setPreview({ source: src });
        }
      });
    return () => controller.abort();
  }, [bundled, src]);

  if (image && failedSrc !== image) {
    return <img src={image} alt="" className={className} style={style} onError={() => setFailedSrc(image)} />;
  }

  if (src && !bundled && preview?.source !== src) {
    return <span className={className} />;
  }

  const unavailable = t('dimensions.resource-picker.preview-unavailable', 'Preview unavailable');
  return (
    <span className={className} role="img" aria-label={unavailable} title={unavailable}>
      –
    </span>
  );
}
