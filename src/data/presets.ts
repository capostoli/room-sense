import type { ComponentRole, Room, Vec3 } from '../acoustics/types';

/** Position and direction of a device component in the room. */
export interface Placement {
  position: Vec3;
  /** Direction of the front of the component. 0 = from the front wall into the room. */
  yawDeg: number;
}

/** One position for each role. All setups use the same positions, so that the comparison is fair. */
export type Placements = Record<ComponentRole, Placement>;

/** One device that the user compares. */
export interface Setup {
  id: string;
  deviceId: string;
}

export interface Scene {
  room: Room;
  listener: Vec3;
  placements: Placements;
  setups: Setup[];
}

export interface Preset {
  id: string;
  name: string;
  question: string;
  scene: Scene;
}

const FEET = 0.3048;

export const PRESETS: Preset[] = [
  {
    id: 'bathroom',
    name: 'Bathroom speaker',
    question:
      'Dave wants a Bluetooth speaker for his bathroom. How do a small and a large speaker sound in a tiled room?',
    scene: {
      room: {
        // 5 ft x 8 ft bathroom with an 8 ft ceiling.
        size: { x: 5 * FEET, y: 8 * FEET, z: 8 * FEET },
        surfaces: {
          floor: 'tile-glazed',
          ceiling: 'drywall',
          front: 'drywall',
          back: 'tile-glazed',
          left: 'tile-glazed',
          right: 'drywall',
        },
        patches: [
          { id: 'mirror', label: 'Mirror', surface: 'front', materialId: 'plate-glass', areaM2: 0.9 },
          { id: 'door', label: 'Door', surface: 'right', materialId: 'door-hollow', areaM2: 1.6 },
        ],
        objects: [{ id: 'dave', typeId: 'person-standing', count: 1 }],
      },
      // The listener stands in the shower. The speaker is on the vanity.
      listener: { x: 0.76, y: 1.9, z: 1.6 },
      placements: {
        main: { position: { x: 0.5, y: 0.25, z: 0.95 }, yawDeg: 0 },
        left: { position: { x: 0.3, y: 0.25, z: 0.95 }, yawDeg: 0 },
        right: { position: { x: 1.2, y: 0.25, z: 0.95 }, yawDeg: 0 },
        subwoofer: { position: { x: 0.3, y: 0.3, z: 0.2 }, yawDeg: 0 },
        'rear-left': { position: { x: 0.2, y: 2.2, z: 1.2 }, yawDeg: 150 },
        'rear-right': { position: { x: 1.3, y: 2.2, z: 1.2 }, yawDeg: 210 },
      },
      setups: [
        { id: 'A', deviceId: 'jbl-clip-5' },
        { id: 'B', deviceId: 'jbl-charge-6' },
        { id: 'C', deviceId: 'bose-soundlink-flex-2' },
      ],
    },
  },
  {
    id: 'living-room',
    name: 'TV sound',
    question:
      'Mary wants better sound for her TV. What changes with a soundbar, a subwoofer, and rear speakers?',
    scene: {
      room: {
        // 13 ft x 16 ft living room with an 8 ft ceiling.
        size: { x: 13 * FEET, y: 16 * FEET, z: 8 * FEET },
        surfaces: {
          floor: 'wood-floor',
          ceiling: 'drywall',
          front: 'drywall',
          back: 'drywall',
          left: 'drywall',
          right: 'drywall',
        },
        patches: [
          { id: 'rug', label: 'Rug', surface: 'floor', materialId: 'carpet-pad', areaM2: 6 },
          { id: 'curtain', label: 'Curtains', surface: 'left', materialId: 'curtain-medium', areaM2: 3 },
          { id: 'window', label: 'Window', surface: 'back', materialId: 'window-glass', areaM2: 2 },
        ],
        objects: [
          { id: 'sofa', typeId: 'upholstered-seat', count: 3 },
          { id: 'mary', typeId: 'person-seated', count: 1 },
          { id: 'tables', typeId: 'wood-furniture', count: 2 },
        ],
      },
      // The TV is on the front wall. The listener sits on the sofa.
      listener: { x: 1.98, y: 3.4, z: 1.0 },
      placements: {
        main: { position: { x: 1.98, y: 0.2, z: 0.6 }, yawDeg: 0 },
        left: { position: { x: 1.2, y: 0.25, z: 0.7 }, yawDeg: 0 },
        right: { position: { x: 2.76, y: 0.25, z: 0.7 }, yawDeg: 0 },
        subwoofer: { position: { x: 0.35, y: 0.35, z: 0.2 }, yawDeg: 0 },
        'rear-left': { position: { x: 0.6, y: 4.3, z: 1.1 }, yawDeg: 123 },
        'rear-right': { position: { x: 3.36, y: 4.3, z: 1.1 }, yawDeg: 237 },
      },
      setups: [
        { id: 'A', deviceId: 'sony-ht-s100f' },
        { id: 'B', deviceId: 'sony-ht-s400' },
        { id: 'C', deviceId: 'sony-ht-s40r' },
      ],
    },
  },
  {
    id: 'desk',
    name: 'Desk speakers',
    question:
      'Luis uses the speakers in his monitor. What does he get from PC speakers on his desk?',
    scene: {
      room: {
        // 10 ft x 11 ft home office with an 8 ft ceiling.
        size: { x: 10 * FEET, y: 11 * FEET, z: 8 * FEET },
        surfaces: {
          floor: 'carpet-pad',
          ceiling: 'drywall',
          front: 'drywall',
          back: 'drywall',
          left: 'drywall',
          right: 'drywall',
        },
        patches: [
          { id: 'window', label: 'Window', surface: 'front', materialId: 'window-glass', areaM2: 1.5 },
          { id: 'door', label: 'Door', surface: 'back', materialId: 'door-hollow', areaM2: 1.6 },
        ],
        objects: [
          { id: 'desk', typeId: 'office-desk', count: 1 },
          { id: 'luis', typeId: 'person-seated', count: 1 },
        ],
      },
      // The desk is at the front wall. The listener sits at the desk.
      listener: { x: 1.52, y: 1.05, z: 1.2 },
      placements: {
        main: { position: { x: 1.52, y: 0.35, z: 1.05 }, yawDeg: 0 },
        left: { position: { x: 1.07, y: 0.35, z: 0.85 }, yawDeg: 33 },
        right: { position: { x: 1.97, y: 0.35, z: 0.85 }, yawDeg: 327 },
        subwoofer: { position: { x: 1.9, y: 0.4, z: 0.15 }, yawDeg: 0 },
        'rear-left': { position: { x: 0.5, y: 2.8, z: 1.2 }, yawDeg: 150 },
        'rear-right': { position: { x: 2.55, y: 2.8, z: 1.2 }, yawDeg: 210 },
      },
      setups: [
        { id: 'A', deviceId: 'dell-s2725h' },
        { id: 'B', deviceId: 'creative-pebble-v3' },
        { id: 'C', deviceId: 'logitech-z407' },
      ],
    },
  },
];
