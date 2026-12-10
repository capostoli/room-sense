import type { AcousticLibrary } from '../acoustics/room';
import type { AbsorberType, BandValues, Material, SourceRef } from '../acoustics/types';

/**
 * Sound absorption data. Each value comes from a published table.
 * The values are for the octave bands 125, 250, 500, 1000, 2000, 4000 Hz.
 */

const ACOUSTICAL_SURFACES: SourceRef = {
  label: 'Acoustical Surfaces, Acoustics 101, Sound Absorption Coefficients',
  url: 'https://www.acousticalsurfaces.com/acoustic_IOI/101_13.htm',
};

const AKUSTIK_UA: SourceRef = {
  label: 'akustik.ua, Absorption Coefficients (PDF)',
  url: 'https://www.acoustic.ua/st/web_absorption_data_eng.pdf',
};

const SENGPIEL: SourceRef = {
  label: 'sengpielaudio, absorption coefficients for the RT60 calculation',
  url: 'https://sengpielaudio.com/calculator-RT60Coeff.htm',
};

const MONTANA_STATE: SourceRef = {
  label: 'Montana State University, EELE 217 lecture 12a, Table 12.5.1',
  url: 'https://fdn.montana.edu/rmaher/eele217_fl19/lectures/lecture_12a.html',
};

function material(id: string, name: string, alpha: BandValues, source: SourceRef): Material {
  return { id, name, alpha, source };
}

const MATERIAL_LIST: Material[] = [
  material('tile-glazed', 'Ceramic tile or marble', [0.01, 0.01, 0.01, 0.01, 0.02, 0.02], ACOUSTICAL_SURFACES),
  material('drywall', 'Drywall (1/2 in gypsum board on studs)', [0.29, 0.1, 0.05, 0.04, 0.07, 0.09], ACOUSTICAL_SURFACES),
  material('plaster-masonry', 'Plaster on brick or tile', [0.013, 0.015, 0.02, 0.03, 0.04, 0.05], ACOUSTICAL_SURFACES),
  material('plaster-lath', 'Plaster on lath', [0.14, 0.1, 0.06, 0.04, 0.04, 0.03], ACOUSTICAL_SURFACES),
  material('concrete-block-painted', 'Painted concrete block', [0.1, 0.05, 0.06, 0.07, 0.09, 0.08], ACOUSTICAL_SURFACES),
  material('brick', 'Brick (no glaze)', [0.03, 0.03, 0.03, 0.04, 0.05, 0.07], ACOUSTICAL_SURFACES),
  material('plywood-panel', 'Plywood paneling (3/8 in)', [0.28, 0.22, 0.17, 0.09, 0.1, 0.11], ACOUSTICAL_SURFACES),
  material('concrete-floor', 'Concrete or terrazzo floor', [0.01, 0.01, 0.015, 0.02, 0.02, 0.02], ACOUSTICAL_SURFACES),
  material('wood-floor', 'Wood floor', [0.15, 0.11, 0.1, 0.07, 0.06, 0.07], ACOUSTICAL_SURFACES),
  material('parquet-concrete', 'Wood parquet on concrete', [0.04, 0.04, 0.07, 0.06, 0.06, 0.07], ACOUSTICAL_SURFACES),
  material('vinyl-concrete', 'Vinyl, linoleum, or cork tile on concrete', [0.02, 0.03, 0.03, 0.03, 0.03, 0.02], ACOUSTICAL_SURFACES),
  material('carpet-concrete', 'Heavy carpet on concrete', [0.02, 0.06, 0.14, 0.37, 0.6, 0.65], ACOUSTICAL_SURFACES),
  material('carpet-pad', 'Heavy carpet on a pad', [0.08, 0.24, 0.57, 0.69, 0.71, 0.73], ACOUSTICAL_SURFACES),
  material('ceiling-tile', 'Suspended acoustic ceiling tile', [0.4, 0.5, 0.6, 0.75, 0.7, 0.6], MONTANA_STATE),
  material('window-glass', 'Window glass', [0.35, 0.25, 0.18, 0.12, 0.07, 0.04], ACOUSTICAL_SURFACES),
  material('plate-glass', 'Heavy plate glass (mirror, shower glass)', [0.18, 0.06, 0.04, 0.03, 0.02, 0.02], ACOUSTICAL_SURFACES),
  material('curtain-medium', 'Curtain, medium velour, draped', [0.07, 0.31, 0.49, 0.75, 0.7, 0.6], ACOUSTICAL_SURFACES),
  material('curtain-light', 'Curtain, light velour, flat on the wall', [0.03, 0.04, 0.11, 0.17, 0.24, 0.35], ACOUSTICAL_SURFACES),
  material('door-solid', 'Solid wood door', [0.14, 0.1, 0.06, 0.08, 0.1, 0.1], AKUSTIK_UA),
  material('door-hollow', 'Hollow-core wood door', [0.3, 0.25, 0.15, 0.1, 0.1, 0.07], AKUSTIK_UA),
  material('water', 'Water surface', [0.008, 0.008, 0.013, 0.015, 0.02, 0.025], SENGPIEL),
];

function absorber(id: string, name: string, sabins: BandValues, source: SourceRef): AbsorberType {
  return { id, name, sabins, source };
}

/** Absorption in square metres for one item. */
const ABSORBER_LIST: AbsorberType[] = [
  absorber('person-standing', 'Person, standing', [0.15, 0.38, 0.42, 0.43, 0.45, 0.45], AKUSTIK_UA),
  absorber('person-seated', 'Person, seated', [0.33, 0.4, 0.44, 0.45, 0.45, 0.45], AKUSTIK_UA),
  absorber('upholstered-seat', 'Upholstered seat (one place on a sofa)', [0.4, 0.7, 0.85, 0.95, 0.9, 0.8], MONTANA_STATE),
  absorber('office-desk', 'Desk with office furniture', [0.5, 0.4, 0.45, 0.45, 0.6, 0.7], AKUSTIK_UA),
  absorber('wood-furniture', 'Wooden chair or small table', [0.02, 0.03, 0.05, 0.08, 0.08, 0.05], MONTANA_STATE),
];

export const MATERIALS: Record<string, Material> = Object.fromEntries(
  MATERIAL_LIST.map((m) => [m.id, m]),
);

export const ABSORBERS: Record<string, AbsorberType> = Object.fromEntries(
  ABSORBER_LIST.map((a) => [a.id, a]),
);

export const MATERIAL_OPTIONS = MATERIAL_LIST;
export const ABSORBER_OPTIONS = ABSORBER_LIST;

export const LIBRARY: AcousticLibrary = { materials: MATERIALS, absorbers: ABSORBERS };
