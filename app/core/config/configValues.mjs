export const cloneConfig = (value) => JSON.parse(JSON.stringify(value));

export const getValue = (object, path) =>
  path.split('.').reduce((value, key) => value?.[key], object);

/** An emptied number is not a zero, and a hidden tab checks nothing itself. */
export function requireNumbers(draft, fields) {
  for (const { type, path, min } of fields) {
    if (type !== 'number') continue;
    const value = getValue(draft, path);
    if (value === undefined) continue;
    if (!Number.isFinite(value)) throw new Error('Enter a number.');
    if (min !== undefined && value < min)
      throw new Error('Enter a non-negative number.');
  }
}

export function setValue(object, path, value) {
  const result = cloneConfig(object);
  const keys = path.split('.');
  let target = result;
  for (const key of keys.slice(0, -1)) target = target[key] ||= {};
  target[keys.at(-1)] = value;
  return result;
}
