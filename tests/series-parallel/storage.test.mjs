import test from 'node:test';
import assert from 'node:assert/strict';
import { runScenario, allocate, DEFAULTS } from '../../static/js/series-parallel/engine.mjs';
import { analyse } from '../../static/js/series-parallel/analysis.mjs';
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' differs from ' + b);
for (const stepS of [0.1, 0.05])
  for (const initialSoc of [0.8, 0.7999, 0.6, 0.3, 0.30001]) {
    test('Storage and elapsed time ' + initialSoc + ' / ' + stepS, () => {
      const manual = {
        scenarioCode: 4,
        manualWheelPowerKw: -20,
        initialSpeedKmh: 60,
        mg2MaxKw: 20,
        durationS: 3,
      };
      for (const cfg of [
        manual,
        { scenarioCode: 1 },
        { ...manual, manualWheelPowerKw: 20, initialFuelLitres: 0, enforceFuelLimit: 1 },
      ]) {
        const r = analyse(runScenario({ ...cfg, stepS, initialSoc })),
          s = r.summary;
        close(r.frames.length, 1 + r.duration / stepS);
        close(r.frames[0].recoveredEnergyKWh, 0);
        close(r.analysis.brakingRecoveryKWh, s.brakingRecoveryKWh);
        for (const f of r.frames) {
          assert.ok(f.socFraction >= 0.3 && f.socFraction <= 0.8);
          close(f.recoveredEnergyKWh - f.withdrawnEnergyKWh, 2 * (f.socFraction - initialSoc));
          close(f.regenerativeWheelKw + f.unmetBrakingKw, Math.max(0, -f.requestedWheelPowerKw));
          if (cfg === manual && initialSoc === 0.8) close(f.batteryPowerKw, 0);
        }
        if (cfg === manual && initialSoc > 0.79) close(s.recoveredEnergyKWh, (0.8 - initialSoc) * 2);
        if (cfg === manual && initialSoc === 0.6)
          close(s.recoveredEnergyKWh, ((20 * 0.95 * 0.91 * 0.96 - 1) * 0.94 * 3) / 3600);
        if (cfg.enforceFuelLimit && initialSoc < 0.31) close(s.withdrawnEnergyKWh, (initialSoc - 0.3) * 2);
      }
    });
  }
test('Generator only supplies loads at the upper bound', () => {
  const p = allocate(DEFAULTS, 5, 0, 0.8);
  close(p.mg1DcPowerKw, 1);
  close(p.batteryPowerKw, 0);
  assert.ok(p.rejectedChargeKw > 0);
});
