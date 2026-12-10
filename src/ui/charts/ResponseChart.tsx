import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { deviceName } from '../../data/devices';
import { formatFrequency } from '../../state/units';
import type { SetupAnalysis } from '../../state/useAnalysis';
import { SERIES_COLORS } from '../colors';
import { useSize } from './useSize';

const MARGIN = { top: 26, right: 16, bottom: 30, left: 44 };
const F_MIN = 20;
const F_MAX = 20000;
const X_TICKS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
const Y_SPAN_DB = 60;
/** Octave frequencies for the table view. */
const TABLE_FREQUENCIES = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

interface Props {
  setups: SetupAnalysis[];
  activeId: string;
  /** Below this frequency the room mode model is in use. */
  transitionHz: number;
}

function nearestIndex(frequencies: Float64Array, f: number): number {
  const position = Math.round(24 * Math.log2(f / frequencies[0]));
  return Math.min(frequencies.length - 1, Math.max(0, position));
}

/** Level against frequency at the listener position, one line for each setup. */
export function ResponseChart({ setups, activeId, transitionHz }: Props) {
  const { ref, width, height } = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const frequencies = setups[0].curve.frequencies;
  const plotWidth = Math.max(10, width - MARGIN.left - MARGIN.right);
  const plotHeight = Math.max(10, height - MARGIN.top - MARGIN.bottom);

  const yMax = useMemo(() => {
    let max = -Infinity;
    for (const s of setups) for (const v of s.curve.smoothed) if (v > max) max = v;
    return Math.ceil((max + 2) / 10) * 10;
  }, [setups]);
  const yMin = yMax - Y_SPAN_DB;

  const x = (f: number) => MARGIN.left + (Math.log(f / F_MIN) / Math.log(F_MAX / F_MIN)) * plotWidth;
  const y = (db: number) => MARGIN.top + ((yMax - db) / (yMax - yMin)) * plotHeight;

  const paths = useMemo(
    () =>
      setups.map((s) => {
        let d = '';
        for (let i = 0; i < frequencies.length; i++) {
          const level = Math.max(s.curve.smoothed[i], yMin - 20);
          d += `${i === 0 ? 'M' : 'L'}${x(frequencies[i]).toFixed(1)},${y(level).toFixed(1)}`;
        }
        return d;
      }),
    [setups, plotWidth, plotHeight, yMax],
  );

  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax; v += 10) yTicks.push(v);

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fraction = (e.clientX - rect.left - MARGIN.left) / plotWidth;
    if (fraction < 0 || fraction > 1) {
      setHover(null);
      return;
    }
    setHover(nearestIndex(frequencies, F_MIN * Math.pow(F_MAX / F_MIN, fraction)));
  };

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const step = e.key === 'ArrowLeft' ? -4 : 4;
    const start = hover ?? nearestIndex(frequencies, 1000);
    setHover(Math.min(frequencies.length - 1, Math.max(0, start + step)));
  };

  const hoverX = hover === null ? 0 : x(frequencies[hover]);
  const tooltipLeft = hoverX > width * 0.6 ? hoverX - 196 : hoverX + 12;

  return (
    <section className="card chart-card">
      <header className="chart-head">
        <div>
          <h3>Level at the listener position, at maximum volume</h3>
          <p className="chart-note">
            Model estimate with 1/3-octave smoothing. Room modes control the level below{' '}
            {formatFrequency(transitionHz)}.
          </p>
        </div>
        <button type="button" className="button-quiet" onClick={() => setShowTable((v) => !v)}>
          {showTable ? 'Show the chart' : 'Show the table'}
        </button>
      </header>

      <ul className="legend">
        {setups.map((s, i) => (
          <li key={s.setup.id} className={s.setup.id === activeId ? 'legend-active' : undefined}>
            <span className="legend-key" style={{ background: SERIES_COLORS[i] }} />
            <span>
              {s.setup.id}: {deviceName(s.device)}
            </span>
          </li>
        ))}
      </ul>

      {showTable ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Frequency</th>
                {setups.map((s) => (
                  <th scope="col" key={s.setup.id}>
                    {s.setup.id}: {deviceName(s.device)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TABLE_FREQUENCIES.map((f) => (
                <tr key={f}>
                  <th scope="row">{formatFrequency(f)}</th>
                  {setups.map((s) => (
                    <td key={s.setup.id}>
                      {s.curve.smoothed[nearestIndex(frequencies, f)].toFixed(0)} dB
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="chart-area" ref={ref}>
          {width > 0 && (
            <svg
              width={width}
              height={height}
              role="img"
              aria-label="Line chart of the sound level in dB SPL against frequency for each setup. Use the left and right arrow keys to read the values."
              tabIndex={0}
              onPointerMove={onPointerMove}
              onPointerLeave={() => setHover(null)}
              onKeyDown={onKeyDown}
              onBlur={() => setHover(null)}
            >
              <defs>
                <clipPath id="response-clip">
                  <rect x={MARGIN.left} y={MARGIN.top} width={plotWidth} height={plotHeight} />
                </clipPath>
              </defs>
              {yTicks.map((v) => (
                <g key={v}>
                  <line className="grid-line" x1={MARGIN.left} x2={MARGIN.left + plotWidth} y1={y(v)} y2={y(v)} />
                  <text className="tick" x={MARGIN.left - 8} y={y(v)} dy="0.32em" textAnchor="end">
                    {v}
                  </text>
                </g>
              ))}
              {X_TICKS.map((f) => (
                <g key={f}>
                  <line className="grid-line" x1={x(f)} x2={x(f)} y1={MARGIN.top} y2={MARGIN.top + plotHeight} />
                  <text className="tick" x={x(f)} y={MARGIN.top + plotHeight + 16} textAnchor="middle">
                    {f >= 1000 ? `${f / 1000}k` : f}
                  </text>
                </g>
              ))}
              <line
                className="axis-line"
                x1={MARGIN.left}
                x2={MARGIN.left + plotWidth}
                y1={MARGIN.top + plotHeight}
                y2={MARGIN.top + plotHeight}
              />
              <text className="tick" x={MARGIN.left + plotWidth} y={height - 2} textAnchor="end">
                Frequency, Hz
              </text>
              <text className="tick" x={8} y={11}>
                dB SPL
              </text>
              <g clipPath="url(#response-clip)">
                {paths.map((d, i) => (
                  <path
                    key={setups[i].setup.id}
                    d={d}
                    fill="none"
                    stroke={SERIES_COLORS[i]}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={setups[i].setup.id === activeId ? 1 : 0.75}
                  />
                ))}
              </g>
              {hover !== null && (
                <g>
                  <line
                    className="crosshair"
                    x1={hoverX}
                    x2={hoverX}
                    y1={MARGIN.top}
                    y2={MARGIN.top + plotHeight}
                  />
                  {setups.map((s, i) => {
                    const level = s.curve.smoothed[hover];
                    if (level < yMin) return null;
                    return (
                      <circle
                        key={s.setup.id}
                        cx={hoverX}
                        cy={y(level)}
                        r={4}
                        fill={SERIES_COLORS[i]}
                        className="marker"
                      />
                    );
                  })}
                </g>
              )}
            </svg>
          )}
          {hover !== null && (
            <div className="tooltip" style={{ left: tooltipLeft, top: MARGIN.top + 4 }}>
              <div className="tooltip-title">{formatFrequency(frequencies[hover])}</div>
              {setups.map((s, i) => (
                <div className="tooltip-row" key={s.setup.id}>
                  <span className="tooltip-key" style={{ background: SERIES_COLORS[i] }} />
                  <strong>{s.curve.smoothed[hover].toFixed(0)} dB</strong>
                  <span className="tooltip-name">
                    {s.setup.id}: {deviceName(s.device)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
