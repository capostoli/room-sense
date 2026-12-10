import { describe, expect, it } from 'vitest';
import { SURFACE_IDS } from '../acoustics/types';
import { LIBRARY } from '../data/materials';
import { photoCaption, scanInstructions, scanSchema } from './visionPrompt';

/** All objects in a JSON schema, at each depth. */
function objectsIn(schema: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(schema)) return schema.flatMap(objectsIn);
  if (typeof schema !== 'object' || schema === null) return [];
  const node = schema as Record<string, unknown>;
  const here = node.type === 'object' ? [node] : [];
  return [...here, ...Object.values(node).flatMap(objectsIn)];
}

describe('scanInstructions', () => {
  const instructions = scanInstructions(LIBRARY);

  it('names each finish and each object type of the library', () => {
    for (const material of Object.values(LIBRARY.materials)) {
      expect(instructions).toContain(`- ${material.id}: ${material.name}`);
    }
    for (const absorber of Object.values(LIBRARY.absorbers)) {
      expect(instructions).toContain(`- ${absorber.id}: ${absorber.name}`);
    }
  });
});

describe('scanSchema', () => {
  const schema = scanSchema(LIBRARY);
  const properties = schema.properties as Record<string, { items?: { properties: Record<string, { enum?: string[] }> } }>;

  it('permits only the surfaces, the finishes, and the object types of the app', () => {
    const surface = properties.surfaces.items!.properties;
    expect(surface.surface.enum).toEqual(SURFACE_IDS);
    expect(surface.materialId.enum).toEqual(Object.keys(LIBRARY.materials));
    expect(properties.patches.items!.properties.materialId.enum).toEqual(Object.keys(LIBRARY.materials));
    expect(properties.objects.items!.properties.typeId.enum).toEqual(Object.keys(LIBRARY.absorbers));
  });

  it('has no additional properties and no optional fields in each object', () => {
    const objects = objectsIn(schema);
    expect(objects.length).toBeGreaterThanOrEqual(5);
    for (const object of objects) {
      expect(object.additionalProperties).toBe(false);
      expect(object.required).toEqual(Object.keys(object.properties as object));
    }
  });
});

describe('photoCaption', () => {
  it('gives the number of the photo and the surface from the user', () => {
    expect(photoCaption(0, 'front')).toBe('Photo 1. The user says that this photo shows the front wall.');
    expect(photoCaption(2, null)).toBe('Photo 3. The user did not say which surface this photo shows.');
  });
});
