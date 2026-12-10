import { OCTAVE_BANDS } from './constants';
import type {
  AbsorberType,
  BandValues,
  Material,
  Room,
  SurfaceId,
  Vec3,
} from './types';
import { SURFACE_IDS } from './types';

/** The material and object data that the engine uses to calculate absorption. */
export interface AcousticLibrary {
  materials: Record<string, Material>;
  absorbers: Record<string, AbsorberType>;
}

export function roomVolume(size: Vec3): number {
  return size.x * size.y * size.z;
}

export function surfaceArea(size: Vec3, id: SurfaceId): number {
  switch (id) {
    case 'floor':
    case 'ceiling':
      return size.x * size.y;
    case 'front':
    case 'back':
      return size.x * size.z;
    case 'left':
    case 'right':
      return size.y * size.z;
  }
}

export function roomSurfaceArea(size: Vec3): number {
  return 2 * (size.x * size.y + size.x * size.z + size.y * size.z);
}

function zeroBands(): BandValues {
  return [0, 0, 0, 0, 0, 0];
}

function materialAlpha(lib: AcousticLibrary, materialId: string): BandValues {
  const material = lib.materials[materialId];
  if (!material) {
    throw new Error(`Unknown material: ${materialId}`);
  }
  return material.alpha;
}

/**
 * Absorption of one surface in square metres (metric sabins) for each band.
 * Patches replace a part of the base material. If the patches are larger than
 * the surface, the function scales them down to the surface area.
 */
export function surfaceAbsorption(room: Room, id: SurfaceId, lib: AcousticLibrary): BandValues {
  const area = surfaceArea(room.size, id);
  const patches = room.patches.filter((p) => p.surface === id && p.areaM2 > 0);
  const patchTotal = patches.reduce((sum, p) => sum + p.areaM2, 0);
  const scale = patchTotal > area ? area / patchTotal : 1;
  const baseArea = Math.max(0, area - patchTotal * scale);
  const baseAlpha = materialAlpha(lib, room.surfaces[id]);
  const result = zeroBands();
  for (let b = 0; b < OCTAVE_BANDS.length; b++) {
    let a = baseArea * baseAlpha[b];
    for (const patch of patches) {
      a += patch.areaM2 * scale * materialAlpha(lib, patch.materialId)[b];
    }
    result[b] = a;
  }
  return result;
}

/** Mean absorption coefficient of one surface for each band (patches included). */
export function surfaceAlpha(room: Room, id: SurfaceId, lib: AcousticLibrary): BandValues {
  const area = surfaceArea(room.size, id);
  const absorption = surfaceAbsorption(room, id, lib);
  return absorption.map((a) => a / area) as BandValues;
}

/** Total absorption of the room in square metres (metric sabins) for each band. */
export function totalAbsorption(room: Room, lib: AcousticLibrary): BandValues {
  const total = zeroBands();
  for (const id of SURFACE_IDS) {
    const a = surfaceAbsorption(room, id, lib);
    for (let b = 0; b < total.length; b++) {
      total[b] += a[b];
    }
  }
  for (const object of room.objects) {
    const type = lib.absorbers[object.typeId];
    if (!type) {
      throw new Error(`Unknown object type: ${object.typeId}`);
    }
    for (let b = 0; b < total.length; b++) {
      total[b] += type.sabins[b] * Math.max(0, object.count);
    }
  }
  return total;
}
