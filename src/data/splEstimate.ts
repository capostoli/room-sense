/**
 * Estimate of the maximum sound level of a device from its rated power.
 *
 * Many makers do not publish a maximum sound pressure level. For those
 * devices the catalog uses a straight-line fit of level against the logarithm
 * of the rated power. The fit uses the devices in the catalog that have a
 * third-party level value and a rated power.
 *
 * This is a rough estimate. The power ratings are of different types (RMS,
 * "reference", JEITA) and the limiters in the devices control the real
 * maximum level. The UI shows each value from this function as "Assumed".
 */

export interface PowerLevelPoint {
  device: string;
  powerW: number;
  levelDb: number;
}

/** The devices with a rated power and a third-party maximum level. See devices.ts for the sources. */
export const POWER_LEVEL_POINTS: PowerLevelPoint[] = [
  { device: 'JBL Go 4', powerW: 4.2, levelDb: 83.9 },
  { device: 'JBL Clip 5', powerW: 7, levelDb: 83.8 },
  { device: 'JBL Charge 6', powerW: 45, levelDb: 89.1 },
  { device: 'Sony HT-S100F', powerW: 120, levelDb: 95.9 },
  { device: 'Sony HT-S400', powerW: 330, levelDb: 92.8 },
  { device: 'Sony BRAVIA Theater Bar 8', powerW: 495, levelDb: 92.9 },
];

export interface PowerLevelFit {
  /** Level in dB for a rated power of 1 W. */
  interceptDb: number;
  /** Change in dB for each factor of 10 in power. */
  slopeDbPerDecade: number;
  /** Root mean square of the differences between the fit and the points, in dB. */
  rmsErrorDb: number;
}

/** Least-squares fit of level = intercept + slope * log10(power). */
export function fitPowerToLevel(points: PowerLevelPoint[]): PowerLevelFit {
  const n = points.length;
  const xs = points.map((p) => Math.log10(p.powerW));
  const ys = points.map((p) => p.levelDb);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - meanX) ** 2;
    sxy += (xs[i] - meanX) * (ys[i] - meanY);
  }
  const slopeDbPerDecade = sxy / sxx;
  const interceptDb = meanY - slopeDbPerDecade * meanX;
  let squares = 0;
  for (let i = 0; i < n; i++) {
    squares += (interceptDb + slopeDbPerDecade * xs[i] - ys[i]) ** 2;
  }
  return { interceptDb, slopeDbPerDecade, rmsErrorDb: Math.sqrt(squares / n) };
}

export const POWER_LEVEL_FIT = fitPowerToLevel(POWER_LEVEL_POINTS);

/** Estimated maximum level at 1 m in dB SPL, to one decimal place. */
export function estimateMaxSplDb(powerW: number): number {
  const level = POWER_LEVEL_FIT.interceptDb + POWER_LEVEL_FIT.slopeDbPerDecade * Math.log10(powerW);
  return Math.round(level * 10) / 10;
}
