import { useEffect, useRef, useState, type ReactNode } from 'react';

interface NumberFieldProps {
  label: string;
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  step: number;
  digits?: number;
  suffix?: string;
  /** Hide the label visually. The label stays available to screen readers. */
  compact?: boolean;
}

/** A number input that keeps the text of the user while the user types. */
export function NumberField({
  label,
  value,
  onCommit,
  min,
  max,
  step,
  digits = 1,
  suffix,
  compact,
}: NumberFieldProps) {
  const [text, setText] = useState(value.toFixed(digits));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(value.toFixed(digits));
  }, [value, digits]);

  const parse = (raw: string): number | null => {
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null;
  };

  return (
    <label className={compact ? 'field field-compact' : 'field'}>
      <span className={compact ? 'visually-hidden' : 'field-label'}>{label}</span>
      <span className="field-input">
        <input
          type="number"
          inputMode="decimal"
          value={text}
          min={min}
          max={max}
          step={step}
          onFocus={() => {
            focused.current = true;
          }}
          onChange={(e) => {
            setText(e.target.value);
            const parsed = parse(e.target.value);
            if (parsed !== null) onCommit(parsed);
          }}
          onBlur={() => {
            focused.current = false;
            setText(value.toFixed(digits));
          }}
        />
        {suffix && <span className="field-suffix">{suffix}</span>}
      </span>
    </label>
  );
}

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  compact?: boolean;
}

export function SelectField({ label, value, onChange, children, compact }: SelectFieldProps) {
  return (
    <label className={compact ? 'field field-compact' : 'field'}>
      <span className={compact ? 'visually-hidden' : 'field-label'}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="card">
      <header className="card-head">
        <h2>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}
