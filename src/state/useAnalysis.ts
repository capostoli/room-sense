import { useMemo } from 'react';
import {
  analyzeReflections,
  analyzeRoom,
  buildRoomModes,
  listenerMetrics,
  SoundField,
  type LevelMap,
  type ListenerMetrics,
  type ReflectionInfo,
  type ResponseCurve,
  type RoomAcoustics,
} from '../acoustics/analysis';
import { SPEED_OF_SOUND } from '../acoustics/constants';
import type { Device, PlacedSource } from '../acoustics/types';
import { DEVICES } from '../data/devices';
import { LIBRARY } from '../data/materials';
import type { Setup } from '../data/presets';
import { useStore, type MapBand } from './store';

export interface SetupAnalysis {
  setup: Setup;
  device: Device;
  field: SoundField;
  curve: ResponseCurve;
  metrics: ListenerMetrics;
}

/** The level range of the map colors, in dB SPL. */
export interface MapRange {
  min: number;
  max: number;
}

const MAP_SPAN_DB = 40;

export interface Analysis {
  acoustics: RoomAcoustics;
  setups: SetupAnalysis[];
  active: SetupAnalysis;
  map: LevelMap | null;
  /** The same range for all setups in the room, so that the map colors compare. */
  mapRange: MapRange;
  reflections: ReflectionInfo[];
}

/** Frequencies in Hz that each map band uses. The map shows the mean energy. */
export const MAP_FREQUENCIES: Record<Exclude<MapBand, 'off'>, number[]> = {
  bass: Array.from({ length: 13 }, (_, i) => 40 * Math.pow(2, i / 6)),
  mid: [500, 630, 800, 1000, 1250, 1600, 2000],
  treble: [4000, 5000, 6300, 8000],
};

export const MAP_BAND_LABELS: Record<Exclude<MapBand, 'off'>, string> = {
  bass: 'Bass, 40 to 160 Hz',
  mid: 'Voice range, 500 Hz to 2 kHz',
  treble: 'Treble, 4 to 8 kHz',
};

const MAP_CELL_M = 0.06;

function mapResolution(length: number): number {
  return Math.min(Math.max(Math.round(length / MAP_CELL_M), 24), 96);
}

/** Calculate the sound of each setup for the current room. */
export function useAnalysis(): Analysis {
  const room = useStore((s) => s.room);
  const listener = useStore((s) => s.listener);
  const placements = useStore((s) => s.placements);
  const setups = useStore((s) => s.setups);
  const activeSetupId = useStore((s) => s.activeSetupId);
  const mapBand = useStore((s) => s.mapBand);
  const showReflections = useStore((s) => s.showReflections);

  const acoustics = useMemo(() => analyzeRoom(room, LIBRARY), [room]);
  const modes = useMemo(() => buildRoomModes(room, acoustics), [room, acoustics]);

  const analyses = useMemo(
    () =>
      setups.map((setup): SetupAnalysis => {
        const device = DEVICES[setup.deviceId];
        const sources: PlacedSource[] = device.components.map((component) => {
          const placement = placements[component.role];
          return {
            component,
            position: placement.position,
            yawRad: (placement.yawDeg * Math.PI) / 180,
          };
        });
        const field = new SoundField(room, acoustics, device, sources, modes);
        const curve = field.responseCurve(listener);
        const metrics = listenerMetrics(field, listener, curve);
        return { setup, device, field, curve, metrics };
      }),
    [setups, placements, room, acoustics, modes, listener],
  );

  const active = analyses.find((a) => a.setup.id === activeSetupId) ?? analyses[0];

  const map = useMemo(() => {
    if (mapBand === 'off') return null;
    return active.field.levelMap(
      MAP_FREQUENCIES[mapBand],
      listener.z,
      mapResolution(room.size.x),
      mapResolution(room.size.y),
    );
  }, [active, mapBand, listener.z, room.size.x, room.size.y]);

  const reflections = useMemo(
    () => (showReflections ? analyzeReflections(active.field, listener, 1, SPEED_OF_SOUND) : []),
    [active, listener, showReflections],
  );

  const mapRange = useMemo(() => {
    const loudest = Math.max(...analyses.map((a) => a.metrics.levelDb));
    const max = Math.ceil((loudest + 5) / 5) * 5;
    return { min: max - MAP_SPAN_DB, max };
  }, [analyses]);

  return { acoustics, setups: analyses, active, map, mapRange, reflections };
}
