import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ComponentRole,
  DeviceCategory,
  Room,
  RoomObject,
  RoomPatch,
  SurfaceId,
  Vec3,
} from '../acoustics/types';
import { DEVICES } from '../data/devices';
import { MAX_ROOM_M, MIN_ROOM_M } from '../data/limits';
import { PRESETS, type Placement, type Placements, type Scene, type Setup } from '../data/presets';
import { applyProposal } from '../scan/proposal';
import type { ScanProposal } from '../scan/types';
import type { Units } from './units';

export type MapBand = 'off' | 'bass' | 'mid' | 'treble';

/** What a drag with the left button, or with one finger, does in the 3D view. */
export type DragMode = 'rotate' | 'pan';

/** What the user can move in the 3D view. */
export type Movable = 'listener' | ComponentRole;

const SETUP_IDS = ['A', 'B', 'C'] as const;
/** Device categories that a person compares with each other. */
const RELATED_CATEGORIES: Record<DeviceCategory, DeviceCategory[]> = {
  portable: ['portable'],
  soundbar: ['soundbar'],
  'pc-speakers': ['pc-speakers', 'monitor'],
  monitor: ['pc-speakers', 'monitor'],
};
/** Smallest distance between an object and a wall, in metres. */
const WALL_MARGIN_M = 0.05;

interface AppState extends Scene {
  presetId: string;
  units: Units;
  activeSetupId: string;
  mapBand: MapBand;
  showReflections: boolean;
  dragMode: DragMode;
  /** The 3D view goes back to its start position when this number changes. */
  viewResetCount: number;

  loadPreset: (id: string) => void;
  setUnits: (units: Units) => void;
  setRoomSize: (axis: keyof Vec3, metres: number) => void;
  setSurfaceMaterial: (surface: SurfaceId, materialId: string) => void;
  addPatch: (patch: Omit<RoomPatch, 'id'>) => void;
  updatePatch: (id: string, change: Partial<RoomPatch>) => void;
  removePatch: (id: string) => void;
  addObject: (typeId: string) => void;
  updateObject: (id: string, change: Partial<RoomObject>) => void;
  removeObject: (id: string) => void;
  /** Change the room with a scan proposal that the user examined. */
  applyScan: (proposal: ScanProposal, options: { useSize: boolean; replaceItems: boolean }) => void;
  moveItem: (item: Movable, change: Partial<Vec3>) => void;
  setYaw: (role: ComponentRole, yawDeg: number) => void;
  aimAtListener: (role: ComponentRole) => void;
  setSetupDevice: (setupId: string, deviceId: string) => void;
  addSetup: () => void;
  removeSetup: (setupId: string) => void;
  setActiveSetup: (setupId: string) => void;
  setMapBand: (band: MapBand) => void;
  setShowReflections: (show: boolean) => void;
  setDragMode: (mode: DragMode) => void;
  resetView: () => void;
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function clampToRoom(position: Vec3, size: Vec3): Vec3 {
  return {
    x: clamp(position.x, WALL_MARGIN_M, size.x - WALL_MARGIN_M),
    y: clamp(position.y, WALL_MARGIN_M, size.y - WALL_MARGIN_M),
    z: clamp(position.z, WALL_MARGIN_M, size.z - WALL_MARGIN_M),
  };
}

function clampPlacements(placements: Placements, size: Vec3): Placements {
  const result = {} as Placements;
  for (const role of Object.keys(placements) as ComponentRole[]) {
    result[role] = { ...placements[role], position: clampToRoom(placements[role].position, size) };
  }
  return result;
}

function presetScene(id: string): Scene {
  const preset = PRESETS.find((p) => p.id === id) ?? PRESETS[0];
  return structuredClone(preset.scene);
}

const firstPreset = PRESETS[0];

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      ...presetScene(firstPreset.id),
      presetId: firstPreset.id,
      units: 'ft',
      activeSetupId: firstPreset.scene.setups[0].id,
      mapBand: 'mid',
      showReflections: true,
      dragMode: 'rotate',
      viewResetCount: 0,

      loadPreset: (id) =>
        set(() => {
          const scene = presetScene(id);
          return { ...scene, presetId: id, activeSetupId: scene.setups[0].id };
        }),

      setUnits: (units) => set({ units }),

      setRoomSize: (axis, metres) =>
        set((state) => {
          const size = { ...state.room.size, [axis]: clamp(metres, MIN_ROOM_M, MAX_ROOM_M) };
          return {
            room: { ...state.room, size },
            listener: clampToRoom(state.listener, size),
            placements: clampPlacements(state.placements, size),
          };
        }),

      setSurfaceMaterial: (surface, materialId) =>
        set((state) => ({
          room: { ...state.room, surfaces: { ...state.room.surfaces, [surface]: materialId } },
        })),

      addPatch: (patch) =>
        set((state) => ({
          room: { ...state.room, patches: [...state.room.patches, { ...patch, id: uid() }] },
        })),

      updatePatch: (id, change) =>
        set((state) => ({
          room: {
            ...state.room,
            patches: state.room.patches.map((p) => (p.id === id ? { ...p, ...change } : p)),
          },
        })),

      removePatch: (id) =>
        set((state) => ({
          room: { ...state.room, patches: state.room.patches.filter((p) => p.id !== id) },
        })),

      addObject: (typeId) =>
        set((state) => ({
          room: { ...state.room, objects: [...state.room.objects, { id: uid(), typeId, count: 1 }] },
        })),

      updateObject: (id, change) =>
        set((state) => ({
          room: {
            ...state.room,
            objects: state.room.objects.map((o) => (o.id === id ? { ...o, ...change } : o)),
          },
        })),

      removeObject: (id) =>
        set((state) => ({
          room: { ...state.room, objects: state.room.objects.filter((o) => o.id !== id) },
        })),

      applyScan: (proposal, options) =>
        set((state) => {
          const room = applyProposal(state.room, proposal, { ...options, makeId: uid });
          return {
            room,
            listener: clampToRoom(state.listener, room.size),
            placements: clampPlacements(state.placements, room.size),
          };
        }),

      moveItem: (item, change) =>
        set((state) => {
          if (item === 'listener') {
            return { listener: clampToRoom({ ...state.listener, ...change }, state.room.size) };
          }
          const current = state.placements[item];
          const position = clampToRoom({ ...current.position, ...change }, state.room.size);
          return { placements: { ...state.placements, [item]: { ...current, position } } };
        }),

      setYaw: (role, yawDeg) =>
        set((state) => ({
          placements: { ...state.placements, [role]: { ...state.placements[role], yawDeg } },
        })),

      aimAtListener: (role) =>
        set((state) => {
          const { position } = state.placements[role];
          const yawRad = Math.atan2(state.listener.x - position.x, state.listener.y - position.y);
          const yawDeg = Math.round(((yawRad * 180) / Math.PI + 360) % 360);
          return {
            placements: { ...state.placements, [role]: { ...state.placements[role], yawDeg } },
          };
        }),

      setSetupDevice: (setupId, deviceId) =>
        set((state) => ({
          setups: state.setups.map((s) => (s.id === setupId ? { ...s, deviceId } : s)),
        })),

      addSetup: () =>
        set((state) => {
          const id = SETUP_IDS.find((candidate) => !state.setups.some((s) => s.id === candidate));
          if (!id) return {};
          const active = state.setups.find((s) => s.id === state.activeSetupId) ?? state.setups[0];
          const group = RELATED_CATEGORIES[DEVICES[active.deviceId].category];
          const used = new Set(state.setups.map((s) => s.deviceId));
          const unused = Object.values(DEVICES).filter((d) => !used.has(d.id));
          // First choice: a device of the same type of use that is not in the comparison.
          const next =
            unused.find((d) => group.includes(d.category)) ?? unused[0] ?? DEVICES[active.deviceId];
          const setup: Setup = { id, deviceId: next.id };
          return { setups: [...state.setups, setup], activeSetupId: id };
        }),

      removeSetup: (setupId) =>
        set((state) => {
          if (state.setups.length <= 1) return {};
          const setups = state.setups.filter((s) => s.id !== setupId);
          const activeSetupId =
            state.activeSetupId === setupId ? setups[0].id : state.activeSetupId;
          return { setups, activeSetupId };
        }),

      setActiveSetup: (setupId) => set({ activeSetupId: setupId }),
      setMapBand: (mapBand) => set({ mapBand }),
      setShowReflections: (showReflections) => set({ showReflections }),
      setDragMode: (dragMode) => set({ dragMode }),
      resetView: () => set((state) => ({ viewResetCount: state.viewResetCount + 1 })),
    }),
    {
      name: 'room-sense-v1',
      partialize: (state) => ({
        presetId: state.presetId,
        units: state.units,
        room: state.room,
        listener: state.listener,
        placements: state.placements,
        setups: state.setups,
        activeSetupId: state.activeSetupId,
        mapBand: state.mapBand,
        showReflections: state.showReflections,
      }),
      // Saved data can refer to devices or materials that are no longer in the catalog.
      merge: (saved, current) => {
        const data = saved as Partial<AppState> | undefined;
        if (!data || !isValidSaved(data)) return current;
        return { ...current, ...data };
      },
    },
  ),
);

function isValidSaved(data: Partial<AppState>): boolean {
  if (!data.room || !data.listener || !data.placements || !data.setups?.length) return false;
  if (!data.setups.every((s) => DEVICES[s.deviceId])) return false;
  if (!data.setups.some((s) => s.id === data.activeSetupId)) return false;
  return true;
}

export type { Placement, Placements, Room, Scene, Setup };
