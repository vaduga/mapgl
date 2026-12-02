import { OrbitController } from '@deck.gl/core';

export const GRAPH_TOP_DOWN_ROTATION = 90;
export const GRAPH_MAX_TILT = 75;

export class GraphOrbitController extends OrbitController {
  constructor(...args: ConstructorParameters<typeof OrbitController>) {
    super(...args);
    const OrbitState = this.ControllerState;
    this.ControllerState = class extends OrbitState {
      override rotate(params: Parameters<InstanceType<typeof OrbitState>['rotate']>[0]) {
        const { pos } = params;
        const { startRotatePos } = this.getState();
        if (!pos || !startRotatePos) {
          return super.rotate(params);
        }

        // Keep bearing direction consistent on both sides of the top-down angle.
        const [startX, startY] = startRotatePos;
        const { width, height } = this.getViewportProps();
        return super.rotate({
          deltaAngleX: ((pos[0] - startX) / width) * 360,
          deltaAngleY: ((pos[1] - startY) / height) * 180,
        });
      }
    };
  }
}
