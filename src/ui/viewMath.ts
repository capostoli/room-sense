import type { Vec3 } from '../acoustics/types';

/**
 * Math for the 3D view. This file has no three.js code and no React code,
 * so that the tests can run it directly.
 *
 * Room coordinates are x = width, y = depth, z = height.
 * View coordinates are the three.js coordinates: x = width, y = height,
 * z = depth, with the centre of the floor at the origin.
 */

export type Triple = [number, number, number];

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Change a point from room coordinates to view coordinates. */
export function toThree(p: Vec3, size: Vec3): Triple {
  return [p.x - size.x / 2, p.z, p.y - size.y / 2];
}

export interface ViewPose {
  /** Camera position in view coordinates. */
  position: Triple;
  /** The point that the camera looks at, in view coordinates. */
  target: Triple;
}

/** The camera position and target that show the full room from the back, above the floor. */
export function defaultView(size: Vec3): ViewPose {
  const span = Math.max(size.x, size.y, size.z);
  return {
    position: [span * 0.5, size.z + span * 0.5, size.y / 2 + span * 0.95],
    target: [0, size.z * 0.4, 0],
  };
}

/**
 * Keep the camera target in the room. The target is always at the centre of
 * the view. Thus, when the target is in the room, the room cannot leave the view.
 */
export function clampViewTarget(target: Triple, size: Vec3): Triple {
  return [
    clamp(target[0], -size.x / 2, size.x / 2),
    clamp(target[1], 0, size.z),
    clamp(target[2], -size.y / 2, size.y / 2),
  ];
}
