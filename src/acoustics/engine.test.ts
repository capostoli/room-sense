import { describe, expect, it } from 'vitest';
import {
  analyzeReflections,
  analyzeRoom,
  listenerMetrics,
  SoundField,
  statisticalWeight,
} from './analysis';
import { SPEED_OF_SOUND } from './constants';
import { componentResponseDb } from './deviceResponse';
import { directivityFactor, directivityGain, MAX_DIRECTIVITY_FACTOR } from './directivity';
import { reflectionPath, reflectionPaths } from './imageSource';
import { buildModeSet, listModes, modalGainSquared, modeShapes } from './modes';
import {
  criticalDistance,
  eyringRt60,
  interpolateBands,
  REVERB_CONSTANT,
  roomConstant,
  sabineRt60,
  schroederFrequency,
} from './reverb';
import { surfaceAbsorption, totalAbsorption, type AcousticLibrary } from './room';
import type { BandValues, Device, DeviceComponent, PlacedSource, Room, Vec3 } from './types';

const flat = (a: number): BandValues => [a, a, a, a, a, a];
const ref = { label: 'test', url: 'https://example.com' };

const lib: AcousticLibrary = {
  materials: {
    hard: { id: 'hard', name: 'Hard', alpha: flat(0.02), source: ref },
    tenth: { id: 'tenth', name: 'Tenth', alpha: flat(0.1), source: ref },
    soft: { id: 'soft', name: 'Soft', alpha: flat(0.5), source: ref },
    dead: { id: 'dead', name: 'Dead', alpha: flat(0.99), source: ref },
  },
  absorbers: {
    seat: { id: 'seat', name: 'Seat', sabins: flat(0.4), source: ref },
  },
};

function makeRoom(size: Vec3, materialId: string): Room {
  return {
    size,
    surfaces: {
      floor: materialId,
      ceiling: materialId,
      front: materialId,
      back: materialId,
      left: materialId,
      right: materialId,
    },
    patches: [],
    objects: [],
  };
}

function makeComponent(overrides: Partial<DeviceComponent> = {}): DeviceComponent {
  return {
    role: 'main',
    label: 'Speaker',
    lowHz: 60,
    lowRefDb: 3,
    highHz: 20000,
    rolloffOrder: 4,
    levelOffsetDb: 0,
    driverRadiusM: null,
    sizeM: { w: 0.2, h: 0.1, d: 0.1 },
    ...overrides,
  };
}

function makeDevice(component: DeviceComponent): Device {
  return {
    id: 'test',
    brand: 'Test',
    model: 'Device',
    category: 'portable',
    channels: '1.0',
    priceUsd: null,
    maxSplDb: 90,
    maxSplKind: 'assumed',
    components: [component],
    specs: [],
  };
}

function place(component: DeviceComponent, position: Vec3, yawRad = 0): PlacedSource {
  return { component, position, yawRad };
}

const dB = (ratio: number) => 10 * Math.log10(ratio);

describe('reverberation equations', () => {
  it('uses the constant 0.161 for c = 343 m/s', () => {
    expect(REVERB_CONSTANT).toBeCloseTo(0.161, 3);
  });

  it('gives the Sabine time T = 0.161 V / A', () => {
    // V = 100 m3, A = 16.1 m2 -> T = 1.0 s
    expect(sabineRt60(100, 16.1)).toBeCloseTo(1.0, 2);
    // Two times the absorption gives half the time.
    expect(sabineRt60(100, 32.2)).toBeCloseTo(0.5, 2);
  });

  it('gives an Eyring time that is less than the Sabine time and equal for small absorption', () => {
    const volume = 60;
    const surface = 94;
    expect(eyringRt60(volume, surface, 0.4 * surface)).toBeLessThan(
      sabineRt60(volume, 0.4 * surface),
    );
    const small = 0.01 * surface;
    const ratio = eyringRt60(volume, surface, small) / sabineRt60(volume, small);
    expect(ratio).toBeGreaterThan(0.99);
    expect(ratio).toBeLessThan(1);
  });

  it('gives the Schroeder frequency 2000 sqrt(T / V)', () => {
    expect(schroederFrequency(0.5, 50)).toBeCloseTo(200, 6);
  });

  it('gives equal direct and reverberant energy at the critical distance', () => {
    const q = 2;
    const rc = roomConstant(94, 20);
    const r = criticalDistance(q, rc);
    const direct = q / (4 * Math.PI * r * r);
    const reverberant = 4 / rc;
    expect(direct).toBeCloseTo(reverberant, 10);
  });

  it('interpolates band values on a logarithmic frequency axis', () => {
    const values: BandValues = [1, 2, 3, 4, 5, 6];
    expect(interpolateBands(values, 50)).toBe(1);
    expect(interpolateBands(values, 125)).toBe(1);
    expect(interpolateBands(values, 1000)).toBeCloseTo(4, 10);
    expect(interpolateBands(values, 1000 * Math.SQRT2)).toBeCloseTo(4.5, 10);
    expect(interpolateBands(values, 16000)).toBe(6);
  });
});

describe('room absorption', () => {
  it('adds the absorption of the six surfaces', () => {
    const room = makeRoom({ x: 5, y: 4, z: 3 }, 'tenth');
    // S = 2 (20 + 15 + 12) = 94 m2, A = 9.4 m2
    expect(totalAbsorption(room, lib)[3]).toBeCloseTo(9.4, 10);
  });

  it('replaces a part of a surface with a patch', () => {
    const room = makeRoom({ x: 5, y: 4, z: 3 }, 'tenth');
    room.patches.push({ id: 'p', label: 'Rug', surface: 'floor', materialId: 'soft', areaM2: 6 });
    // Floor: 14 m2 at 0.1 + 6 m2 at 0.5 = 4.4 m2
    expect(surfaceAbsorption(room, 'floor', lib)[0]).toBeCloseTo(4.4, 10);
  });

  it('limits patches to the area of the surface', () => {
    const room = makeRoom({ x: 5, y: 4, z: 3 }, 'tenth');
    room.patches.push({ id: 'p', label: 'Rug', surface: 'floor', materialId: 'soft', areaM2: 80 });
    // The patch cannot be larger than the 20 m2 floor: 20 m2 at 0.5 = 10 m2
    expect(surfaceAbsorption(room, 'floor', lib)[0]).toBeCloseTo(10, 10);
  });

  it('adds the absorption of objects', () => {
    const room = makeRoom({ x: 5, y: 4, z: 3 }, 'tenth');
    room.objects.push({ id: 'o', typeId: 'seat', count: 3 });
    expect(totalAbsorption(room, lib)[3]).toBeCloseTo(9.4 + 1.2, 10);
  });

  it('gives a hard room a longer reverberation time than a soft room', () => {
    const size = { x: 2.4, y: 1.5, z: 2.4 };
    const hard = analyzeRoom(makeRoom(size, 'hard'), lib);
    const soft = analyzeRoom(makeRoom(size, 'soft'), lib);
    expect(hard.rt60Mid).toBeGreaterThan(5 * soft.rt60Mid);
    expect(hard.schroederHz).toBeGreaterThan(soft.schroederHz);
  });
});

describe('room modes', () => {
  const size = { x: 5, y: 4, z: 3 };

  it('gives the mode frequencies of a rectangular room', () => {
    const modes = listModes(size, 60);
    const find = (nx: number, ny: number, nz: number) =>
      modes.find((m) => m.nx === nx && m.ny === ny && m.nz === nz);
    expect(modes[0].frequency).toBeCloseTo(SPEED_OF_SOUND / (2 * 5), 6); // 34.3 Hz
    expect(modes[0].kind).toBe('axial');
    expect(find(0, 1, 0)?.frequency).toBeCloseTo(42.875, 3);
    expect(find(0, 0, 1)?.frequency).toBeCloseTo(57.167, 3);
    expect(find(1, 1, 0)?.frequency).toBeCloseTo(54.907, 3);
    expect(find(1, 1, 0)?.kind).toBe('tangential');
  });

  it('gives the same gain when the source and the receiver change places', () => {
    const set = buildModeSet(size, 600, () => 0.5);
    const a = modeShapes(set, { x: 0.7, y: 1.1, z: 0.4 });
    const b = modeShapes(set, { x: 3.9, y: 2.6, z: 1.2 });
    expect(modalGainSquared(set, a, b, 71)).toBeCloseTo(modalGainSquared(set, b, a, 71), 12);
  });

  it('gives a higher level at a mode frequency than between two modes', () => {
    const set = buildModeSet(size, 600, () => 0.8);
    // Source and receiver in opposite corners: all modes have full strength.
    const a = modeShapes(set, { x: 0.05, y: 0.05, z: 0.05 });
    const b = modeShapes(set, { x: 4.95, y: 3.95, z: 2.95 });
    const atMode = modalGainSquared(set, a, b, 34.3);
    const between = modalGainSquared(set, a, b, 38.5);
    expect(dB(atMode / between)).toBeGreaterThan(6);
  });

  it('agrees with the diffuse field equation for the mean level in the room', () => {
    // Theory for the mean energy over all source and receiver positions:
    // 16 pi / A, where A = 0.161 V / T is the absorption that gives the damping,
    // times the Waterhouse factor 1 + S lambda / (8 V) for the higher level near the walls.
    const rt = 0.5;
    const f0 = 400;
    const set = buildModeSet(size, 3 * f0, () => rt);
    let seed = 7;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    let sum = 0;
    let count = 0;
    while (count < 400) {
      const a = { x: random() * size.x, y: random() * size.y, z: random() * size.z };
      const b = { x: random() * size.x, y: random() * size.y, z: random() * size.z };
      // Keep the receiver out of the direct field of the source.
      if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1.5) continue;
      const frequency = f0 * Math.pow(2, (random() - 0.5) / 3);
      sum += modalGainSquared(set, modeShapes(set, a), modeShapes(set, b), frequency);
      count++;
    }
    const volume = size.x * size.y * size.z;
    const surface = 2 * (size.x * size.y + size.x * size.z + size.y * size.z);
    const absorption = (REVERB_CONSTANT * volume) / rt;
    const waterhouse = 1 + (surface * (SPEED_OF_SOUND / f0)) / (8 * volume);
    const expected = ((16 * Math.PI) / absorption) * waterhouse;
    expect(Math.abs(dB(sum / count / expected))).toBeLessThan(1);
  });

  it('agrees with the free-field law in a large room with very high damping', () => {
    // With T60 = 0.03 s the reflections are negligible. The mode sum must then
    // give the free-field level of the source: 1 / r with the decay exp(-d r / c).
    const big = { x: 12, y: 10, z: 8 };
    const rt = 0.03;
    const set = buildModeSet(big, 800, () => rt);
    const source = { x: 5.0, y: 4.2, z: 3.3 };
    const frequency = 200;
    const delta = 6.91 / rt;
    for (const r of [1, 2]) {
      const receiver = { x: source.x + 0.8 * r, y: source.y + 0.6 * r, z: source.z };
      const gain = modalGainSquared(
        set,
        modeShapes(set, source),
        modeShapes(set, receiver),
        frequency,
      );
      const expected = Math.exp((-2 * delta * r) / SPEED_OF_SOUND) / (r * r);
      expect(Math.abs(dB(gain / expected))).toBeLessThan(1);
    }
  });
});

describe('image source method', () => {
  const size = { x: 4, y: 5, z: 3 };
  const source = { x: 1, y: 1, z: 1 };
  const receiver = { x: 3, y: 4, z: 1.5 };

  const segmentSum = (points: Vec3[]) => {
    let sum = 0;
    for (let i = 1; i < points.length; i++) {
      sum += Math.hypot(
        points[i].x - points[i - 1].x,
        points[i].y - points[i - 1].y,
        points[i].z - points[i - 1].z,
      );
    }
    return sum;
  };

  it('finds 6 first-order and 18 second-order reflections', () => {
    const paths = reflectionPaths(size, source, receiver, 2);
    expect(paths.filter((p) => p.order === 1)).toHaveLength(6);
    expect(paths.filter((p) => p.order === 2)).toHaveLength(18);
  });

  it('gives the floor reflection at the correct point', () => {
    const path = reflectionPath(size, source, receiver, [0, 0, -1]);
    expect(path.walls).toEqual(['floor']);
    // Image at z = -1. The line to the receiver at z = 1.5 crosses z = 0 at 40 % of the way.
    expect(path.points[1].x).toBeCloseTo(1 + 0.4 * 2, 10);
    expect(path.points[1].y).toBeCloseTo(1 + 0.4 * 3, 10);
    expect(path.points[1].z).toBe(0);
    expect(path.lengthM).toBeCloseTo(Math.hypot(2, 3, 2.5), 10);
  });

  it('makes paths that are in the room, on the walls, and have the length of the image distance', () => {
    const coordinate = { left: 'x', right: 'x', front: 'y', back: 'y', floor: 'z', ceiling: 'z' } as const;
    const value = { left: 0, right: size.x, front: 0, back: size.y, floor: 0, ceiling: size.z };
    for (const path of reflectionPaths(size, source, receiver, 3)) {
      expect(path.points).toHaveLength(path.order + 2);
      expect(path.walls).toHaveLength(path.order);
      expect(segmentSum(path.points)).toBeCloseTo(path.lengthM, 9);
      path.walls.forEach((wall, i) => {
        const point = path.points[i + 1];
        expect(point[coordinate[wall]]).toBe(value[wall]);
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(size.x);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThanOrEqual(size.y);
        expect(point.z).toBeGreaterThanOrEqual(0);
        expect(point.z).toBeLessThanOrEqual(size.z);
      });
    }
  });
});

describe('directivity model', () => {
  it('is omnidirectional at low frequency and for a null radius', () => {
    expect(directivityFactor(50, 0.02)).toBeCloseTo(1, 3);
    expect(directivityFactor(8000, null)).toBe(1);
    expect(directivityGain(1, -1)).toBe(1);
  });

  it('has the limit Q = 1 + (ka)^2 with an upper limit', () => {
    const radius = 0.02;
    const f = SPEED_OF_SOUND / (2 * Math.PI * radius); // ka = 1
    expect(directivityFactor(f, radius)).toBeCloseTo(2, 10);
    expect(directivityFactor(20000, 0.1)).toBe(MAX_DIRECTIVITY_FACTOR);
  });

  it('has a pattern with a mean energy of 1 / Q', () => {
    for (const q of [1.5, 3, 8, 20]) {
      const steps = 20000;
      let sum = 0;
      for (let i = 0; i < steps; i++) {
        const theta = ((i + 0.5) / steps) * Math.PI;
        sum += directivityGain(q, Math.cos(theta)) * Math.sin(theta) * (Math.PI / steps);
      }
      expect(sum / 2).toBeCloseTo(1 / q, 5);
    }
  });
});

describe('device response model', () => {
  it('has the reference drop at the low limit and a flat passband', () => {
    const component = makeComponent({ lowHz: 60, lowRefDb: 6, highHz: 20000 });
    expect(componentResponseDb(component, 60)).toBeCloseTo(-6, 1);
    expect(componentResponseDb(component, 1000)).toBeCloseTo(0, 1);
    expect(componentResponseDb(component, 20000)).toBeCloseTo(-3.01, 1);
  });

  it('decreases by 24 dB per octave below the low limit for order 4', () => {
    const component = makeComponent({ lowHz: 100, lowRefDb: 3, rolloffOrder: 4 });
    const oneOctave = componentResponseDb(component, 25) - componentResponseDb(component, 12.5);
    expect(oneOctave).toBeCloseTo(24, 0);
  });
});

describe('sound field', () => {
  it('follows the inverse square law in a room with almost no reflections', () => {
    const room = makeRoom({ x: 8, y: 8, z: 4 }, 'dead');
    const component = makeComponent();
    const field = new SoundField(room, analyzeRoom(room, lib), makeDevice(component), [
      place(component, { x: 4, y: 1, z: 2 }),
    ]);
    const at1 = field.levelAt({ x: 4, y: 2, z: 2 }, 2000);
    const at2 = field.levelAt({ x: 4, y: 3, z: 2 }, 2000);
    const at4 = field.levelAt({ x: 4, y: 5, z: 2 }, 2000);
    expect(at1).toBeCloseTo(90, 0);
    expect(at1 - at2).toBeCloseTo(6.02, 0);
    expect(at2 - at4).toBeCloseTo(6.02, 0);
  });

  it('has a level 3 dB above the reverberant level at the critical distance', () => {
    const room = makeRoom({ x: 6, y: 5, z: 3 }, 'tenth');
    const acoustics = analyzeRoom(room, lib);
    const component = makeComponent();
    const field = new SoundField(room, acoustics, makeDevice(component), [
      place(component, { x: 3, y: 2.5, z: 1.5 }),
    ]);
    const f = 2000;
    const dc = criticalDistance(1, interpolateBands(acoustics.roomConstant, f));
    const reverberant = 90 + dB(field.reverberantGain(0, f));
    expect(field.levelAt({ x: 3 + dc, y: 2.5, z: 1.5 }, f) - reverberant).toBeCloseTo(3.01, 1);
  });

  it('is louder in a hard room than in a soft room', () => {
    const size = { x: 4, y: 3, z: 2.4 };
    const component = makeComponent();
    const level = (materialId: string) => {
      const room = makeRoom(size, materialId);
      const field = new SoundField(room, analyzeRoom(room, lib), makeDevice(component), [
        place(component, { x: 1, y: 0.5, z: 1 }),
      ]);
      return field.levelAt({ x: 3, y: 2.5, z: 1.2 }, 2000);
    };
    expect(level('hard') - level('soft')).toBeGreaterThan(10);
  });

  it('is louder in front of a directional source than behind it', () => {
    const room = makeRoom({ x: 6, y: 6, z: 3 }, 'soft');
    const component = makeComponent({ driverRadiusM: 0.03 });
    const field = new SoundField(room, analyzeRoom(room, lib), makeDevice(component), [
      place(component, { x: 3, y: 3, z: 1.5 }, 0),
    ]);
    const front = field.levelAt({ x: 3, y: 4, z: 1.5 }, 6000);
    const behind = field.levelAt({ x: 3, y: 2, z: 1.5 }, 6000);
    expect(front - behind).toBeGreaterThan(3);
  });

  it('changes from the mode model to the statistical model across one octave', () => {
    expect(statisticalWeight(100, 200)).toBe(0);
    expect(statisticalWeight(200, 200)).toBeCloseTo(0.5, 10);
    expect(statisticalWeight(300, 200)).toBe(1);
  });

  it('makes a level map that agrees with the level at single points', () => {
    const room = makeRoom({ x: 4.2, y: 3.4, z: 2.5 }, 'tenth');
    const sub = makeComponent({ role: 'subwoofer', lowHz: 40, highHz: 150 });
    const main = makeComponent({ driverRadiusM: 0.025, lowHz: 150 });
    const device = { ...makeDevice(main), components: [main, sub] };
    const field = new SoundField(room, analyzeRoom(room, lib), device, [
      place(main, { x: 2.1, y: 0.3, z: 0.8 }),
      place(sub, { x: 0.4, y: 0.4, z: 0.2 }),
    ]);
    const nx = 7;
    const ny = 5;
    const z = 1.1;
    // The frequencies are below, in, and above the transition range.
    for (const frequencies of [[50, 80], [field.acoustics.transitionHz], [1000, 4000]]) {
      const map = field.levelMap(frequencies, z, nx, ny);
      for (const [ix, iy] of [
        [0, 0],
        [3, 2],
        [6, 4],
        [5, 1],
      ]) {
        const point = { x: ((ix + 0.5) / nx) * 4.2, y: ((iy + 0.5) / ny) * 3.4, z };
        const energy =
          frequencies.reduce((sum, f) => sum + field.energyAt(point, f), 0) / frequencies.length;
        expect(map.levels[iy * nx + ix]).toBeCloseTo(dB(energy), 3);
      }
    }
  });
});

describe('listener metrics', () => {
  const room = makeRoom({ x: 4.5, y: 3.8, z: 2.4 }, 'tenth');
  const acoustics = analyzeRoom(room, lib);
  const listener = { x: 2.2, y: 3.0, z: 1.1 };
  const metricsFor = (component: DeviceComponent) => {
    const field = new SoundField(room, acoustics, makeDevice(component), [
      place(component, { x: 2.3, y: 0.3, z: 0.7 }),
    ]);
    return listenerMetrics(field, listener, field.responseCurve(listener));
  };

  it('gives a lower bass reach for a device with a lower frequency limit', () => {
    const small = metricsFor(makeComponent({ lowHz: 150 }));
    const large = metricsFor(makeComponent({ lowHz: 50 }));
    expect(large.bassReachHz).toBeLessThan(small.bassReachHz);
    expect(small.bassReachHz).toBeGreaterThan(80);
    expect(small.bassReachHz).toBeLessThan(200);
    expect(large.bassLevelDb).toBeGreaterThan(small.bassLevelDb + 6);
  });

  it('gives a higher direct-to-reverberant ratio for a directional source', () => {
    const omni = metricsFor(makeComponent({ driverRadiusM: null }));
    const directional = metricsFor(makeComponent({ driverRadiusM: 0.05 }));
    expect(directional.directToReverbDb).toBeGreaterThan(omni.directToReverbDb);
    expect(directional.c50Db).toBeGreaterThan(omni.c50Db);
    expect(directional.criticalDistanceM).toBeGreaterThan(omni.criticalDistanceM);
  });

  it('gives the distance to the source', () => {
    const metrics = metricsFor(makeComponent());
    expect(metrics.distanceM).toBeCloseTo(Math.hypot(0.1, 2.7, 0.4), 10);
  });
});

describe('reflection analysis', () => {
  it('gives delays and levels for the first reflections', () => {
    const room = makeRoom({ x: 4, y: 5, z: 3 }, 'tenth');
    const component = makeComponent();
    const field = new SoundField(room, analyzeRoom(room, lib), makeDevice(component), [
      place(component, { x: 1, y: 1, z: 1 }),
    ]);
    const listener = { x: 3, y: 4, z: 1.5 };
    const reflections = analyzeReflections(field, listener, 1, SPEED_OF_SOUND);
    expect(reflections).toHaveLength(6);
    const directDistance = Math.hypot(2, 3, 0.5);
    const floor = reflections.find((r) => r.path.walls[0] === 'floor');
    const floorLength = Math.hypot(2, 3, 2.5);
    expect(floor?.delayMs).toBeCloseTo(((floorLength - directDistance) / SPEED_OF_SOUND) * 1000, 6);
    // Omnidirectional source: level = distance loss + one reflection with alpha = 0.1.
    expect(floor?.levelDb).toBeCloseTo(dB((directDistance / floorLength) ** 2 * 0.9), 6);
    for (const reflection of reflections) {
      expect(reflection.delayMs).toBeGreaterThan(0);
      expect(reflection.levelDb).toBeLessThan(0);
    }
  });
});
