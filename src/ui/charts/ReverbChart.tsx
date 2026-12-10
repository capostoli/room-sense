import { useState } from 'react';
import type { RoomAcoustics } from '../../acoustics/analysis';
import { OCTAVE_BANDS } from '../../acoustics/constants';
import { EBU_RT_MAX_S, EBU_RT_MIN_S } from '../../data/references';
import { formatFrequency } from '../../state/units';
import { SERIES_COLORS } from '../colors';
import { useSize } from './useSize';

const MARGIN = { top: 18, right: 8, bottom: 22, left: 34 };
const BAR_WIDTH = 22;

/** Reverberation time for each octave band, with the EBU range for a reference listening room. */
export function ReverbChart({ acoustics }: { acoustics: RoomAcoustics }) {
  const { ref, width, height } = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const plotWidth = Math.max(10, width - MARGIN.left - MARGIN.right);
  const plotHeight = Math.max(10, height - MARGIN.top - MARGIN.bottom);
  const largest = Math.max(...acoustics.rt60, EBU_RT_MAX_S);
  const step = largest > 2 ? 1 : largest > 1 ? 0.5 : 0.2;
  const yMax = Math.ceil((largest * 1.15) / step) * step;
  const y = (seconds: number) => MARGIN.top + (1 - seconds / yMax) * plotHeight;
  const slot = plotWidth / OCTAVE_BANDS.length;
  const barX = (i: number) => MARGIN.left + slot * (i + 0.5) - BAR_WIDTH / 2;

  const ticks: number[] = [];
  for (let v = 0; v <= yMax + 1e-9; v += step) ticks.push(Number(v.toFixed(2)));

  return (
    <div className="reverb-chart">
      <div className="chart-area chart-area-small" ref={ref}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`Bar chart of the reverberation time for each octave band. ${OCTAVE_BANDS.map(
              (f, i) => `${formatFrequency(f)}: ${acoustics.rt60[i].toFixed(2)} seconds`,
            ).join(', ')}.`}
          >
            <rect
              className="reference-band"
              x={MARGIN.left}
              width={plotWidth}
              y={y(EBU_RT_MAX_S)}
              height={y(EBU_RT_MIN_S) - y(EBU_RT_MAX_S)}
            />
            {ticks.map((v) => (
              <g key={v}>
                <line className="grid-line" x1={MARGIN.left} x2={MARGIN.left + plotWidth} y1={y(v)} y2={y(v)} />
                <text className="tick" x={MARGIN.left - 6} y={y(v)} dy="0.32em" textAnchor="end">
                  {v.toFixed(1)}
                </text>
              </g>
            ))}
            {OCTAVE_BANDS.map((f, i) => {
              const value = acoustics.rt60[i];
              const top = y(value);
              const bottom = y(0);
              const r = Math.min(4, (bottom - top) / 2);
              // Rounded corners at the top, square corners at the baseline.
              const path = `M${barX(i)},${bottom} V${top + r} Q${barX(i)},${top} ${barX(i) + r},${top} H${
                barX(i) + BAR_WIDTH - r
              } Q${barX(i) + BAR_WIDTH},${top} ${barX(i) + BAR_WIDTH},${top + r} V${bottom} Z`;
              return (
                <g
                  key={f}
                  tabIndex={0}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                >
                  <rect x={MARGIN.left + slot * i} y={MARGIN.top} width={slot} height={plotHeight} fill="transparent" />
                  <path d={path} fill={SERIES_COLORS[0]} opacity={hover === null || hover === i ? 1 : 0.6} />
                  <text className="bar-value" x={barX(i) + BAR_WIDTH / 2} y={top - 5} textAnchor="middle">
                    {value.toFixed(2)}
                  </text>
                  <text className="tick" x={barX(i) + BAR_WIDTH / 2} y={bottom + 15} textAnchor="middle">
                    {f >= 1000 ? `${f / 1000}k` : f}
                  </text>
                </g>
              );
            })}
            <line className="axis-line" x1={MARGIN.left} x2={MARGIN.left + plotWidth} y1={y(0)} y2={y(0)} />
            <text className="tick" x={MARGIN.left - 28} y={MARGIN.top - 8}>
              seconds
            </text>
          </svg>
        )}
        {hover !== null && (
          <div
            className="tooltip"
            style={{ left: Math.min(barX(hover) + BAR_WIDTH + 8, width - 180), top: MARGIN.top }}
          >
            <div className="tooltip-title">{formatFrequency(OCTAVE_BANDS[hover])} band</div>
            <div className="tooltip-row">
              <strong>{acoustics.rt60[hover].toFixed(2)} s</strong>
              <span className="tooltip-name">Eyring equation</span>
            </div>
            <div className="tooltip-row">
              <strong>{acoustics.rt60Sabine[hover].toFixed(2)} s</strong>
              <span className="tooltip-name">Sabine equation</span>
            </div>
            <div className="tooltip-row">
              <strong>{acoustics.absorption[hover].toFixed(1)} m²</strong>
              <span className="tooltip-name">total absorption</span>
            </div>
          </div>
        )}
      </div>
      <p className="chart-note">
        <span className="reference-key" /> {EBU_RT_MIN_S} to {EBU_RT_MAX_S} s: the range that EBU Tech
        3276 gives for a reference listening room.
      </p>
    </div>
  );
}
