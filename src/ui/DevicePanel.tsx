import type { Device, DeviceCategory, DeviceSpec, SpecKind } from '../acoustics/types';
import {
  CATEGORY_LABELS,
  DEVICE_OPTIONS,
  deviceName,
  isMaxLevelUnverified,
  unverifiedSpecs,
} from '../data/devices';
import { useStore } from '../state/store';
import { fromDisplay, toDisplay } from '../state/units';
import type { Analysis, SetupAnalysis } from '../state/useAnalysis';
import { SERIES_COLORS } from './colors';
import { NumberField, Section } from './fields';
import { comparisonFindings, setupFindings } from './insights';
import { SURFACE_LABELS } from './surfaceLabels';

const KIND_LABELS: Record<SpecKind, string> = {
  manufacturer: 'Maker data',
  'third-party': 'Third party',
  assumed: 'Assumed',
};

const CATEGORY_ORDER: DeviceCategory[] = ['portable', 'soundbar', 'pc-speakers', 'monitor'];

function formatPrice(device: Device): string {
  return device.priceUsd === null ? 'Price not confirmed' : `$${device.priceUsd.toFixed(2)}`;
}

/** Where the maximum level comes from, if it is not a value that was read on its source page. */
function maxLevelNote(device: Device): string {
  if (device.maxSplKind === 'assumed') return ' (estimate from the rated power)';
  return isMaxLevelUnverified(device) ? ' (not verified)' : '';
}

/** A short text for a device that has values that were not verified on the source page. */
function unverifiedNote(device: Device): string | null {
  const count = unverifiedSpecs(device).length;
  if (count === 0) return null;
  return count === 1 ? 'Uses 1 value that is not verified' : `Uses ${count} values that are not verified`;
}

function DeviceSelect({ setupId, deviceId }: { setupId: string; deviceId: string }) {
  const setSetupDevice = useStore((s) => s.setSetupDevice);
  return (
    <select
      aria-label={`Device for setup ${setupId}`}
      value={deviceId}
      onChange={(e) => setSetupDevice(setupId, e.target.value)}
    >
      {CATEGORY_ORDER.map((category) => (
        <optgroup key={category} label={CATEGORY_LABELS[category]}>
          {DEVICE_OPTIONS.filter((d) => d.category === category).map((d) => (
            <option key={d.id} value={d.id}>
              {deviceName(d)} ({d.channels})
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function SpecLine({ spec }: { spec: DeviceSpec }) {
  return (
    <li className="spec">
      <div className="spec-head">
        <span className="spec-label">{spec.label}</span>
        <span className="spec-badges">
          {spec.verified === false && <span className="badge badge-unverified">Not verified</span>}
          <span className={`badge badge-${spec.kind}`}>{KIND_LABELS[spec.kind]}</span>
        </span>
      </div>
      <div className="spec-value">{spec.value}</div>
      {spec.sourceUrl && (
        <div className="spec-source">
          <a href={spec.sourceUrl} target="_blank" rel="noreferrer">
            Source
          </a>
          {spec.verified === false && <span> (seen in search results, not verified on the page)</span>}
        </div>
      )}
    </li>
  );
}

function ComparisonTable({ setups }: { setups: SetupAnalysis[] }) {
  const rows: Array<{ label: string; value: (s: SetupAnalysis) => string }> = [
    { label: 'Level at the listener', value: (s) => `${s.metrics.levelDb.toFixed(0)} dB` },
    { label: 'Bass reach', value: (s) => `${s.metrics.bassReachHz.toFixed(0)} Hz` },
    {
      label: 'Bass level, relative to mid range',
      value: (s) => `${s.metrics.bassLevelDb >= 0 ? '+' : '-'}${Math.abs(s.metrics.bassLevelDb).toFixed(0)} dB`,
    },
    {
      label: 'Direct-to-reverberant ratio',
      value: (s) => `${s.metrics.directToReverbDb.toFixed(0)} dB`,
    },
    { label: 'Clarity C50', value: (s) => `${s.metrics.c50Db.toFixed(0)} dB` },
    {
      label: 'Maximum level at 1 m',
      value: (s) => `${s.device.maxSplDb.toFixed(1)} dB${maxLevelNote(s.device)}`,
    },
    { label: 'Price', value: (s) => formatPrice(s.device) },
  ];
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Estimate at maximum volume</th>
            {setups.map((s, i) => (
              <th scope="col" key={s.setup.id}>
                <span className="legend-key" style={{ background: SERIES_COLORS[i] }} /> {s.setup.id}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {setups.map((s) => (
                <td key={s.setup.id}>{row.value(s)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DevicePanel({ analysis }: { analysis: Analysis }) {
  const units = useStore((s) => s.units);
  const listener = useStore((s) => s.listener);
  const placements = useStore((s) => s.placements);
  const size = useStore((s) => s.room.size);
  const showReflections = useStore((s) => s.showReflections);
  const setActiveSetup = useStore((s) => s.setActiveSetup);
  const addSetup = useStore((s) => s.addSetup);
  const removeSetup = useStore((s) => s.removeSetup);
  const moveItem = useStore((s) => s.moveItem);
  const setYaw = useStore((s) => s.setYaw);
  const aimAtListener = useStore((s) => s.aimAtListener);

  const { active, setups } = analysis;
  const lengthStep = units === 'ft' ? 0.25 : 0.05;
  const comparison = comparisonFindings(setups);
  const strongest = [...analysis.reflections].sort((a, b) => b.levelDb - a.levelDb).slice(0, 6);
  const activeUnverified = unverifiedSpecs(active.device);

  return (
    <div className="panel">
      <Section title="4. Choose devices to compare">
        <p className="help">
          The values in this panel are estimates from a model, at maximum volume. They were not compared
          with measurements in real rooms.
        </p>
        <ul className="row-list">
          {setups.map((s, i) => {
            const isActive = s.setup.id === active.setup.id;
            return (
              <li key={s.setup.id} className={isActive ? 'setup setup-active' : 'setup'}>
                <div className="setup-head">
                  <span className="setup-key" style={{ background: SERIES_COLORS[i] }} />
                  <strong>{s.setup.id}</strong>
                  <DeviceSelect setupId={s.setup.id} deviceId={s.setup.deviceId} />
                  {setups.length > 1 && (
                    <button
                      type="button"
                      className="button-icon"
                      aria-label={`Remove setup ${s.setup.id}`}
                      onClick={() => removeSetup(s.setup.id)}
                    >
                      ×
                    </button>
                  )}
                </div>
                <div className="setup-stats">
                  <span>{s.metrics.levelDb.toFixed(0)} dB at the listener</span>
                  <span>Bass to {s.metrics.bassReachHz.toFixed(0)} Hz</span>
                  <span>{formatPrice(s.device)}</span>
                </div>
                {unverifiedNote(s.device) && <p className="setup-warning">{unverifiedNote(s.device)}</p>}
                <button
                  type="button"
                  className="button-quiet"
                  aria-pressed={isActive}
                  disabled={isActive}
                  onClick={() => setActiveSetup(s.setup.id)}
                >
                  {isActive ? 'Shown in the room' : 'Show in the room'}
                </button>
              </li>
            );
          })}
        </ul>
        {setups.length < 3 && (
          <button type="button" className="button" onClick={addSetup}>
            Add a device
          </button>
        )}
        {comparison.length > 0 && (
          <ul className="comparison-list">
            {comparison.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        <ComparisonTable setups={setups} />
      </Section>

      <Section title="5. Put the device in the room">
        <p className="help">
          In the 3D view, drag the device or the listener to move it. Drag the arrow above it to change
          its height. A drag with the Shift key also changes the height.
        </p>
        <div className="position-row">
          <span className="position-name">Listener</span>
          <NumberField
            label="Ear height"
            value={toDisplay(listener.z, units)}
            onCommit={(v) => moveItem('listener', { z: fromDisplay(v, units) })}
            min={toDisplay(0.1, units)}
            max={toDisplay(size.z - 0.05, units)}
            step={lengthStep}
            digits={2}
            suffix={units}
          />
        </div>
        {active.device.components.map((component) => {
          const placement = placements[component.role];
          return (
            <div className="position-row" key={component.role}>
              <span className="position-name">{component.label}</span>
              <NumberField
                label="Height"
                value={toDisplay(placement.position.z, units)}
                onCommit={(v) => moveItem(component.role, { z: fromDisplay(v, units) })}
                min={toDisplay(0.05, units)}
                max={toDisplay(size.z - 0.05, units)}
                step={lengthStep}
                digits={2}
                suffix={units}
              />
              {component.driverRadiusM !== null && (
                <>
                  <NumberField
                    label="Direction"
                    value={placement.yawDeg}
                    onCommit={(v) => setYaw(component.role, v)}
                    min={0}
                    max={359}
                    step={5}
                    digits={0}
                    suffix="deg"
                  />
                  <button
                    type="button"
                    className="button-quiet"
                    onClick={() => aimAtListener(component.role)}
                  >
                    Aim at listener
                  </button>
                </>
              )}
            </div>
          );
        })}
        <p className="help">Direction 0 points from the front wall into the room.</p>
      </Section>

      <Section title={`Estimate of what you hear with ${active.setup.id}: ${deviceName(active.device)}`}>
        <dl className="findings">
          {setupFindings(active, units).map((f) => (
            <div key={f.title}>
              <dt>{f.title}</dt>
              <dd>{f.text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {showReflections && strongest.length > 0 && (
        <Section title="First reflections">
          <p className="help">
            The six strongest first reflections at 1 kHz. The lines in the 3D view show the paths. The
            delays and the levels are estimates from the model.
          </p>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Surface</th>
                  <th scope="col">Speaker</th>
                  <th scope="col">Delay</th>
                  <th scope="col">Level</th>
                </tr>
              </thead>
              <tbody>
                {strongest.map((r, i) => (
                  <tr key={i}>
                    <th scope="row">{SURFACE_LABELS[r.path.walls[0]]}</th>
                    <td>{active.field.sources[r.sourceIndex].component.label}</td>
                    <td>{r.delayMs.toFixed(1)} ms</td>
                    <td>{r.levelDb.toFixed(0)} dB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="help">Level is relative to the direct sound.</p>
        </Section>
      )}

      <Section title={`Device data: ${deviceName(active.device)}`}>
        <p className="help">
          Each value shows its source. "Assumed" values are estimates, because no published value was
          found.
        </p>
        {activeUnverified.length > 0 && (
          <p className="notice notice-warning">
            {activeUnverified.length === 1
              ? 'One value of this device was not verified: '
              : `${activeUnverified.length} values of this device were not verified: `}
            {activeUnverified.map((spec) => spec.label).join(', ')}. These values come from search result
            text. They were not read on the source page, and they can be wrong. The results for this
            device use them.
          </p>
        )}
        <ul className="spec-list">
          {active.device.specs.map((spec) => (
            <SpecLine key={spec.label} spec={spec} />
          ))}
        </ul>
      </Section>
    </div>
  );
}
