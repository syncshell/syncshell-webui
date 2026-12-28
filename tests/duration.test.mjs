import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  duration,
  shortBytes,
  shortDuration,
  timestamp,
} from '../client/format.mjs';

test('durations use compact English units and truncate at the requested precision', () => {
  for (const [seconds, precision, expected] of [
    [0, 's', '0s'],
    [0, 'd', '0d'],
    [1, 's', '1s'],
    [59, 'm', '0m'],
    [60, 's', '1m'],
    [61, 'm', '1m'],
    [61, 's', '1m 1s'],
    [3600, 'm', '1h'],
    [90061, 'h', '1d 1h'],
    [86401, 'h', '1d 0h'],
    [90061, 's', '1d 1h 1m 1s'],
    [1860050, 's', '21d 12h 40m 50s'],
    [-61, 's', '1m 1s'],
    [undefined, 's', '0s'],
  ])
    assert.equal(duration(seconds, precision), expected);
  assert.equal(duration(61), '1m 1s');
  assert.throws(() => duration(1, 'weeks'), RangeError);
});

test('timestamps use local yyyy-MM-dd HH:mm:ss layout', () => {
  assert.equal(timestamp(new Date(2026, 8, 8, 1, 2, 3)), '2026-09-08 01:02:03');
  assert.equal(timestamp('invalid'), '');
});

test('the header shows two units of time and three digits of bytes', () => {
  assert.deepEqual(
    [0, 59, 60, 3599, 3600, 86399, 86400, 200000].map(shortDuration),
    ['0m', '0m', '1m', '59m', '1h 0m', '23h 59m', '1d 0h', '2d 7h'],
  );
  assert.deepEqual(
    [0, 999, 1000, 1536, 102300, 5.2 * 1024 ** 3, 1023.9 * 1024 ** 2].map(
      shortBytes,
    ),
    ['0 B', '999 B', '1.0 KiB', '1.5 KiB', '99.9 KiB', '5.2 GiB', '1.0 GiB'],
  );
});
