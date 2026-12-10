import { SPEED_OF_SOUND } from './constants';

/**
 * Simplified directivity model.
 *
 * Directivity factor: Q = 1 + (k a)^2, where k = 2 pi f / c and a is the
 * effective driver radius. Q is 1 at low frequency (the source radiates
 * equally in all directions). At high frequency Q goes to (k a)^2, which is
 * the high-frequency limit for a rigid circular piston (Beranek, Acoustics,
 * chapter 4). This blend is a model assumption.
 *
 * Pattern: D^2(theta) = ((1 + cos theta) / 2)^(Q - 1). The mean of this
 * pattern over all directions is 1 / Q, so the pattern and the directivity
 * factor agree.
 */

/** Upper limit of the directivity factor (13 dB). A model assumption. */
export const MAX_DIRECTIVITY_FACTOR = 20;

/** Directivity factor Q on the axis of a driver. radiusM = null gives Q = 1. */
export function directivityFactor(frequency: number, radiusM: number | null): number {
  if (radiusM === null || radiusM <= 0) return 1;
  const ka = (2 * Math.PI * frequency * radiusM) / SPEED_OF_SOUND;
  return Math.min(1 + ka * ka, MAX_DIRECTIVITY_FACTOR);
}

/**
 * Energy of the sound in a direction, relative to the energy on the axis.
 * @param q directivity factor
 * @param cosTheta cosine of the angle between the axis and the direction
 */
export function directivityGain(q: number, cosTheta: number): number {
  if (q <= 1) return 1;
  const base = Math.max(0, (1 + cosTheta) / 2);
  return Math.pow(base, q - 1);
}
