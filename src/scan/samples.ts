import type { RawScanResult } from './types';

/**
 * Fixed scan results for the tests and for browser checks. A person wrote
 * these values. No vision model and no scan file made them.
 */

/** A living room: a correct result, in the form that the vision scan gives. */
export const SAMPLE_LIVING_ROOM: RawScanResult = {
  surfaces: [
    { surface: 'floor', materialId: 'wood-floor', confidence: 'high', reason: 'Wood boards show in the floor photo.' },
    { surface: 'ceiling', materialId: 'drywall', confidence: 'medium', reason: 'A smooth painted ceiling.' },
    { surface: 'front', materialId: 'drywall', confidence: 'high', reason: 'A smooth painted wall.' },
    { surface: 'back', materialId: 'drywall', confidence: 'high', reason: 'A smooth painted wall.' },
    { surface: 'left', materialId: 'brick', confidence: 'medium', reason: 'Brick shows behind the shelf.' },
    { surface: 'right', materialId: 'drywall', confidence: 'low', reason: 'This wall is not in a photo.' },
  ],
  patches: [
    { label: 'Window', surface: 'back', materialId: 'window-glass', areaFraction: 0.25 },
    { label: 'Curtains', surface: 'back', materialId: 'curtain-medium', areaFraction: 0.1 },
    { label: 'Rug', surface: 'floor', materialId: 'carpet-pad', areaFraction: 0.3 },
    { label: 'Door', surface: 'right', materialId: 'door-hollow', areaM2: 1.6 },
  ],
  objects: [
    { typeId: 'upholstered-seat', count: 3, label: 'Sofa with three places' },
    { typeId: 'wood-furniture', count: 2, label: 'Coffee table and side table' },
    { typeId: 'person-seated', count: 1, label: 'One person on the sofa' },
  ],
  sizeM: { width: 4.1, depth: 5.2, height: 2.5 },
  notes: ['The right wall is not in a photo. Its finish is an assumption.'],
};

/** A result with one error of each type that the check must find. */
export const SAMPLE_WITH_ERRORS: RawScanResult = {
  surfaces: [
    { surface: 'floor', materialId: 'tile-glazed', confidence: 'high', reason: 'Tiles.' },
    { surface: 'ceiling', materialId: 'gold-leaf', confidence: 'high', reason: 'Not a finish in the list.' },
    { surface: 'roof', materialId: 'drywall' },
    { surface: 'floor', materialId: 'wood-floor' },
  ],
  patches: [
    { label: 'Glass wall', surface: 'left', materialId: 'plate-glass', areaM2: 500 },
    { label: 'Negative window', surface: 'back', materialId: 'window-glass', areaM2: -2 },
    { label: 'Window with no area', surface: 'back', materialId: 'window-glass' },
    { label: 'Marble door', surface: 'front', materialId: 'marble-door', areaM2: 1 },
    { label: 'Skylight', surface: 'sky', materialId: 'window-glass', areaM2: 1 },
  ],
  objects: [
    { typeId: 'person-standing', count: -3 },
    { typeId: 'person-seated', count: 2.4 },
    { typeId: 'upholstered-seat', count: 400 },
    { typeId: 'grand-piano', count: 1 },
  ],
  sizeM: { width: 4, depth: 60, height: 2.4 },
  notes: ['A note.', 42, ''],
};
