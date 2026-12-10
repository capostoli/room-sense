import type { SurfaceId } from '../acoustics/types';
import type { RawScanResult } from './types';

/**
 * Read a room scan file from Apple RoomPlan (the `CapturedRoom` data as JSON).
 * An iPhone or iPad with LiDAR makes the scan. The scan has measured walls,
 * doors, windows, and furniture, in metres.
 *
 * Source of the data layout: Apple documentation of `CapturedRoom`,
 * `CapturedRoom.Surface`, and `CapturedRoom.Object`
 * (https://developer.apple.com/documentation/roomplan/capturedroom).
 * Each surface and each object has `category`, `dimensions` (width, height,
 * depth), and `transform` (a 4 x 4 matrix, column by column).
 *
 * This parser was written from the documentation. It was tested with files
 * that a person wrote. It was NOT tested with a file from a real scan.
 * For this reason the parser accepts more than one form of each field.
 */

/** One place on a sofa for each 0.6 m of sofa width. This is an assumption, not a measured value. */
const SOFA_PLACE_WIDTH_M = 0.6;

/** RoomPlan object categories that have an equivalent in the list of people and furniture. */
const OBJECT_TYPES: Record<string, string> = {
  sofa: 'upholstered-seat',
  chair: 'wood-furniture',
  table: 'wood-furniture',
};

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numbers(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  const flat = value.flat(2);
  return flat.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (flat as number[]) : null;
}

/** The category as text. RoomPlan writes `{ "door": { "isOpen": false } }`. A plain text is accepted too. */
function categoryOf(entry: Fields): string {
  const category = entry.category;
  if (typeof category === 'string') return category;
  if (isFields(category)) return Object.keys(category)[0] ?? '';
  return '';
}

interface Part {
  category: string;
  width: number;
  height: number;
  /** Position on the floor plan: the x and z coordinates of RoomPlan (y is up). */
  x: number;
  z: number;
  /** Direction of the width of the part on the floor plan. */
  dx: number;
  dz: number;
}

function readPart(entry: unknown): Part | null {
  if (!isFields(entry)) return null;
  const dimensions = numbers(isFields(entry.dimensions) ? [entry.dimensions.x, entry.dimensions.y, entry.dimensions.z] : entry.dimensions);
  const matrix = numbers(isFields(entry.transform) ? entry.transform.columns : entry.transform);
  if (!dimensions || dimensions.length < 2 || !matrix || matrix.length !== 16) return null;
  const length = Math.hypot(matrix[0], matrix[2]);
  return {
    category: categoryOf(entry),
    width: dimensions[0],
    height: dimensions[1],
    x: matrix[12],
    z: matrix[14],
    dx: length > 1e-6 ? matrix[0] / length : 1,
    dz: length > 1e-6 ? matrix[2] / length : 0,
  };
}

function readParts(value: unknown): Part[] {
  if (!Array.isArray(value)) return [];
  return value.map(readPart).filter((part): part is Part => part !== null);
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Change a RoomPlan scan to a raw scan result. The result is not checked:
 * give it to `buildProposal`.
 *
 * Room Sense uses a rectangular room. The size is the smallest rectangle,
 * parallel to the longest wall, that contains all walls.
 */
export function roomPlanToScanResult(data: unknown): RawScanResult {
  const notes: string[] = [];
  let room = data;
  // A scan of a full home (`CapturedStructure`) has a list of rooms.
  if (isFields(data) && Array.isArray(data.rooms) && data.rooms.length > 0) {
    room = data.rooms[0];
    if (data.rooms.length > 1) {
      notes.push(`The file has ${data.rooms.length} rooms. Only the first room was used.`);
    }
  }
  if (!isFields(room)) {
    return { notes: ['The file is not a RoomPlan scan: it has no room data.'] };
  }

  const walls = readParts(room.walls);
  if (walls.length < 2) {
    return { notes: ['The file is not a RoomPlan scan: it has less than two walls.'] };
  }

  // The floor plan axes: u is along the longest wall, v is at a right angle to it.
  const longest = walls.reduce((a, b) => (b.width > a.width ? b : a));
  const toPlan = (x: number, z: number): [number, number] => [
    x * longest.dx + z * longest.dz,
    -x * longest.dz + z * longest.dx,
  ];
  let uMin = Infinity;
  let uMax = -Infinity;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const wall of walls) {
    for (const end of [-0.5, 0.5]) {
      const [u, v] = toPlan(wall.x + end * wall.width * wall.dx, wall.z + end * wall.width * wall.dz);
      uMin = Math.min(uMin, u);
      uMax = Math.max(uMax, u);
      vMin = Math.min(vMin, v);
      vMax = Math.max(vMax, v);
    }
  }
  const alongLongest = uMax - uMin;
  const across = vMax - vMin;
  const height = Math.max(...walls.map((w) => w.height));

  // The scan does not say which wall is the front wall. The longer dimension becomes the depth.
  const depthIsU = alongLongest >= across;
  const sizeM = {
    width: round(depthIsU ? across : alongLongest),
    depth: round(depthIsU ? alongLongest : across),
    height: round(height),
  };
  notes.push(
    'The scan does not show which wall is the front wall. The longer dimension is the depth. Change the dimensions and the surfaces if your front wall is a long wall.',
  );
  if (walls.length !== 4) {
    notes.push(
      `The scan has ${walls.length} walls. Room Sense uses a room with four walls. The size is the rectangle that contains all walls.`,
    );
  }

  /** The wall of the rectangle that is nearest to a point of the floor plan. */
  const nearestWall = (part: Part): SurfaceId => {
    const [u, v] = toPlan(part.x, part.z);
    const depthAt = depthIsU ? u - uMin : v - vMin;
    const widthAt = depthIsU ? v - vMin : u - uMin;
    const distances: Array<[SurfaceId, number]> = [
      ['front', depthAt],
      ['back', sizeM.depth - depthAt],
      ['left', widthAt],
      ['right', sizeM.width - widthAt],
    ];
    return distances.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
  };

  const patches: Array<Record<string, unknown>> = [];
  const windows = readParts(room.windows);
  const doors = readParts(room.doors);
  for (const window of windows) {
    patches.push({
      label: 'Window',
      surface: nearestWall(window),
      materialId: 'window-glass',
      areaM2: round(window.width * window.height),
    });
  }
  for (const door of doors) {
    patches.push({
      label: 'Door',
      surface: nearestWall(door),
      materialId: 'door-hollow',
      areaM2: round(door.width * door.height),
    });
  }
  if (doors.length > 0) {
    notes.push('The scan does not show the door type. Each door is a hollow-core wood door. Change the finish if your door is solid.');
  }
  const openings = readParts(room.openings);
  if (openings.length > 0) {
    notes.push(
      `The scan has ${plural(openings.length, 'opening', 'openings')} with no door. The sound model has no open doorway. The openings were ignored.`,
    );
  }

  const counts = new Map<string, number>();
  const ignored = new Map<string, number>();
  for (const object of readParts(room.objects)) {
    const typeId = OBJECT_TYPES[object.category];
    if (!typeId) {
      const name = object.category || 'unknown';
      ignored.set(name, (ignored.get(name) ?? 0) + 1);
      continue;
    }
    const quantity = object.category === 'sofa' ? Math.max(1, Math.round(object.width / SOFA_PLACE_WIDTH_M)) : 1;
    counts.set(typeId, (counts.get(typeId) ?? 0) + quantity);
  }
  const objects = [...counts].map(([typeId, count]) => ({ typeId, count }));
  if (counts.has('upholstered-seat')) {
    notes.push(`The number of sofa places is an estimate: one place for each ${SOFA_PLACE_WIDTH_M} m of sofa width.`);
  }
  if (ignored.size > 0) {
    const names = [...ignored].map(([name, count]) => `${name} (${count})`).join(', ');
    notes.push(`These objects of the scan have no equivalent in the list of people and furniture: ${names}. They were ignored.`);
  }
  notes.push('A RoomPlan scan has no surface finishes, no rugs, no curtains, and no people. Set them by hand or with a photo scan.');

  return { patches, objects, sizeM, notes };
}
