import React from 'react';
import { PositionTracker } from '@vaduga/mapgl-core/components';
import { StateTime } from '../components/Geocoder/StateTime';

export function PositionStatus({
  className,
  hasAnnotations,
  time,
  isLogic,
  selectedCoord,
}: {
  className: string;
  hasAnnotations: boolean;
  time: number;
  isLogic: boolean;
  selectedCoord: any;
}) {
  return (
    <div className={className}>
      {hasAnnotations && <StateTime time={time} />}
      {!isLogic && <PositionTracker isLogic={isLogic} selectedCoord={selectedCoord} />}
    </div>
  );
}
