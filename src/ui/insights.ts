import type { RoomAcoustics } from '../acoustics/analysis';
import { listModes } from '../acoustics/modes';
import type { Vec3 } from '../acoustics/types';
import { deviceName } from '../data/devices';
import { EBU_RT_MAX_S, EBU_RT_MIN_S } from '../data/references';
import { formatLength, type Units } from '../state/units';
import type { SetupAnalysis } from '../state/useAnalysis';

export interface Finding {
  title: string;
  text: string;
}

const signed = (value: number, digits = 0) => `${value >= 0 ? '+' : '-'}${Math.abs(value).toFixed(digits)}`;

/** What the room does to the sound, with no device. */
export function roomFindings(acoustics: RoomAcoustics, size: Vec3): Finding[] {
  const rt = acoustics.rt60Mid;
  const range = `${EBU_RT_MIN_S} to ${EBU_RT_MAX_S} s`;
  let verdict: string;
  if (rt > EBU_RT_MAX_S) {
    const factor = rt / EBU_RT_MAX_S;
    verdict =
      factor >= 1.5
        ? `This room is ${factor.toFixed(1)} times above the upper limit. Reflected sound stays in the room for a long time.`
        : 'This room is above that range. Reflected sound stays in the room for a longer time.';
  } else if (rt < EBU_RT_MIN_S) {
    verdict = 'This room is below that range. The surfaces absorb most of the reflected sound.';
  } else {
    verdict = 'This room is in that range.';
  }

  const modes = listModes(size, Math.max(acoustics.transitionHz, 120)).slice(0, 3);
  const modeText = modes.map((m) => m.frequency.toFixed(0)).join(', ');

  return [
    {
      title: 'Reverberation',
      text: `The estimate of the reverberation time is ${rt.toFixed(2)} s at mid frequencies. EBU Tech 3276 gives ${range} for a reference listening room. ${verdict}`,
    },
    {
      title: 'Room modes',
      text: `Below approximately ${acoustics.transitionHz.toFixed(0)} Hz, single room modes control the bass. The first modes are at ${modeText} Hz. The bass level changes when the speaker or the listener moves.`,
    },
  ];
}

/** What one setup does at the listener position. */
export function setupFindings(analysis: SetupAnalysis, units: Units): Finding[] {
  const { metrics } = analysis;
  // Level that the reflections add to the direct sound, from the direct-to-reverberant ratio.
  const roomGainDb = 10 * Math.log10(1 + Math.pow(10, -metrics.directToReverbDb / 10));
  const moreReflected = metrics.directToReverbDb < 0;

  return [
    {
      title: 'Loudness',
      text: `The level at the listener position is approximately ${metrics.levelDb.toFixed(0)} dB SPL at maximum volume. The reflections in the room add approximately ${roomGainDb.toFixed(0)} dB to the direct sound.`,
    },
    {
      title: 'Bass',
      text: `At this position, the level stays within 10 dB of the mid-range level down to approximately ${metrics.bassReachHz.toFixed(0)} Hz. The bass from 40 to 160 Hz is ${
        Math.abs(metrics.bassLevelDb) < 1
          ? 'at the same level as the mid range'
          : `${Math.abs(metrics.bassLevelDb).toFixed(0)} dB ${metrics.bassLevelDb > 0 ? 'above' : 'below'} the mid-range level`
      }.`,
    },
    {
      title: 'Direct and reflected sound',
      text: `The listener is ${formatLength(metrics.distanceM, units)} from the speaker. The critical distance is ${formatLength(metrics.criticalDistanceM, units)}. ${
        moreReflected
          ? 'At this position you hear more reflected sound than direct sound'
          : 'At this position you hear more direct sound than reflected sound'
      } (direct-to-reverberant ratio ${signed(metrics.directToReverbDb)} dB).`,
    },
    {
      title: 'Clarity',
      text: `The clarity index C50 is ${signed(metrics.c50Db)} dB. ${
        metrics.c50Db >= 0
          ? 'A positive value means that most of the sound energy arrives in the first 50 ms.'
          : 'A negative value means that most of the sound energy arrives more than 50 ms after the direct sound.'
      }`,
    },
  ];
}

/** The differences between the first setup and each other setup. */
export function comparisonFindings(setups: SetupAnalysis[]): string[] {
  if (setups.length < 2) return [];
  const base = setups[0];
  const lines: string[] = [];
  for (const other of setups.slice(1)) {
    const name = `${other.setup.id} (${deviceName(other.device)})`;
    const baseName = `${base.setup.id} (${deviceName(base.device)})`;
    const levelDelta = other.metrics.levelDb - base.metrics.levelDb;
    const level =
      Math.abs(levelDelta) < 1
        ? `${name} has almost the same level as ${baseName}.`
        : `${name} is ${Math.abs(levelDelta).toFixed(0)} dB ${levelDelta > 0 ? 'louder' : 'quieter'} than ${baseName}.`;
    const bassDelta = base.metrics.bassReachHz - other.metrics.bassReachHz;
    const bass =
      Math.abs(bassDelta) < 5
        ? 'The bass reach is almost the same.'
        : `Its bass goes ${Math.abs(bassDelta).toFixed(0)} Hz ${bassDelta > 0 ? 'lower' : 'less low'} (${other.metrics.bassReachHz.toFixed(0)} Hz and ${base.metrics.bassReachHz.toFixed(0)} Hz).`;
    lines.push(`${level} ${bass}`);
  }
  return lines;
}
