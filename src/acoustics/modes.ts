import { SPEED_OF_SOUND } from './constants';
import type { Vec3 } from './types';

/**
 * Room modes of a rectangular room with hard walls.
 *
 * Mode frequency: f = (c / 2) * sqrt((nx / Lx)^2 + (ny / Ly)^2 + (nz / Lz)^2)
 * Mode shape:     psi = cos(nx pi x / Lx) * cos(ny pi y / Ly) * cos(nz pi z / Lz)
 *
 * The steady-state sound pressure of a point source is the sum of all modes
 * (Kuttruff, Room Acoustics, chapter 3):
 *
 *   p(r) = j w rho0 Q c^2 * SUM psi_n(r) psi_n(r0) / (K_n (w_n^2 - w^2 + 2 j d_n w_n))
 *
 * K_n is the volume integral of psi_n^2 and d_n is the damping constant,
 * d_n = 6.91 / T60. The engine divides p(r) by the free-field pressure of the
 * same source at 1 m, |p| = w rho0 Q / (4 pi). The result is the room gain.
 */

export type ModeKind = 'axial' | 'tangential' | 'oblique';

export interface ModeInfo {
  nx: number;
  ny: number;
  nz: number;
  frequency: number;
  kind: ModeKind;
}

export function modeFrequency(size: Vec3, nx: number, ny: number, nz: number): number {
  return (
    (SPEED_OF_SOUND / 2) *
    Math.sqrt((nx / size.x) ** 2 + (ny / size.y) ** 2 + (nz / size.z) ** 2)
  );
}

function modeKind(nx: number, ny: number, nz: number): ModeKind {
  const nonZero = (nx > 0 ? 1 : 0) + (ny > 0 ? 1 : 0) + (nz > 0 ? 1 : 0);
  if (nonZero === 1) return 'axial';
  if (nonZero === 2) return 'tangential';
  return 'oblique';
}

/** All modes with a frequency above 0 and not more than fMax, sorted by frequency. */
export function listModes(size: Vec3, fMax: number): ModeInfo[] {
  const modes: ModeInfo[] = [];
  const maxX = Math.floor((2 * fMax * size.x) / SPEED_OF_SOUND);
  const maxY = Math.floor((2 * fMax * size.y) / SPEED_OF_SOUND);
  const maxZ = Math.floor((2 * fMax * size.z) / SPEED_OF_SOUND);
  for (let nx = 0; nx <= maxX; nx++) {
    for (let ny = 0; ny <= maxY; ny++) {
      for (let nz = 0; nz <= maxZ; nz++) {
        if (nx === 0 && ny === 0 && nz === 0) continue;
        const frequency = modeFrequency(size, nx, ny, nz);
        if (frequency <= fMax) {
          modes.push({ nx, ny, nz, frequency, kind: modeKind(nx, ny, nz) });
        }
      }
    }
  }
  modes.sort((a, b) => a.frequency - b.frequency);
  return modes;
}

/**
 * Estimate of the number of modes below frequency f:
 * N = (4 pi V / 3)(f/c)^3 + (pi S / 4)(f/c)^2 + (L / 8)(f/c)
 */
export function estimateModeCount(size: Vec3, f: number): number {
  const k = f / SPEED_OF_SOUND;
  const volume = size.x * size.y * size.z;
  const surface = 2 * (size.x * size.y + size.x * size.z + size.y * size.z);
  const edges = 4 * (size.x + size.y + size.z);
  return ((4 * Math.PI * volume) / 3) * k ** 3 + ((Math.PI * surface) / 4) * k ** 2 + (edges / 8) * k;
}

/** The modes in a form that is fast to sum. The set includes the (0, 0, 0) mode. */
export interface ModeSet {
  size: Vec3;
  count: number;
  maxNx: number;
  maxNy: number;
  maxNz: number;
  nx: Int16Array;
  ny: Int16Array;
  nz: Int16Array;
  /** Angular mode frequency, rad/s. */
  omega: Float64Array;
  /** 1 / K_n, where K_n is the volume integral of the squared mode shape. */
  invK: Float64Array;
  /** Damping constant, 1/s. */
  delta: Float64Array;
}

/**
 * Build the mode set for a room.
 * @param rt60At reverberation time in seconds as a function of frequency in Hz
 */
export function buildModeSet(size: Vec3, fMax: number, rt60At: (f: number) => number): ModeSet {
  const maxNx = Math.floor((2 * fMax * size.x) / SPEED_OF_SOUND);
  const maxNy = Math.floor((2 * fMax * size.y) / SPEED_OF_SOUND);
  const maxNz = Math.floor((2 * fMax * size.z) / SPEED_OF_SOUND);
  const volume = size.x * size.y * size.z;

  const nxList: number[] = [];
  const nyList: number[] = [];
  const nzList: number[] = [];
  const fList: number[] = [];
  for (let nx = 0; nx <= maxNx; nx++) {
    for (let ny = 0; ny <= maxNy; ny++) {
      for (let nz = 0; nz <= maxNz; nz++) {
        const f = modeFrequency(size, nx, ny, nz);
        if (f <= fMax) {
          nxList.push(nx);
          nyList.push(ny);
          nzList.push(nz);
          fList.push(f);
        }
      }
    }
  }

  const count = fList.length;
  const set: ModeSet = {
    size,
    count,
    maxNx,
    maxNy,
    maxNz,
    nx: Int16Array.from(nxList),
    ny: Int16Array.from(nyList),
    nz: Int16Array.from(nzList),
    omega: new Float64Array(count),
    invK: new Float64Array(count),
    delta: new Float64Array(count),
  };
  for (let i = 0; i < count; i++) {
    const ex = nxList[i] === 0 ? 1 : 0.5;
    const ey = nyList[i] === 0 ? 1 : 0.5;
    const ez = nzList[i] === 0 ? 1 : 0.5;
    set.omega[i] = 2 * Math.PI * fList[i];
    set.invK[i] = 1 / (volume * ex * ey * ez);
    set.delta[i] = 6.91 / rt60At(fList[i]);
  }
  return set;
}

/** Cosine factors of the mode shapes on one axis: cos(n pi u / L) for n = 0..maxN. */
export function axisCosines(u: number, length: number, maxN: number): Float64Array {
  const values = new Float64Array(maxN + 1);
  for (let n = 0; n <= maxN; n++) {
    values[n] = Math.cos((n * Math.PI * u) / length);
  }
  return values;
}

/** Value of each mode shape at a position. */
export function modeShapes(set: ModeSet, position: Vec3): Float64Array {
  const cx = axisCosines(position.x, set.size.x, set.maxNx);
  const cy = axisCosines(position.y, set.size.y, set.maxNy);
  const cz = axisCosines(position.z, set.size.z, set.maxNz);
  const psi = new Float64Array(set.count);
  for (let i = 0; i < set.count; i++) {
    psi[i] = cx[set.nx[i]] * cy[set.ny[i]] * cz[set.nz[i]];
  }
  return psi;
}

/** Scale factor that changes the mode sum into the gain relative to the free field at 1 m. */
export const MODAL_GAIN_SCALE = 4 * Math.PI * SPEED_OF_SOUND * SPEED_OF_SOUND;

/**
 * Weight of each mode for a source at a known position and one frequency:
 * psi_n(source) / (K_n (w_n^2 - w^2 + 2 j d_n w_n)). The result is complex.
 */
export function sourceModeWeights(
  set: ModeSet,
  psiSource: Float64Array,
  frequency: number,
  outRe: Float64Array,
  outIm: Float64Array,
): void {
  const w = 2 * Math.PI * frequency;
  const w2 = w * w;
  for (let i = 0; i < set.count; i++) {
    const wn = set.omega[i];
    const a = wn * wn - w2;
    const b = 2 * set.delta[i] * wn;
    const scale = (psiSource[i] * set.invK[i]) / (a * a + b * b);
    outRe[i] = a * scale;
    outIm[i] = -b * scale;
  }
}

/**
 * Squared room gain of the modal sound field: the ratio of the sound energy at
 * the receiver to the energy of the same source in a free field at 1 m.
 */
export function modalGainSquared(
  set: ModeSet,
  psiSource: Float64Array,
  psiReceiver: Float64Array,
  frequency: number,
): number {
  const w = 2 * Math.PI * frequency;
  const w2 = w * w;
  let re = 0;
  let im = 0;
  for (let i = 0; i < set.count; i++) {
    const wn = set.omega[i];
    const a = wn * wn - w2;
    const b = 2 * set.delta[i] * wn;
    const scale = (psiSource[i] * psiReceiver[i] * set.invK[i]) / (a * a + b * b);
    re += a * scale;
    im -= b * scale;
  }
  return MODAL_GAIN_SCALE * MODAL_GAIN_SCALE * (re * re + im * im);
}
