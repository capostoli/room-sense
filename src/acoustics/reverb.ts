import { OCTAVE_BANDS, SPEED_OF_SOUND } from './constants';
import type { BandValues } from './types';

/**
 * Constant of the reverberation equations: 24 * ln(10) / c.
 * With c = 343 m/s the value is 0.161 s/m.
 */
export const REVERB_CONSTANT = (24 * Math.LN10) / SPEED_OF_SOUND;

/** Largest mean absorption coefficient that the equations accept. */
const MAX_MEAN_ALPHA = 0.99;

/**
 * Sabine reverberation time: T = 0.161 V / A.
 * @param volume room volume in cubic metres
 * @param absorption total absorption in square metres
 */
export function sabineRt60(volume: number, absorption: number): number {
  return (REVERB_CONSTANT * volume) / absorption;
}

/**
 * Norris-Eyring reverberation time: T = 0.161 V / (-S ln(1 - a)),
 * where a is the mean absorption coefficient A / S.
 */
export function eyringRt60(volume: number, surface: number, absorption: number): number {
  const meanAlpha = Math.min(absorption / surface, MAX_MEAN_ALPHA);
  return (REVERB_CONSTANT * volume) / (-surface * Math.log(1 - meanAlpha));
}

/** Schroeder frequency: f = 2000 * sqrt(T / V). Below it, single room modes control the sound. */
export function schroederFrequency(rt60: number, volume: number): number {
  return 2000 * Math.sqrt(rt60 / volume);
}

/** Room constant R = A / (1 - a), in square metres. */
export function roomConstant(surface: number, absorption: number): number {
  const meanAlpha = Math.min(absorption / surface, MAX_MEAN_ALPHA);
  return (surface * meanAlpha) / (1 - meanAlpha);
}

/**
 * Critical distance: the distance from the source where the direct sound and
 * the reverberant sound have the same level. r = sqrt(Q R / (16 pi)).
 */
export function criticalDistance(directivityFactor: number, roomConst: number): number {
  return Math.sqrt((directivityFactor * roomConst) / (16 * Math.PI));
}

/**
 * Value at frequency f from the six octave-band values.
 * The function interpolates on a logarithmic frequency axis and holds the end
 * values below 125 Hz and above 4 kHz.
 */
export function interpolateBands(values: BandValues, f: number): number {
  const last = OCTAVE_BANDS.length - 1;
  if (f <= OCTAVE_BANDS[0]) return values[0];
  if (f >= OCTAVE_BANDS[last]) return values[last];
  const position = Math.log2(f / OCTAVE_BANDS[0]);
  const index = Math.min(Math.floor(position), last - 1);
  const fraction = position - index;
  return values[index] + (values[index + 1] - values[index]) * fraction;
}
