import type { SurfaceId, Vec3 } from './types';

/**
 * Image source method for a rectangular room (Allen and Berkley, 1979).
 *
 * A reflection from a wall is the same as the sound from a mirror image of
 * the source behind that wall. Index (i, j, k) identifies an image. The sum
 * |i| + |j| + |k| is the number of reflections on the path.
 */

export interface ReflectionPath {
  /** Number of reflections. */
  order: number;
  index: [number, number, number];
  /** Position of the image source. */
  image: Vec3;
  /** Source, then each reflection point, then the receiver. */
  points: Vec3[];
  /** The surfaces that the path hits, in sequence from the source. */
  walls: SurfaceId[];
  lengthM: number;
}

function imageCoordinate(source: number, length: number, n: number): number {
  // Even index: a copy of the source moved by n room lengths.
  // Odd index: a mirror image of the source.
  return n % 2 === 0 ? n * length + source : (n + 1) * length - source;
}

export function imagePosition(size: Vec3, source: Vec3, index: [number, number, number]): Vec3 {
  return {
    x: imageCoordinate(source.x, size.x, index[0]),
    y: imageCoordinate(source.y, size.y, index[1]),
    z: imageCoordinate(source.z, size.z, index[2]),
  };
}

/** Change a coordinate in the mirrored (unfolded) space into a coordinate in the room. */
function fold(u: number, length: number): number {
  const cell = Math.floor(u / length);
  const local = u - cell * length;
  return cell % 2 === 0 ? local : length - local;
}

type Axis = 'x' | 'y' | 'z';

const AXIS_WALLS: Record<Axis, [SurfaceId, SurfaceId]> = {
  // [wall at 0, wall at the room length]
  x: ['left', 'right'],
  y: ['front', 'back'],
  z: ['floor', 'ceiling'],
};

interface Crossing {
  t: number;
  axis: Axis;
  plane: number;
}

function axisCrossings(axis: Axis, receiver: number, image: number, length: number, n: number): Crossing[] {
  const crossings: Crossing[] = [];
  if (n === 0) return crossings;
  const first = n > 0 ? 1 : n + 1;
  const last = n > 0 ? n : 0;
  for (let m = first; m <= last; m++) {
    const t = (m * length - receiver) / (image - receiver);
    crossings.push({ t, axis, plane: m });
  }
  return crossings;
}

/** The path of the reflection with image index (i, j, k) from the source to the receiver. */
export function reflectionPath(
  size: Vec3,
  source: Vec3,
  receiver: Vec3,
  index: [number, number, number],
): ReflectionPath {
  const image = imagePosition(size, source, index);
  const crossings = [
    ...axisCrossings('x', receiver.x, image.x, size.x, index[0]),
    ...axisCrossings('y', receiver.y, image.y, size.y, index[1]),
    ...axisCrossings('z', receiver.z, image.z, size.z, index[2]),
  ];
  // t = 1 is at the image (source side), t = 0 is at the receiver.
  crossings.sort((a, b) => b.t - a.t);

  const points: Vec3[] = [{ ...source }];
  const walls: SurfaceId[] = [];
  for (const crossing of crossings) {
    const unfolded = {
      x: receiver.x + crossing.t * (image.x - receiver.x),
      y: receiver.y + crossing.t * (image.y - receiver.y),
      z: receiver.z + crossing.t * (image.z - receiver.z),
    };
    const point = {
      x: fold(unfolded.x, size.x),
      y: fold(unfolded.y, size.y),
      z: fold(unfolded.z, size.z),
    };
    const atFarWall = crossing.plane % 2 !== 0;
    point[crossing.axis] = atFarWall ? size[crossing.axis] : 0;
    points.push(point);
    walls.push(AXIS_WALLS[crossing.axis][atFarWall ? 1 : 0]);
  }
  points.push({ ...receiver });

  const lengthM = Math.hypot(image.x - receiver.x, image.y - receiver.y, image.z - receiver.z);
  const order = Math.abs(index[0]) + Math.abs(index[1]) + Math.abs(index[2]);
  return { order, index, image, points, walls, lengthM };
}

/** All reflection paths from order 1 to maxOrder, sorted by path length. */
export function reflectionPaths(
  size: Vec3,
  source: Vec3,
  receiver: Vec3,
  maxOrder: number,
): ReflectionPath[] {
  const paths: ReflectionPath[] = [];
  for (let i = -maxOrder; i <= maxOrder; i++) {
    for (let j = -maxOrder; j <= maxOrder; j++) {
      for (let k = -maxOrder; k <= maxOrder; k++) {
        const order = Math.abs(i) + Math.abs(j) + Math.abs(k);
        if (order === 0 || order > maxOrder) continue;
        paths.push(reflectionPath(size, source, receiver, [i, j, k]));
      }
    }
  }
  paths.sort((a, b) => a.lengthM - b.lengthM);
  return paths;
}
