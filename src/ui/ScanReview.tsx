import { useState } from 'react';
import { SURFACE_IDS, type SurfaceId } from '../acoustics/types';
import { ABSORBER_OPTIONS, LIBRARY, MATERIAL_OPTIONS } from '../data/materials';
import { MAX_OBJECT_COUNT } from '../data/limits';
import { buildProposal, isEmptyProposal } from '../scan/proposal';
import type {
  Confidence,
  ObjectProposal,
  PatchProposal,
  RawScanResult,
  ScanProposal,
  SurfaceProposal,
} from '../scan/types';
import { useScan } from '../state/scan';
import { useStore } from '../state/store';
import { areaFromDisplay, areaToDisplay, formatLength, type Units } from '../state/units';
import { NumberField, SelectField } from './fields';
import { SURFACE_LABELS } from './surfaceLabels';

const CONFIDENCE_LABELS: Record<Confidence, string> = {
  high: 'Sure',
  medium: 'Not fully sure',
  low: 'Not sure',
};

/** The proposal with the changes of the user. Each line has a mark: use it or not. */
interface Draft {
  surfaces: Array<SurfaceProposal & { include: boolean }>;
  patches: Array<PatchProposal & { include: boolean }>;
  objects: Array<ObjectProposal & { include: boolean }>;
  useSize: boolean;
  replaceItems: boolean;
}

function toDraft(proposal: ScanProposal): Draft {
  return {
    surfaces: proposal.surfaces.map((s) => ({ ...s, include: true })),
    patches: proposal.patches.map((p) => ({ ...p, include: true })),
    objects: proposal.objects.map((o) => ({ ...o, include: true })),
    // The user must confirm the size. Thus the mark is off at the start.
    useSize: false,
    replaceItems: proposal.patches.length + proposal.objects.length > 0,
  };
}

function formatSize(size: { x: number; y: number; z: number }, units: Units): string {
  return `${formatLength(size.x, units)} x ${formatLength(size.y, units)} x ${formatLength(size.z, units)}`;
}

function replaceAt<T>(items: T[], index: number, change: Partial<T>): T[] {
  return items.map((item, i) => (i === index ? { ...item, ...change } : item));
}

function materialOptions() {
  return MATERIAL_OPTIONS.map((m) => (
    <option key={m.id} value={m.id}>
      {m.name}
    </option>
  ));
}

/** The proposals of a scan. The user changes them if necessary and applies them to the room. */
export function ScanReview({ proposal }: { proposal: ScanProposal }) {
  const units = useStore((s) => s.units);
  const room = useStore((s) => s.room);
  const applyScan = useStore((s) => s.applyScan);
  const finish = useScan((s) => s.finish);
  const [draft, setDraft] = useState(() => toDraft(proposal));

  const areaUnit = units === 'ft' ? 'sq ft' : 'm²';
  const presentItems = room.patches.length + room.objects.length;
  const empty = isEmptyProposal(proposal);

  const apply = () => {
    const raw: RawScanResult = {
      surfaces: draft.surfaces
        .filter((s) => s.include)
        .map(({ surface, materialId, confidence, reason }) => ({ surface, materialId, confidence, reason })),
      patches: draft.patches
        .filter((p) => p.include)
        .map(({ label, surface, materialId, areaM2 }) => ({ label, surface, materialId, areaM2 })),
      objects: draft.objects.filter((o) => o.include).map(({ typeId, count, label }) => ({ typeId, count, label })),
      sizeM:
        draft.useSize && proposal.size
          ? { width: proposal.size.x, depth: proposal.size.y, height: proposal.size.z }
          : undefined,
    };
    // The same check runs again, because the user can change the values.
    const checked = buildProposal(raw, proposal.source, room.size, LIBRARY);
    applyScan(checked, { useSize: draft.useSize, replaceItems: draft.replaceItems });
    finish(['The scan results are in the room.', ...checked.issues].join(' '));
  };

  return (
    <section className="review" aria-label="Scan results">
      <h3>Scan results</h3>
      <p className="help">
        {proposal.source === 'vision'
          ? 'A vision model made these proposals from your photos. A proposal can be wrong. Examine each line, change it if necessary, and remove the mark from a line that you do not want.'
          : 'These values come from the room scan file. Examine each line, change it if necessary, and remove the mark from a line that you do not want.'}
      </p>

      {empty && <p className="help">The scan gave no proposal for the room.</p>}

      {proposal.size && (
        <div className="review-group">
          <h4>Room size</h4>
          <label className="check review-check">
            <input
              type="checkbox"
              checked={draft.useSize}
              onChange={(e) => setDraft({ ...draft, useSize: e.target.checked })}
            />
            <span>
              Use the size from the scan: {formatSize(proposal.size, units)} (width x depth x height). The size
              now is {formatSize(room.size, units)}.
            </span>
          </label>
        </div>
      )}

      {draft.surfaces.length > 0 && (
        <div className="review-group">
          <h4>Surface finishes</h4>
          <ul className="row-list">
            {draft.surfaces.map((line, i) => {
              const name = SURFACE_LABELS[line.surface];
              return (
                <li key={line.surface} className="review-line">
                  <div className="review-surface">
                    <input
                      type="checkbox"
                      aria-label={`Use the proposal for the ${name.toLowerCase()}`}
                      checked={line.include}
                      onChange={(e) =>
                        setDraft({ ...draft, surfaces: replaceAt(draft.surfaces, i, { include: e.target.checked }) })
                      }
                    />
                    <SelectField
                      label={name}
                      value={line.materialId}
                      onChange={(materialId) =>
                        setDraft({ ...draft, surfaces: replaceAt(draft.surfaces, i, { materialId }) })
                      }
                    >
                      {materialOptions()}
                    </SelectField>
                  </div>
                  {(line.confidence || line.reason) && (
                    <p className="review-note">
                      {line.confidence && <span className="badge">{CONFIDENCE_LABELS[line.confidence]}</span>}{' '}
                      {line.reason}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {draft.patches.length > 0 && (
        <div className="review-group">
          <h4>Windows, doors, rugs, curtains</h4>
          <ul className="row-list">
            {draft.patches.map((line, i) => (
              <li key={i} className="review-line">
                <label className="check review-check">
                  <input
                    type="checkbox"
                    checked={line.include}
                    onChange={(e) =>
                      setDraft({ ...draft, patches: replaceAt(draft.patches, i, { include: e.target.checked }) })
                    }
                  />
                  <span>{line.label}</span>
                </label>
                <div className="review-patch">
                  <SelectField
                    compact
                    label={`Surface of ${line.label}`}
                    value={line.surface}
                    onChange={(surface) =>
                      setDraft({
                        ...draft,
                        patches: replaceAt(draft.patches, i, { surface: surface as SurfaceId }),
                      })
                    }
                  >
                    {SURFACE_IDS.map((id) => (
                      <option key={id} value={id}>
                        {SURFACE_LABELS[id]}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField
                    compact
                    label={`Finish of ${line.label}`}
                    value={line.materialId}
                    onChange={(materialId) =>
                      setDraft({ ...draft, patches: replaceAt(draft.patches, i, { materialId }) })
                    }
                  >
                    {materialOptions()}
                  </SelectField>
                  <NumberField
                    compact
                    label={`Area of ${line.label} in ${areaUnit}`}
                    value={areaToDisplay(line.areaM2, units)}
                    onCommit={(v) =>
                      setDraft({
                        ...draft,
                        patches: replaceAt(draft.patches, i, { areaM2: areaFromDisplay(v, units) }),
                      })
                    }
                    min={0}
                    max={areaToDisplay(200, units)}
                    step={units === 'ft' ? 1 : 0.1}
                    digits={units === 'ft' ? 0 : 1}
                    suffix={areaUnit}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {draft.objects.length > 0 && (
        <div className="review-group">
          <h4>People and furniture</h4>
          <ul className="row-list">
            {draft.objects.map((line, i) => (
              <li key={i} className="review-line">
                <div className="review-object">
                  <input
                    type="checkbox"
                    aria-label={`Use the proposal for ${LIBRARY.absorbers[line.typeId].name}`}
                    checked={line.include}
                    onChange={(e) =>
                      setDraft({ ...draft, objects: replaceAt(draft.objects, i, { include: e.target.checked }) })
                    }
                  />
                  <SelectField
                    compact
                    label="Item"
                    value={line.typeId}
                    onChange={(typeId) => setDraft({ ...draft, objects: replaceAt(draft.objects, i, { typeId }) })}
                  >
                    {ABSORBER_OPTIONS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </SelectField>
                  <NumberField
                    compact
                    label="Quantity"
                    value={line.count}
                    onCommit={(count) =>
                      setDraft({ ...draft, objects: replaceAt(draft.objects, i, { count: Math.round(count) }) })
                    }
                    min={0}
                    max={MAX_OBJECT_COUNT}
                    step={1}
                    digits={0}
                  />
                </div>
                {line.label && <p className="review-note">{line.label}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {presentItems > 0 && draft.patches.length + draft.objects.length > 0 && (
        <label className="check review-check">
          <input
            type="checkbox"
            checked={draft.replaceItems}
            onChange={(e) => setDraft({ ...draft, replaceItems: e.target.checked })}
          />
          <span>
            Remove the windows, doors, rugs, people, and furniture that the room has now ({presentItems}) before
            the new ones are added. If you keep them, people and furniture of a type that the room has
            already go to the same line.
          </span>
        </label>
      )}

      {proposal.notes.length > 0 && (
        <div className="review-group">
          <h4>Notes from the scan</h4>
          <ul className="review-notes">
            {proposal.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {proposal.issues.length > 0 && (
        <div className="review-group">
          <h4>Corrections that the app made</h4>
          <ul className="review-notes">
            {proposal.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="review-actions">
        {!empty && (
          <button type="button" className="button button-primary" onClick={apply}>
            Apply to the room
          </button>
        )}
        <button type="button" className="button" onClick={() => finish(null)}>
          {empty ? 'Close' : 'Discard'}
        </button>
      </div>
    </section>
  );
}
