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

/** A pointer ray in view coordinates. The direction has a length of 1. */
export interface Ray {
  /** The start of the ray. For a perspective camera this is the camera position. */
  origin: Triple;
  direction: Triple;
}

/** Below this horizontal distance in metres, the camera is directly above or below the point. */
const MIN_HORIZONTAL_M = 1e-3;
/** Below this value, the ray is parallel to the plane or goes away from it. */
const MIN_APPROACH = 1e-4;

/**
 * The height at which a pointer ray meets the vertical plane that goes
 * through `point` and faces the camera. A height drag uses this value: the
 * object moves along the vertical axis only, and it stays below the pointer.
 *
 * The result is null when there is no useful answer: the camera is directly
 * above or below the point, or the ray does not go to the plane.
 */
export function heightFromRay(ray: Ray, point: Triple): number | null {
  // The plane normal is the horizontal direction from the point to the camera.
  const nx = ray.origin[0] - point[0];
  const nz = ray.origin[2] - point[2];
  const horizontal = Math.hypot(nx, nz);
  if (horizontal < MIN_HORIZONTAL_M) return null;
  // Speed of the ray along the normal. A negative value goes to the plane.
  const approach = (ray.direction[0] * nx + ray.direction[2] * nz) / horizontal;
  if (approach > -MIN_APPROACH) return null;
  const distance = horizontal / -approach;
  return ray.origin[1] + ray.direction[1] * distance;
}
