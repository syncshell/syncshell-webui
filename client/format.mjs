// Copyright (C) 2014 The Syncthing Authors.
// SPDX-License-Identifier: MPL-2.0

const compactUnits = [
  { threshold: 1e9, suffix: 'B' },
  { threshold: 1e6, suffix: 'M' },
  { threshold: 1e3, suffix: 'k' },
];

const durationUnits = [
  { label: 'd', seconds: 86400 },
  { label: 'h', seconds: 3600 },
  { label: 'm', seconds: 60 },
  { label: 's', seconds: 1 },
];

// Between words from right to left, a number and its unit would change places
// without this mark in front.
const keepOrder = (text) =>
  globalThis.document?.documentElement.dir === 'rtl' ? '\u200e' + text : text;

export function compactNumber(input) {
  if (!Number.isFinite(input) || input < 0) {
    return '-';
  }
  for (const { threshold, suffix } of compactUnits) {
    if (input >= threshold) {
      const value = Math.floor(input / (threshold / 10)) / 10;
      return value.toFixed(1) + suffix;
    }
  }
  return input.toLocaleString();
}

export function unitPrefixed(input, binary) {
  // Coerce API values while keeping Syncthing's strict unit boundaries.
  const numericInput = Number(input);
  if (Number.isNaN(numericInput)) return '0 ';
  const factor = binary ? 1024 : 1000;
  for (const { power, suffix } of [
    { power: 4, suffix: 'T' },
    { power: 3, suffix: 'G' },
    { power: 2, suffix: 'M' },
    { power: 1, suffix: binary ? 'K' : 'k' },
  ]) {
    if (numericInput <= factor ** power) continue;
    const value = numericInput / factor ** power;
    const whole = power === 4 ? value > 1000 : binary && value >= 1000;
    return keepOrder(
      value.toLocaleString(
        undefined,
        whole ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 3 },
      ) +
        ' ' +
        suffix +
        (binary ? 'i' : ''),
    );
  }
  return keepOrder(Math.round(numericInput).toLocaleString() + ' ');
}

export function duration(input, precision = 's') {
  const end = durationUnits.findIndex(({ label }) => label === precision);
  if (end < 0) throw new RangeError('Duration precision must be d, h, m or s');
  let remaining = Math.abs(Number.parseInt(input, 10)) || 0;
  const parts = [];
  for (const { label, seconds } of durationUnits.slice(0, end + 1)) {
    const value = Math.floor(remaining / seconds);
    if (value || (label === precision && remaining > 0))
      parts.push(value + label);
    remaining %= seconds;
  }
  return parts.join(' ') || '0' + precision;
}

/** At most three digits, for places that everybody looks at. */
export function shortBytes(input) {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB'];
  let value = input;
  let unit = 0;
  for (; value >= 999.5; unit++) value /= 1024;
  return keepOrder(
    value.toFixed(unit === 0 || value >= 99.95 ? 0 : 1) + ' ' + units[unit],
  );
}

/** The two largest units, without seconds. */
export function shortDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return `${days}d ${hours % 24}h`;
  if (hours) return `${hours}h ${minutes % 60}m`;
  return `${minutes}m`;
}

export function timestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value) => String(value).padStart(2, '0');
  return keepOrder(
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
      `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
  );
}
