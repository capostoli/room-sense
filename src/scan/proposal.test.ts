import { describe, expect, it } from 'vitest';
import { surfaceArea } from '../acoustics/room';
import type { Room } from '../acoustics/types';
import { MAX_OBJECT_COUNT } from '../data/limits';
import { LIBRARY } from '../data/materials';
import { PRESETS } from '../data/presets';
import { applyProposal, buildProposal, isEmptyProposal } from './proposal';
import { SAMPLE_LIVING_ROOM, SAMPLE_WITH_ERRORS } from './samples';

const SIZE = { x: 4, y: 5, z: 2.5 };

function build(raw: unknown) {
  return buildProposal(raw, 'vision', SIZE, LIBRARY);
}

function counter() {
  let n = 0;
  return () => `new-${++n}`;
}

describe('buildProposal with a correct sample result', () => {
  const proposal = build(SAMPLE_LIVING_ROOM);

  it('keeps the finish of each of the six surfaces', () => {
    expect(proposal.surfaces.map((s) => [s.surface, s.materialId])).toEqual([
      ['floor', 'wood-floor'],
      ['ceiling', 'drywall'],
      ['front', 'drywall'],
      ['back', 'drywall'],
      ['left', 'brick'],
      ['right', 'drywall'],
    ]);
    expect(proposal.surfaces[5].confidence).toBe('low');
  });

  it('changes a part of a surface to an area in square metres', () => {
    // Back wall: 4 m x 2.5 m = 10 m². Floor: 4 m x 5 m = 20 m².
    expect(proposal.patches).toEqual([
      { label: 'Window', surface: 'back', materialId: 'window-glass', areaM2: 2.5 },
      { label: 'Curtains', surface: 'back', materialId: 'curtain-medium', areaM2: 1 },
      { label: 'Rug', surface: 'floor', materialId: 'carpet-pad', areaM2: 6 },
      { label: 'Door', surface: 'right', materialId: 'door-hollow', areaM2: 1.6 },
    ]);
  });

  it('keeps the people and the furniture', () => {
    expect(proposal.objects.map((o) => [o.typeId, o.count])).toEqual([
      ['upholstered-seat', 3],
      ['wood-furniture', 2],
      ['person-seated', 1],
    ]);
  });

  it('keeps the size as a suggestion, the notes, and has no issues', () => {
    expect(proposal.size).toEqual({ x: 4.1, y: 5.2, z: 2.5 });
    expect(proposal.notes).toHaveLength(1);
    expect(proposal.issues).toEqual([]);
    expect(isEmptyProposal(proposal)).toBe(false);
  });
});

describe('buildProposal with errors in the result', () => {
  const proposal = build(SAMPLE_WITH_ERRORS);

  it('removes a finish that is not in the list, an unknown surface, and a second finish for a surface', () => {
    expect(proposal.surfaces).toEqual([
      { surface: 'floor', materialId: 'tile-glazed', confidence: 'high', reason: 'Tiles.' },
    ]);
    expect(proposal.issues.some((i) => i.includes('gold-leaf'))).toBe(true);
    expect(proposal.issues.some((i) => i.includes('unknown surface'))).toBe(true);
    expect(proposal.issues.some((i) => i.includes('more than one finish for the floor'))).toBe(true);
  });

  it('decreases an area that is larger than the surface', () => {
    // Left wall: 5 m x 2.5 m = 12.5 m².
    expect(proposal.patches).toEqual([
      { label: 'Glass wall', surface: 'left', materialId: 'plate-glass', areaM2: 12.5 },
    ]);
    expect(proposal.issues.some((i) => i.includes('Glass wall') && i.includes('larger than the left wall'))).toBe(true);
  });

  it('removes a negative area, an absent area, an unknown finish, and an unknown surface', () => {
    const labels = proposal.patches.map((p) => p.label);
    expect(labels).not.toContain('Negative window');
    expect(labels).not.toContain('Window with no area');
    expect(labels).not.toContain('Marble door');
    expect(labels).not.toContain('Skylight');
    expect(proposal.issues.some((i) => i.includes('Negative window'))).toBe(true);
    expect(proposal.issues.some((i) => i.includes('Window with no area'))).toBe(true);
    expect(proposal.issues.some((i) => i.includes('marble-door'))).toBe(true);
  });

  it('removes a negative quantity and an unknown object type, and corrects the other quantities', () => {
    expect(proposal.objects.map((o) => [o.typeId, o.count])).toEqual([
      ['person-seated', 2],
      ['upholstered-seat', MAX_OBJECT_COUNT],
    ]);
    expect(proposal.issues.some((i) => i.includes('Person, standing'))).toBe(true);
    expect(proposal.issues.some((i) => i.includes('grand-piano'))).toBe(true);
    expect(proposal.issues.some((i) => i.includes('400'))).toBe(true);
  });

  it('ignores a room size that is out of range', () => {
    expect(proposal.size).toBeNull();
    expect(proposal.issues.some((i) => i.includes('room size'))).toBe(true);
  });

  it('keeps only notes that are text', () => {
    expect(proposal.notes).toEqual(['A note.']);
  });
});

describe('buildProposal with other inputs', () => {
  it('gives an empty proposal and an issue for a result that is not an object', () => {
    for (const raw of [null, undefined, 'text', 12, [1, 2]]) {
      const proposal = build(raw);
      expect(isEmptyProposal(proposal)).toBe(true);
      expect(proposal.issues).toHaveLength(1);
    }
  });

  it('gives an empty proposal with no issues for an empty object', () => {
    const proposal = build({});
    expect(isEmptyProposal(proposal)).toBe(true);
    expect(proposal.issues).toEqual([]);
  });

  it('ignores a field that is not a list', () => {
    const proposal = build({ surfaces: 'floor', patches: { a: 1 }, objects: 3 });
    expect(isEmptyProposal(proposal)).toBe(true);
    expect(proposal.issues).toHaveLength(3);
  });

  it('removes an area that is not a number', () => {
    const proposal = build({
      patches: [
        { label: 'A', surface: 'floor', materialId: 'carpet-pad', areaM2: Number.NaN },
        { label: 'B', surface: 'floor', materialId: 'carpet-pad', areaM2: Number.POSITIVE_INFINITY },
        { label: 'C', surface: 'floor', materialId: 'carpet-pad', areaM2: '3' },
        { label: 'D', surface: 'floor', materialId: 'carpet-pad', areaM2: 0 },
      ],
    });
    expect(proposal.patches).toEqual([]);
    expect(proposal.issues).toHaveLength(4);
  });

  it('decreases the items on one surface in proportion when their sum is larger than the surface', () => {
    // Floor: 20 m². The two items have 15 m² each.
    const proposal = build({
      patches: [
        { label: 'Rug 1', surface: 'floor', materialId: 'carpet-pad', areaM2: 15 },
        { label: 'Rug 2', surface: 'floor', materialId: 'carpet-pad', areaM2: 15 },
      ],
    });
    expect(proposal.patches.map((p) => p.areaM2)).toEqual([10, 10]);
    const total = proposal.patches.reduce((sum, p) => sum + p.areaM2, 0);
    expect(total).toBeLessThanOrEqual(surfaceArea(SIZE, 'floor'));
    expect(proposal.issues).toHaveLength(1);
  });

  it('uses the name of the finish when an item has no label', () => {
    const proposal = build({ patches: [{ surface: 'left', materialId: 'window-glass', areaM2: 1 }] });
    expect(proposal.patches[0].label).toBe('Window glass');
  });

  it('adds the quantities of two entries with the same object type', () => {
    const proposal = build({
      objects: [
        { typeId: 'person-seated', count: 2 },
        { typeId: 'person-seated', count: 1 },
      ],
    });
    expect(proposal.objects).toEqual([{ typeId: 'person-seated', count: 3, label: '' }]);
  });

  it('ignores a size with an absent dimension', () => {
    expect(build({ sizeM: { width: 4, depth: 5 } }).size).toBeNull();
    expect(build({ sizeM: { width: 4, depth: 5, height: 0.2 } }).size).toBeNull();
  });
});

describe('applyProposal', () => {
  const room: Room = structuredClone(PRESETS.find((p) => p.id === 'desk')!.scene.room);
  const proposal = buildProposal(SAMPLE_LIVING_ROOM, 'vision', room.size, LIBRARY);

  it('does not change the room that it gets', () => {
    const before = structuredClone(room);
    applyProposal(room, proposal, { useSize: true, replaceItems: true, makeId: counter() });
    expect(room).toEqual(before);
  });

  it('sets the finishes, and replaces the items, the people, and the furniture', () => {
    const next = applyProposal(room, proposal, { useSize: false, replaceItems: true, makeId: counter() });
    expect(next.surfaces).toEqual({
      floor: 'wood-floor',
      ceiling: 'drywall',
      front: 'drywall',
      back: 'drywall',
      left: 'brick',
      right: 'drywall',
    });
    expect(next.patches.map((p) => p.label)).toEqual(['Window', 'Curtains', 'Rug', 'Door']);
    expect(next.patches.map((p) => p.id)).toEqual(['new-1', 'new-2', 'new-3', 'new-4']);
    expect(next.objects.map((o) => [o.typeId, o.count])).toEqual([
      ['upholstered-seat', 3],
      ['wood-furniture', 2],
      ['person-seated', 1],
    ]);
  });

  it('keeps the room size when the user did not confirm the size of the proposal', () => {
    const next = applyProposal(room, proposal, { useSize: false, replaceItems: true, makeId: counter() });
    expect(next.size).toEqual(room.size);
  });

  it('uses the size of the proposal when the user confirmed it', () => {
    const next = applyProposal(room, proposal, { useSize: true, replaceItems: true, makeId: counter() });
    expect(next.size).toEqual({ x: 4.1, y: 5.2, z: 2.5 });
  });

  it('keeps the present items when the user does not replace them', () => {
    const next = applyProposal(room, proposal, { useSize: false, replaceItems: false, makeId: counter() });
    expect(next.patches).toHaveLength(room.patches.length + 4);
    expect(next.patches[0]).toEqual(room.patches[0]);
    // The room has one desk and one person. The proposal has three seats, two tables, and one person.
    expect(next.objects.map((o) => [o.typeId, o.count])).toEqual([
      ['office-desk', 1],
      ['person-seated', 2],
      ['upholstered-seat', 3],
      ['wood-furniture', 2],
    ]);
  });

  it('adds to the line of an object type that the room has, and makes no second line', () => {
    const more = buildProposal(
      { objects: [{ typeId: 'person-seated', count: 2 }, { typeId: 'office-desk', count: 1 }] },
      'vision',
      room.size,
      LIBRARY,
    );
    const next = applyProposal(room, more, { useSize: false, replaceItems: false, makeId: counter() });
    expect(next.objects).toEqual([
      { id: 'desk', typeId: 'office-desk', count: 2 },
      { id: 'luis', typeId: 'person-seated', count: 3 },
    ]);
    // The room that the function got did not change.
    expect(room.objects.map((o) => o.count)).toEqual([1, 1]);
  });

  it('keeps the quantity of a merged object type in the limit', () => {
    const full: Room = { ...room, objects: [{ id: 'chairs', typeId: 'upholstered-seat', count: MAX_OBJECT_COUNT - 1 }] };
    const more = buildProposal({ objects: [{ typeId: 'upholstered-seat', count: 5 }] }, 'vision', room.size, LIBRARY);
    const next = applyProposal(full, more, { useSize: false, replaceItems: false, makeId: counter() });
    expect(next.objects).toEqual([{ id: 'chairs', typeId: 'upholstered-seat', count: MAX_OBJECT_COUNT }]);
  });

  it('does not merge with the present objects when the user replaces them', () => {
    const more = buildProposal({ objects: [{ typeId: 'person-seated', count: 2 }] }, 'vision', room.size, LIBRARY);
    const next = applyProposal(room, more, { useSize: false, replaceItems: true, makeId: counter() });
    expect(next.objects).toEqual([{ id: 'new-1', typeId: 'person-seated', count: 2 }]);
  });

  it('changes only the surfaces that the proposal has', () => {
    const partial = buildProposal(
      { surfaces: [{ surface: 'floor', materialId: 'tile-glazed' }] },
      'vision',
      room.size,
      LIBRARY,
    );
    const next = applyProposal(room, partial, { useSize: false, replaceItems: false, makeId: counter() });
    expect(next.surfaces).toEqual({ ...room.surfaces, floor: 'tile-glazed' });
    expect(next.patches).toEqual(room.patches);
    expect(next.objects).toEqual(room.objects);
  });

  it('decreases an item that is larger than its surface after the size changes', () => {
    const large = buildProposal(
      { patches: [{ label: 'Rug', surface: 'floor', materialId: 'carpet-pad', areaM2: 9 }], sizeM: { width: 2, depth: 2, height: 2.4 } },
      'roomplan',
      room.size,
      LIBRARY,
    );
    expect(large.patches[0].areaM2).toBe(9);
    const next = applyProposal(room, large, { useSize: true, replaceItems: true, makeId: counter() });
    expect(next.size).toEqual({ x: 2, y: 2, z: 2.4 });
    expect(next.patches[0].areaM2).toBe(4);
  });
});
