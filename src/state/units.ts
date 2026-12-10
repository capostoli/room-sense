export type Units = 'ft' | 'm';

const METRES_PER_FOOT = 0.3048;

export function toDisplay(metres: number, units: Units): number {
  return units === 'ft' ? metres / METRES_PER_FOOT : metres;
}

export function fromDisplay(value: number, units: Units): number {
  return units === 'ft' ? value * METRES_PER_FOOT : value;
}

export function formatLength(metres: number, units: Units, digits = 1): string {
  return `${toDisplay(metres, units).toFixed(digits)} ${units}`;
}

export function formatArea(squareMetres: number, units: Units): string {
  if (units === 'ft') {
    return `${(squareMetres / (METRES_PER_FOOT * METRES_PER_FOOT)).toFixed(0)} sq ft`;
  }
  return `${squareMetres.toFixed(1)} m²`;
}

export function areaToDisplay(squareMetres: number, units: Units): number {
  return units === 'ft' ? squareMetres / (METRES_PER_FOOT * METRES_PER_FOOT) : squareMetres;
}

export function areaFromDisplay(value: number, units: Units): number {
  return units === 'ft' ? value * METRES_PER_FOOT * METRES_PER_FOOT : value;
}

export function formatFrequency(hz: number): string {
  if (hz >= 1000) {
    const k = hz / 1000;
    return `${Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)} kHz`;
  }
  return `${Math.round(hz)} Hz`;
}
