import { describe, expect, it } from 'vitest';
import type { DeviceCategory } from '../../acoustics/types';
import { DEVICES } from '../../data/devices';
import { CATALOG_MODELS, FALLBACK_MODELS } from './index';

describe('device models', () => {
  it('has one model builder for each device in the catalog', () => {
    for (const id of Object.keys(DEVICES)) {
      expect(CATALOG_MODELS[id], `model for ${id}`).toBeTypeOf('function');
    }
  });

  it('has no model builder for a device that is not in the catalog', () => {
    for (const id of Object.keys(CATALOG_MODELS)) {
      expect(DEVICES[id], `catalog device for ${id}`).toBeDefined();
    }
  });

  it('has a fallback model for each device category', () => {
    const categories = new Set<DeviceCategory>(Object.values(DEVICES).map((d) => d.category));
    for (const category of categories) {
      expect(FALLBACK_MODELS[category], `fallback for ${category}`).toBeTypeOf('function');
    }
  });
});
