import { useRef } from 'react';
import type { RoomAcoustics } from '../acoustics/analysis';
import { SURFACE_IDS, type SurfaceId, type Vec3 } from '../acoustics/types';
import { ABSORBER_OPTIONS, MATERIAL_OPTIONS } from '../data/materials';
import { PRESETS } from '../data/presets';
import { usePhotos } from '../state/photos';
import { useStore } from '../state/store';
import {
  areaFromDisplay,
  areaToDisplay,
  formatArea,
  fromDisplay,
  toDisplay,
} from '../state/units';
import { ReverbChart } from './charts/ReverbChart';
import { NumberField, Section, SelectField } from './fields';
import { roomFindings } from './insights';

export const SURFACE_LABELS: Record<SurfaceId, string> = {
  floor: 'Floor',
  ceiling: 'Ceiling',
  front: 'Front wall',
  back: 'Back wall',
  left: 'Left wall',
  right: 'Right wall',
};

const AXES: Array<{ axis: keyof Vec3; label: string }> = [
  { axis: 'x', label: 'Width' },
  { axis: 'y', label: 'Depth' },
  { axis: 'z', label: 'Height' },
];

function materialOptions() {
  return MATERIAL_OPTIONS.map((m) => (
    <option key={m.id} value={m.id}>
      {m.name}
    </option>
  ));
}

function PhotoButton({ surface }: { surface: SurfaceId }) {
  const input = useRef<HTMLInputElement>(null);
  const url = usePhotos((s) => s.urls[surface]);
  const setPhoto = usePhotos((s) => s.setPhoto);
  const removePhoto = usePhotos((s) => s.removePhoto);
  const name = SURFACE_LABELS[surface].toLowerCase();
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void setPhoto(surface, file);
          e.target.value = '';
        }}
      />
      {url ? (
        <button
          type="button"
          className="button-quiet"
          aria-label={`Remove the photo of the ${name}`}
          onClick={() => void removePhoto(surface)}
        >
          Remove photo
        </button>
      ) : (
        <button
          type="button"
          className="button-quiet"
          aria-label={`Add a photo of the ${name}`}
          onClick={() => input.current?.click()}
        >
          Add photo
        </button>
      )}
    </>
  );
}

export function RoomPanel({ acoustics }: { acoustics: RoomAcoustics }) {
  const presetId = useStore((s) => s.presetId);
  const units = useStore((s) => s.units);
  const room = useStore((s) => s.room);
  const loadPreset = useStore((s) => s.loadPreset);
  const setUnits = useStore((s) => s.setUnits);
  const setRoomSize = useStore((s) => s.setRoomSize);
  const setSurfaceMaterial = useStore((s) => s.setSurfaceMaterial);
  const addPatch = useStore((s) => s.addPatch);
  const updatePatch = useStore((s) => s.updatePatch);
  const removePatch = useStore((s) => s.removePatch);
  const addObject = useStore((s) => s.addObject);
  const updateObject = useStore((s) => s.updateObject);
  const removeObject = useStore((s) => s.removeObject);
  const photoError = usePhotos((s) => s.error);

  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const lengthStep = units === 'ft' ? 0.5 : 0.1;
  const areaUnit = units === 'ft' ? 'sq ft' : 'm²';
  const findings = roomFindings(acoustics, room.size);

  return (
    <div className="panel">
      <Section title="1. Choose a room">
        <div className="preset-list" role="radiogroup" aria-label="Example rooms">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={p.id === presetId}
              className={p.id === presetId ? 'preset preset-active' : 'preset'}
              onClick={() => loadPreset(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
        <p className="help">{preset.question}</p>
        <p className="help">Change the measurements and the surfaces to match your room.</p>
      </Section>

      <Section
        title="2. Measurements"
        aside={
          <div className="segmented" role="radiogroup" aria-label="Units">
            {(['ft', 'm'] as const).map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={units === u}
                className={units === u ? 'segment segment-active' : 'segment'}
                onClick={() => setUnits(u)}
              >
                {u === 'ft' ? 'Feet' : 'Metres'}
              </button>
            ))}
          </div>
        }
      >
        <div className="field-row">
          {AXES.map(({ axis, label }) => (
            <NumberField
              key={axis}
              label={label}
              value={toDisplay(room.size[axis], units)}
              onCommit={(v) => setRoomSize(axis, fromDisplay(v, units))}
              min={toDisplay(1, units)}
              max={toDisplay(15, units)}
              step={lengthStep}
              suffix={units}
            />
          ))}
        </div>
        <p className="help">
          Floor area {formatArea(room.size.x * room.size.y, units)}. Volume {acoustics.volume.toFixed(1)} m³.
        </p>
      </Section>

      <Section title="3. Surfaces and photos">
        <p className="help">
          Select the finish of each surface. A photo shows on the surface in the 3D view. Photos stay on
          this computer.
        </p>
        <ul className="row-list">
          {SURFACE_IDS.map((surface) => (
            <li key={surface} className="surface-row">
              <SelectField
                label={SURFACE_LABELS[surface]}
                value={room.surfaces[surface]}
                onChange={(id) => setSurfaceMaterial(surface, id)}
              >
                {materialOptions()}
              </SelectField>
              <PhotoButton surface={surface} />
            </li>
          ))}
        </ul>
        {photoError && (
          <p className="error" role="alert">
            {photoError}
          </p>
        )}
      </Section>

      <Section
        title="Windows, doors, rugs"
        aside={
          <button
            type="button"
            className="button-quiet"
            onClick={() =>
              addPatch({ label: 'Window', surface: 'left', materialId: 'window-glass', areaM2: 1.5 })
            }
          >
            Add
          </button>
        }
      >
        {room.patches.length === 0 ? (
          <p className="help">No items. Add a window, a door, a rug, or curtains.</p>
        ) : (
          <ul className="row-list">
            {room.patches.map((patch) => (
              <li key={patch.id} className="patch-row">
                <SelectField
                  compact
                  label="Surface"
                  value={patch.surface}
                  onChange={(surface) => updatePatch(patch.id, { surface: surface as SurfaceId })}
                >
                  {SURFACE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {SURFACE_LABELS[id]}
                    </option>
                  ))}
                </SelectField>
                <SelectField
                  compact
                  label="Finish"
                  value={patch.materialId}
                  onChange={(materialId) => updatePatch(patch.id, { materialId })}
                >
                  {materialOptions()}
                </SelectField>
                <NumberField
                  compact
                  label={`Area in ${areaUnit}`}
                  value={areaToDisplay(patch.areaM2, units)}
                  onCommit={(v) => updatePatch(patch.id, { areaM2: areaFromDisplay(v, units) })}
                  min={0}
                  max={areaToDisplay(200, units)}
                  step={units === 'ft' ? 1 : 0.1}
                  digits={units === 'ft' ? 0 : 1}
                  suffix={areaUnit}
                />
                <button
                  type="button"
                  className="button-icon"
                  aria-label="Remove this item"
                  onClick={() => removePatch(patch.id)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="People and furniture"
        aside={
          <button type="button" className="button-quiet" onClick={() => addObject(ABSORBER_OPTIONS[0].id)}>
            Add
          </button>
        }
      >
        {room.objects.length === 0 ? (
          <p className="help">No items. People and soft furniture absorb sound.</p>
        ) : (
          <ul className="row-list">
            {room.objects.map((object) => (
              <li key={object.id} className="object-row">
                <SelectField
                  compact
                  label="Item"
                  value={object.typeId}
                  onChange={(typeId) => updateObject(object.id, { typeId })}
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
                  value={object.count}
                  onCommit={(count) => updateObject(object.id, { count: Math.round(count) })}
                  min={0}
                  max={50}
                  step={1}
                  digits={0}
                />
                <button
                  type="button"
                  className="button-icon"
                  aria-label="Remove this item"
                  onClick={() => removeObject(object.id)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="How the room sounds">
        <h3 className="chart-title">Reverberation time for each octave band</h3>
        <ReverbChart acoustics={acoustics} />
        <dl className="findings">
          {findings.map((f) => (
            <div key={f.title}>
              <dt>{f.title}</dt>
              <dd>{f.text}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
