import { surfaceArea, type AcousticLibrary } from '../acoustics/room';
import { SURFACE_IDS, type Room, type RoomObject, type RoomPatch, type SurfaceId, type Vec3 } from '../acoustics/types';
import { MAX_OBJECT_COUNT, MAX_ROOM_M, MIN_ROOM_M } from '../data/limits';
import type {
  Confidence,
  ObjectProposal,
  PatchProposal,
  ScanProposal,
  ScanSource,
  SizeProposal,
  SurfaceProposal,
} from './types';

/**
 * The check of a scan result, and the change that a proposal makes to the room.
 * The functions in this file have no side effects and use no network.
 */

const SURFACE_NAMES: Record<SurfaceId, string> = {
  floor: 'floor',
  ceiling: 'ceiling',
  front: 'front wall',
  back: 'back wall',
  left: 'left wall',
  right: 'right wall',
};

const CONFIDENCE_VALUES: Confidence[] = ['high', 'medium', 'low'];
const MAX_TEXT_LENGTH = 300;
const MAX_LABEL_LENGTH = 40;
const MAX_NOTES = 10;
/** Areas are kept to 0.01 square metre. */
const AREA_STEP = 100;

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSurfaceId(value: unknown): value is SurfaceId {
  return typeof value === 'string' && (SURFACE_IDS as string[]).includes(value);
}

function text(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function roundArea(area: number): number {
  return Math.round(area * AREA_STEP) / AREA_STEP;
}

/** The list in a field of the raw result. A field that is not a list gives an issue. */
function list(value: unknown, name: string, issues: string[]): unknown[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    issues.push(`The scan result has no list of ${name}. This part was ignored.`);
    return [];
  }
  return value;
}

function readSurfaces(value: unknown, library: AcousticLibrary, issues: string[]): SurfaceProposal[] {
  const result: SurfaceProposal[] = [];
  for (const entry of list(value, 'surface finishes', issues)) {
    if (!isFields(entry) || !isSurfaceId(entry.surface)) {
      issues.push('A finish for an unknown surface was removed.');
      continue;
    }
    const name = SURFACE_NAMES[entry.surface];
    if (typeof entry.materialId !== 'string' || !library.materials[entry.materialId]) {
      issues.push(`The finish "${text(entry.materialId, MAX_LABEL_LENGTH)}" for the ${name} is not in the list of finishes. It was removed.`);
      continue;
    }
    if (result.some((s) => s.surface === entry.surface)) {
      issues.push(`The scan gave more than one finish for the ${name}. Only the first one was kept.`);
      continue;
    }
    result.push({
      surface: entry.surface,
      materialId: entry.materialId,
      confidence: CONFIDENCE_VALUES.find((c) => c === entry.confidence) ?? null,
      reason: text(entry.reason, MAX_TEXT_LENGTH),
    });
  }
  return result;
}

function readPatches(
  value: unknown,
  size: Vec3,
  scanSize: SizeProposal | null,
  library: AcousticLibrary,
  issues: string[],
): PatchProposal[] {
  // An area can be as large as the surface of the typed room or of the scanned room.
  // The user decides later which size to use. `applyProposal` then applies the final limit.
  const limitOf = (surface: SurfaceId) =>
    Math.max(surfaceArea(size, surface), scanSize ? surfaceArea(scanSize, surface) : 0);
  const result: PatchProposal[] = [];
  for (const entry of list(value, 'windows, doors, and rugs', issues)) {
    if (!isFields(entry) || !isSurfaceId(entry.surface)) {
      issues.push('An item on an unknown surface was removed.');
      continue;
    }
    const surface = entry.surface;
    const name = SURFACE_NAMES[surface];
    if (typeof entry.materialId !== 'string' || !library.materials[entry.materialId]) {
      issues.push(`An item on the ${name} has the finish "${text(entry.materialId, MAX_LABEL_LENGTH)}". This finish is not in the list. The item was removed.`);
      continue;
    }
    const label = text(entry.label, MAX_LABEL_LENGTH) || library.materials[entry.materialId].name;
    const limit = limitOf(surface);
    let area = Number.NaN;
    if (typeof entry.areaM2 === 'number') area = entry.areaM2;
    // A part of a surface refers to the room size that the user typed.
    else if (typeof entry.areaFraction === 'number') area = entry.areaFraction * surfaceArea(size, surface);
    if (!Number.isFinite(area) || area < 0) {
      issues.push(`"${label}" on the ${name} has no correct area. It was removed.`);
      continue;
    }
    if (roundArea(area) === 0) {
      issues.push(`"${label}" on the ${name} has an area of zero. It was removed.`);
      continue;
    }
    if (area > limit) {
      issues.push(`"${label}" was larger than the ${name} (${area.toFixed(1)} m² of ${limit.toFixed(1)} m²). Its area was decreased to the area of the ${name}.`);
      area = limit;
    }
    result.push({ label, surface, materialId: entry.materialId, areaM2: roundArea(area) });
  }
  // All items on one surface together cannot be larger than the surface.
  for (const surface of SURFACE_IDS) {
    const onSurface = result.filter((p) => p.surface === surface);
    const total = onSurface.reduce((sum, p) => sum + p.areaM2, 0);
    const limit = limitOf(surface);
    if (onSurface.length > 1 && total > limit) {
      for (const patch of onSurface) patch.areaM2 = roundArea((patch.areaM2 * limit) / total);
      issues.push(`The items on the ${SURFACE_NAMES[surface]} were larger than the surface (${total.toFixed(1)} m² of ${limit.toFixed(1)} m²). Their areas were decreased in proportion.`);
    }
  }
  return result;
}

function readObjects(value: unknown, library: AcousticLibrary, issues: string[]): ObjectProposal[] {
  const result: ObjectProposal[] = [];
  for (const entry of list(value, 'people and furniture', issues)) {
    if (!isFields(entry) || typeof entry.typeId !== 'string' || !library.absorbers[entry.typeId]) {
      const id = isFields(entry) ? text(entry.typeId, MAX_LABEL_LENGTH) : '';
      issues.push(`The object type "${id}" is not in the list of people and furniture. It was removed.`);
      continue;
    }
    const type = library.absorbers[entry.typeId];
    if (typeof entry.count !== 'number' || !Number.isFinite(entry.count) || entry.count < 0) {
      issues.push(`"${type.name}" has no correct quantity. It was removed.`);
      continue;
    }
    let count = Math.round(entry.count);
    if (count === 0) continue;
    if (count > MAX_OBJECT_COUNT) {
      issues.push(`The quantity of "${type.name}" was ${count}. It was decreased to ${MAX_OBJECT_COUNT}.`);
      count = MAX_OBJECT_COUNT;
    }
    const same = result.find((o) => o.typeId === entry.typeId);
    if (same) {
      same.count = Math.min(MAX_OBJECT_COUNT, same.count + count);
      continue;
    }
    result.push({ typeId: entry.typeId, count, label: text(entry.label, MAX_LABEL_LENGTH) });
  }
  return result;
}

function readSize(value: unknown, issues: string[]): SizeProposal | null {
  if (value === undefined || value === null) return null;
  const dimensions = isFields(value) ? [value.width, value.depth, value.height] : [];
  const valid =
    dimensions.length === 3 &&
    dimensions.every((d) => typeof d === 'number' && Number.isFinite(d) && d >= MIN_ROOM_M && d <= MAX_ROOM_M);
  if (!valid) {
    issues.push(`The scan gave a room size that is not complete or is not between ${MIN_ROOM_M} m and ${MAX_ROOM_M} m. The size was ignored.`);
    return null;
  }
  const [x, y, z] = dimensions as number[];
  return { x, y, z };
}

function readNotes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((note) => text(note, MAX_TEXT_LENGTH))
    .filter((note) => note.length > 0)
    .slice(0, MAX_NOTES);
}

/**
 * Check a raw scan result and make a proposal from it.
 *
 * The check removes entries with an unknown surface, an unknown finish, an
 * unknown object type, or a number that is not correct. It decreases an area
 * that is larger than its surface, and a quantity that is too large. Each
 * removal and each change gives one line in `issues`.
 *
 * @param size The room size that the user typed. Areas refer to this size.
 */
export function buildProposal(
  raw: unknown,
  source: ScanSource,
  size: Vec3,
  library: AcousticLibrary,
): ScanProposal {
  const issues: string[] = [];
  if (!isFields(raw)) {
    issues.push('The scan result has no data.');
    return { source, surfaces: [], patches: [], objects: [], size: null, notes: [], issues };
  }
  const surfaces = readSurfaces(raw.surfaces, library, issues);
  const scanSize = readSize(raw.sizeM, issues);
  return {
    source,
    surfaces,
    patches: readPatches(raw.patches, size, scanSize, library, issues),
    objects: readObjects(raw.objects, library, issues),
    size: scanSize,
    notes: readNotes(raw.notes),
    issues,
  };
}

/** True if the proposal has nothing that can change the room. */
export function isEmptyProposal(proposal: ScanProposal): boolean {
  return (
    proposal.surfaces.length === 0 &&
    proposal.patches.length === 0 &&
    proposal.objects.length === 0 &&
    proposal.size === null
  );
}

export interface ApplyOptions {
  /** The user confirmed the room size of the proposal. */
  useSize: boolean;
  /** Remove the present windows, doors, rugs, people, and furniture before the new ones are added. */
  replaceItems: boolean;
  /** Makes the id of each new item. */
  makeId: () => string;
}

/**
 * The room after the proposal is applied. The function does not change `room`.
 * Use a proposal from `buildProposal`: this function does not check ids again.
 */
export function applyProposal(room: Room, proposal: ScanProposal, options: ApplyOptions): Room {
  const size = options.useSize && proposal.size ? { ...proposal.size } : { ...room.size };
  const surfaces = { ...room.surfaces };
  for (const surface of proposal.surfaces) surfaces[surface.surface] = surface.materialId;

  const newPatches: RoomPatch[] = proposal.patches.map((p) => ({
    id: options.makeId(),
    label: p.label,
    surface: p.surface,
    materialId: p.materialId,
    areaM2: p.areaM2,
  }));
  const patches = [...(options.replaceItems ? [] : room.patches), ...newPatches].map((patch) => ({
    ...patch,
    // A patch cannot be larger than its surface. This is important when the size changes.
    areaM2: Math.min(patch.areaM2, roundArea(surfaceArea(size, patch.surface))),
  }));

  const objects: RoomObject[] = options.replaceItems ? [] : room.objects.map((o) => ({ ...o }));
  for (const proposed of proposal.objects) {
    // An object type that the room has already gets a larger quantity, and not a second line.
    const same = objects.find((o) => o.typeId === proposed.typeId);
    if (same) same.count = Math.min(MAX_OBJECT_COUNT, same.count + proposed.count);
    else objects.push({ id: options.makeId(), typeId: proposed.typeId, count: proposed.count });
  }

  return { size, surfaces, patches, objects };
}
