import { MODEL_REFERENCES } from '../data/references';
import { POWER_LEVEL_FIT, POWER_LEVEL_POINTS } from '../data/splEstimate';

export const MODEL_LIMITS = [
  'The results are estimates. They were not compared with measurements in real rooms.',
  'The room is a rectangular box. The model does not include alcoves, open doors, or sloped ceilings.',
  'Above the transition frequency, the model uses the direct sound and an even reverberant field. In a room with furniture, the level decreases more with distance than the model shows.',
  'Below the transition frequency, the model uses room modes with hard, airtight walls. Real walls move and leak. This decreases the bass gain at the lowest frequencies.',
  'The absorption data starts at 125 Hz. The model uses the 125 Hz values for lower frequencies.',
  'The device data gives a maximum level and the limits of the frequency range. The model uses a flat response between the limits. Real devices are not flat.',
  'All channels of a system play the same signal. A film soundtrack sends less sound to the rear speakers.',
  'The model does not include distortion or the automatic level limits of a device at maximum volume.',
];

/** The limits of the model and the references, for users who want the detail. */
export function ModelNotes() {
  return (
    <details className="card notes">
      <summary>How the estimate works, and its limits</summary>
      <h3>Limits</h3>
      <ul>
        {MODEL_LIMITS.map((limit) => (
          <li key={limit}>{limit}</li>
        ))}
      </ul>
      <h3>Maximum level estimate</h3>
      <p>
        Some makers publish no maximum level. For those devices, the app estimates the level from the
        rated power: level = {POWER_LEVEL_FIT.interceptDb.toFixed(1)} dB +{' '}
        {POWER_LEVEL_FIT.slopeDbPerDecade.toFixed(2)} dB x log10(power in W). This line is a fit to the{' '}
        {POWER_LEVEL_POINTS.length} devices in the catalog that have a third-party level value. The
        typical error of the fit is {POWER_LEVEL_FIT.rmsErrorDb.toFixed(1)} dB.
      </p>
      <h3>References</h3>
      <ul>
        {MODEL_REFERENCES.map((reference) => (
          <li key={reference.url}>
            {reference.topic}:{' '}
            <a href={reference.url} target="_blank" rel="noreferrer">
              {reference.label}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
