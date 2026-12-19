import test from 'node:test';import assert from 'node:assert/strict';
import {calculateBrakeAllocation as calc,WILSON_BRAKE_INPUTS as I,WILSON_BRAKE_CALIBRATION as C,BRAKE_PROFILES as P} from '../../static/js/brakelab/model.mjs';
import {BrakeSimulation} from '../../static/js/brakelab/controller.mjs';
import {allocateBrakeSignals,BRAKE_SIGNAL_CONTRACT as contract} from '../../static/js/brakelab/interface.mjs';
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<=t,`${a} vs ${b}`),run=(patch={},cal={})=>calc({...I,...patch},{...C,...cal},P.WILSON);
test('Wilson cases preserve separate guide power convention and candidate values',()=>{
 const cases=[[{},2520],[{brakeDemand:.8},4347.826086956521],[{vehicleSpeedKph:5},801.2903225806452],[{batterySocPct:92},869.5652173913041],[{batteryTempC:5},1449.2753623188403],[{regenEnabled:false},0],[{vehicleSpeedKph:5,batterySocPct:92,batteryTempC:5,motorRegenTorqueLimitNm:120,motorRegenPowerLimitKw:40,chargeCurrentLimitA:100,chargePowerLimitKw:40},386.4734299516907]];
 for(const [patch,expected] of cases){const r=run(patch);near(r.regenerativeForceN,expected);near(r.forceBalanceResidualN,0);assert.ok(r.frictionForceN>=0);assert.ok(r.regenerativeCurrentA<=({...I,...patch}).chargeCurrentLimitA+1e-9);}
 const high=run({brakeDemand:.8});near(high.mechanicalRegenPowerKw,72.46376811594203);near(high.batteryChargePowerKw,60);near(high.regenerativeCurrentA,150);assert.deepEqual(high.bindingCandidates,['MOTOR_POWER','BATTERY_ACCEPTANCE']);
 near(run({vehicleSpeedKph:5}).batteryForceLimitN,8695.652173913044);near(calc({...I,brakeDemand:.8},C).regenerativeForceN,3600);
 assert.deepEqual(run({brakeDemand:0}).bindingCandidates,['NO_BRAKING']);assert.deepEqual(run({regenEnabled:false}).bindingCandidates,['REGEN_DISABLED']);
});
test('study sweeps close force balance, retain current/power limits and derive efficiency once',()=>{
 for(const key of ['brakeDemand','vehicleMassKg','vehicleSpeedKph','batterySocPct','batteryTempC','motorRegenTorqueLimitNm','motorRegenPowerLimitKw','chargeCurrentLimitA','chargePowerLimitKw','batteryVoltageV']){
  const values={brakeDemand:[0,.1,.35,.8,1],vehicleMassKg:[800,1800,3500],vehicleSpeedKph:[0,3,5,15,60,120],batterySocPct:[0,80,92,95,100],batteryTempC:[-1,0,5,15,40,50,51],motorRegenTorqueLimitNm:[0,120,180,500],motorRegenPowerLimitKw:[0,40,60,200],chargeCurrentLimitA:[0,100,150,300],chargePowerLimitKw:[0,40,60,150],batteryVoltageV:[300,400,500]}[key];
  for(const value of values){const i={...I,[key]:value},r=run({[key]:value});near(r.requestedForceN-r.regenerativeForceN-r.frictionForceN,0);assert.ok(r.regenerativeForceN>=0&&r.frictionForceN>=0);assert.ok(r.batteryChargePowerKw<=r.allowedBatteryPowerKw+1e-9);assert.ok(r.regenerativeCurrentA<=i.chargeCurrentLimitA+1e-8);}
 }
 const r=run({}, {drivetrainEfficiency:.8,motorInverterEfficiency:.75,regenEfficiency:.1});near(r.calibration.regenEfficiency,.6);
});
test('mock motor/battery/vehicle exchange validates the documented in-process boundary',()=>{
 const signals=Object.fromEntries(Object.entries(contract.inputs).map(([name,[key]])=>[name,I[key]]));
 const motor={torque:180,electricalKw:60},battery={volts:400,currentA:150,powerKw:60};
 const pair={...signals,brake_demand:.8,motor_regen_torque_max:motor.torque,motor_regen_power_max:motor.electricalKw,battery_voltage:battery.volts,battery_charge_current_max:battery.currentA,battery_charge_power_max:battery.powerKw};
 const vehicle=allocateBrakeSignals(pair);near(vehicle.F_regen+vehicle.F_friction,5760);near(vehicle.P_battery,60000);assert.equal(vehicle.input_status,'VALID');
 for(const patch of [{vehicle_mass:0},{battery_voltage:0},{motor_regen_power_max:-1},{battery_charge_power_max:'60'},{regen_enable:1}])assert.throws(()=>allocateBrakeSignals({...pair,...patch}));
 const missing={...pair};delete missing.vehicle_speed;assert.throws(()=>allocateBrakeSignals(missing),/Missing signal/);
 const sim=new BrakeSimulation();sim.calculate(I,C,P.WILSON);sim.fail(new Error('bad mock input'));assert.throws(()=>sim.payload(),/Cannot export/);
});
