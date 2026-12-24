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

test('Ready never enters the exported trace or changes fuel and protection checkpoints', () => {
  const settings = {...DEFAULTS, initialSocPct:85, minimumStopTimeS:6, accessoryLoadW:500, movingFuelG:500};
  const six = (initialSocPct) => simulateEvents({...settings, initialSocPct}, Array(6).fill(standardStop));
  const {events, summary:s} = six(85);
  assert.equal(events[0].state, 'Running');
  assert.equal(events[0].timeS, 0);
  assert.deepEqual([s.conventionalG.toFixed(2), s.hybridG.toFixed(2), s.savingG.toFixed(2),
    s.offTimeS, s.socPct.toFixed(3)], ['532.40','518.37','14.03',180,'81.429']);
  assert.equal(six(60).summary.offTimeS, 0);
  assert.equal(six(61).summary.socPct.toFixed(3), '60.405');
  const stops = [3,7,15,30].map(d => ({...standardStop, durationS:d, forecastS:d}));
  const mixed = simulateEvents(settings, stops).summary;
  assert.deepEqual([mixed.restarts,mixed.offTimeS,mixed.savingG.toFixed(3)], [3,52,'3.195']);
  Object.assign(stops[3], {change:'load',changeS:10,newLoadW:1000});
  const protection = simulateEvents(settings, stops);
  assert.equal(protection.events.find(e => e.code === 10).timeS,35);
  assert.equal(protection.summary.offTimeS,32);
  assert.equal(protection.summary.savingG.toFixed(3),'1.185');
});

test('paused or replaced timers cannot deliver stale frames', async (t) => {
  const {playbackTimer, readyState} = await import('../../static/js/micro-hybrid/cluster.mjs');
  const callbacks = [];
  t.mock.method(globalThis, 'setInterval', fn => callbacks.push(fn));
  t.mock.method(globalThis, 'clearInterval', () => {});
  const timer = playbackTimer();
  let shown;
  const play = () => timer.start(() => { shown = {speedKmh:40, rpm:1800}; }, 500);
  play();
  callbacks[0]();
  timer.pause();
  assert.deepEqual(shown, {speedKmh:40, rpm:1800});
  shown = readyState({...shown, starter:true, socPct:85, projectedFuelL:19});
  callbacks[0]();
  play();
  play();
  callbacks[1]();
  assert.deepEqual([shown.ready,shown.speedKmh,shown.rpm,shown.starter,shown.socPct,shown.projectedFuelL],
    [true,0,0,false,85,19]);
  callbacks[2]();
  assert.equal(shown.rpm,1800);
});
