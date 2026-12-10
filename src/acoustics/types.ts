/**
 * Shared types for the acoustics engine.
 *
 * Room coordinates (metres):
 *   x = width  (left wall at x = 0, right wall at x = size.x)
 *   y = depth  (front wall at y = 0, back wall at y = size.y)
 *   z = height (floor at z = 0, ceiling at z = size.z)
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** One value for each octave band in OCTAVE_BANDS (125 Hz to 4 kHz). */
export type BandValues = [number, number, number, number, number, number];

export type SurfaceId = 'floor' | 'ceiling' | 'front' | 'back' | 'left' | 'right';

export const SURFACE_IDS: SurfaceId[] = ['floor', 'ceiling', 'front', 'back', 'left', 'right'];

/** A reference to the evidence for a value. */
export interface SourceRef {
  label: string;
  url: string;
}

/** A surface finish with a sound absorption coefficient for each octave band. */
export interface Material {
  id: string;
  name: string;
  alpha: BandValues;
  source: SourceRef;
}

/** An object in the room. The absorption is in square metres (metric sabins) for one item. */
export interface AbsorberType {
  id: string;
  name: string;
  sabins: BandValues;
  source: SourceRef;
}

/** A part of a surface that has a different finish, for example a window or a rug. */
export interface RoomPatch {
  id: string;
  label: string;
  surface: SurfaceId;
  materialId: string;
  areaM2: number;
}

export interface RoomObject {
  id: string;
  typeId: string;
  count: number;
}

export interface Room {
  size: Vec3;
  /** Material id for each of the six surfaces. */
  surfaces: Record<SurfaceId, string>;
  patches: RoomPatch[];
  objects: RoomObject[];
}

export type ComponentRole =
  | 'main'
  | 'left'
  | 'right'
  | 'subwoofer'
  | 'rear-left'
  | 'rear-right';

/** One sound source of a device, for example the bar or the subwoofer of a soundbar system. */
export interface DeviceComponent {
  role: ComponentRole;
  label: string;
  /** Low end of the frequency range, and how far below the passband the response is at that point. */
  lowHz: number;
  lowRefDb: number;
  /** High end of the frequency range (taken as the -3 dB point). */
  highHz: number;
  /** Slope of the low-frequency roll-off. 4 = 24 dB per octave. */
  rolloffOrder: number;
  /** Level of this component in relation to the system level. */
  levelOffsetDb: number;
  /** Effective radius of the driver. null = the component radiates equally in all directions. */
  driverRadiusM: number | null;
  /** Size for the 3D view: width, height, depth. */
  sizeM: { w: number; h: number; d: number };
}

export type DeviceCategory = 'portable' | 'soundbar' | 'pc-speakers' | 'monitor';

/**
 * Where a specification value comes from.
 * - manufacturer: published by the maker of the device
 * - third-party: measured or reported by a reviewer or a retailer
 * - assumed: an estimate or a model assumption, with no published value
 */
export type SpecKind = 'manufacturer' | 'third-party' | 'assumed';

/** A specification line that the UI shows together with its evidence. */
export interface DeviceSpec {
  label: string;
  value: string;
  kind: SpecKind;
  /**
   * true: the value was read on the source page or in the source PDF.
   * false: the value was seen only in search result text for that page.
   * Not applicable to assumed values.
   */
  verified?: boolean;
  sourceUrl?: string;
}

export interface Device {
  id: string;
  brand: string;
  model: string;
  category: DeviceCategory;
  channels: string;
  priceUsd: number | null;
  /** Sound pressure level on axis at 1 m, at maximum volume. */
  maxSplDb: number;
  maxSplKind: SpecKind;
  components: DeviceComponent[];
  specs: DeviceSpec[];
}

/** A device component at a position in the room. */
export interface PlacedSource {
  component: DeviceComponent;
  position: Vec3;
  /** Direction that the front of the component points to. 0 = +y (into the room from the front wall). */
  yawRad: number;
}
