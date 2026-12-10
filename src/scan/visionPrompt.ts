import type { AcousticLibrary } from '../acoustics/room';
import { SURFACE_IDS, type SurfaceId } from '../acoustics/types';

/**
 * The instructions and the answer format for the photo scan with a vision
 * model. This file has no network code. The answer of the model has the form
 * of `RawScanResult` (types.ts). `buildProposal` checks the answer.
 */

const SURFACE_NAMES: Record<SurfaceId, string> = {
  floor: 'the floor',
  ceiling: 'the ceiling',
  front: 'the front wall',
  back: 'the back wall',
  left: 'the left wall',
  right: 'the right wall',
};

/** The text before each photo. It tells the model which surface the user gave the photo to. */
export function photoCaption(index: number, surface: SurfaceId | null): string {
  return surface
    ? `Photo ${index + 1}. The user says that this photo shows ${SURFACE_NAMES[surface]}.`
    : `Photo ${index + 1}. The user did not say which surface this photo shows.`;
}

/** The instructions for the model. The lists of finishes and object types come from the library. */
export function scanInstructions(library: AcousticLibrary): string {
  const finishes = Object.values(library.materials)
    .map((m) => `- ${m.id}: ${m.name}`)
    .join('\n');
  const objects = Object.values(library.absorbers)
    .map((a) => `- ${a.id}: ${a.name}`)
    .join('\n');
  return `You read photos of one room for an app that estimates how a speaker sounds in that room. The app needs the surface finishes and the contents of the room, because they control how much sound the room absorbs.

The room is a box with six surfaces: floor, ceiling, front, back, left, right. The front wall is the wall where the speaker or the TV is. Each photo has a line of text before it. The line says which surface the user thinks the photo shows. Use this as a strong hint. A photo usually shows parts of more than one surface.

Give these results:

1. surfaces: one entry for each of the six surfaces, with the finish that covers most of that surface. Use only the finish ids in the list below. If no photo shows a surface, give the most probable finish for this type of room, set the confidence to "low", and say in the reason that the surface is not in a photo.
2. patches: each part of a surface that has a different finish: windows, doors, rugs, curtains, mirrors, shower glass. For each one give the surface, the finish id, and areaFraction: the part of that surface that the item covers, from 0 to 1. Estimate the part from the photo. Do not give an item two times when two photos show it.
3. objects: the people and the furniture in the room, counted by the object types in the list below. Count a sofa as one upholstered seat for each place. Leave out objects that have no type in the list.
4. sizeM: the width, the depth, and the height of the room in metres, only when a photo shows a clear reference for size, for example a standard door. If you are not sure, give null. The user types the measurements, so a wrong size is worse than no size.
5. notes: a maximum of five short remarks about what you could not see or are not sure of.

Write each reason and each note as one short, direct sentence.

Finish ids:
${finishes}

Object type ids:
${objects}`;
}

/**
 * The JSON schema of the answer. Each object has `additionalProperties: false`
 * and all its fields are necessary: structured outputs need this.
 */
export function scanSchema(library: AcousticLibrary): Record<string, unknown> {
  const materialIds = Object.keys(library.materials);
  const objectIds = Object.keys(library.absorbers);
  return {
    type: 'object',
    additionalProperties: false,
    required: ['surfaces', 'patches', 'objects', 'sizeM', 'notes'],
    properties: {
      surfaces: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['surface', 'materialId', 'confidence', 'reason'],
          properties: {
            surface: { type: 'string', enum: SURFACE_IDS },
            materialId: { type: 'string', enum: materialIds },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            reason: { type: 'string' },
          },
        },
      },
      patches: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['label', 'surface', 'materialId', 'areaFraction'],
          properties: {
            label: { type: 'string' },
            surface: { type: 'string', enum: SURFACE_IDS },
            materialId: { type: 'string', enum: materialIds },
            areaFraction: { type: 'number' },
          },
        },
      },
      objects: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['typeId', 'count', 'label'],
          properties: {
            typeId: { type: 'string', enum: objectIds },
            count: { type: 'integer' },
            label: { type: 'string' },
          },
        },
      },
      sizeM: {
        anyOf: [
          {
            type: 'object',
            additionalProperties: false,
            required: ['width', 'depth', 'height'],
            properties: {
              width: { type: 'number' },
              depth: { type: 'number' },
              height: { type: 'number' },
            },
          },
          { type: 'null' },
        ],
      },
      notes: { type: 'array', items: { type: 'string' } },
    },
  };
}
