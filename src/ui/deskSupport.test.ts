import { describe, expect, it } from 'vitest';
import type { PlacedSource, Vec3 } from '../acoustics/types';
import { DEVICES } from '../data/devices';
import { PRESETS } from '../data/presets';
import { deskFor, deskItems, MONITOR_STAND_DROP_M } from './deskSupport';

const deskRoom = PRESETS.find((p) => p.id === 'desk')!.scene;
const livingRoom = PRESETS.find((p) => p.id === 'living-room')!.scene;
const EPSILON = 1e-9;

/** The components of a device at the positions of a scene. */
function sources(deviceId: string, scene = deskRoom, change: Partial<Record<string, Partial<Vec3>>> = {}): PlacedSource[] {
  return DEVICES[deviceId].components.map((component) => {
    const placement = scene.placements[component.role];
    return {
      component,
      position: { ...placement.position, ...change[component.role] },
      yawRad: (placement.yawDeg * Math.PI) / 180,
    };
  });
}

function deskOf(deviceId: string, scene = deskRoom, change: Partial<Record<string, Partial<Vec3>>> = {}) {
  return deskFor(deskItems(DEVICES[deviceId], sources(deviceId, scene, change)), scene.room.size);
}

describe('desk below the desk devices', () => {
  it('puts the desk top at the bottom of the speakers', () => {
    // Creative Pebble V3: 120 mm high, at a height of 0.85 m.
    const desk = deskOf('creative-pebble-v3');
    expect(desk).not.toBeNull();
    expect(desk!.topZ).toBeCloseTo(0.85 - 0.06, 6);
    expect(desk!.roles).toEqual(['left', 'right']);
  });

  it('puts the desk top at the bottom of the stand of a monitor', () => {
    // Dell S2725H: the panel is 360 mm high, at a height of 1.05 m.
    const desk = deskOf('dell-s2725h');
    expect(desk!.topZ).toBeCloseTo(1.05 - 0.18 - MONITOR_STAND_DROP_M, 6);
    expect(desk!.roles).toEqual(['main']);
  });

  it('does not put the subwoofer on the desk', () => {
    const desk = deskOf('logitech-z407');
    expect(desk!.roles).toEqual(['left', 'right']);
    // Satellites: 199.9 mm high, at a height of 0.85 m. The subwoofer is at 0.15 m.
    expect(desk!.topZ).toBeCloseTo(0.85 - 0.09995, 6);
  });

  it('has a minimum size and contains the devices', () => {
    for (const id of ['dell-s2725h', 'creative-pebble-v3', 'logitech-z407', 'edifier-r1280t']) {
      const desk = deskOf(id)!;
      // The sizes come from sums of decimal numbers. The tolerance is for the rounding of those sums.
      expect(desk.width).toBeGreaterThanOrEqual(1.2 - EPSILON);
      expect(desk.depth).toBeGreaterThanOrEqual(0.6 - EPSILON);
      for (const item of deskItems(DEVICES[id], sources(id))) {
        expect(item.position.x - item.halfX).toBeGreaterThanOrEqual(desk.x - desk.width / 2 - EPSILON);
        expect(item.position.x + item.halfX).toBeLessThanOrEqual(desk.x + desk.width / 2 + EPSILON);
        expect(item.position.y + item.halfY).toBeLessThanOrEqual(desk.y + desk.depth / 2 + EPSILON);
      }
    }
  });

  it('stays in the room', () => {
    const size = deskRoom.room.size;
    for (const id of ['dell-s2725h', 'creative-pebble-v3']) {
      // The devices are in a corner of the room.
      const desk = deskOf(id, deskRoom, { main: { x: 0.1, y: 0.1 }, left: { x: 0.1, y: 0.1 }, right: { x: 0.4, y: 0.1 } })!;
      expect(desk.x - desk.width / 2).toBeGreaterThanOrEqual(-EPSILON);
      expect(desk.y - desk.depth / 2).toBeGreaterThanOrEqual(-EPSILON);
      expect(desk.x + desk.width / 2).toBeLessThanOrEqual(size.x + EPSILON);
      expect(desk.y + desk.depth / 2).toBeLessThanOrEqual(size.y + EPSILON);
    }
  });

  it('has no desk for a device that is not a desk device', () => {
    expect(deskItems(DEVICES['sony-ht-s400'], sources('sony-ht-s400', livingRoom))).toEqual([]);
    expect(deskOf('sony-ht-s400', livingRoom)).toBeNull();
    expect(deskOf('jbl-clip-5')).toBeNull();
  });

  it('has no desk when the speakers are on the floor', () => {
    expect(deskOf('creative-pebble-v3', deskRoom, { left: { z: 0.1 }, right: { z: 0.1 } })).toBeNull();
  });

  it('keeps the desk at the lower speaker when the user lifts one speaker', () => {
    const desk = deskOf('creative-pebble-v3', deskRoom, { right: { z: 1.4 } })!;
    expect(desk.topZ).toBeCloseTo(0.79, 6);
    expect(desk.roles).toEqual(['left']);
  });

  it('has a maximum size when the speakers are far apart', () => {
    const desk = deskOf('creative-pebble-v3', deskRoom, { left: { x: 0.2, y: 0.3 }, right: { x: 2.9, y: 3.0 } })!;
    expect(desk.width).toBeCloseTo(2.4, 6);
    expect(desk.depth).toBeCloseTo(1.0, 6);
    // The two speakers are not above the desk top.
    expect(desk.roles).toEqual([]);
  });
});
