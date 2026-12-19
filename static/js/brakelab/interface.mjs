/** Versioned in-process signal boundary. This is not a live neighbouring-model link. */
import {calculateBrakeAllocation,WILSON_BRAKE_CALIBRATION,BRAKE_PROFILES} from './model.mjs';
export const BRAKE_SIGNAL_CONTRACT=Object.freeze({version:'wilson-symbolic-v1',sampleIntervalS:.05,nativeNumericCodesVerified:false,inputs:{brake_demand:['brakeDemand','ratio'],vehicle_mass:['vehicleMassKg','kg'],vehicle_speed:['vehicleSpeedKph','km/h'],battery_soc:['batterySocPct','%'],battery_temp:['batteryTempC','degC'],battery_voltage:['batteryVoltageV','V'],motor_regen_torque_max:['motorRegenTorqueLimitNm','N m'],motor_regen_power_max:['motorRegenPowerLimitKw','kW'],battery_charge_current_max:['chargeCurrentLimitA','A'],battery_charge_power_max:['chargePowerLimitKw','kW'],regen_enable:['regenEnabled','boolean']},outputs:{F_regen:'N',F_friction:'N',P_battery:'W',I_battery:'A',active_limit:'existing symbolic browser code',input_status:'VALID or rejected exception'}});
export function allocateBrakeSignals(signals,calibration=WILSON_BRAKE_CALIBRATION,profile=BRAKE_PROFILES.WILSON){
 const inputs={};
 for(const [name,[key,unit]] of Object.entries(BRAKE_SIGNAL_CONTRACT.inputs)){
  if(!Object.hasOwn(signals,name))throw new Error('Missing signal: '+name);
  const value=signals[name];
  if(unit==='boolean'?typeof value!=='boolean':typeof value!=='number'||!Number.isFinite(value))throw new Error('Wrong signal type: '+name);
  inputs[key]=value;
 }
 const r=calculateBrakeAllocation(inputs,calibration,profile);
 return {contract:BRAKE_SIGNAL_CONTRACT.version,profile,F_regen:r.regenerativeForceN,F_friction:r.frictionForceN,P_battery:r.batteryChargePowerKw*1000,I_battery:r.regenerativeCurrentA,active_limit:r.activeLimitCode,input_status:'VALID',binding_candidates:r.bindingCandidates,calculation:r};
}
