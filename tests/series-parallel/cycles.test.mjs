import test from 'node:test';
import assert from 'node:assert/strict';
import {cycles,cycleSpeed} from '../../static/js/series-parallel/cycles.mjs';
import {runScenario,validateConfig} from '../../static/js/series-parallel/engine.mjs';

// MATLAB R2024b summary values supplied with the schedules.
for (const [scenarioCode,end,expected] of [
  [5,1369,[11.990239,11.999141,2.532687,8.277481,350.5,738,0.585117,46.932716,0.388225,0.285880,0.935451,0,0.049592]],
  [6,765,[16.506550,16.523019,0.976586,5.193329,6.3,115,0.972852,70.135095,0.112733,0.188872,0.098904,0,0.001126]]
]) {
  const {name,samples}=cycles[scenarioCode];
  test(name+' samples, boundaries and linear mph conversion',()=>{
    assert.equal(samples.length,end+1);
    for (const t of [-1,0,end,end+1]) assert.equal(cycleSpeed(scenarioCode,t),0);
    for(let i=0;i<end;i++){
      const halfway=(samples[i]+samples[i+1])/20*1.609344;
      assert.ok(Math.abs(cycleSpeed(scenarioCode,i+.5)-halfway)<1e-10);
    }
  });
  test(name+' complete run and per-frame inventory',()=>{
    const r=runScenario({scenarioCode}), s=r.summary;
    assert.equal(r.frames.length,end*10+1);
    assert.equal(r.frames[0].withdrawnEnergyKWh,0);
    assert.equal(r.cycle.reference,true);
    assert.deepEqual([s.referenceDistanceKm,s.distanceKm,s.rmsSpeedErrorKmh,s.maxSpeedErrorKmh,
      s.maxErrorTimeS,s.transitionCount,s.fuelUsedLitres,s.finalSoc*100,s.brakingRecoveryKWh,
      s.engineChargingKWh,s.withdrawnEnergyKWh,s.rejectedEnergyKWh,s.unmetBrakingKWh]
      .map(v=>Number(v.toFixed(6))),expected);
    if(scenarioCode===5){
      assert.equal(r.transitions.filter(t=>t.from==='ELECTRIC_ONLY'&&t.to==='SERIES').length,272);
      assert.equal(r.transitions.filter(t=>t.from==='SERIES'&&t.to==='ELECTRIC_ONLY').length,258);
    }
    for(const [i,f] of r.frames.entries()){
      assert.equal(f.timeSeconds,i*.1);
      assert.ok(![4,5].includes(f.modeCode));
      assert.ok(Object.values(f).every(v=>typeof v!=='number'||Number.isFinite(v)));
      assert.ok(Math.abs((f.socFraction-.6)*2-f.brakingRecoveryKWh-f.engineChargingKWh+f.withdrawnEnergyKWh)<1e-8);
    }
    const heavier=runScenario({scenarioCode,massKg:1800});
    assert.equal(heavier.cycle.reference,false);
    assert.deepEqual(heavier.frames.map(f=>f.targetSpeedKmh),r.frames.map(f=>f.targetSpeedKmh));
    assert.notEqual(heavier.summary.distanceKm,s.distanceKm);
    assert.deepEqual(runScenario({scenarioCode}).summary,s);
  });
  test(name+' rejects altered timing and invalid inputs',()=>{
    for(const change of [{durationS:30},{durationS:end+1},{repeatCycle:1},{stepS:.05},{massKg:NaN}])
      assert.throws(()=>validateConfig({scenarioCode,...change}));
    assert.throws(()=>runScenario({scenarioCode},30));
    assert.throws(()=>runScenario({scenarioCode},end,.2));
    assert.throws(()=>validateConfig({scenarioCode:7}));
  });
}
