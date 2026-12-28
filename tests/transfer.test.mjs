import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataMoves } from '../app/core/session/connectionState.mjs';
import { transferProgress } from '../app/core/session/transferState.mjs';

test('transfer percentages guard missing totals and keep active work visible', () => {
  const progress = transferProgress({
    photos: {
      missing: { pulled: 1, bytesDone: 0, bytesTotal: 0 },
      active: {
        total: 1000,
        pulled: 500,
        pulling: 0,
        bytesDone: 500,
        bytesTotal: 1000,
      },
    },
  }).photos;

  assert.deepEqual(
    {
      reused: progress.missing.reused,
      copiedFromOrigin: progress.missing.copiedFromOrigin,
      copiedFromElsewhere: progress.missing.copiedFromElsewhere,
      pulled: progress.missing.pulled,
      pulling: progress.missing.pulling,
    },
    {
      reused: 0,
      copiedFromOrigin: 0,
      copiedFromElsewhere: 0,
      pulled: 0,
      pulling: 0,
    },
  );
  assert.equal(progress.active.pulled, 50);
  assert.equal(progress.active.pulling, 1);
});

test('greetings between idle devices are no moving data', () => {
  const state = (inbps, outbps, devices = 1) => ({
    connections: Object.fromEntries(
      Array.from({ length: devices }, (_, id) => [id, { connected: true }]),
    ),
    connectionsTotal: { inbps, outbps },
  });
  assert.equal(dataMoves(state(5.3, 2.7)), false);
  assert.equal(dataMoves(state(200, 0)), true);
  assert.equal(dataMoves(state(0, 200)), true);
  assert.equal(dataMoves(state(35, 0, 2)), false);
  assert.equal(dataMoves({ connections: {}, connectionsTotal: {} }), false);
});
