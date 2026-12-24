import { FIELDS, calculateMicroHybridStopStart as compare } from './model.mjs';

export const codes = [
  'Permitted',
  'Moving',
  'Brake released',
  'Accelerator requested',
  'Short or uneconomic',
  'SOC reserve',
  'Cranking voltage',
  'Excess load',
  'Not ready',
  'Fault',
  'Protective restart',
];
export const standardStop = {
  durationS: 30,
  forecastS: 30,
  speedKmh: 0,
  brakePct: 100,
  acceleratorPct: 0,
  ready: true,
  fault: false,
  changeS: 0,
  change: 'none',
  newLoadW: 1000,
};

export function simulateEvents(settings, schedule) {
  const c = settings;
  compare(c);
  for (const [key, label, , , lo, hi] of FIELDS) {
    if (c[key] < lo || c[key] > hi)
      throw Error(label + ' must be within ' + lo + '–' + hi + ' in event mode.');
  }
  if (!Array.isArray(schedule) || schedule.length > 20) throw Error('Use up to 20 stops.');
  const events = [];
  const joulesPerPct = c.batteryCapacityAh * c.batteryNominalVoltageV * 36;
  const crank = (soc) => 11.8 + 0.012 * soc - c.crankingCurrentA * c.batteryInternalResistanceOhm;
  const equivalent = (energy) =>
    (1000 * energy) / (c.batteryEfficiency * c.alternatorEfficiency * c.engineEfficiency * c.fuelLhvJPerKg);
  let socPct = c.initialSocPct,
    timeS = 0,
    offTimeS = 0,
    accessoryJ = 0,
    restarts = 0,
    conventionalG = c.movingFuelG,
    hybridG = c.movingFuelG;
  for (const [index, row] of schedule.entries()) {
    const { durationS, forecastS, changeS, change, newLoadW } = row;
    const driver = {
      speedKmh: row.speedKmh,
      brakePct: row.brakePct,
      acceleratorPct: row.acceleratorPct,
      ready: row.ready,
      fault: row.fault,
      loadW: row.loadW ?? c.accessoryLoadW,
    };
    for (const [key, max] of Object.entries({
      durationS: 120,
      forecastS: 120,
      changeS: durationS,
      newLoadW: 1200,
      speedKmh: 240,
      brakePct: 100,
      acceleratorPct: 100,
      loadW: 1200,
    })) {
      const v = { ...row, ...driver }[key];
      if (!Number.isFinite(v) || v < 0 || v > max || (['durationS', 'forecastS'].includes(key) && v < 1))
        throw Error('Stop ' + (index + 1) + ' · check ' + key + ' (maximum ' + max + ').');
    }
    if (
      typeof driver.ready !== 'boolean' ||
      typeof driver.fault !== 'boolean' ||
      !['none', 'load', 'release', 'accelerate', 'fault', 'unready'].includes(change)
    )
      throw Error('Invalid event.');
    const comparison = compare({
      ...c,
      initialSocPct: socPct,
      accessoryLoadW: driver.loadW,
      stopDurationS: forecastS,
      numberOfStops: 1,
    });
    const projected = (seconds) =>
      socPct - (driver.loadW * seconds + c.startEnergyJPerRestart) / joulesPerPct;
    const checks = (seconds, entry = false) =>
      [
        driver.fault && 9,
        !driver.ready && 8,
        driver.loadW > c.maximumAccessoryLoadW && 7,
        projected(seconds) < c.minimumSocPct - 1e-10 && 5,
        crank(projected(seconds)) < c.minimumCrankVoltageV - 1e-10 && 6,
        driver.speedKmh > 0 && 1,
        driver.brakePct === 0 && 2,
        driver.acceleratorPct > 0 && 3,
        entry &&
          (!comparison.breakEvenFeasible ||
            forecastS < Math.max(c.minimumStopTimeS, comparison.breakEvenStopTimeS)) &&
          4,
      ].filter(Boolean);
    let off = false;
    function record(state, failures = [], restart = false, code = failures[0] || 0) {
      const currentA = restart ? c.crankingCurrentA : off ? driver.loadW / c.batteryNominalVoltageV : 0;
      events.push({
        stop: index + 1,
        timeS,
        ...driver,
        state,
        permission: off && !failures.length,
        code,
        failures,
        restart,
        currentA,
        voltageV: 11.8 + 0.012 * socPct - currentA * c.batteryInternalResistanceOhm,
        socPct,
        conventionalG,
        hybridG,
        savingG: conventionalG - hybridG,
        offTimeS,
        restarts,
      });
    }
    function advance(seconds) {
      timeS += seconds;
      if (driver.speedKmh === 0) conventionalG += seconds * c.idleFuelRateGps;
      if (off) {
        offTimeS += seconds;
        const energy = driver.loadW * seconds;
        accessoryJ += energy;
        socPct -= energy / joulesPerPct;
        hybridG += equivalent(energy);
      } else if (driver.speedKmh === 0) hybridG += seconds * c.idleFuelRateGps;
    }
    function start(failures) {
      const protection = failures.some((n) => [5, 6, 7, 8, 9].includes(n));
      if (protection) record('Protection', failures);
      if (
        driver.fault ||
        !driver.ready ||
        projected(0) < c.minimumSocPct - 1e-10 ||
        crank(projected(0)) < c.minimumCrankVoltageV - 1e-10
      ) {
        record('Cranking blocked', failures);
        return false;
      }
      off = false;
      restarts++;
      socPct -= c.startEnergyJPerRestart / joulesPerPct;
      hybridG += c.restartFuelPerStartG + equivalent(c.startEnergyJPerRestart);
      record('Restart', failures, true, protection ? 10 : failures[0] || 0);
      return true;
    }
    record('Running');
    const failures = checks(forecastS, true);
    record('Eligibility check', failures);
    off = !failures.length;
    record(off ? 'Engine off' : 'Inhibited', failures);
    let elapsed = 0;
    while (elapsed < durationS) {
      if (change !== 'none' && elapsed === changeS) {
        if (change === 'load') driver.loadW = newLoadW;
        if (change === 'release') driver.brakePct = 0;
        if (change === 'accelerate') driver.acceleratorPct = 100;
        if (change === 'fault') driver.fault = true;
        if (change === 'unready') driver.ready = false;
      }
      const next = Math.min(
        durationS,
        elapsed + 1,
        change !== 'none' && elapsed < changeS ? changeS : Infinity,
      );
      if (off) {
        const risks = checks(next - elapsed);
        if (risks.length && !start(risks)) break;
      }
      advance(next - elapsed);
      elapsed = next;
      record(off ? 'Engine off' : failures.length ? 'Inhibited' : 'Running', failures);
    }
    if (events.at(-1).state === 'Cranking blocked') break;
    if (off) {
      driver.brakePct = 0;
      if (!start([2])) break;
    }
    record('Running');
  }
  return {
    modelVersion: '2.0.0-events',
    settings: { ...settings },
    schedule,
    units: {
      time: 's',
      speed: 'km/h',
      pedals: '%',
      soc: '%',
      load: 'W',
      fuel: 'g',
      energy: 'J',
      current: 'A',
      voltage: 'V',
    },
    events,
    summary: {
      socPct,
      timeS,
      offTimeS,
      restarts,
      accessoryJ,
      startEnergyJ: restarts * c.startEnergyJPerRestart,
      rechargeEquivalentG: equivalent(accessoryJ + restarts * c.startEnergyJPerRestart),
      conventionalG,
      hybridG,
      savingG: conventionalG - hybridG,
      blocked: events.at(-1)?.state === 'Cranking blocked',
    },
  };
}
