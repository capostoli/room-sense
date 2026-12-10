import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../data/materials';
import { buildProposal, isEmptyProposal } from './proposal';
import { roomPlanToScanResult } from './roomPlan';

/**
 * The scan files in these tests were written by a person from the Apple
 * documentation of `CapturedRoom`. They are not files from a real scan.
 */

/** A 4 x 4 transform, column by column: a rotation about the vertical axis and a position. */
function transform(angleDeg: number, x: number, y: number, z: number): number[] {
  const a = (angleDeg * Math.PI) / 180;
  return [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, x, y, z, 1];
}

function part(category: string, dimensions: number[], matrix: number[]) {
  return { category: { [category]: {} }, dimensions, transform: matrix, confidence: { high: {} } };
}

/** A room of 4 m x 5 m x 2.4 m. The walls of 4 m are at z = -2.5 and z = 2.5. */
function rectangularRoom() {
  return {
    version: 2,
    walls: [
      part('wall', [4, 2.4, 0], transform(0, 0, 1.2, -2.5)),
      part('wall', [4, 2.4, 0], transform(0, 0, 1.2, 2.5)),
      part('wall', [5, 2.4, 0], transform(90, -2, 1.2, 0)),
      part('wall', [5, 2.4, 0], transform(90, 2, 1.2, 0)),
    ],
    windows: [
      part('window', [1.5, 1.2, 0], transform(90, -2, 1.4, 0.5)),
      part('window', [1, 1, 0], transform(0, 0.5, 1.4, -2.5)),
    ],
    doors: [{ ...part('door', [0.9, 2, 0], transform(0, 1, 1, 2.5)), category: { door: { isOpen: false } } }],
    openings: [part('opening', [1.2, 2.1, 0], transform(90, 2, 1.05, -1))],
    objects: [
      part('sofa', [2, 0.8, 0.9], transform(0, 0, 0.4, 1.8)),
      part('chair', [0.5, 0.9, 0.5], transform(0, 1, 0.45, 0)),
      part('chair', [0.5, 0.9, 0.5], transform(0, -1, 0.45, 0)),
      part('table', [1.2, 0.45, 0.6], transform(0, 0, 0.22, 0.8)),
      part('bed', [1.6, 0.5, 2], transform(0, 0, 0.25, -1.5)),
      part('storage', [1, 1.8, 0.4], transform(0, -1.5, 0.9, -2.3)),
      part('storage', [1, 1.8, 0.4], transform(0, 1.5, 0.9, -2.3)),
    ],
  };
}

describe('roomPlanToScanResult', () => {
  it('gives the size of a rectangular room, with the longer dimension as the depth', () => {
    expect(roomPlanToScanResult(rectangularRoom()).sizeM).toEqual({ width: 4, depth: 5, height: 2.4 });
  });

  it('gives each window and each door with its area and its wall', () => {
    const result = roomPlanToScanResult(rectangularRoom());
    expect(result.patches).toEqual([
      { label: 'Window', surface: 'left', materialId: 'window-glass', areaM2: 1.8 },
      { label: 'Window', surface: 'back', materialId: 'window-glass', areaM2: 1 },
      { label: 'Door', surface: 'front', materialId: 'door-hollow', areaM2: 1.8 },
    ]);
  });

  it('counts the furniture that has an equivalent, and names the objects that it ignored', () => {
    const result = roomPlanToScanResult(rectangularRoom());
    // The sofa is 2 m wide: 3 places. Two chairs and one table: 3 items of wood furniture.
    expect(result.objects).toEqual([
      { typeId: 'upholstered-seat', count: 3 },
      { typeId: 'wood-furniture', count: 3 },
    ]);
    const notes = (result.notes as string[]).join(' ');
    expect(notes).toContain('bed (1)');
    expect(notes).toContain('storage (2)');
    expect(notes).toContain('1 opening');
  });

  it('gives the same size for a room that is at an angle in the scan', () => {
    const turned = {
      walls: [
        part('wall', [4, 2.4, 0], transform(30, ...rotate(0, -2.5, 30))),
        part('wall', [4, 2.4, 0], transform(30, ...rotate(0, 2.5, 30))),
        part('wall', [5, 2.4, 0], transform(120, ...rotate(-2, 0, 30))),
        part('wall', [5, 2.4, 0], transform(120, ...rotate(2, 0, 30))),
      ],
    };
    expect(roomPlanToScanResult(turned).sizeM).toEqual({ width: 4, depth: 5, height: 2.4 });
  });

  it('uses the rectangle around all walls for a room that is not rectangular', () => {
    // An L shape: 6 m x 4 m with a corner of 2 m x 2 m removed.
    const lShape = {
      walls: [
        part('wall', [6, 2.5, 0], transform(0, 3, 1.25, 0)),
        part('wall', [4, 2.5, 0], transform(90, 0, 1.25, 2)),
        part('wall', [4, 2.5, 0], transform(0, 2, 1.25, 4)),
        part('wall', [2, 2.5, 0], transform(90, 4, 1.25, 3)),
        part('wall', [2, 2.5, 0], transform(0, 5, 1.25, 2)),
        part('wall', [2, 2.5, 0], transform(90, 6, 1.25, 1)),
      ],
    };
    const result = roomPlanToScanResult(lShape);
    expect(result.sizeM).toEqual({ width: 4, depth: 6, height: 2.5 });
    expect((result.notes as string[]).join(' ')).toContain('6 walls');
  });

  it('accepts the other forms of the fields', () => {
    const room = rectangularRoom();
    const other = {
      rooms: [
        {
          walls: room.walls.map((wall) => ({
            category: 'wall',
            dimensions: { x: wall.dimensions[0], y: wall.dimensions[1], z: wall.dimensions[2] },
            transform: { columns: [0, 4, 8, 12].map((i) => wall.transform.slice(i, i + 4)) },
          })),
          doors: [{ category: 'door', dimensions: [0.9, 2, 0], transform: [0, 4, 8, 12].map((i) => transform(0, 1, 1, 2.5).slice(i, i + 4)) }],
        },
        { walls: [] },
      ],
    };
    const result = roomPlanToScanResult(other);
    expect(result.sizeM).toEqual({ width: 4, depth: 5, height: 2.4 });
    expect(result.patches).toEqual([{ label: 'Door', surface: 'front', materialId: 'door-hollow', areaM2: 1.8 }]);
    expect((result.notes as string[]).join(' ')).toContain('2 rooms');
  });

  it('gives no size for a file that is not a room scan', () => {
    for (const data of [null, 'text', [], {}, { walls: 'none' }, { walls: [{ category: 'wall' }] }]) {
      const result = roomPlanToScanResult(data);
      expect(result.sizeM).toBeUndefined();
      expect(result.notes).toHaveLength(1);
    }
  });
});

describe('a RoomPlan scan as a proposal', () => {
  const typedSize = { x: 3, y: 3, z: 2.4 };
  const proposal = buildProposal(roomPlanToScanResult(rectangularRoom()), 'roomplan', typedSize, LIBRARY);

  it('passes the check with no issues', () => {
    expect(proposal.issues).toEqual([]);
    expect(proposal.size).toEqual({ x: 4, y: 5, z: 2.4 });
    expect(proposal.patches).toHaveLength(3);
    expect(proposal.objects).toHaveLength(2);
    expect(proposal.surfaces).toEqual([]);
  });

  it('gives an empty proposal for a file that is not a room scan', () => {
    const empty = buildProposal(roomPlanToScanResult({ hello: 1 }), 'roomplan', typedSize, LIBRARY);
    expect(isEmptyProposal(empty)).toBe(true);
    expect(empty.notes).toHaveLength(1);
  });
});

/** Turn a floor plan position about the vertical axis. The result is x, y (height), z. */
function rotate(x: number, z: number, angleDeg: number): [number, number, number] {
  const a = (angleDeg * Math.PI) / 180;
  return [x * Math.cos(a) + z * Math.sin(a), 1.2, -x * Math.sin(a) + z * Math.cos(a)];
}
