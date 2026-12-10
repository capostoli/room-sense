import type { DeviceComponent } from './types';

/**
 * Frequency response model of one device component, in dB relative to the
 * passband level.
 *
 * Low end: a Butterworth high-pass of order n (n = 4 gives 24 dB per octave).
 * The response is -lowRefDb at lowHz.
 * High end: a second-order low-pass with -3 dB at highHz.
 *
 * The published data gives only the frequency range. The shape of the
 * roll-off is a model assumption.
 */
export function componentResponseDb(component: DeviceComponent, frequency: number): number {
  const n = component.rolloffOrder;
  const ratioAtLow = Math.pow(10, component.lowRefDb / 10) - 1;
  const corner = component.lowHz * Math.pow(ratioAtLow, 1 / (2 * n));
  const highPass = -10 * Math.log10(1 + Math.pow(corner / frequency, 2 * n));
  const lowPass = -10 * Math.log10(1 + Math.pow(frequency / component.highHz, 4));
  return highPass + lowPass;
}
