import { describe, expect, it } from 'vitest';
import { analyzeRoom, listenerMetrics, SoundField } from '../acoustics/analysis';
import type { PlacedSource } from '../acoustics/types';
import { DEVICE_OPTIONS, DEVICES, isMaxLevelUnverified, unverifiedSpecs } from './devices';
import { ABSORBER_OPTIONS, LIBRARY, MATERIAL_OPTIONS } from './materials';
import { PRESETS, type Preset } from './presets';
import {
  estimateMaxSplDb,
  fitPowerToLevel,
  POWER_LEVEL_FIT,
  POWER_LEVEL_POINTS,
} from './splEstimate';

function preset(id: string): Preset {
  const found = PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`No preset ${id}`);
  return found;
}

/** Calculate the listener metrics for one device in the scene of a preset. */
function metricsFor(presetId: string, deviceId: string) {
  const { scene } = preset(presetId);
  const device = DEVICES[deviceId];
  const acoustics = analyzeRoom(scene.room, LIBRARY);
  const sources: PlacedSource[] = device.components.map((component) => ({
    component,
    position: scene.placements[component.role].position,
    yawRad: (scene.placements[component.role].yawDeg * Math.PI) / 180,
  }));
  const field = new SoundField(scene.room, acoustics, device, sources);
  return listenerMetrics(field, scene.listener, field.responseCurve(scene.listener));
}

describe('material data', () => {
  it('has six coefficients between 0 and 1 and a source for each material', () => {
    expect(MATERIAL_OPTIONS.length).toBeGreaterThan(15);
    for (const material of MATERIAL_OPTIONS) {
      expect(material.alpha).toHaveLength(6);
      for (const a of material.alpha) {
        expect(a).toBeGreaterThan(0);
        expect(a).toBeLessThanOrEqual(1);
      }
      expect(material.source.url).toMatch(/^https:\/\//);
    }
  });

  it('has six positive absorption values and a source for each object', () => {
    for (const absorber of ABSORBER_OPTIONS) {
      expect(absorber.sabins).toHaveLength(6);
      for (const a of absorber.sabins) expect(a).toBeGreaterThan(0);
      expect(absorber.source.url).toMatch(/^https:\/\//);
    }
  });

  it('has no material id or object id two times', () => {
    expect(new Set(MATERIAL_OPTIONS.map((m) => m.id)).size).toBe(MATERIAL_OPTIONS.length);
    expect(new Set(ABSORBER_OPTIONS.map((a) => a.id)).size).toBe(ABSORBER_OPTIONS.length);
  });
});

describe('device catalog', () => {
  it('has complete data for each device', () => {
    expect(new Set(DEVICE_OPTIONS.map((d) => d.id)).size).toBe(DEVICE_OPTIONS.length);
    for (const device of DEVICE_OPTIONS) {
      expect(device.components.length).toBeGreaterThan(0);
      const roles = device.components.map((c) => c.role);
      expect(new Set(roles).size).toBe(roles.length);
      expect(device.maxSplDb).toBeGreaterThan(70);
      expect(device.maxSplDb).toBeLessThan(110);
      for (const component of device.components) {
        expect(component.lowHz).toBeGreaterThan(20);
        expect(component.lowHz).toBeLessThan(component.highHz);
        expect(component.sizeM.w).toBeGreaterThan(0);
        expect(component.sizeM.h).toBeGreaterThan(0);
        expect(component.sizeM.d).toBeGreaterThan(0);
      }
    }
  });

  it('gives a source and a verified flag for each value that is not an assumption', () => {
    for (const device of DEVICE_OPTIONS) {
      expect(device.specs.some((s) => s.label === 'Maximum level')).toBe(true);
      for (const spec of device.specs) {
        if (spec.kind === 'assumed') {
          expect(spec.sourceUrl).toBeUndefined();
        } else {
          expect(spec.sourceUrl).toMatch(/^https:\/\//);
          expect(typeof spec.verified).toBe('boolean');
        }
      }
    }
  });

  it('shows the maximum level as assumed when the value is an estimate', () => {
    for (const device of DEVICE_OPTIONS) {
      const levelSpec = device.specs.find((s) => s.label === 'Maximum level');
      expect(levelSpec?.kind).toBe(device.maxSplKind);
    }
  });

  it('finds the values that were not verified on the source page', () => {
    // The RTINGS values of these four devices come from search result text (see README.md).
    const rtingsLevel = ['jbl-clip-5', 'jbl-charge-6', 'bose-soundlink-flex-2', 'sony-bravia-theater-bar-8'];
    for (const device of DEVICE_OPTIONS) {
      expect(isMaxLevelUnverified(device)).toBe(rtingsLevel.includes(device.id));
      for (const spec of unverifiedSpecs(device)) {
        expect(spec.verified).toBe(false);
        expect(spec.kind).not.toBe('assumed');
      }
    }
    // All values of this device were read on the source pages.
    expect(unverifiedSpecs(DEVICES['sony-ht-s400'])).toHaveLength(0);
    // Maximum level and price.
    expect(unverifiedSpecs(DEVICES['jbl-charge-6']).map((s) => s.label)).toEqual(['Maximum level', 'Price']);
  });

  it('splits the system level between the two speakers of a stereo pair', () => {
    for (const device of DEVICE_OPTIONS) {
      const pair = device.components.filter((c) => c.role === 'left' || c.role === 'right');
      if (pair.length === 0) continue;
      expect(pair).toHaveLength(2);
      const energy = pair.reduce((sum, c) => sum + Math.pow(10, c.levelOffsetDb / 10), 0);
      expect(energy).toBeCloseTo(1, 10);
    }
  });
});

describe('maximum level estimate', () => {
  it('is a least-squares fit: the differences have a zero mean and no trend', () => {
    const fit = fitPowerToLevel(POWER_LEVEL_POINTS);
    const xs = POWER_LEVEL_POINTS.map((p) => Math.log10(p.powerW));
    const residuals = POWER_LEVEL_POINTS.map(
      (p, i) => fit.interceptDb + fit.slopeDbPerDecade * xs[i] - p.levelDb,
    );
    const sum = residuals.reduce((a, b) => a + b, 0);
    const trend = residuals.reduce((a, r, i) => a + r * xs[i], 0);
    expect(sum).toBeCloseTo(0, 9);
    expect(trend).toBeCloseTo(0, 9);
  });

  it('gives a line exactly when the points are on a line', () => {
    const fit = fitPowerToLevel([
      { device: 'a', powerW: 1, levelDb: 80 },
      { device: 'b', powerW: 10, levelDb: 86 },
      { device: 'c', powerW: 100, levelDb: 92 },
    ]);
    expect(fit.interceptDb).toBeCloseTo(80, 10);
    expect(fit.slopeDbPerDecade).toBeCloseTo(6, 10);
    expect(fit.rmsErrorDb).toBeCloseTo(0, 10);
  });

  it('increases with power and stays near the points of the fit', () => {
    expect(estimateMaxSplDb(100)).toBeGreaterThan(estimateMaxSplDb(10));
    expect(POWER_LEVEL_FIT.rmsErrorDb).toBeLessThan(3);
    for (const point of POWER_LEVEL_POINTS) {
      expect(Math.abs(estimateMaxSplDb(point.powerW) - point.levelDb)).toBeLessThan(5);
    }
  });
});

describe('example rooms', () => {
  it('uses only known materials, objects, and devices, with all items in the room', () => {
    for (const { scene } of PRESETS) {
      const { size } = scene.room;
      expect(() => analyzeRoom(scene.room, LIBRARY)).not.toThrow();
      for (const setup of scene.setups) expect(DEVICES[setup.deviceId]).toBeDefined();
      const positions = [scene.listener, ...Object.values(scene.placements).map((p) => p.position)];
      for (const p of positions) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(size.x);
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(size.y);
        expect(p.z).toBeGreaterThan(0);
        expect(p.z).toBeLessThan(size.z);
      }
    }
  });

  it('gives the tiled bathroom a longer reverberation time than the furnished rooms', () => {
    const rt = (id: string) => analyzeRoom(preset(id).scene.room, LIBRARY).rt60Mid;
    expect(rt('bathroom')).toBeGreaterThan(rt('living-room'));
    expect(rt('living-room')).toBeGreaterThan(rt('desk'));
    expect(rt('desk')).toBeGreaterThan(0.1);
  });

  it('shows that the larger speaker is louder and has more bass in the bathroom', () => {
    const clip = metricsFor('bathroom', 'jbl-clip-5');
    const charge = metricsFor('bathroom', 'jbl-charge-6');
    // The maximum levels at 1 m are 5.3 dB apart. In the room the difference is larger,
    // because the smaller tweeter of the Charge 6 sends more sound to the sides,
    // and that sound adds to the reverberant level.
    const difference = charge.levelDb - clip.levelDb;
    expect(difference).toBeGreaterThan(89.1 - 83.8);
    expect(difference).toBeLessThan(89.1 - 83.8 + 3);
    expect(charge.bassReachHz).toBeLessThan(clip.bassReachHz);
  });

  it('shows that a subwoofer gives a lower bass reach in the living room', () => {
    const bar = metricsFor('living-room', 'sony-ht-s100f');
    const withSub = metricsFor('living-room', 'sony-ht-s400');
    expect(withSub.bassReachHz).toBeLessThan(bar.bassReachHz);
  });

  it('shows that rear speakers increase the level at the sofa', () => {
    const scene = preset('living-room').scene;
    const device = DEVICES['sony-ht-s40r'];
    const acoustics = analyzeRoom(scene.room, LIBRARY);
    const place = (roles: string[]): PlacedSource[] =>
      device.components
        .filter((c) => roles.includes(c.role))
        .map((component) => ({
          component,
          position: scene.placements[component.role].position,
          yawRad: (scene.placements[component.role].yawDeg * Math.PI) / 180,
        }));
    const front = new SoundField(scene.room, acoustics, device, place(['main', 'subwoofer']));
    const all = new SoundField(
      scene.room,
      acoustics,
      device,
      place(['main', 'subwoofer', 'rear-left', 'rear-right']),
    );
    expect(all.levelAt(scene.listener, 1000)).toBeGreaterThan(front.levelAt(scene.listener, 1000));
  });

  it('shows the bass sequence monitor, small speakers, speakers with subwoofer at the desk', () => {
    const monitor = metricsFor('desk', 'dell-s2725h');
    const pebble = metricsFor('desk', 'creative-pebble-v3');
    const z407 = metricsFor('desk', 'logitech-z407');
    expect(pebble.bassReachHz).toBeLessThan(monitor.bassReachHz);
    expect(z407.bassReachHz).toBeLessThan(pebble.bassReachHz);
  });
});
