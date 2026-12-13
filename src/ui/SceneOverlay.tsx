import { deviceName } from '../data/devices';
import { useStore, type DragMode, type MapBand } from '../state/store';
import { MAP_BAND_LABELS, type Analysis } from '../state/useAnalysis';
import { levelColorCss } from './colors';

const BANDS: Array<{ id: MapBand; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'bass', label: 'Bass' },
  { id: 'mid', label: 'Voice' },
  { id: 'treble', label: 'Treble' },
];

const DRAG_MODES: Array<{ id: DragMode; label: string }> = [
  { id: 'rotate', label: 'Rotate' },
  { id: 'pan', label: 'Pan' },
];

/** One line of help for each drag mode. The control shows what a drag with the left button or one finger does. */
const VIEW_HELP: Record<DragMode, string> = {
  rotate: 'Right drag or two fingers: pan. Wheel or pinch: zoom. Arrow keys: pan.',
  pan: 'Right drag: rotate. Wheel or pinch: zoom. Arrow keys: pan.',
};

const LEGEND_TICK_COUNT = 5;

/** The controls and the color legend on top of the 3D view. */
export function SceneOverlay({ analysis }: { analysis: Analysis }) {
  const mapBand = useStore((s) => s.mapBand);
  const showReflections = useStore((s) => s.showReflections);
  const setMapBand = useStore((s) => s.setMapBand);
  const setShowReflections = useStore((s) => s.setShowReflections);
  const dragMode = useStore((s) => s.dragMode);
  const setDragMode = useStore((s) => s.setDragMode);
  const resetView = useStore((s) => s.resetView);

  const stops = Array.from({ length: 13 }, (_, i) => levelColorCss(i / 12)).join(', ');
  const { min, max } = analysis.mapRange;
  const ticks = Array.from(
    { length: LEGEND_TICK_COUNT },
    (_, i) => min + ((max - min) * i) / (LEGEND_TICK_COUNT - 1),
  );

  return (
    <>
      <div className="view-top">
        <div className="view-controls">
          <span className="view-label" id="map-label">
            Sound map
          </span>
          <div className="segmented" role="radiogroup" aria-labelledby="map-label">
            {BANDS.map((band) => (
              <button
                key={band.id}
                type="button"
                role="radio"
                aria-checked={mapBand === band.id}
                className={mapBand === band.id ? 'segment segment-active' : 'segment'}
                onClick={() => setMapBand(band.id)}
              >
                {band.label}
              </button>
            ))}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={showReflections}
              onChange={(e) => setShowReflections(e.target.checked)}
            />
            Reflections
          </label>
        </div>

        <div className="view-controls view-camera">
          <div className="view-camera-row">
            <span className="view-label" id="drag-label">
              Drag
            </span>
            <div className="segmented" role="radiogroup" aria-labelledby="drag-label">
              {DRAG_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={dragMode === mode.id}
                  className={dragMode === mode.id ? 'segment segment-active' : 'segment'}
                  onClick={() => setDragMode(mode.id)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <button type="button" className="button-quiet" onClick={resetView}>
              Reset view
            </button>
          </div>
          <p className="view-help" id="view-help">
            {VIEW_HELP[dragMode]}
          </p>
        </div>
      </div>

      {mapBand !== 'off' && (
        <div className="map-legend">
          <div className="map-legend-title">
            {MAP_BAND_LABELS[mapBand]}. Estimate of the level in dB SPL at ear height, at maximum volume.
          </div>
          <div className="map-legend-ramp" style={{ background: `linear-gradient(to right, ${stops})` }} />
          <div className="map-legend-ticks">
            {ticks.map((tick) => (
              <span key={tick} style={{ left: `${((tick - min) / (max - min)) * 100}%` }}>
                {tick.toFixed(0)}
              </span>
            ))}
          </div>
          <div className="map-legend-note">
            Setup {analysis.active.setup.id}: {deviceName(analysis.active.device)}
          </div>
        </div>
      )}
    </>
  );
}
