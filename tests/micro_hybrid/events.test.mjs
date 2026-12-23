import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, calculateMicroHybridStopStart } from '../../static/js/micro-hybrid/model.mjs';
import { standardStop, simulateEvents } from '../../static/js/micro-hybrid/events.mjs';
const c = {
  ...DEFAULTS,
  initialSocPct: 85,
  accessoryLoadW: 500,
  minimumStopTimeS: 6,
  movingFuelG: 500,
  stopDurationS: 30,
  numberOfStops: 6,
  fuelCapacityL: 60,
  initialFuelL: 15,
  fuelDensityKgPerL: 0.75,
  fuelPricePerL: 15,
};
const run = (changes = {}) => simulateEvents(c, [{ ...standardStop, ...changes }]);
test('six stops, original comparison and reserve', () => {
  for (const initialSocPct of [60, 61, 85]) {
    const input = { ...c, initialSocPct },
      s = simulateEvents(input, Array(6).fill(standardStop)).summary;
    assert.ok(s.socPct >= 60);
    assert.equal(s.restarts, initialSocPct === 85 ? 6 : initialSocPct === 61 ? 1 : 0);
    if (initialSocPct === 85) assert.ok(Math.abs(s.hybridG - 518.373524) < 1e-6);
    assert.equal(calculateMicroHybridStopStart(input).restartCount, 6);
  }
});
test('mixed schedule and simultaneous failures', () => {
  const r = simulateEvents(
    c,
    [3, 7, 15, 30].map((d) => ({ ...standardStop, durationS: d, forecastS: d })),
  );
  assert.deepEqual(
    r.events.filter((e) => e.state === 'Eligibility check').map((e) => e.code),
    [4, 0, 0, 0],
  );
  assert.equal(r.summary.offTimeS, 52);
  assert.deepEqual(
    run({ fault: true, ready: false, speedKmh: 10, brakePct: 0, acceleratorPct: 25 }).events[1].failures,
    [9, 8, 1, 2, 3],
  );
  for (const item of [
    { speedKmh: 1 },
    { brakePct: 0 },
    { acceleratorPct: 1 },
    { fault: true },
    { ready: false },
  ])
    assert.equal(run(item).summary.restarts, 0);
  assert.throws(() => run({ speedKmh: -2 }));
});
test('held requests and protection', () => {
  for (const change of ['load', 'accelerate', 'release', 'fault', 'unready']) {
    const r = run({ change, changeS: 4 });
    assert.equal(r.summary.offTimeS, 4);
    assert.equal(r.events.filter((e) => e.restart).length, ['fault', 'unready'].includes(change) ? 0 : 1);
    if (change === 'load') assert.ok(r.events.some((e) => e.code === 10));
  }
});
