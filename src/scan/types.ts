import type { SurfaceId } from '../acoustics/types';

/**
 * Types for a room scan.
 *
 * A scan source reads photos or a scan file and gives a raw result. A raw
 * result is not trusted: a vision model or a file from a different program
 * made it. `buildProposal` in proposal.ts checks each value and makes a
 * proposal. The user sees the proposal, changes it if necessary, and applies
 * it to the room.
 */

/** vision: a vision model read the photos. roomplan: an Apple RoomPlan scan file. */
export type ScanSource = 'vision' | 'roomplan';

/**
 * The form that a scan source must give. All fields are optional.
 *
 * surfaces: [{ surface, materialId, confidence?, reason? }]
 * patches:  [{ label?, surface, materialId, areaM2 }] or with areaFraction
 *           (0 to 1, the part of the surface) as an alternative to areaM2
 * objects:  [{ typeId, count, label? }]
 * sizeM:    { width, depth, height } in metres
 * notes:    [string]
 */
export interface RawScanResult {
  surfaces?: unknown;
  patches?: unknown;
  objects?: unknown;
  sizeM?: unknown;
  notes?: unknown;
}

export type Confidence = 'high' | 'medium' | 'low';

/** The finish of one of the six surfaces. */
export interface SurfaceProposal {
  surface: SurfaceId;
  materialId: string;
  confidence: Confidence | null;
  reason: string;
}

/** A part of a surface with a different finish: a window, a door, a rug, a curtain. */
export interface PatchProposal {
  label: string;
  surface: SurfaceId;
  materialId: string;
  areaM2: number;
}

/** People or furniture. */
export interface ObjectProposal {
  typeId: string;
  count: number;
  label: string;
}

/** A room size in metres. The app uses it only after the user confirms it. */
export interface SizeProposal {
  x: number;
  y: number;
  z: number;
}

export interface ScanProposal {
  source: ScanSource;
  surfaces: SurfaceProposal[];
  patches: PatchProposal[];
  objects: ObjectProposal[];
  size: SizeProposal | null;
  /** Remarks from the scan source. */
  notes: string[];
  /** What the check removed or changed. The review shows these lines to the user. */
  issues: string[];
}

/**
 * The tokens that the Anthropic API counted for one photo scan. Anthropic
 * bills the scan from these numbers.
 */
export interface ScanUsage {
  /** The model that gave the answer. */
  model: string;
  /** True if the scan model declined the request and a different model gave the answer. */
  fallback: boolean;
  inputTokens: number;
  outputTokens: number;
}
