/** Study-level decisions. Native vectors and flags are never rewritten. */
import {named,contract} from './engine.mjs';
export const STUDY_TOLERANCES=Object.freeze({timeS:1e-9,distanceKm:1e-8,powerKw:1e-6,energyKwh:1e-6,massKg:1e-6,fuelL:1e-9});
const T=STUDY_TOLERANCES,priceKeys=['electricity_ghs_per_kwh','delivered_hydrogen_ghs_per_kg','diesel_ghs_per_litre'];
function inspect(result){
 const rows=result?.samples||[],issues=[];let peakMotor=0,peakDc=0,peakDiesel=0,unmetDc=0,unmetDiesel=0,electricMass=0,dieselMass=0;
 if(!rows.length)issues.push('No recorded samples.');
 for(let i=0;i<rows.length;i++){
  const sample=rows[i];for(const [key,stream]of Object.entries(contract.streams)){const values=sample.streams?.[key];if(!Array.isArray(values)||values.length!==stream.width||!values.every(Number.isFinite))issues.push('Invalid native vector width or non-finite channel.');}if(!Number.isFinite(sample.time_s)||Math.abs(sample.time_s-i)>T.timeS)issues.push('Invalid or unaligned one-second sample grid.');
  try{
   const c=named(sample),e=named(sample,'electric'),d=named(sample,'diesel'),road=named(sample,'road');
   const values=[c.commanded_distance_km,e.motor_shortfall_kw,e.dc_shortfall_kw,d.diesel_shortfall_kw,e.dc_unmet_energy_kwh,d.diesel_unmet_energy_kwh,road.electric_operating_mass_kg,road.diesel_operating_mass_kg];
   if(!values.every(Number.isFinite))issues.push('Missing or non-finite study signals.');
   peakMotor=Math.max(peakMotor,e.motor_shortfall_kw);peakDc=Math.max(peakDc,e.dc_shortfall_kw);peakDiesel=Math.max(peakDiesel,d.diesel_shortfall_kw);unmetDc=Math.max(unmetDc,e.dc_unmet_energy_kwh);unmetDiesel=Math.max(unmetDiesel,d.diesel_unmet_energy_kwh);electricMass=Math.max(electricMass,road.electric_operating_mass_kg);dieselMass=Math.max(dieselMass,road.diesel_operating_mass_kg);
  }catch{issues.push('Invalid native output vectors.');}
 }
 return {issues:[...new Set(issues)],peakMotor,peakDc,peakDiesel,unmetDc,unmetDiesel,electricMass,dieselMass};
}
export function studyEligibility(result){
 const rows=result.samples;if(!rows?.length)throw new Error('No study samples to assess.');
 const p=result.scenario.parameters,last=rows.at(-1),v=named(last),o=result.study||{mode:'duration'},stats=inspect(result),common=[...stats.issues];
 const cap=o.timeLimitS??result.scenario.duration_s,distance=v.commanded_distance_km;
 const complete=o.mode==='distance'?distance+T.distanceKm>=o.targetDistanceKm&&last.time_s<=cap+T.timeS:last.time_s+T.timeS>=result.scenario.duration_s&&last.time_s<=cap+T.timeS;
 if(!complete)common.push(o.mode==='distance'?`Timeout: target ${o.targetDistanceKm} km not completed within ${cap} s.`:'Requested duration was not completed.');
 if(!(distance>T.distanceKm))common.push('Zero recorded distance.');
 const fcev=[...common],diesel=[...common],bev=[...common],gross=p.gross_mass_screen_kg;
 if(v.hydrogen_used_kg>p.initial_usable_hydrogen_kg+T.fuelL)fcev.push('Hydrogen consumption exceeds the initial usable inventory.');
 if(stats.peakMotor>T.powerKw)fcev.push('Motor power shortfall occurred during the run.');
 if(stats.peakDc>T.powerKw||stats.unmetDc>T.energyKwh)fcev.push('Fuel-cell/battery DC demand was not fully supported.');
 if(stats.electricMass>gross+T.massKg)fcev.push('Converted-vehicle gross mass exceeds the entered limit.');
 if(stats.peakDiesel>T.powerKw||stats.unmetDiesel>T.energyKwh)diesel.push('Diesel demand was not fully supported.');
 if(stats.dieselMass>gross+T.massKg)diesel.push('Diesel gross mass exceeds the entered limit.');
 const deficit=Math.max(0,v.diesel_used_l-(o.dieselTankL??70));if(deficit>T.fuelL)diesel.push(`Insufficient diesel: ${deficit.toFixed(6)} L inventory deficit.`);
 const pair=result.study?.batteryOnly;let bv=null,bevStats=null;
 if(!pair)bev.push('Paired battery-only experiment was not requested.');
 else{
  bevStats=inspect(pair);bev.push(...bevStats.issues);bv=named(pair.samples.at(-1));
  if(pair.samples.length!==rows.length||pair.samples.some((r,i)=>Math.abs(r.time_s-rows[i]?.time_s)>T.timeS||Math.abs(named(r).commanded_distance_km-named(rows[i]).commanded_distance_km)>T.distanceKm))bev.push('Battery-only sample grid or requested route does not match.');
  const a=result.scenario.parameters,b=pair.scenario.parameters;
  if(Object.keys(a).some(k=>k!=='fuel_cell_enable_1_or_0'&&JSON.stringify(a[k])!==JSON.stringify(b[k]))||b.fuel_cell_enable_1_or_0!==0)bev.push('Battery-only route/load/vehicle settings do not match the FCEV control.');
  if(bevStats.peakMotor>T.powerKw)bev.push('Battery-only motor power shortfall occurred.');
  if(bevStats.peakDc>T.powerKw||bevStats.unmetDc>T.energyKwh)bev.push('Battery-only DC demand was not fully supported.');
  if(bevStats.electricMass>gross+T.massKg)bev.push('Battery-only gross mass exceeds the entered limit.');
 }
 const prices=priceKeys.every(k=>Number.isFinite(p[k])&&p[k]>0),nativeReasons=[];
 if(v.comparison_feasible!==1)nativeReasons.push('Native comparison-feasibility flag is not valid.');
 if(v.cost_valid!==1)nativeReasons.push('Native cost-comparison flag is not valid.');
 if(!prices)nativeReasons.push('Energy prices are unavailable or non-positive.');
 const reasons=[...new Set([...fcev,...diesel,...nativeReasons])],eligible=reasons.length===0;
 const gridKwh=Math.max(0,v.grid_recharge_kwh),h2=v.hydrogen_used_kg;
 const breakEven=eligible&&h2>T.fuelL?(v.diesel_refill_ghs-gridKwh*p.electricity_ghs_per_kwh)/h2:null;
 const status=(list)=>({eligible:list.length===0,reasons:[...new Set(list)]});
 const energyEligible=fcev.length===0&&diesel.length===0&&v.comparison_feasible===1;
 return {version:'journey-eligibility-v1',tolerances:T,basis:o.mode==='distance'?'completed requested journey':'completed fixed-duration interval',complete,recordedDistanceKm:distance,recordedThroughS:last.time_s,timeLimitS:cap,eligible,reasons,energyEligible,fcev:status(fcev),diesel:status(diesel),batteryOnly:status(bev),stats,bevStats,dieselDeficitL:deficit,rawNativeFlags:{comparisonFeasible:v.comparison_feasible,costValid:v.cost_valid},segmentOnly:!eligible,costSavingGhs:eligible?v.cost_saving_ghs:null,energySavingPct:energyEligible?v.energy_saving_pct:null,breakEvenHydrogenGhsPerKg:breakEven,breakEvenReason:!eligible?'Journey pair is ineligible.':h2<=T.fuelL?'No hydrogen was consumed.':breakEven<0?'Even free hydrogen cannot offset this journey’s grid-refill cost.':'Maximum delivered hydrogen price for cost parity.',pricesAvailable:prices};
}
export function studyComparison(result,currency='GHS'){
 const decision=studyEligibility(result),v=named(result.samples.at(-1)),p=result.scenario.parameters,pair=result.study?.batteryOnly,b=pair?named(pair.samples.at(-1)):null;
 const fx=currency==='USD'?result.study?.appliedUsdGhs:1,convert=x=>Number.isFinite(x)&&Number.isFinite(fx)&&fx>0?x/fx:null;
 const entry=(name,n,status)=>{const km=n?.commanded_distance_km??null,cost=n?(name==='Diesel'?n.diesel_refill_ghs:Math.max(0,n.grid_recharge_kwh)*p.electricity_ghs_per_kwh+n.hydrogen_used_kg*p.delivered_hydrogen_ghs_per_kg):null;return {name,...status,recordedKm:km,gridRefillKwh:name==='Diesel'?0:n?Math.max(0,n.grid_recharge_kwh):null,fuel:name==='Diesel'?n?.diesel_used_l:n?.hydrogen_used_kg,fuelUnit:name==='Diesel'?'L':'kg H2',observedSegmentCost:convert(cost),journeyCost:status.eligible&&decision.pricesAvailable?convert(cost):null,costPerKm:status.eligible&&decision.pricesAvailable&&km>T.distanceKm?convert(cost/km):null};};
 return {decision,currency,rows:[entry('FCEV',v,decision.fcev),entry('Battery only',b,decision.batteryOnly),entry('Diesel',v,decision.diesel)],breakEvenHydrogenPrice:convert(decision.breakEvenHydrogenGhsPerKg)};
}
export function studyReport(result,currency='GHS'){
 const r=studyComparison(result,currency),d=r.decision,book=result.study?.priceBook||{},sources=Object.entries(book).map(([key,q])=>`${key}: ${q.source||'source unavailable'}; effective ${q.effectiveDate||'unavailable'}; retrieved ${q.retrievedAt||'unavailable'}; status ${q.status||'unavailable'}.`).join('\n'),show=x=>x===null?'N/A':Number(x).toFixed(6);
 return `# FCEV journey study\nRun: ${result.runId}\nBasis: ${d.basis}\nRecorded: ${d.recordedDistanceKm} km / ${d.recordedThroughS} s\nEligible FCEV/diesel comparison: ${d.eligible?'Yes':'No'}\nReasons: ${d.reasons.join(' ')}\nNative flags (unchanged): ${JSON.stringify(d.rawNativeFlags)}\n\n| System | Status | Recorded km | Grid refill kWh | Fuel | Journey cost ${currency} | ${currency}/km |\n|---|---|---:|---:|---:|---:|---:|\n`+r.rows.map(x=>`| ${x.name} | ${x.eligible?'Supported':'Ineligible: '+x.reasons.join(' ')} | ${show(x.recordedKm)} | ${show(x.gridRefillKwh)} | ${show(x.fuel)} ${x.fuelUnit} | ${show(x.journeyCost)} | ${show(x.costPerKm)} |`).join('\n')+`\n\nSavings: ${show(d.eligible?d.costSavingGhs/(currency==='USD'?result.study.appliedUsdGhs:1):null)} ${currency}\nBreak-even H2: ${show(r.breakEvenHydrogenPrice)} ${currency}/kg. ${d.breakEvenReason}\nIncomplete observations are recorded segments, not extrapolated trip totals. Plug-in charging to a selected SOC is a separate estimate. Native model and physical-vehicle validation remain separate.\n\n## Applied price provenance\nMode: ${result.study?.priceMode||'not recorded'}. Hydrogen is an international benchmark, not a verified Ghana retail quotation.\n${sources}\n`;
}
