export const DISPLAY_DEFAULTS=Object.freeze({movingSpeedKmh:30,idleRpm:800,movingRpm:1500,crankingRpm:220});
export function clusterState(i,o,phase=0,stopIndex=0,completed=false,display=DISPLAY_DEFAULTS){
 const stops=Math.min(i.numberOfStops,3),active=stops>0,off=active&&o.stopPermission&&phase===2,starter=active&&o.stopPermission&&phase===3,moving=active&&(phase===0||phase===4),engine=!off&&!starter;
 const finished=Math.min(stopIndex,i.numberOfStops),accessoryStops=finished+(active&&phase>=2?1:0),restartStops=finished+(active&&phase>=3?1:0);
 const energy=o.stopPermission?(completed?o.totalElectricalEnergyJ:i.accessoryLoadW*i.stopDurationS*accessoryStops+i.startEnergyJPerRestart*restartStops):0;
 const soc=Math.max(0,Math.min(100,i.initialSocPct-100*energy/(i.batteryNominalVoltageV*i.batteryCapacityAh*3600)));
 return {phase,completed,off,starter,moving,engine,speedKmh:moving?display.movingSpeedKmh:0,rpm:off?0:starter?display.crankingRpm:moving?display.movingRpm:display.idleRpm,socPct:soc,nominalV:i.batteryNominalVoltageV,voltageV:starter?o.predictedCrankVoltageV:off?o.engineOffTerminalVoltageV:i.batteryNominalVoltageV,voltageKind:starter?'Scenario crank estimate':off?'Scenario engine-off estimate':'Nominal voltage',projectedFuelL:o.fuelInventory.projectedRemainingL,projectedFuelPct:o.fuelInventory.projectedLevelPct,lowBattery:i.initialSocPct<i.minimumSocPct||o.predictedCrankVoltageV<i.minimumCrankVoltageV,fuelBudgetExceeded:o.fuelInventory.budgetDeficitL>1e-9};
}
// Ready belongs to the display only. Keep the calculated inventory and charge.
export function readyState(readings) {
  return {...readings, ready:true, state:'Ready', speedKmh:0, rpm:0,
    off:true, engine:false, starter:false, moving:false};
}

export function playbackTimer() {
  let timer = null;
  function pause() {
    clearInterval(timer);
    timer = null;
  }
  function start(tick, delay) {
    pause();
    const id = setInterval(() => {
      if (timer === id) tick();
    }, delay);
    timer = id;
  }
  return {start, pause, get running() { return timer !== null; }};
}

const angle = (value, max) => 135 + Math.min(value / max, 1) * 270;
const NS='http://www.w3.org/2000/svg';
export function createCluster(host,photo,adapter=null){const trace=host.id==='ev-cluster';const make=(tag,attrs={},text,parent)=>{const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;(parent||svg).append(e);return e;};const svg=document.createElementNS(NS,'svg');svg.classList.add('micro-cluster-svg');svg.setAttribute('viewBox','0 0 1200 620');svg.setAttribute('role','img');svg.setAttribute('aria-label','Genesis GV70 reference cluster with simulated stop-start indicators; speed and RPM are display-only cues');if(adapter)host.append(svg);else host.replaceChildren(svg);make('image',{href:photo,x:0,y:-190,width:1200,height:900,preserveAspectRatio:'none'});make('rect',{x:35,y:0,width:1130,height:575,rx:45,fill:'#050b12',opacity:'1'});make('path',{d:'M80 95Q600 -45 1120 95M85 530Q600 615 1120 530',fill:'none',stroke:'#70808e','stroke-width':4,opacity:.65});
make('text',{x:600,y:55,'text-anchor':'middle',fill:'#e6d4ad','font-size':21,'letter-spacing':4},'GENESIS · GV70 VISUAL REFERENCE');make('text',{x:600,y:84,'text-anchor':'middle',fill:'#b7c9d9','font-size':15},'TEACHING OVERLAY · 12 V SOURCE MODEL');
function dial(cx,cy,r,max,unit,label){make('circle',{cx,cy,r:r+8,fill:'#09131f',stroke:'#547383','stroke-width':6});make('circle',{cx,cy,r:r+2,fill:'none',stroke:'#b8deed','stroke-width':2,opacity:.8});for(let j=0;j<=24;j++){const a=(angle(j,24))*Math.PI/180,big=j%3===0;make('line',{x1:cx+Math.cos(a)*(r-6),y1:cy+Math.sin(a)*(r-6),x2:cx+Math.cos(a)*(r-(big?22:14)),y2:cy+Math.sin(a)*(r-(big?22:14)),stroke:big?'#e9f4fc':'#658798','stroke-width':big?3:1.5});if(big){const n=Math.round(j/24*max);make('text',{x:cx+Math.cos(a)*(r-43),y:cy+Math.sin(a)*(r-43)+7,'text-anchor':'middle',fill:'#e3edf4','font-size':21},unit==='rpm'?String(n/1000):String(n));}}
make('text',{x:cx,y:cy+68,'text-anchor':'middle',fill:'#a6c5d6','font-size':19},unit==='rpm'?'×1000 rpm':unit);make('text',{x:cx,y:cy+145,'text-anchor':'middle',fill:'#9eb1bf','font-size':13},label);const needle=make('g',{'class':'micro-cluster-needle'});if(!adapter)needle.setAttribute('transform',`rotate(${angle(0,max)} ${cx} ${cy})`);make('path',{d:`M${cx-18} ${cy+4}L${cx+r-30} ${cy}L${cx-18} ${cy-4}Z`,fill:'#e4b476'},undefined,needle);make('circle',{cx,cy,r:12,fill:'#b8c7cf',stroke:'#f8e7c9','stroke-width':3});const value=make('text',{x:cx,y:cy+42,'text-anchor':'middle',fill:'#fff','font-size':32,'font-weight':600},'0');return{needle,value,cx,cy,max};}
const speed=dial(270,278,175,adapter?8000:240,adapter?'rpm':'km/h',adapter?'ENGINE SPEED':trace?'DRIVER SPEED':'DISPLAY-ONLY SPEED'),tach=dial(930,278,175,adapter?.powerMax??8000,adapter?'kW':'rpm',adapter?'GENERATED ELECTRICAL POWER':'DISPLAY-ONLY ENGINE ACTIVITY');const phase=make('text',{x:600,y:176,'text-anchor':'middle',fill:'#e8eef4','font-size':21,'font-weight':600},'READY');const engine=make('text',{x:600,y:213,'text-anchor':'middle',fill:'#e8eef4','font-size':18},adapter?'ENGINE ON':'ENGINE OFF');make('text',{x:600,y:257,'text-anchor':'middle',fill:'#b8d0df','font-size':16},'BATTERY SOC');const soc=make('text',{x:600,y:296,'text-anchor':'middle',fill:'#eff8ff','font-size':36},'—');const volts=make('text',{x:600,y:327,'text-anchor':'middle',fill:'#b8d0df','font-size':17},'12 V nominal');make('rect',{x:505,y:347,width:190,height:11,rx:4,fill:'#243d50'});const socbar=make('rect',{x:505,y:347,width:0,height:11,rx:4,fill:'#7dbdb1'});make('text',{x:600,y:393,'text-anchor':'middle',fill:'#b8d0df','font-size':15},trace?'FUEL REMAINING':'PROJECTED ROUTE FUEL');const fuel=make('text',{x:600,y:425,'text-anchor':'middle',fill:'#e8eef4','font-size':26},'— L');make('rect',{x:502,y:442,width:196,height:9,rx:4,fill:'#243d50'});const fuelbar=make('rect',{x:502,y:442,width:0,height:9,rx:4,fill:'#d0b377'});make('text',{x:600,y:518,'text-anchor':'middle',fill:'#b8c8d4','font-size':17},'Stop permission, SOC and fuel follow the calculation');make('text',{x:600,y:547,'text-anchor':'middle',fill:'#9caebb','font-size':15},trace?'Speed follows the driver input. RPM is illustrative.':'Speed / RPM are configured visual cues, not vehicle dynamics');
const indicatorNodes={};for(const[key,label,x]of [['ac','AC',370],['lights','LIGHTS',475],['accessories','ACC',580],['starter','STARTER',685],['engine','ENGINE',810]]){indicatorNodes[key]=make('text',{x,y:484,'text-anchor':'middle',fill:'#6f8492','font-size':15,'font-weight':600},label);}
if(adapter){
 for(const node of Object.values(indicatorNodes))node.setAttribute('visibility','hidden');
 for(const node of [...svg.children])if(node.tagName==='rect'&&[347,442].includes(Number(node.getAttribute('y'))))node.setAttribute('visibility','hidden');
 for(const node of [...svg.children])if(node.tagName==='text'&&Number(node.getAttribute('x'))===600)node.setAttribute('visibility','hidden');
 for(const node of [socbar,fuelbar])node.setAttribute('visibility','hidden');
 const title=make('text',{x:600,y:55,'text-anchor':'middle',fill:'#e6d4ad','font-size':21},'GENESIS · GV70 VISUAL REFERENCE');
 const path=make('path',{d:'M475 132H725',stroke:'#79c5ba','stroke-width':3,fill:'none'});
 const dot=make('circle',{cx:475,cy:132,r:5,fill:'#e4b476'});
 const rating=make('line',{stroke:'#e4b476','stroke-width':5});
 const lines=[110,167,215,260,305,350,395,440,522,553].map(y=>make('text',{x:600,y,'text-anchor':'middle',fill:'#d7ebf4','font-size':y===167?24:16},''));
 svg.setAttribute('aria-label','Genesis-reference engine generator cluster; rpm and generated kW');
 return {update(s){
  for(const[d,v]of [[speed,s.rpm],[tach,s.power]]){d.needle.setAttribute('transform',`rotate(${135+Math.max(0,Math.min(v/d.max,1))*270} ${d.cx} ${d.cy})`);d.value.textContent=Number(v.toFixed(1));}
  dot.setAttribute('cx',475+(s.motion?s.time%2:0)/2*250);dot.setAttribute('visibility',s.power>0?'visible':'hidden');
 const a=(135+Math.min(s.rating/tach.max,1)*270)*Math.PI/180;for(const[k,v]of Object.entries({x1:tach.cx+Math.cos(a)*168,y1:tach.cy+Math.sin(a)*168,x2:tach.cx+Math.cos(a)*152,y2:tach.cy+Math.sin(a)*152}))rating.setAttribute(k,v);
 const text=adapter.lines(s);lines.forEach((n,j)=>n.textContent=text[j]??'');svg.dataset.rpm=s.rpm;svg.dataset.power=s.power;
 },setIndicators(){},clear(){lines.forEach(n=>n.textContent='—');}};
}
return{setIndicators(states){for(const[key,state]of Object.entries(states))if(indicatorNodes[key]){indicatorNodes[key].setAttribute('fill',state==='on'?'#a2d8be':state==='warning'?'#edc382':'#6f8492');indicatorNodes[key].textContent={ac:'AC',lights:'LIGHTS',accessories:'ACC',starter:'STARTER',engine:'ENGINE'}[key]+(state==='unknown'?' ?':'');}},clear(){svg.setAttribute('aria-label','Cluster unavailable. Check inputs.');svg.dataset.valid='false';svg.removeAttribute('data-engine');svg.removeAttribute('data-starter');for(const d of [speed,tach])d.needle.setAttribute('transform',`rotate(135 ${d.cx} ${d.cy})`);speed.value.textContent=tach.value.textContent=soc.textContent=fuel.textContent='—';phase.textContent='INPUT NEEDS ATTENTION';engine.textContent='STATE UNAVAILABLE';socbar.setAttribute('width',0);fuelbar.setAttribute('width',0);},update(s){
svg.dataset.ready=String(!!s.ready);
const description=trace?'Speed follows driver input. Only RPM is illustrative.':'Speed and RPM are illustrative.';
svg.setAttribute('aria-label',`Genesis GV70 · ${s.state || 'Equal stops'} · ${Math.round(s.speedKmh)} km/h · ${Math.round(s.rpm)} rpm · Engine ${s.off?'OFF':s.starter?'STARTING':'ON'} · Starter ${s.starter?'active':'inactive'}. ${description}`);
svg.dataset.valid='true';svg.dataset.engine=s.off?'off':s.starter?'starting':'on';svg.dataset.starter=String(s.starter);svg.dataset.speed=String(s.speedKmh);svg.dataset.rpm=String(s.rpm);svg.dataset.soc=String(s.socPct);for(const[d,v]of[[speed,s.speedKmh],[tach,s.rpm]]){d.needle.setAttribute('transform',`rotate(${angle(v,d.max)} ${d.cx} ${d.cy})`);d.value.textContent=Math.round(v);}phase.textContent=s.state?s.state.toUpperCase():s.completed?'SCENARIO COMPLETE':['APPROACHING STOP','STOPPED · CHECKING',s.off?'AUTO STOP': 'IDLE · STOP INHIBITED',s.starter?'STARTER ACTIVE':'ENGINE REMAINS ON','MOVING AWAY'][s.phase];engine.textContent=s.off?'ENGINE OFF':s.starter?'ENGINE STARTING':'ENGINE ON';engine.setAttribute('fill',s.off?'#d5c293':s.starter?'#edc382':'#a2d8be');soc.textContent=s.socPct.toFixed(2)+'%';volts.textContent=s.voltageV.toFixed(2)+' V';socbar.setAttribute('width',190*s.socPct/100);fuel.textContent=s.projectedFuelL.toFixed(3)+' L';fuelbar.setAttribute('width',196*Math.min(100,Math.max(0,s.projectedFuelPct))/100);}};
}
