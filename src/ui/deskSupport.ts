import type { ComponentRole, Device, DeviceCategory, PlacedSource, Vec3 } from '../acoustics/types';

/**
 * The desk below desk speakers and a monitor in the 3D view. Without a desk,
 * these devices float in the air.
 *
 * The desk is a drawing only. It has no effect on the sound model: the
 * absorption of a desk comes from the list "People and furniture". The desk
 * has no saved state. Its position and its size come from the positions of
 * the devices, so the desk stays below the devices when the user moves them.
 *
 * This file has no three.js code and no React code, so that the tests can run it directly.
 */

/** Device categories that stand on a desk. */
const DESK_CATEGORIES: DeviceCategory[] = ['pc-speakers', 'monitor'];
/** The components that stand on the desk. A subwoofer and rear speakers do not. */
const DESK_ROLES: ComponentRole[] = ['main', 'left', 'right'];

/**
 * Assumed distance from the bottom of a monitor panel to the bottom of its stand, in metres.
 * The catalog size of a monitor is the panel only. See deviceModels/desk.tsx.
 */
export const MONITOR_STAND_DROP_M = 0.09;

export const DESK_TOP_THICKNESS_M = 0.03;
/** Below this height of the desk top, the devices are on the floor and there is no desk. */
const MIN_TOP_HEIGHT_M = 0.3;
/** Space between the devices and the edge of the desk. */
const MARGIN_M = 0.12;
const MIN_WIDTH_M = 1.2;
const MAX_WIDTH_M = 2.4;
const MIN_DEPTH_M = 0.6;
const MAX_DEPTH_M = 1.0;
/** A component stands on the desk if its bottom is not more than this distance above the top. */
const ON_DESK_TOLERANCE_M = 0.02;

/** One device component, as the desk sees it. */
export interface DeskItem {
  role: ComponentRole;
  position: Vec3;
  /** Distance from the position of the component to its lowest point. */
  bottomM: number;
  /** Half of the size of the component along the room width and along the room depth. */
  halfX: number;
  halfY: number;
}

export interface Desk {
  /** Centre of the desk top in room coordinates. */
  x: number;
  y: number;
  /** Height of the top surface above the floor. */
  topZ: number;
  width: number;
  depth: number;
  /** The components that stand on the desk top. */
  roles: ComponentRole[];
}

/** The components of a device that stand on a desk. The result is empty for a device that is not a desk device. */
export function deskItems(device: Device, sources: PlacedSource[]): DeskItem[] {
  if (!DESK_CATEGORIES.includes(device.category)) return [];
  const stand = device.category === 'monitor' ? MONITOR_STAND_DROP_M : 0;
  return sources
    .filter((source) => DESK_ROLES.includes(source.component.role))
    .map((source) => {
      const { w, h, d } = source.component.sizeM;
      // The base of a monitor stand is larger than the depth of the panel.
      const depth = d + 2 * stand;
      const cos = Math.abs(Math.cos(source.yawRad));
      const sin = Math.abs(Math.sin(source.yawRad));
      return {
        role: source.component.role,
        position: source.position,
        bottomM: h / 2 + stand,
        halfX: (cos * w + sin * depth) / 2,
        halfY: (sin * w + cos * depth) / 2,
      };
    });
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** The start and the end of the desk along one axis of the room. */
function span(items: DeskItem[], axis: 'x' | 'y', min: number, max: number, roomLength: number): [number, number] {
  const half = (item: DeskItem) => (axis === 'x' ? item.halfX : item.halfY);
  let low = Math.min(...items.map((item) => item.position[axis] - half(item))) - MARGIN_M;
  let high = Math.max(...items.map((item) => item.position[axis] + half(item))) + MARGIN_M;
  if (high - low > max) {
    // The devices are too far apart for one desk. The desk stays at their centre.
    const centre = items.reduce((sum, item) => sum + item.position[axis], 0) / items.length;
    low = centre - max / 2;
    high = centre + max / 2;
  } else if (high - low < min) {
    const centre = (low + high) / 2;
    low = centre - min / 2;
    high = centre + min / 2;
  }
  // The desk stays in the room.
  const length = Math.min(high - low, roomLength);
  const start = clamp(low, 0, roomLength - length);
  return [start, start + length];
}

/**
 * The desk for a group of device components. The desk top is at the lowest
 * bottom of the components. The result is null if there are no components or
 * if they are near the floor.
 */
export function deskFor(items: DeskItem[], size: Vec3): Desk | null {
  if (items.length === 0) return null;
  const topZ = Math.min(...items.map((item) => item.position.z - item.bottomM));
  if (topZ < MIN_TOP_HEIGHT_M) return null;
  const [x0, x1] = span(items, 'x', MIN_WIDTH_M, MAX_WIDTH_M, size.x);
  const [y0, y1] = span(items, 'y', MIN_DEPTH_M, MAX_DEPTH_M, size.y);
  const roles = items
    .filter(
      (item) =>
        item.position.z - item.bottomM - topZ <= ON_DESK_TOLERANCE_M &&
        item.position.x >= x0 &&
        item.position.x <= x1 &&
        item.position.y >= y0 &&
        item.position.y <= y1,
    )
    .map((item) => item.role);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, topZ, width: x1 - x0, depth: y1 - y0, roles };
}
