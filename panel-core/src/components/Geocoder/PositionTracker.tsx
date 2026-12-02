import React, { useCallback, useRef } from 'react';
import copy from 'copy-to-clipboard';
import { DeckWidgetButton } from '../Widgets/DeckWidgetButton';

export const PositionTracker = ({ isLogic, selectedCoord }: { isLogic: boolean; selectedCoord?: any }) => {
  const coordinatesRef = useRef<HTMLSpanElement | null>(null);
  const lonRef = useRef<HTMLSpanElement | null>(null);
  const latRef = useRef<HTMLSpanElement | null>(null);

  const selectNode = useCallback((el: HTMLElement | null) => {
    if (!el) {
      return;
    }
    const range = document.createRange();
    range.selectNodeContents(el); // or selectNode(el) if you prefer including the element wrapper
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, []);

  const coords = selectedCoord?.coordinates?.length ? selectedCoord : { coordinates: [' ', ' '], type: 'Point' };

  const formatCoordinate = (value: unknown) => {
    if (typeof value === 'number') {
      return value.toFixed(6);
    }

    if (typeof value === 'string') {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed.toFixed(6) : value;
    }

    return value;
  };

  const formattedLon: any = formatCoordinate(coords.coordinates?.[0]);
  const formattedLat: any = formatCoordinate(coords.coordinates?.[1]);

  return (
    <div>
      <span onDoubleClick={() => selectNode(coordinatesRef.current)}>
        {!isLogic && (
          <DeckWidgetButton
            icon="copy"
            label="Copy GeoJSON"
            onClick={() => {
              copy(JSON.stringify(selectedCoord) ?? '');
            }}
          />
        )}
        &nbsp;
        <span ref={coordinatesRef}>
          [
          <span
            onClick={(e) => {
              e.stopPropagation();
              selectNode(lonRef.current);
            }}
          >
            <span ref={lonRef}>{formattedLon}</span>
          </span>
          ,
          <span
            onClick={(e) => {
              e.stopPropagation();
              selectNode(latRef.current);
            }}
          >
            <span ref={latRef}>{formattedLat}</span>
          </span>
          ]
        </span>
        &nbsp;{isLogic ? 'x,y' : 'lon,lat'}
      </span>
    </div>
  );
};
