import {DEFAULT_BRAKE_INPUTS, DEFAULT_BRAKE_CALIBRATION,BRAKE_PROFILES,resolveBrakeCalibration, MODULE_ID, MODULE_VERSION, calculateBrakeAllocation, clamp} from "./model.mjs";

/** Screen playback only. Operating-point results are never integrated or overwritten. */
export function playbackFrame(result, elapsedS, calibration=DEFAULT_BRAKE_CALIBRATION) {
  const duration=result.visual.animationDurationS;
  const progress=duration>0 ? clamp(elapsedS/duration,0,1) : 0;
  const physicalTimeS=progress*result.visual.stopTimeEstimateS;
  const speedMps=result.vehicleSpeedMps*(1-progress);
  const distanceM=result.visual.stopDistanceEstimateM*(progress*(2-progress));
  const available=clamp((speedMps-calibration.speedCutoffMps)/(calibration.fullRegenSpeedMps-calibration.speedCutoffMps),0,1);
  const fade=result.speedFactor>0 ? clamp(available/result.speedFactor,0,1) : 0;
  return {progress,physicalTimeS,speedKph:speedMps*3.6,distanceM,wheelAngleRad:distanceM/calibration.wheelRadiusM,motorAngleRad:distanceM/calibration.wheelRadiusM*calibration.gearRatio,
    wheelAngleDeg:(distanceM%(2*Math.PI*calibration.wheelRadiusM/.08))/(2*Math.PI*calibration.wheelRadiusM/.08)*360,
    regenIntensity:result.visual.regenIntensity01*fade,
    chargeIntensity:result.visual.regenIntensity01*result.visual.batteryChargeIntensity01*fade,
    frictionIntensity:speedMps>0 ? result.visual.frictionHeatIntensity01 : 0};
}

export class BrakeSimulation {
  constructor() { this.reset(); }
  reset() { this.calculate(DEFAULT_BRAKE_INPUTS,DEFAULT_BRAKE_CALIBRATION); }
  calculate(inputs, calibration=this.calibration||DEFAULT_BRAKE_CALIBRATION,profile=this.profile||BRAKE_PROFILES.GUIDE) {
    const result=calculateBrakeAllocation(inputs,calibration,profile);
    this.profile=profile;this.calibration=resolveBrakeCalibration(calibration,profile);this.inputs={...inputs}; this.result=result; this.error=null;
    this.elapsedS=0; this.running=false; this.hasRun=false; this.mode="Preview";
  }
  fail(error) { this.error=error.message; this.running=false; this.mode="Calculation error"; }
  run(inputs, motion=true, calibration=this.calibration,profile=this.profile) {
    this.calculate(inputs,calibration,profile); this.hasRun=true;
    this.running=motion && this.result.visual.animationDurationS>0;
    this.mode=this.running ? "Playing" : !motion ? "Static result · motion off" : this.result.vehicleSpeedMps===0 ? "Stationary" : "No braking · no stopping estimate";
  }
  pause() { if (this.running) { this.running=false; this.mode="Paused"; } }
  resume() { if (!this.error && this.hasRun && this.elapsedS<this.result.visual.animationDurationS) { this.running=true; this.mode="Playing"; } }
  tick(dt) {
    if (!this.running) return;
    if (!Number.isFinite(dt) || dt<0) throw new Error("Playback time step must be finite and non-negative.");
    this.elapsedS=Math.min(this.result.visual.animationDurationS,this.elapsedS+dt);
    if (this.elapsedS>=this.result.visual.animationDurationS) { this.running=false; this.mode="Illustration complete"; }
  }
  frame() { return playbackFrame(this.result,this.elapsedS,this.calibration); }
  payload() {
    if (this.error) throw new Error(`Cannot export last-valid results: ${this.error}`);
    return {moduleId:MODULE_ID,moduleVersion:MODULE_VERSION,sourceBasis:this.profile===BRAKE_PROFILES.WILSON?'Written Wilson correction brief; revised thesis and native model unavailable; no SLX or MATLAB runtime verification':'Programmer guide and supplied prompt; no SLX or MATLAB runtime verification',
      profile:this.profile,powerConvention:this.result.powerConvention,modelRevision:this.result.modelRevision,calibrationRevision:this.profile,sampleIntervalS:.05,caseId:this.caseId||'custom',
      interface:{version:'wilson-symbolic-v1',nativeNumericCodesVerified:false,integration:'Reusable browser calculation; neighbouring-module exchange unverified',inputs:{brake_demand:this.inputs.brakeDemand,vehicle_mass:this.inputs.vehicleMassKg,vehicle_speed:this.inputs.vehicleSpeedKph,battery_soc:this.inputs.batterySocPct,battery_temp:this.inputs.batteryTempC,battery_voltage:this.inputs.batteryVoltageV,motor_regen_torque_max:this.inputs.motorRegenTorqueLimitNm,motor_regen_power_max:this.inputs.motorRegenPowerLimitKw,battery_charge_current_max:this.inputs.chargeCurrentLimitA,battery_charge_power_max:this.inputs.chargePowerLimitKw,regen_enable:!!this.inputs.regenEnabled},outputs:{F_regen:this.result.regenerativeForceN,F_friction:this.result.frictionForceN,P_battery:this.result.batteryChargePowerKw*1000,I_battery:this.result.regenerativeCurrentA,active_limit:this.result.activeLimitCode,input_status:'VALID'},units:{brake_demand:'ratio',vehicle_mass:'kg',battery_voltage:'V',motor_regen_torque_max:'N m',battery_charge_current_max:'A',regen_enable:'Boolean',active_limit:'symbolic code',input_status:'symbolic code',vehicle_speed:'km/h',battery_soc:'%',battery_temp:'degC',motor_regen_power_max:'kW',battery_charge_power_max:'kW',F_regen:'N',F_friction:'N',P_battery:'W',I_battery:'A'}},
      inputs:{...this.inputs},calibration:{...this.calibration},
      result:{...this.result,warnings:[...this.result.warnings],visual:{...this.result.visual}},
      status:{valid:true,forceBalanceValid:Math.abs(this.result.forceBalanceResidualN)<.001},
      playback:{illustrative:true,elapsedS:this.elapsedS,mode:this.mode}};
  }
}
