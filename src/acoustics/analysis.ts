import { MID_BAND_INDEXES, OCTAVE_BANDS } from './constants';
import { componentResponseDb } from './deviceResponse';
import { directivityFactor, directivityGain } from './directivity';
import { reflectionPaths, type ReflectionPath } from './imageSource';
import {
  axisCosines,
  buildModeSet,
  estimateModeCount,
  MODAL_GAIN_SCALE,
  modalGainSquared,
  modeShapes,
  sourceModeWeights,
  type ModeSet,
} from './modes';
import {
  criticalDistance,
  eyringRt60,
  interpolateBands,
  roomConstant,
  sabineRt60,
  schroederFrequency,
} from './reverb';
import {
  roomSurfaceArea,
  roomVolume,
  surfaceAlpha,
  totalAbsorption,
  type AcousticLibrary,
} from './room';
import type { BandValues, Device, PlacedSource, Room, SurfaceId, Vec3 } from './types';
import { SURFACE_IDS } from './types';

/** The acoustic properties of a room without a device. */
export interface RoomAcoustics {
  volume: number;
  surface: number;
  /** Total absorption in square metres for each band. */
  absorption: BandValues;
  meanAlpha: BandValues;
  /** Reverberation time (Norris-Eyring) in seconds for each band. */
  rt60: BandValues;
  /** Reverberation time (Sabine) in seconds for each band. */
  rt60Sabine: BandValues;
  /** Mean of the 500 Hz and 1 kHz reverberation times. */
  rt60Mid: number;
  roomConstant: BandValues;
  schroederHz: number;
  /** Below this frequency the engine uses the room mode model. */
  transitionHz: number;
  surfaceAlpha: Record<SurfaceId, BandValues>;
}

const MIN_TRANSITION_HZ = 80;
const MAX_TRANSITION_HZ = 800;

export function analyzeRoom(room: Room, lib: AcousticLibrary): RoomAcoustics {
  const volume = roomVolume(room.size);
  const surface = roomSurfaceArea(room.size);
  const absorption = totalAbsorption(room, lib);
  const meanAlpha = absorption.map((a) => Math.min(a / surface, 0.99)) as BandValues;
  const rt60 = absorption.map((a) => eyringRt60(volume, surface, a)) as BandValues;
  const rt60Sabine = absorption.map((a) => sabineRt60(volume, a)) as BandValues;
  const rt60Mid = (rt60[MID_BAND_INDEXES[0]] + rt60[MID_BAND_INDEXES[1]]) / 2;
  const roomConst = absorption.map((a) => roomConstant(surface, a)) as BandValues;
  const schroederHz = schroederFrequency(rt60Mid, volume);
  const transitionHz = Math.min(Math.max(schroederHz, MIN_TRANSITION_HZ), MAX_TRANSITION_HZ);
  const alphas = {} as Record<SurfaceId, BandValues>;
  for (const id of SURFACE_IDS) {
    alphas[id] = surfaceAlpha(room, id, lib);
  }
  return {
    volume,
    surface,
    absorption,
    meanAlpha,
    rt60,
    rt60Sabine,
    rt60Mid,
    roomConstant: roomConst,
    schroederHz,
    transitionHz,
    surfaceAlpha: alphas,
  };
}

/** Smallest distance from a source that the engine uses. It prevents infinite levels. */
const MIN_DISTANCE_M = 0.1;
/** Upper limit for the number of room modes in the sum. */
const MAX_MODES = 40000;

function modeLimitHz(room: Room, transitionHz: number): number {
  const wanted = Math.max(3 * transitionHz, 1000);
  if (estimateModeCount(room.size, wanted) <= MAX_MODES) return wanted;
  let low = 50;
  let high = wanted;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (estimateModeCount(room.size, mid) > MAX_MODES) high = mid;
    else low = mid;
  }
  return low;
}

/** The room modes that the sound field model uses for a room. */
export function buildRoomModes(room: Room, acoustics: RoomAcoustics): ModeSet {
  const fMax = modeLimitHz(room, acoustics.transitionHz);
  return buildModeSet(room.size, fMax, (f) => interpolateBands(acoustics.rt60, f));
}

/**
 * Part of the statistical (direct plus reverberant) model in the result.
 * 0 = only the room mode model, 1 = only the statistical model.
 * The change occurs across one octave with the transition frequency at the centre.
 */
export function statisticalWeight(frequency: number, transitionHz: number): number {
  const low = transitionHz / Math.SQRT2;
  const high = transitionHz * Math.SQRT2;
  if (frequency <= low) return 0;
  if (frequency >= high) return 1;
  const t = Math.log(frequency / low) / Math.log(high / low);
  return t * t * (3 - 2 * t);
}

export interface LevelMap {
  nx: number;
  ny: number;
  /** Height of the map plane above the floor, in metres. */
  z: number;
  /** Level in dB SPL for each cell. Index = iy * nx + ix. */
  levels: Float32Array;
  min: number;
  max: number;
}

export interface ResponseCurve {
  frequencies: Float64Array;
  /** Level in dB SPL, 1/24 octave resolution. */
  raw: Float64Array;
  /** Level in dB SPL, 1/3 octave smoothing. */
  smoothed: Float64Array;
}

/**
 * The sound field of one device in one room, at maximum volume.
 *
 * Above the transition frequency the level is the sum of the direct sound
 * and a diffuse reverberant field (Hopkins-Stryker equation):
 *
 *   energy relative to the free field on axis at 1 m = D^2 / r^2 + 16 pi / (Q R)
 *
 * Below the transition frequency the level is the sum of the room modes
 * (see modes.ts). Each component is a different source, and the engine adds
 * the energy of the sources.
 */
export class SoundField {
  readonly modes: ModeSet;
  private readonly psiSources: Float64Array[];

  /**
   * @param modes the mode set of the room. Give it when more than one sound
   *   field uses the same room, so that the engine builds the set only once.
   */
  constructor(
    readonly room: Room,
    readonly acoustics: RoomAcoustics,
    readonly device: Device,
    readonly sources: PlacedSource[],
    modes?: ModeSet,
  ) {
    this.modes = modes ?? buildRoomModes(room, acoustics);
    this.psiSources = sources.map((s) => modeShapes(this.modes, s.position));
  }

  /** Level of one source on its axis at 1 m in a free field, in dB SPL. */
  sourceLevelDb(sourceIndex: number, frequency: number): number {
    const component = this.sources[sourceIndex].component;
    return (
      this.device.maxSplDb + component.levelOffsetDb + componentResponseDb(component, frequency)
    );
  }

  /** Direct sound energy of one source at a point, relative to 1 m on the axis. */
  directGain(sourceIndex: number, point: Vec3, frequency: number): number {
    const source = this.sources[sourceIndex];
    const dx = point.x - source.position.x;
    const dy = point.y - source.position.y;
    const dz = point.z - source.position.z;
    const distance = Math.hypot(dx, dy, dz);
    const r = Math.max(distance, MIN_DISTANCE_M);
    const q = directivityFactor(frequency, source.component.driverRadiusM);
    const cosTheta =
      distance < 1e-6
        ? 1
        : (dx * Math.sin(source.yawRad) + dy * Math.cos(source.yawRad)) / distance;
    return directivityGain(q, cosTheta) / (r * r);
  }

  /** Reverberant sound energy of one source, relative to 1 m on the axis. */
  reverberantGain(sourceIndex: number, frequency: number): number {
    const q = directivityFactor(frequency, this.sources[sourceIndex].component.driverRadiusM);
    const rc = interpolateBands(this.acoustics.roomConstant, frequency);
    return (16 * Math.PI) / (q * rc);
  }

  /** Sound energy at a point for one frequency. 10 * log10 of the result is the level in dB SPL. */
  energyAt(point: Vec3, frequency: number, psiReceiver?: Float64Array): number {
    const weight = statisticalWeight(frequency, this.acoustics.transitionHz);
    let psi = psiReceiver;
    let energy = 0;
    for (let s = 0; s < this.sources.length; s++) {
      const amplitude = Math.pow(10, this.sourceLevelDb(s, frequency) / 10);
      let gain = 0;
      if (weight > 0) {
        gain += weight * (this.directGain(s, point, frequency) + this.reverberantGain(s, frequency));
      }
      if (weight < 1) {
        psi ??= modeShapes(this.modes, point);
        gain += (1 - weight) * modalGainSquared(this.modes, this.psiSources[s], psi, frequency);
      }
      energy += amplitude * gain;
    }
    return energy;
  }

  levelAt(point: Vec3, frequency: number): number {
    return 10 * Math.log10(this.energyAt(point, frequency));
  }

  /** Frequency response at a point, 20 Hz to 20 kHz. */
  responseCurve(point: Vec3): ResponseCurve {
    const pointsPerOctave = 24;
    const count = Math.floor(pointsPerOctave * Math.log2(20000 / 20)) + 1;
    const frequencies = new Float64Array(count);
    const energy = new Float64Array(count);
    const raw = new Float64Array(count);
    const smoothed = new Float64Array(count);
    const psi = modeShapes(this.modes, point);
    for (let i = 0; i < count; i++) {
      frequencies[i] = 20 * Math.pow(2, i / pointsPerOctave);
      energy[i] = this.energyAt(point, frequencies[i], psi);
      raw[i] = 10 * Math.log10(energy[i]);
    }
    // 1/3 octave smoothing: the mean energy in a window of +/- 1/6 octave.
    const half = pointsPerOctave / 6;
    for (let i = 0; i < count; i++) {
      const from = Math.max(0, i - half);
      const to = Math.min(count - 1, i + half);
      let sum = 0;
      for (let j = from; j <= to; j++) sum += energy[j];
      smoothed[i] = 10 * Math.log10(sum / (to - from + 1));
    }
    return { frequencies, raw, smoothed };
  }

  /**
   * Level on a horizontal plane at height z. The result is the mean energy of
   * the given frequencies.
   */
  levelMap(frequencies: number[], z: number, nx: number, ny: number): LevelMap {
    const { size } = this.room;
    const modes = this.modes;
    const cells = nx * ny;
    const energy = new Float64Array(cells);
    const xs = Array.from({ length: nx }, (_, i) => ((i + 0.5) / nx) * size.x);
    const ys = Array.from({ length: ny }, (_, i) => ((i + 0.5) / ny) * size.y);
    const cosX = xs.map((x) => axisCosines(x, size.x, modes.maxNx));
    const cosY = ys.map((y) => axisCosines(y, size.y, modes.maxNy));
    const cosZ = axisCosines(z, size.z, modes.maxNz);
    const strideY = modes.maxNy + 1;
    const planeSize = (modes.maxNx + 1) * strideY;
    const weightRe = new Float64Array(modes.count);
    const weightIm = new Float64Array(modes.count);
    const planeRe = new Float64Array(planeSize);
    const planeIm = new Float64Array(planeSize);
    const lineRe = new Float64Array(strideY);
    const lineIm = new Float64Array(strideY);
    const share = 1 / frequencies.length;
    const scale2 = MODAL_GAIN_SCALE * MODAL_GAIN_SCALE;
    const point = { x: 0, y: 0, z };

    for (const frequency of frequencies) {
      const weight = statisticalWeight(frequency, this.acoustics.transitionHz);
      for (let s = 0; s < this.sources.length; s++) {
        const amplitude = Math.pow(10, this.sourceLevelDb(s, frequency) / 10) * share;

        if (weight > 0) {
          const reverberant = this.reverberantGain(s, frequency);
          for (let iy = 0; iy < ny; iy++) {
            point.y = ys[iy];
            for (let ix = 0; ix < nx; ix++) {
              point.x = xs[ix];
              energy[iy * nx + ix] +=
                amplitude * weight * (this.directGain(s, point, frequency) + reverberant);
            }
          }
        }

        if (weight < 1) {
          // The mode shapes are products of one factor for each axis. The sum
          // over the modes is done one axis at a time: z, then x, then y.
          sourceModeWeights(modes, this.psiSources[s], frequency, weightRe, weightIm);
          planeRe.fill(0);
          planeIm.fill(0);
          for (let i = 0; i < modes.count; i++) {
            const index = modes.nx[i] * strideY + modes.ny[i];
            const cz = cosZ[modes.nz[i]];
            planeRe[index] += weightRe[i] * cz;
            planeIm[index] += weightIm[i] * cz;
          }
          for (let ix = 0; ix < nx; ix++) {
            lineRe.fill(0);
            lineIm.fill(0);
            const cx = cosX[ix];
            for (let mx = 0; mx <= modes.maxNx; mx++) {
              const c = cx[mx];
              const offset = mx * strideY;
              for (let my = 0; my < strideY; my++) {
                lineRe[my] += planeRe[offset + my] * c;
                lineIm[my] += planeIm[offset + my] * c;
              }
            }
            for (let iy = 0; iy < ny; iy++) {
              const cy = cosY[iy];
              let re = 0;
              let im = 0;
              for (let my = 0; my < strideY; my++) {
                re += lineRe[my] * cy[my];
                im += lineIm[my] * cy[my];
              }
              energy[iy * nx + ix] += amplitude * (1 - weight) * scale2 * (re * re + im * im);
            }
          }
        }
      }
    }

    const levels = new Float32Array(cells);
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < cells; i++) {
      const level = 10 * Math.log10(Math.max(energy[i], 1e-12));
      levels[i] = level;
      if (level < min) min = level;
      if (level > max) max = level;
    }
    return { nx, ny, z, levels, min, max };
  }
}

/** The numbers that describe the sound at the listener position. */
export interface ListenerMetrics {
  /** Distance to the nearest source that is not a subwoofer, in metres. */
  distanceM: number;
  /** Mean level from 250 Hz to 4 kHz at maximum volume, in dB SPL. */
  levelDb: number;
  /**
   * Lowest frequency where the level (1/3 octave smoothing) is not more than
   * 10 dB below levelDb. Dips between room modes above this frequency have no effect.
   */
  bassReachHz: number;
  /** Mean level from 40 Hz to 160 Hz, relative to levelDb, in dB. */
  bassLevelDb: number;
  /** Direct sound level minus reverberant sound level at 1 kHz, in dB. */
  directToReverbDb: number;
  /** Clarity index C50 at 1 kHz, in dB (ISO 3382-1 definition, statistical estimate). */
  c50Db: number;
  /** Critical distance of the main source at 1 kHz, in metres. */
  criticalDistanceM: number;
}

const BASS_REACH_DROP_DB = 10;

export function listenerMetrics(
  field: SoundField,
  listener: Vec3,
  curve: ResponseCurve,
): ListenerMetrics {
  // Mean level in the mid range (250 Hz to 4 kHz) and in the bass range (40 Hz to 160 Hz).
  let midSum = 0;
  let midCount = 0;
  let bassSum = 0;
  let bassCount = 0;
  for (let i = 0; i < curve.frequencies.length; i++) {
    const f = curve.frequencies[i];
    const energy = Math.pow(10, curve.raw[i] / 10);
    if (f >= 250 && f <= 4000) {
      midSum += energy;
      midCount++;
    }
    if (f >= 40 && f <= 160) {
      bassSum += energy;
      bassCount++;
    }
  }
  const levelDb = 10 * Math.log10(midSum / midCount);
  const bassLevelDb = 10 * Math.log10(bassSum / bassCount) - levelDb;

  // Bass reach: go up in frequency from 20 Hz until the level is sufficient.
  let bassReachHz = curve.frequencies[curve.frequencies.length - 1];
  for (let i = 0; i < curve.frequencies.length; i++) {
    if (curve.smoothed[i] >= levelDb - BASS_REACH_DROP_DB) {
      bassReachHz = curve.frequencies[i];
      break;
    }
  }

  // Direct and reverberant energy at 1 kHz.
  const f = 1000;
  let direct = 0;
  let reverberant = 0;
  let distanceM = Infinity;
  let mainIndex = 0;
  for (let s = 0; s < field.sources.length; s++) {
    const source = field.sources[s];
    const amplitude = Math.pow(10, field.sourceLevelDb(s, f) / 10);
    direct += amplitude * field.directGain(s, listener, f);
    reverberant += amplitude * field.reverberantGain(s, f);
    if (source.component.role !== 'subwoofer') {
      const d = Math.hypot(
        listener.x - source.position.x,
        listener.y - source.position.y,
        listener.z - source.position.z,
      );
      if (d < distanceM) {
        distanceM = d;
        mainIndex = s;
      }
    }
  }
  const rt = interpolateBands(field.acoustics.rt60, f);
  // Part of the reverberant energy that arrives after 50 ms, for an exponential decay.
  const late = Math.exp((-6 * Math.LN10 * 0.05) / rt);
  const c50Db = 10 * Math.log10((direct + reverberant * (1 - late)) / (reverberant * late));
  const q = directivityFactor(f, field.sources[mainIndex].component.driverRadiusM);
  const rc = interpolateBands(field.acoustics.roomConstant, f);

  return {
    distanceM,
    levelDb,
    bassReachHz,
    bassLevelDb,
    directToReverbDb: 10 * Math.log10(direct / reverberant),
    c50Db,
    criticalDistanceM: criticalDistance(q, rc),
  };
}

export interface ReflectionInfo {
  sourceIndex: number;
  path: ReflectionPath;
  /** Time after the direct sound, in milliseconds. */
  delayMs: number;
  /** Level relative to the direct sound at 1 kHz, in dB. */
  levelDb: number;
}

const BAND_1K = OCTAVE_BANDS.indexOf(1000);

/** The reflections that arrive at the listener, for each source that is not a subwoofer. */
export function analyzeReflections(
  field: SoundField,
  listener: Vec3,
  maxOrder: number,
  speedOfSound: number,
): ReflectionInfo[] {
  const result: ReflectionInfo[] = [];
  const f = 1000;
  for (let s = 0; s < field.sources.length; s++) {
    const source = field.sources[s];
    if (source.component.role === 'subwoofer') continue;
    const directDistance = Math.max(
      Math.hypot(
        listener.x - source.position.x,
        listener.y - source.position.y,
        listener.z - source.position.z,
      ),
      MIN_DISTANCE_M,
    );
    const direct = Math.max(field.directGain(s, listener, f), 1e-6);
    for (const path of reflectionPaths(field.room.size, source.position, listener, maxOrder)) {
      let reflected = 1;
      for (const wall of path.walls) {
        reflected *= 1 - field.acoustics.surfaceAlpha[wall][BAND_1K];
      }
      // The direction that the sound leaves the source is the direction to the first reflection point.
      const firstHit = path.points[1];
      const unit = field.directGain(s, firstHit, f) * distanceSquared(source.position, firstHit);
      const gain = (unit * reflected) / (path.lengthM * path.lengthM);
      result.push({
        sourceIndex: s,
        path,
        delayMs: ((path.lengthM - directDistance) / speedOfSound) * 1000,
        levelDb: 10 * Math.log10(Math.max(gain, 1e-12) / direct),
      });
    }
  }
  result.sort((a, b) => a.delayMs - b.delayMs);
  return result;
}

function distanceSquared(a: Vec3, b: Vec3): number {
  const d = Math.max(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), MIN_DISTANCE_M);
  return d * d;
}
