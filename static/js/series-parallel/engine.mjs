import {cycles, cycleSpeed} from './cycles.mjs';
import { EXTRA_DEFAULTS, PARAMETERS, FLAGS } from './parameters.mjs';
export const DEFAULTS = Object.freeze({
  scenarioCode: 1,
  initialSoc: 0.6,
  demandScale: 1,
  roadGradePercent: 0,
  manualWheelPowerKw: 25,
  massKg: 1500,
  dragCoefficient: 0.29,
  frontalAreaM2: 2.2,
  rollingResistanceCoefficient: 0.012,
  wheelRadiusM: 0.31,
  batteryCapacityKWh: 2,
  engineMaxKw: 75,
  mg1MaxKw: 55,
  mg2MaxKw: 60,
  socLow: 0.45,
  socHigh: 0.65,
  ...EXTRA_DEFAULTS,
});
export const MODES = [
  'READY',
  'ELECTRIC_ONLY',
  'SERIES',
  'MECHANICAL_DRIVE',
  'COMBINED_DRIVE',
  'ENGINE_CHARGING',
  'REGENERATIVE',
  'LIMITED',
];
export const REASONS = [
  'NONE',
  'LOW_DEMAND_SOC_OK',
  'LOW_SPEED_OR_DIRECT_PATH_BLOCKED',
  'MECHANICAL_REGION',
  'HIGH_DEMAND',
  'LOW_SOC_CHARGING',
  'BRAKING_REQUEST',
  'COMPONENT_LIMIT',
  'VEHICLE_STOPPED',
  'FUEL_EMPTY_ELECTRIC_FALLBACK',
  'FUEL_EMPTY_NO_BATTERY_RESERVE',
];
export const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
export function validateConfig(input = {}) {
  const cycle = cycles[input.scenarioCode];
  const c = { ...DEFAULTS, ...(cycle ? {durationS:cycle.durationS} : {}), ...input };
  if (cycle && (c.durationS !== cycle.durationS || c.stepS !== 0.1 || c.repeatCycle !== 0))
    throw Error('Standard cycles require their full duration, 0.1 s steps and no repeat.');
  for (const [k, v] of Object.entries(c))
    if (!(k in DEFAULTS) || typeof v !== 'number' || !Number.isFinite(v))
      throw Error(k + ': enter a finite number');
  for (const f of PARAMETERS) {
    if ((cycle && f.key === 'durationS') || f.key === 'initialSoc') continue;
    if (c[f.key] < f.min || c[f.key] > f.max) throw Error(f.title + ': use ' + f.min + ' to ' + f.max);
  }
  if (!Number.isInteger(c.scenarioCode) || c.scenarioCode < 1 || c.scenarioCode > 6)
    throw Error('Choose a valid scenario');
  for (const k of FLAGS) if (c[k] !== 0 && c[k] !== 1) throw Error(k + ': choose on or off');
  if (!(
    c.socMin < c.socMax &&
    c.initialSoc >= c.socMin &&
    c.initialSoc <= c.socMax &&
    c.socLow >= c.socMin &&
    c.socHigh > c.socLow &&
    c.socHigh <= c.socMax
  ))
    throw Error('SOC: use minimum ≤ low < high ≤ maximum, with initial SOC inside the state bounds.');
  if (c.initialFuelLitres > c.fuelCapacityLitres)
    throw Error('Fuel currently in tank must not exceed tank capacity.');
  if (
    c.directMinSpeedKmh >= c.directMaxSpeedKmh ||
    c.parallelPowerMinKw > c.parallelPowerMaxKw ||
    c.engineEfficiencyMin > c.engineEfficiencyMax
  )
    throw Error('Speed, demand and efficiency thresholds must be ordered.');
  if (
    c.durationS / c.stepS > 30000 ||
    Math.abs(c.durationS / c.stepS - Math.round(c.durationS / c.stepS)) > 1e-6
  )
    throw Error(
      'Choose a duration containing a whole number of calculation intervals, at most 30,000 steps.',
    );
  return Object.freeze(c);
}
export function roadLoads(c, v) {
  const a = Math.atan(c.roadGradePercent / 100);
  return {
    rollingResistanceForce: c.massKg * 9.81 * c.rollingResistanceCoefficient * Math.cos(a),
    gradeForce: c.massKg * 9.81 * Math.sin(a),
    aeroForce: 0.5 * c.airDensityKgM3 * c.dragCoefficient * c.frontalAreaM2 * v * v,
  };
}
export function target(s, t, v, c = DEFAULTS) {
  if (cycles[s]) return cycleSpeed(s,t);
  if (s === 4) return c.manualTargetSpeedKmh;
  if (s === 1)
    return t < 3
      ? 8.333 * t
      : t < 6
        ? 25 + 8.333 * (t - 3)
        : t < 10
          ? 50 + 6.25 * (t - 6)
          : t < 13
            ? 75
            : t < 17
              ? 75 + 8.75 * (t - 13)
              : t < 20
                ? 110 - 10 * (t - 17)
                : t < 23
                  ? Math.max(0, 80 - 26.667 * (t - 20))
                  : t < 29
                    ? v * 3.6
                    : 0;
  if (s === 2)
    return t < 5
      ? 8 * t
      : t < 9
        ? 40
        : t < 13
          ? Math.max(0, 40 - 10 * (t - 9))
          : t < 18
            ? 7 * (t - 13)
            : t < 23
              ? 35
              : Math.max(0, 35 - 5 * (t - 23));
  return t < 8 ? 12.5 * t : t < 24 ? 100 : Math.max(0, 100 - 16.667 * (t - 24));
}
export function selectMode(c, v, soc, p, t, currentMode = 0) {
  const kmh = v * 3.6,
    mech = kmh >= c.directMinSpeedKmh && kmh <= c.directMaxSpeedKmh,
    control = c.scenarioCode === 1 && t >= 23 && t < 29 ? Math.min(soc, c.socLow - 0.015) : soc;
  if (p < -1) return [6, 6];
  if (
    (control < c.socLow || (c.chargeHysteresisEnabled && currentMode === 5 && control < c.socHigh)) &&
    p < c.engineChargeDemandMaxKw
  )
    return [5, 5];
  if (Math.abs(p) < 0.8 && v < 0.4) return [0, 8];
  if (p > c.combinedPowerThresholdKw && mech && soc > c.socLow) return [4, 4];
  if (mech && p >= c.parallelPowerMinKw && p <= c.parallelPowerMaxKw && control >= c.socLow) return [3, 3];
  if (
    soc > c.socLow + c.electricSocMargin &&
    p <= Math.min(c.evPowerMaxKw, c.mg2MaxKw * 0.9) &&
    kmh < c.evMaxSpeedKmh &&
    p >= 0
  )
    return [1, 1];
  return p >= 0 ? [2, 2] : [7, 7];
}
// Terminal DC is positive out of the pack. SOC and counters use stored power.
export function allocate(c, mode, p, soc = c.initialSoc, dt = c.stepS, engineLimit = c.engineMaxKw) {
  const fd = c.finalDriveEfficiency,
    motor = c.motorEfficiency * c.inverterEfficiency;
  const gen = c.mg1Efficiency * c.inverterEfficiency,
    ce = c.batteryChargeEfficiency;
  const scale = (c.batteryCapacityKWh * 3600) / (dt || c.stepS);
  const charge = Math.min(c.regenBatteryMaxKw, Math.max(0, c.socMax - soc) * scale);
  const discharge = Math.max(0, soc - c.socMin) * scale * c.batteryDischargeEfficiency;
  const clutch = Number(mode === 3 || mode === 4);
  const aux = [1, 2, 4, 5, 6].includes(mode) ? c.auxiliaryPowerKw : 0;
  let engine = 0,
    mg1 = 0,
    mg2 = 0,
    rejected = 0,
    terminal = 0,
    regenWheel = 0;
  if (mode === 6) {
    const potential = Math.min(Math.max(0, -p) * fd, c.regenMechanicalMaxKw * fd, c.mg2MaxKw) * motor;
    const generated = Math.min(potential, aux + charge / ce);
    rejected = (potential - generated) * ce;
    mg2 = -generated / motor;
    regenWheel = -mg2 / fd;
    // Standard schedules use charge-only regeneration. Weak generation
    // leaves auxiliary demand unserved, reported separately below.
    terminal = Math.min(cycles[c.scenarioCode] ? 0 : discharge, aux - generated);
  } else {
    if (clutch)
      engine = Math.min(
        engineLimit,
        mode === 3
          ? Math.max(0, p) / (c.directPathEfficiency * fd)
          : Math.max((c.combinedEngineShare * p) / (c.directPathEfficiency * fd), c.combinedEngineMinKw),
      );
    if ([1, 2, 4, 5].includes(mode)) {
      mg2 = Math.min(Math.max(0, p / fd - engine * c.directPathEfficiency), c.mg2MaxKw);
      if (mode === 2 || mode === 5) {
        engine = Math.min(
          engineLimit,
          c.mg1MaxKw / c.mg1Efficiency,
          mode === 5 ? c.engineChargeTargetKw : (mg2 / motor + aux) / gen + c.seriesOverheadKw,
        );
        mg1 = engine * gen;
        if (mode === 5)
          mg2 = Math.min(
            mg2,
            c.chargingTractionMaxKw,
            c.chargingSourceGuard ? Math.max(0, mg1 - aux) * motor : Infinity,
          );
        const allowed = Math.min(mg1, mg2 / motor + aux + charge / ce);
        rejected = (mg1 - allowed) * ce;
        mg1 = allowed;
        engine = mg1 / gen;
      }
      mg2 = Math.min(mg2, Math.max(0, mg1 + discharge - aux) * motor);
      terminal = Math.min(discharge, mg2 / motor + aux - mg1);
    }
  }
  const battery = terminal >= 0 ? terminal / c.batteryDischargeEfficiency : terminal * ce;
  const wheel = clutch * engine * c.directPathEfficiency * fd + (mg2 < 0 ? -regenWheel : mg2 * fd);
  const mechanical = clutch * engine * (1 - c.directPathEfficiency * fd);
  const source = engine + Math.max(0, battery) + regenWheel;
  const useful = Math.max(0, wheel) + Math.max(0, -battery);
  const eff = source > 0 ? useful / source : 0;
  return {
    deliveredWheelPowerKw: wheel,
    engineShaftPowerKw: engine,
    mg1DcPowerKw: mg1,
    mg2MechanicalPowerKw: mg2,
    batteryPowerKw: battery,
    batteryTerminalKw: terminal,
    rejectedChargeKw: rejected,
    regenerativeWheelKw: regenWheel,
    unmetBrakingKw: Math.max(0, -p - regenWheel),
    unservedAuxiliaryKw: Math.max(0, aux + Math.min(0, mg2) * motor - mg1 - terminal),
    mechanicalLossKw: mechanical,
    electricalLossKw: Math.max(0, source - useful - mechanical),
    pathEfficiencyFraction: eff,
    pathEfficiencyPercent: eff * 100,
    clutchCommand: clutch,
  };
}
export function createSimulation(input = {}) {
  const config = validateConfig(input);
  let state, frame;
  function reset() {
    state = {
      vehicleSpeedMps: config.initialSpeedKmh / 3.6,
      socFraction: config.initialSoc,
      fuelMassG: 0,
      recoveredEnergyKWh: 0,
      brakingRecoveryKWh: 0,
      engineChargingKWh: 0,
      rejectedEnergyKWh: 0,
      withdrawnEnergyKWh: 0,
      modeCode: 0,
      modeDwellSeconds: 0,
      transitionTimerSeconds: 0,
      previousTimeSeconds: 0,
      integralSpeedError: 0,
    };
    frame = null;
    return { ...state };
  }
  reset();
  function step(timeSeconds) {
    const dt = timeSeconds - state.previousTimeSeconds;
    if (!Number.isFinite(dt) || dt < 0 || dt > 1) throw Error('Invalid elapsed interval');
    const c = config,
      s = state,
      v = s.vehicleSpeedMps,
      cycleTime = c.repeatCycle ? timeSeconds % 30 : timeSeconds,
      tar = target(c.scenarioCode, cycleTime, v, c),
      error = tar / 3.6 - v;
    if (c.scenarioCode === 1 && cycleTime >= 23 && cycleTime < 29) s.integralSpeedError = 0;
    else
      s.integralSpeedError = clamp(
        s.integralSpeedError + error * dt,
        -c.speedIntegralLimit,
        c.speedIntegralLimit,
      );
    const acc = clamp(
        c.speedKp * error + c.speedKi * s.integralSpeedError,
        -c.requestDecelMax,
        c.requestAccelMax,
      ),
      loads = roadLoads(c, v),
      res = loads.rollingResistanceForce + loads.gradeForce + loads.aeroForce,
      p = clamp(
        c.scenarioCode === 4
          ? (c.manualStepEnabled && timeSeconds >= c.manualPowerStepTimeS
              ? c.manualPowerAfterKw
              : c.manualWheelPowerKw) * c.demandScale
          : (((c.massKg * acc + res) * Math.max(v, 1)) / 1000) * c.demandScale,
        -80,
        120,
      );
    const previousMode = s.modeCode,
      previousTimer = s.transitionTimerSeconds,
      previousDwell = s.modeDwellSeconds;
    let [candidate, reason] = selectMode(c, v, s.socFraction, p, cycleTime, s.modeCode);
    s.modeDwellSeconds += dt;
    s.transitionTimerSeconds = Math.max(s.transitionTimerSeconds - dt, 0);
    let transition = false;
    if (candidate !== s.modeCode) {
      if (candidate === 6 || s.modeDwellSeconds >= c.modeDwellS) {
        s.modeCode = candidate;
        s.modeDwellSeconds = 0;
        s.transitionTimerSeconds = c.transitionS;
      }
      transition = true;
    } else if (s.transitionTimerSeconds > 0) transition = true;
    const availableFuelG = Math.max(0, c.initialFuelLitres * c.fuelDensityKgPerL * 1000 - s.fuelMassG);
    const fuelEmpty = Boolean(c.enforceFuelLimit && availableFuelG <= 1e-9);
    if (fuelEmpty && p >= 0) {
      const reserve = s.socFraction > c.socMin + 1e-8,
        fallback = reserve && (p >= 0.8 || v >= 0.4) ? 1 : 0;
      if (s.modeCode !== fallback) {
        transition = true;
        s.modeDwellSeconds = 0;
      }
      s.modeCode = fallback;
      s.modeDwellSeconds = previousMode === fallback ? previousDwell + dt : 0;
      s.transitionTimerSeconds = previousMode === fallback ? Math.max(0, previousTimer - dt) : c.transitionS;
      transition = previousMode !== fallback || s.transitionTimerSeconds > 0;
      reason = reserve ? 9 : 10;
    }
    let power = allocate(c, s.modeCode, p, s.socFraction, dt);
    if (s.modeCode === 0 && !fuelEmpty) reason = 8;
    if (s.modeCode === 7) reason = 7;
    let engine = power.engineShaftPowerKw;
    const engEff =
      engine > 0.1
        ? clamp(
            c.engineEfficiencyBase +
              c.engineEfficiencySpan *
                (1 -
                  Math.abs(clamp(engine / c.engineMaxKw, 0, 1) - c.engineOptimalLoad) / c.engineOptimalLoad),
            c.engineEfficiencyMin,
            c.engineEfficiencyMax,
          )
        : 0;
    let fuel = engEff ? engine / (engEff * c.fuelLhvMJPerKg) : 0;
    let fuelLimited = false;
    if (c.enforceFuelLimit && fuel * dt > availableFuelG) {
      const fraction = availableFuelG / (fuel * dt);
      fuelLimited = true;
      power = allocate(c, s.modeCode, p, s.socFraction, dt, engine * fraction);
      fuel = availableFuelG / dt;
      engine = power.engineShaftPowerKw;
    }
    const stored = (-power.batteryPowerKw * dt) / 3600;
    s.fuelMassG += fuel * dt;
    s.socFraction = clamp(s.socFraction + stored / c.batteryCapacityKWh, c.socMin, c.socMax);
    if (stored > 0) s[s.modeCode === 6 ? 'brakingRecoveryKWh' : 'engineChargingKWh'] += stored;
    else s.withdrawnEnergyKWh -= stored;
    s.rejectedEnergyKWh += (power.rejectedChargeKw * dt) / 3600;
    s.recoveredEnergyKWh = s.brakingRecoveryKWh + s.engineChargingKWh;
    s.vehicleSpeedMps = Math.max(
      v +
        clamp(
          ((power.deliveredWheelPowerKw * 1000) / Math.max(v, 0.8) - res) / c.massKg,
          -c.vehicleDecelMax,
          c.vehicleAccelMax,
        ) *
          dt,
      0,
    );
    s.previousTimeSeconds = timeSeconds;
    const positive = power.deliveredWheelPowerKw >= 0,
      useful = positive
        ? power.deliveredWheelPowerKw + Math.max(-power.batteryPowerKw, 0)
        : Math.max(-power.batteryPowerKw, 0),
      energyIn = positive
        ? fuel * c.fuelLhvMJPerKg + Math.max(power.batteryPowerKw, 0)
        : Math.max(-power.deliveredWheelPowerKw, 0),
      overall = energyIn > 0.1 ? clamp(useful / energyIn, 0, 1.2) : 0;
    frame = {
      timeSeconds,
      targetSpeedKmh: tar,
      actualSpeedKmh: s.vehicleSpeedMps * 3.6,
      requestedWheelPowerKw: p,
      rollingResistanceN: loads.rollingResistanceForce,
      gradeForceN: loads.gradeForce,
      aerodynamicForceN: loads.aeroForce,
      wheelAngleRad: (s.wheelAngleRad = (s.wheelAngleRad || 0) + (s.vehicleSpeedMps * dt) / c.wheelRadiusM),
      ...power,
      unmetPowerKw: p > 0 ? Math.max(p - power.deliveredWheelPowerKw, 0) : 0,
      modeCode: s.modeCode,
      modeLabel: MODES[s.modeCode],
      reasonCode: reason,
      reasonLabel: REASONS[reason],
      transitionActive: transition,
      socFraction: s.socFraction,
      socPercent: s.socFraction * 100,
      fuelRateGps: fuel,
      fuelUsedLitres: s.fuelMassG / (c.fuelDensityKgPerL * 1000),
      fuelRemainingLitres: Math.max(0, c.initialFuelLitres - s.fuelMassG / (c.fuelDensityKgPerL * 1000)),
      fuelCost: (s.fuelMassG / (c.fuelDensityKgPerL * 1000)) * c.fuelPricePerL,
      fuelEmpty,
      fuelLimited,
      recoveredEnergyKWh: s.recoveredEnergyKWh,
      withdrawnEnergyKWh: s.withdrawnEnergyKWh,
      rejectedEnergyKWh: s.rejectedEnergyKWh,
      brakingRecoveryKWh: s.brakingRecoveryKWh,
      engineChargingKWh: s.engineChargingKWh,
      overallEfficiencyFraction: overall,
      overallEfficiencyPercent: overall * 100,
    };
    return { ...frame };
  }
  return {
    config,
    reset,
    step,
    getCurrentFrame: () => frame && { ...frame },
    serializeState: () => ({ ...state }),
  };
}
export function runScenario(config = {}, duration = config.durationS ?? cycles[config.scenarioCode]?.durationS ?? 30, dt = config.stepS ?? 0.1) {
  if (
    !Number.isFinite(duration) ||
    duration <= 0 ||
    duration > (cycles[config.scenarioCode]?.durationS ?? 300) ||
    !Number.isFinite(dt) ||
    dt <= 0 ||
    dt > 1 ||
    Math.abs(duration / dt - Math.round(duration / dt)) > 1e-6 ||
    duration / dt > 30000
  )
    throw Error('Use a whole number of steps, the selected profile duration, and at most 30000 steps.');
  const sim = createSimulation({ ...config, durationS: duration, stepS: dt }),
    frames = [];
  for (let i = 0; i <= Math.round(duration / dt); i++) frames.push(sim.step(i * dt));
  const transitions = [];
  for (let i = 1; i < frames.length; i++) {
    const prev = frames[i-1], r = frames[i];
    if (prev.modeCode !== r.modeCode)
      transitions.push({time:r.timeSeconds, from:prev.modeLabel, to:r.modeLabel, reason:r.reasonLabel});
  }
  const modeTime = MODES.map((label, code) => ({
    label,
    seconds: frames.slice(1).filter((r) => r.modeCode === code).length * dt,
    percent: ((frames.slice(1).filter((r) => r.modeCode === code).length * dt) / duration) * 100,
  }));
  const final = frames.at(-1);
  const cycle = cycles[config.scenarioCode];
  const distance = key => frames.slice(1).reduce((km,f,i)=>km+(frames[i][key]+f[key])*dt/7200,0);
  const peak = frames.reduce((best,f)=>Math.abs(f.targetSpeedKmh-f.actualSpeedKmh)>Math.abs(best.targetSpeedKmh-best.actualSpeedKmh)?f:best);

  return {
    modelId: 'sphev-supervisory-control',
    modelVersion: '2.2.0-epa',
    ...(cycle && {cycle: {
      name:cycle.name, nativeProfile:cycle.nativeProfile, source:cycle.source, version:cycle.version,
      durationS:duration, intervalS:dt, sampleCount:frames.length, sourceRows:cycle.samples.length,
      units:{time:'s',speed:'km/h',energy:'kWh',distance:'km',power:'kW',fuel:'L',soc:'fraction'},
      reference:Object.keys(DEFAULTS).every(k=>['durationS','scenarioCode'].includes(k)||sim.config[k]===DEFAULTS[k]),
    }}),
    contractVersion: '1.0',
    config: sim.config,
    dt,
    duration,
    frames,
    transitions,
    summary: {
      averagePathEfficiencyPercent: frames.reduce((a, r) => a + r.pathEfficiencyPercent, 0) / frames.length,
      energyWeightedPathEfficiencyPercent:
        frames.slice(1).reduce((a, r) => a + r.pathEfficiencyPercent * Math.abs(r.deliveredWheelPowerKw), 0) /
        Math.max(
          0.000001,
          frames.slice(1).reduce((a, r) => a + Math.abs(r.deliveredWheelPowerKw), 0),
        ),
      transitionCount: transitions.length,
      startSoc: sim.config.initialSoc,
      finalSoc: final.socFraction,
      fuelUsedLitres: final.fuelUsedLitres,
      recoveredEnergyKWh: final.recoveredEnergyKWh,
      withdrawnEnergyKWh: final.withdrawnEnergyKWh,
      rejectedEnergyKWh: final.rejectedEnergyKWh,
      brakingRecoveryKWh: final.brakingRecoveryKWh,
      engineChargingKWh: final.engineChargingKWh,
      referenceDistanceKm: distance('targetSpeedKmh'),
      maxErrorTimeS:peak.timeSeconds,
      unservedAuxiliaryKWh: frames.slice(1).reduce((sum,f)=>sum+f.unservedAuxiliaryKw*dt/3600,0),
      unmetBrakingKWh:frames.slice(1).reduce((sum,f)=>sum+f.unmetBrakingKw*dt/3600,0),
      distanceKm: cycle ? distance('actualSpeedKmh') : frames.slice(1).reduce((a, r) => a + (r.actualSpeedKmh * dt) / 3600, 0),
      rmsSpeedErrorKmh: Math.sqrt(
        frames.reduce((a, r) => a + (r.targetSpeedKmh - r.actualSpeedKmh) ** 2, 0) / frames.length,
      ),
      maxSpeedErrorKmh: Math.max(...frames.map((r) => Math.abs(r.targetSpeedKmh - r.actualSpeedKmh))),
      unmetEnergyKWh: frames.slice(1).reduce((a, r) => a + (r.unmetPowerKw * dt) / 3600, 0),
      mechanicalLossKWh: frames.slice(1).reduce((a, r) => a + (r.mechanicalLossKw * dt) / 3600, 0),
      electricalLossKWh: frames.slice(1).reduce((a, r) => a + (r.electricalLossKw * dt) / 3600, 0),
      modeTime,
    },
  };
}
export function toCSV(run) {
  const keys = Object.keys(run.frames[0]);
  return keys.join(',') + '\n' + run.frames.map((r) => keys.map((k) => r[k]).join(',')).join('\n') + '\n';
}
