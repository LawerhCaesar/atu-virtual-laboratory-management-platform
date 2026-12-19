import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_VEHICLE as V,DEFAULT_SCENARIO as S,simulateSteeringResponse as sim} from '../../static/js/steering-response/model.mjs';
// Independent lateral subsystem: Taylor exponential of the constant affine
// bicycle-system matrix. No RK stages or production response helpers used.
function oracle(duration,events){
 const u=V.speedKmh/3.6,m=V.baseMassKg,cf=V.frontCorneringStiffnessNPerRad,cr=V.rearCorneringStiffnessNPerRad,a=V.cgToFrontM,b=V.cgToRearM,z=V.yawInertiaKgM2;
 const A=[[-(cf+cr)/(m*u),(-a*cf+b*cr)/(m*u*u)-1,0,cf/(m*u)], [(-a*cf+b*cr)/z,-(a*a*cf+b*b*cr)/(z*u),0,a*cf/z],[0,1,0,0],[0,0,0,0]];
 let x=[0,0,0,0],last=0;
 for(const [end,input] of [...events,[duration,0]]){if(end>duration)break;const h=end-last;x[3]=input*Math.PI/180;let term=[...x],out=[...x];for(let k=1;k<=160;k++){term=A.map(row=>row.reduce((s,c,j)=>s+c*term[j],0)*h/k);out=out.map((v,j)=>v+term[j]);if(Math.max(...term.map(Math.abs))<1e-20)break;}x=out;last=end;}
 return x.slice(0,3).map(x=>x*180/Math.PI);
}
test('step outputs are right continuous but states cannot respond before the event',()=>{for(const dt of [.01,.005,.001]){const r=sim(V,{...S,timeStepS:dt});const row=r.samples[Math.round(1/dt)];assert.equal(row.yawRateDegPerS,0);assert.equal(row.sideslipDeg,0);assert.equal(row.roadWheelAngleDeg,1);assert.ok(Math.abs(r.final.headingDeg-41.8682833083)<2e-8);}});
test('on-grid and between-grid step/doublet match a separate affine matrix exponential',()=>{for(const t of [1,1.0037])for(const profile of ['step','doublet'])for(const dt of [.01,.005,.001]){const h=.3337,duration=3;const r=sim(V,{...S,profile,stepTimeS:t,doubletHalfDurationS:h,durationS:duration,timeStepS:dt});const segments=profile==='step'?[[t,0],[duration,1]]:[[t,0],[t+h,1],[t+2*h,-1],[duration,0]];const expected=oracle(duration,segments);for(const [i,k] of ['sideslipDeg','yawRateDegPerS','headingDeg'].entries())assert.ok(Math.abs(r.final[k]-expected[i])<5e-7,`${profile} ${dt} ${k}: ${r.final[k]} vs ${expected[i]}`);}});
test('smooth sine convergence, negative response, and zero response retain event alignment',()=>{const runs=[.01,.005,.001].map(timeStepS=>sim(V,{...S,profile:'sine',stepTimeS:1.0037,timeStepS}));assert.ok(Math.abs(runs[0].final.headingDeg-runs[2].final.headingDeg)<1e-7);const pos=sim(V,{...S,profile:'doublet',stepTimeS:1.0037,doubletHalfDurationS:.3337}),neg=sim(V,{...pos.scenario,steeringAmplitudeDeg:-1});assert.ok(Math.abs(pos.final.headingDeg+neg.final.headingDeg)<1e-10);assert.equal(sim(V,{...S,steeringAmplitudeDeg:0}).final.headingDeg,0);});
