// Proposed four-stroke teaching layer. No Toyota tooth count, voltage or native ECU strategy is assumed.
function shaftSignals(rad,rpm,mode='normal'){
 if(!Number.isFinite(rad)||!Number.isFinite(rpm)||rpm<0)throw Error('Bad shaft sample');
 const angle=((rad*180/Math.PI)%720+720)%720;
 const turning=rpm>0.0001,ckp=mode!=='ckp',cmp=mode!=='cmp';
 const slot=Math.floor(angle/30)%12;
 return {angle,camAngle:angle/2,crankRpm:rpm,camRpm:rpm/2,turning,ckp,cmp,
   crankHigh:+(turning&&ckp&&slot!==11&&angle%30<15),
   camHigh:+(turning&&cmp&&angle>=60&&angle<120),
   phaseAvailable:turning&&ckp&&cmp};
}
// Educational fault injection only. Use a copy of effective inputs AFTER all existing gates.
// No synthetic valid frames are added. Reset the teaching mode between experiments.
// Communication may be healthy at rest. Once cranking starts, drop speed reports for an
// unplugged crank sensor. With lost phase, retain CKP speed. Both faults inhibit firing
// in this explicitly selected, strict-synchronisation example.
function applyShaftFault(input,mode,previous){
 if(!['normal','ckp','cmp'].includes(mode))throw Error('Unknown shaft profile');
 const effective=input.slice();
 if(mode!=='normal')effective[14]=0;
 if(mode==='ckp'&&(previous[1]===2||previous[1]===3||previous[8]>0))effective[9]=1;
 return effective;
}
// Bind exactly once to the real post-step stream. No DOM clock, second engine or actuation.
function createTraceView(columns,shaftSignals,permissionSeconds=10){
 const ix=Object.fromEntries(columns.map((k,i)=>[k,i]));
 if(columns.length!==28||new Set(columns).size!==28||
    ['time_s','rpm_plant','rpm_CAN','CAN_valid','state','authorized','authentication_time_s',
     'starter','run_supply','hard_stop'].some(k=>!(k in ix)))throw Error('Trace schema mismatch');
 if(!Number.isFinite(permissionSeconds)||permissionSeconds<=0)throw Error('Invalid permission period');
 let frames=[];
 function append(row,profile='normal'){
   if(row.length!==columns.length||!Array.from(row).every(Number.isFinite))throw Error('Invalid sample');
   const read=k=>row[ix[k]],t=read('time_s'),rpm=read('rpm_plant'),prev=frames.at(-1);
   if(Math.abs(t-frames.length*.01)>1e-7)throw Error('New run or missing sample');
   const rad=prev?prev.rad+(prev.rpm+rpm)*.5*.01*Math.PI/30:0;
   const left=Math.max(0,permissionSeconds-(t-read('authentication_time_s')));
   const permitted=read('state')===1&&read('authorized')===1&&!read('hard_stop')&&left>1e-9;
   const frame=Object.freeze({time:t,rpm,rad,profile,permitted,left:permitted?left:0,
     state:read('state'),starterCommand:!!read('starter'),runCommand:!!read('run_supply'),
     canRpm:read('CAN_valid')?read('rpm_CAN'):null,
     shaft:Object.freeze(shaftSignals(rad,rpm,profile)),row:Object.freeze(Array.from(row))});
   frames.push(frame);return frame;
 }
 function at(i){if(!Number.isInteger(i)||i<0||i>=frames.length)throw Error('Bad replay index');return frames[i]}
 return {append,at,clear:()=>{frames=[]},get length(){return frames.length}};
}
// Read-only learning panel. The host supplies the complete model row currently on screen.
// All free text stays local. No waveform, transcript, credential or student identifier is read.
function mountLessons(host,columns,lessons,glossary,read) {
 const el=(tag,text='',parent=host)=>{
   const n=document.createElement(tag); n.textContent=text; parent.append(n); return n;
 };
 const index=key=>columns.indexOf(key);
 if(columns.length!==28||glossary.length!==28||lessons.some(L=>L[8].split(' ').some(k=>index(k)<0)))throw Error('Incorrect trace schema');
 const main=el('details'); main.id='learning';
 el('summary','Learning lab',main);
 const sheet=el('div','',main);
 const label=el('label','Select an exercise',sheet);
 const select=el('select','',label);
 select.id='lessonPick';
 const body=el('section','',sheet);
 const work=lessons.map(()=>({prediction:'',conclusion:'',records:[],answer:'',feedback:''}));
 lessons.forEach(([name],i)=>el('option',(i+1)+'. '+name,select).value=i);
 const fmt=v=>!Number.isFinite(v)||v<=-1e5||v>=1e6?'—':String(+v.toFixed(3));
 const act=(name,id,fn,root=body)=>{
   const b=el('button',name,root); b.type='button';b.id=id;b.onclick=fn;return b;
 };
 const help=(s,parent=body)=>{const d=el('details','',parent);el('summary',s,d);return d;};
 const field=(label,key,w,parent)=>{
   const l=el('label',label,parent),t=el('textarea','',l);
   t.rows=2;t.maxLength=1600;t.value=w[key];t.oninput=()=>w[key]=t.value;
 };
 function draw(){
   body.replaceChildren();
   const id=+select.value,w=work[id];
   const [name,question,procedure,hint,quiz,options,answer,why,channels]=lessons[id];
   const keys=channels.split(' ');
   el('h4',question,body);
   field('My prediction','prediction',w,body);
   const ol=el('ol','',body);
   procedure.split('|').forEach(s=>el('li',s,ol));
   el('p',hint,help('Give me a hint'));
   const record=el('div','',body);
   record.className='studyReadings';
   const note=el('p','',body); note.setAttribute('role','status');
   function update(){
     const last=w.records.at(-1);
     record.textContent=last?last.mode+' · '+last.time+' s\n'+last.values.map(([k,v])=>k+' = '+v).join('\n'):'No readings saved yet.';
   }
   update();
   act('Capture readings','lessonCapture',()=>{
     const snap=read();
     if(!snap||!snap.row||snap.row.length!==28){note.textContent='Wait for a complete model sample.';return;}
     if(w.records.length>=50){note.textContent='Save this sheet before clearing the readings.';return;}
     const values=keys.map(k=>[k,fmt(snap.row[index(k)])]);
     for(const [k,v] of Object.entries(snap.extra||{}))values.push([k,String(v)]);
     w.records.push({mode:snap.mode,time:fmt(snap.row[0]),values});
     update();note.textContent='Saved '+w.records.length+' reading sets in this exercise.';
   });
   const d=help('Check my understanding');
   const q=el('label',quiz,d),picker=el('select','',q);
   el('option','Choose an answer',picker).value='';
   options.forEach((s,i)=>el('option',s,picker).value=i);
   picker.value=w.answer;
   const reply=el('p',w.feedback,d);reply.setAttribute('role','status');
   picker.onchange=()=>{w.answer=picker.value;reply.textContent=w.feedback='';};
   act('Check answer','lessonCheck',()=>{
     reply.textContent=w.feedback=picker.value===''?'Choose an answer first.':
       +picker.value===answer?'Correct. '+why:'Review your evidence. '+hint;
   },d);
   const guide=help('Signal guide · 28 channels');
   columns.forEach((k,i)=>{el('strong',k,guide);el('p',glossary[i],guide);});
   field('My diagnosis and retest','conclusion',w,body);
   act('Save worksheet','lessonSave',()=>{
     const parts=[name,question,'Prediction',w.prediction,'Observations',...w.records.map((s,i)=>
       (i+1)+'. '+s.mode+' · '+s.time+' s\n'+s.values.map(([k,v])=>k+' = '+v).join('\n')),
       'Diagnosis and retest',w.conclusion,'Self-check',options[w.answer]||'Unanswered',w.feedback];
     const a=document.createElement('a');
     const url=URL.createObjectURL(new Blob([parts.join('\n\n')],{type:'text/plain;charset=utf-8'}));
     a.href=url;a.download='ATU-exercise-'+(id+1)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
   });
   el('p','Save before leaving the page. A worksheet contains selected readings. Use the run export for the full trace.',body);
 }
 select.onchange=draw;draw();
 return ()=>main.remove();
}

const lessons=[
  [
    "Contact and permission",
    "Which press gives the driver time to speak?",
    "Try a tap below 0.15 s, then a 0.50 s press. Release each time.|Wait ten seconds after the second release. Record the permission bit before and after it clears.|From Locked, hold continuously past 1.50 s. Check the number of requests.",
    "Read the measured time. A release and a contact still held at a sample are different events.",
    "What does releasing a matched 0.50 s press do?",
    [
      "Starts the engine",
      "Opens the voice window",
      "Energises the starter only"
    ],
    1,
    "A valid short release grants permission once. A held, matched contact must still be present at the long threshold for a direct request.",
    "touch_duration_s authorized short_event long_event"
  ],
  [
    "Sound, words and permission",
    "The microphone responds. Why is the starter silent?",
    "Run Test mic first. Allow microphone access and check the live waveform. Stop the test.|After a short press select Listen. Say a different phrase. Repeat and stay silent.|Repeat with a matching result and fresh permission. Record the words, decision and starter response.",
    "Follow the input level, the final words, then the authorisation bit. They answer three different questions.",
    "Which evidence shows the controller accepted a voice request?",
    [
      "A tall waveform",
      "An illuminated microphone",
      "The voice_accepted pulse"
    ],
    2,
    "A level indicates sound. Only a fresh, matching final command within the permitted interval can generate the acceptance pulse. Look for the pulse in the recorded samples.",
    "voice_sequence voice_reject_reason voice_accepted starter"
  ],
  [
    "Two relays, two duties",
    "Why can the starter stop while the engine runs?",
    "Open Relay exercise and switch on K1 alone. Note the B and S readings.|Turn K1 off and K2 on. Observe the run supply and both contact symbols.|Open the supply fuse. Repeat with both coils selected. Return to automatic.",
    "The isolated test connects a test load. It cannot start the engine. Use the three terminal readouts in that panel.",
    "Which relay maintains the run supply?",
    [
      "K2",
      "K1",
      "Both must stay closed"
    ],
    0,
    "K1 supplies the starter command path to S. K2 controls the run branch. An open common feed removes power from both loads.",
    "starter run_supply rpm_plant combustion"
  ],
  [
    "Cable voltage drop",
    "Can a healthy battery still give a weak starter supply?",
    "Select 12.6 V and 0.01 Ω. Record the loaded voltage and try a start.|Change only cable resistance to 0.10 Ω and try again.|Restore 0.01 Ω, then change supply voltage. Compare the three observations.",
    "In this teaching example I = V / (R + 0.06 Ω). Starter voltage = I × 0.06 Ω. Use a closed path for this calculation.",
    "What is the loaded starter voltage for 12.6 V and 0.10 Ω of cable resistance?",
    [
      "12.6 V",
      "10.8 V",
      "About 4.7 V"
    ],
    2,
    "Current = 12.6 / 0.16 = 78.75 A. The starter gets 4.725 V. At 0.01 Ω the demand is 180 A and the starter gets 10.8 V.",
    "starter hard_stop rpm_plant run_supply"
  ],
  [
    "Starter release",
    "Does the first high speed sample switch off the starter?",
    "Use Replay start. Pause and move the time slider through cranking.|Find the first valid reading at or above 600 rpm. Then find starter release.|Subtract the two times. Check K1 and K2 in the circuit at release.",
    "Compare the CAN reading, the validity bit and the qualification counter. Read the exact duration from the trace.",
    "What releases the starter normally?",
    [
      "A single 600 rpm reading",
      "Valid speed sustained for the qualification period",
      "Any nonzero engine speed"
    ],
    1,
    "The default threshold is 600 rpm, qualified for 0.20 s in the controller. Sample boundaries can affect the difference between the first and last timestamps.",
    "rpm_CAN CAN_valid qualification_s starter"
  ],
  [
    "CAN before and during a start",
    "Why does the same fault have two outcomes?",
    "Select no speed messages. Allow the last frame to expire before requesting a start.|Restore valid messages and reset. Select the fault that drops frames during cranking.|Compare the original crank time with the cut-off time. Check both speeds.",
    "An old numeric speed can remain visible. Check its validity and age before trusting it.",
    "When does the protection timer expire after a mid-crank dropout?",
    [
      "Three seconds from original engagement",
      "Three seconds after the fault",
      "It restarts on each missing frame"
    ],
    0,
    "Invalid feedback blocks a new start. During a crank the original deadline is retained. Loss of feedback does not extend starter operation.",
    "CAN_age_s CAN_valid crank_start_s starter"
  ],
  [
    "Monitoring and local control",
    "Can the engine start with the remote monitor offline?",
    "Record a normal direct start with valid speed messages.|Repeat with monitoring off and leave CAN connected.|Restore monitoring. Remove CAN and repeat. Identify the first different signal.",
    "Compare the monitoring bit with the speed-valid bit. A remote display and a local speed sensor play different roles.",
    "Which link carries speed feedback to the controller?",
    [
      "The monitoring link",
      "The microphone",
      "CAN through the transceiver"
    ],
    2,
    "T18 retains the local start with monitoring disconnected. In the reference trace the starter is on from 2.00 to 3.69 s, as in T01.",
    "monitor_connected CAN_valid starter rpm_plant"
  ],
  [
    "Cranking without firing",
    "What separates a no-crank fault from a crank with no combustion?",
    "With normal power, disable ignition. Make a direct start.|Watch speed and combustion until cut-off. Record the time and state.|Restore ignition and reset. Open the starter path instead. Repeat.",
    "A request can be valid even when the engine never becomes self-sustaining.",
    "Which observation distinguishes the loss of ignition?",
    [
      "The screen is lit",
      "Cranking speed with combustion off",
      "The monitor is online"
    ],
    1,
    "A turning starter can drive the crankshaft without combustion. With no qualifying speed the controller times out. An open starter path prevents the initial crank.",
    "combustion rpm_plant starter state"
  ],
  [
    "Belt and pulley speed",
    "Why do accessories turn at different rates?",
    "Start a normal replay. Use Inspect drive and reduce playback speed.|Pause at a steady speed and record the gauge. Compare the direction of the smooth pulley with the crank.|Calculate the alternator speed using the illustrated pitch radii of 142 and 56 units.",
    "For a belt without slip, angular speed × pitch radius is constant in magnitude. The smooth back wraps in reverse.",
    "At 600 crank rpm, what is the illustrative alternator speed?",
    [
      "About 1,521 rpm",
      "600 rpm",
      "About 237 rpm"
    ],
    0,
    "600 × 142 / 56 ≈ 1,521 rpm. The pitch radii illustrate motion in the drawing. They are not measured Toyota dimensions.",
    "rpm_plant rpm_CAN CAN_valid starter"
  ],
  [
    "Diagnose a silent starter",
    "The battery reads 12.6 V. What would you check next?",
    "Use Find the fault. Write down a prediction before selecting a cause.|Read the available voltage and the speed status. Trace the power path.|Check the answer. Leave the exercise and reproduce the fault by changing only one setting. Restore it and confirm recovery.",
    "A healthy open-circuit supply cannot establish voltage at the load. A lost CAN signal can also block a start.",
    "What makes a diagnosis convincing?",
    [
      "Naming the component",
      "Repeating the same start",
      "One changed condition, measurements and a successful retest"
    ],
    2,
    "Use a baseline, a fault run and a restoration run. Cite the first signal that changed and one result that rules out another cause.",
    "hard_stop CAN_valid starter rpm_plant"
  ],
  [
    "Crank and cam feedback",
    "How does the ECU distinguish the two crank revolutions?",
    "Open Trigger wheels and select Angle, or use the paired scope in the original workspace. Replay a recorded start and inspect 720° of crank angle.|Record the crank and cam speeds at the same instant. Count the missing positions and cam pulses on the diagram.|Follow both sensor paths to the ECU and the separate CAN signal back to the ESP32.",
    "The crankshaft turns twice for one camshaft revolution. The scope shows an idealised pattern by angle, not measured sensor voltage.",
    "If the crankshaft turns at 800 rpm, what is camshaft speed?",
    [
      "1,600 rpm",
      "400 rpm",
      "800 rpm"
    ],
    1,
    "The camshaft turns at 400 rpm. The illustrative crank pattern repeats every 360°, while the wide cam reference in the selectable profile distinguishes the two turns of a 720° cycle.",
    "rpm_plant rpm_CAN CAN_valid combustion"
  ],
  [
    "Sensor loss or bus loss",
    "Does loss of a cam pulse always erase the speed reading?",
    "Start with both sensors connected. Record a baseline during cranking.|Reset, disconnect CMP in the shaft exercise and start again. Note CKP, speed validity and combustion.|Reset and repeat with CKP disconnected. Then restore both and try a CAN fault alone. Check the ECU inputs before judging the network.",
    "The strict teaching profile requires both inputs for firing. A disconnected crank sensor suppresses speed reports after engagement. Missing cam phase alone leaves crank speed available.",
    "In this exercise, which fault retains a crank speed signal but loses cycle phase?",
    [
      "CMP disconnected",
      "CKP disconnected",
      "Monitoring disconnected"
    ],
    0,
    "This is the selected teaching policy. A real ECU may use a different fallback. Disconnecting CAN leaves both sensor patterns visible while speed feedback becomes invalid.",
    "rpm_plant rpm_CAN CAN_valid combustion"
  ]
]
;
const glossary=[
  "Model time in seconds",
  "0 locked, 1 authorised, 2 cranking, 3 running, 4 fault",
  "Voice permission active",
  "Controller starter command",
  "Last decoded speed in rpm. Check validity.",
  "Speed feedback usable",
  "Controller transition code",
  "Controller run command",
  "Simulated crankshaft speed in rpm",
  "Short release pulse",
  "Long hold pulse",
  "Failed match pulse",
  "Contact time in seconds",
  "Request pulse before outcome",
  "Accepted voice pulse",
  "0 none, 1 no permission, 2 stale, 3 wrong command",
  "Speed qualification reached",
  "Time above threshold in seconds",
  "Age of last good speed in seconds",
  "Encoded speed field",
  "Accepted CAN frame pulse",
  "Combustion model active",
  "Remote monitor link present",
  "Crank start time in seconds",
  "Permission issue time in seconds",
  "Voice event sequence number",
  "Voice event time in seconds",
  "Stop, reset, power or interlock inhibit"
]
;
export async function mountLearning(){
const followUp=document.getElementById('signal-template');
let signals,views,exercise='normal',dropAt=null;
if(followUp){
 const load=name=>import(window.YanksonAssetURL(name,import.meta.url));
 const {createSignals}=await load('./signals.mjs');
 signals=createSignals();
 views=await load('./signal-views.mjs');
}
const get=id=>document.getElementById(id), lab=window.YanksonLab;
const fragment=get('yl-template').content.cloneNode(true);
get('ys-output-pane').prepend(fragment);
get('ys-inputs').prepend(get('yl-tools'));
const root=get('yl'), tools=get('yl-tools');
const q=sel=>root.querySelector(sel)||tools.querySelector(sel),$=id=>q('#'+id);
const paths={
engine:'M2 10v7m0-3h3m0-5h4l2-3h6l2 3v2h3v8h-3v-3h-2l-2 3H9l-2-3H5zm5-6h6m-3 0v3',
mic:'M9 5a3 3 0 116 0v7a3 3 0 01-6 0zM5 10v2a7 7 0 0014 0v-2M12 19v3m-4 0h8',
tune:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8M7 6a2 2 0 104 0 2 2 0 10-4 0M13 12a2 2 0 104 0 2 2 0 10-4 0m-4 6a2 2 0 104 0 2 2 0 10-4 0',
circuit:'M3 3h6v6H3zM15 15h6v6h-6zM9 6h6q3 0 3 3v6M6 9v6q0 3 3 3h6',
wave:'M1 12h5l3-8 5 16 3-8h6',bolt:'M13 2 4 14h7l-1 8 10-13h-8z',battery:'M2 7h18v13H2zM5 7V4h3v3m6 0V4h3v3M5 13h4m-2-2v4m6-2h4',power:'M12 2v10M6.1 5a9 9 0 1011.8 0',book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',reset:'M3 4v6h6M3 10a9 9 0 119 11 9 9 0 01-8-5',
chev:'M6 9l6 6 6-6',right:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19 19 5',
info:'M2 12a10 10 0 1120 0 10 10 0 11-20 0M12 11v6m0-10v.3',
search:'M3 10a7 7 0 1114 0 7 7 0 11-14 0m12 5 6 6',
finger:'M4.2 5a10.8 10.8 0 0115.6 0M2.2 12a9.8 9.8 0 0119.6 0v2M2.4 15.3l-.3 1.5M5 18q.7-2 0-6a7 7 0 1114 0q0 5 1.1 5.7M7.3 20.5Q8.6 17 8 12a4 4 0 118 0q-.1 5 1.5 8.2M10.2 22q1-5 .8-10a1.15 1.15 0 012.3 0q-.1 6 1.5 9.9M21.8 15.8l.2.5',
log:'M6 4h12v18H4V4zm2-2h6v4H8zM8 10h6m-6 4h6m-6 4h4',replay:'M3 4v6h6M3 10a9 9 0 119 11 9 9 0 01-8-5m6-8 6 4-6 4z',stop:'M5 5h14v14H5z'
};
root.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(el.dataset.icon==='finger'?'1.25':'1.75')+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[el.dataset.icon]+'"/></svg>');
const polar=(r,angle)=>[132+r*Math.cos(angle*Math.PI/180),127+r*Math.sin(angle*Math.PI/180)];
function arc(r,from,to){return 'M'+polar(r,from)+' A'+r+' '+r+' 0 '+(to-from>180?1:0)+' 1 '+polar(r,to)}
function tx(x,y,text,size=16,col='#eef6ff',bold=500,anchor='middle'){return '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+bold+'" fill="'+col+'">'+text+'</text>'}
let gauge='<path d="'+arc(117,138,402)+'" stroke="#405a73" stroke-width="3.2" fill="none"/><path d="'+arc(117,296.4,402)+'" stroke="#5be0bf" stroke-width="3.2" fill="none"/>';
for(let i=0;i<=50;i++){let a=138+i*5.28,z=i%10===0;gauge+='<path d="M'+polar(110,a)+'L'+polar(z?96:104,a)+'" stroke="'+(z?'#d4e4f7':'#637e99')+'" stroke-width="'+(z?2.6:1.5)+'"/>';if(z){let [x,y]=polar(79,a);gauge+=tx(x,y+4,i*20,13,'#cbdded',500)}}
$('dial').innerHTML=gauge+'<path id="needle" d="M122 4 L142 4 L132 24Z" fill="#ffca5e"/><text id="rpm" x="132" y="146" font-size="53" text-anchor="middle" font-weight="600" fill="white">0</text>'+tx(132,171,'RPM',14,'#a9bed2',600)+tx(132,213,'600 rpm for 0.20 s',13,'#99e8d6',500);
const colors={cam:'#e5acff',power:'#ffb84c',input:'#52d8ff',control:'#43e2b4',can:'#bf9aff',idle:'#647b93',fault:'#ff777c',mech:'#dce6f0'};
const tips={
battery:['12 V battery','The simulated supply normally feeds the starter’s B terminal even when the starter relay is open. Voltage at B does not prove that the motor is turning.'],
fuse:['Fuse and cable','This simplified circuit represents a protected supply. A broken fuse opens the path. Raising the cable resistance reduces the voltage available under starter load.'],
finger:['R503 fingerprint module','Practice identity supplies a simulated match. Release after 0.15 s but before the long-press limit to authorise speech. A sustained match requests a direct start.'],
voice:['DFRobot voice module','The diagram shows the role of the voice module. The microphone service supplies final words. Only a fresh match inside the ten-second permission window can request a voice start.'],
esp:['ESP32-WROOM-32','The virtual supervisor checks permission, electrical readiness and fresh speed data. This diagram groups the protective driver with the relay control. No physical device is connected.'],
K1:['K1 · Starter relay','The control signal energises the coil and closes a normally open contact. A closed contact sends the supply to terminal S on the solenoid. The battery feed to B is separate.'],
K2:['K2 · Run relay','The run relay supplies the simulated engine management system during cranking and running. The starter relay can therefore release while the engine continues to run.'],
sol:['Starter solenoid','The S terminal receives the start signal. The solenoid closes its main contact to connect battery terminal B to the motor. The control circuit and motor supply are distinct.'],
starter:['Starter motor','The motor turns the crankshaft while the solenoid contact is closed. A valid running-speed signal releases the starter. A three-second limit protects against excessive cranking in the default model.'],
engine:['Toyota 1NZ model','The engine model returns speed to the ECU. The illustrated engine is a visual concept. Its appearance does not constitute physical validation.'],
ecu:['rusEFI uaEFI 121-pin ECU','The crankshaft position sensor (CKP) supplies a speed and position reference. The camshaft position sensor (CMP) identifies cycle phase. The ECU reports speed on CAN. Select CKP + CMP scope to inspect the two teaching signals. Its monitoring logic is available before the run relay powers the simulated engine services.'],
can:['SN65HVD230 transceiver','The 3.3 V CAN transceiver connects the ESP32 CAN controller to the bus. Missing or stale speed data blocks a new crank. A dropout during cranking leaves the original deadline in effect.'],
monitor:['Remote monitoring','This link lets a student monitor the experiment remotely. Disconnecting it does not remove the local CAN signal or prevent a start.']};
const units={battery:[12,10,181,60,'Battery'],fuse:[275,10,166,60,'Fuse + cable'],finger:[12,91,181,69,'R503 sensor'],voice:[12,184,181,70,'DFRobot voice'],esp:[249,91,193,163,'ESP32'],sol:[780,84,185,78,'Solenoid'],K1:[525,84,192,78,'K1 · Starter relay'],K2:[525,184,192,78,'K2 · Run relay'],starter:[1005,84,183,78,'Starter motor'],engine:[1005,184,183,78,'1NZ engine'],ecu:[730,283,235,70,'uaEFI · 121-pin ECU'],can:[483,283,199,70,'SN65HVD230'],monitor:[12,283,181,70,'IoT monitor']};
let defs='<defs>'+Object.entries(colors).map(([k,c])=>'<marker id="m'+k+'" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path fill="'+c+'" d="M0 0L6 3L0 6Z"/></marker>').join('')+'</defs>';
const links={
feed:'M193 40H275',bus:'M441 40H869V84',s1:'M612 40V84',s2:'M480 40V108 Q494 119 480 132 V175H612V184',match:'M193 124H249',command:'M193 219H249',start:'M442 119H525',run:'M442 219H525',toS:'M717 123H780',bm:'M965 123H1005',shaft:'M1096 162V184',toECU:'M717 225H766V283',ignite:'M888 283V219H1005',rpmLine:'M1045 262V302H965',camLine:'M1146 262V338H965',network:'M730 318H682',data:'M483 318H346V254',iot:'M287 254V318H193'};
let wires=defs+Object.entries(links).map(([k,d])=>'<g id="line'+k+'"><path class="route" d="'+d+'"/><path class="march" d="'+d+'"/></g>').join('');
function relayMark(k,x,y){
return '<g transform="translate('+x+' '+y+')" id="relay'+k+'"><path d="M0 12H8q6-22 12 0q6-22 12 0q6-22 12 0H51" stroke="currentColor" fill="none" stroke-width="2"/><path d="M62 10h11 M118 10h33" stroke="#91a4b8" stroke-width="2.6"/><circle cx="73" cy="10" r="3" fill="#ffb84c"/><circle cx="118" cy="10" r="3" fill="#b2c6db"/><path class="lever" d="M73 10L118 10" stroke="currentColor" stroke-width="3.3" stroke-linecap="round" style="transform-origin:73px 10px"/><text class="relayword" x="78" y="31" font-size="14" font-weight="600" fill="currentColor" text-anchor="middle"></text></g>'}
for(let [k,[x,y,w,h,label]] of Object.entries(units)){
 let relay=['K1','K2','sol'].includes(k);
 wires+='<g tabindex="0" role="button" class="unit" data-key="'+k+'" aria-label="'+label+' details"><title>'+tips[k][0]+'</title><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" class="plate" rx="10" stroke-width="1.7" fill="#122e48"/>'+tx(x+w/2,y+(k==='esp'?34:23),label,k==='esp'?22:17,'#f4f8ff',650);
 if(relay)wires+=relayMark(k,x+19,y+38);
 else{
 if(k==='esp')wires+=tx(x+96,y+57,'WROOM-32',15,'#b3c8dd')+'<path d="M268 162H423" stroke="#49637e"/>'+tx(x+96,y+97,'Start controller',16,'#d9eaf7')+tx(x+96,y+143,'Relay drivers',15,'#b3c8dd');
 wires+='<text class="unitword" x="'+(x+w/2)+'" y="'+(y+(k==='esp'?120:h-14))+'" font-size="16" font-weight="600" text-anchor="middle"></text>'
 }
 wires+='</g>'
}
$('wires').innerHTML=wires+tx(1005,293,'CKP',16,colors.input,700)+tx(1090,329,'CMP',16,colors.cam,700)+tx(885,73,'B',15,colors.power,600)+tx(765,111,'S',15,colors.power,600)+tx(1034,45,'Starting circuit',20,'#adc3d9',600)+tx(1034,65,'Functional view',14,'#9fb6cd');
function wire(k,kind,flow=true){let g=$('line'+k);if(g.dataset.style===kind+flow)return;g.dataset.style=kind+flow;g.firstChild.setAttribute('stroke',colors[kind]);g.firstChild.setAttribute('marker-end','url(#m'+kind+')');g.lastChild.style.display=flow&&kind!=='idle'&&kind!=='fault'?'':'none'}
function unit(k,kind,caption,closed=false){let u=q('[data-key="'+k+'"]');if(u.dataset.state===kind+caption+closed)return;u.dataset.state=kind+caption+closed;let tint=colors[kind];u.querySelector('rect').setAttribute('stroke',tint);let t=u.querySelector('text.unitword')||u.querySelector('text.relayword');t.textContent=caption;t.setAttribute('fill',kind==='idle'?'#c3d4e3':tint);let lever=u.querySelector('.lever');if(lever){u.style.color=kind==='idle'?'#aabed3':tint;lever.style.transform=closed?'rotate(0deg)':'rotate(-23deg)'}}

// Accessory drive. Dimensions are illustrative pitch radii in model units.
function buildDrive(){
 const PI=Math.PI,T=2*PI,C=Math.cos,S=Math.sin,mod=(a,b)=>(a%b+b)%b;
 const art=$('drive'),vx=.8660254,vy=.987117,skew=.08;
 const centers=[[209,983,142,'Crankshaft'],[326,696,-108,'Water pump'],[508,608,56,'Alternator'],[511,1021,117,'A/C pulley']];
 const P=centers.map(([X,Y,r,label],k)=>({k,x:X/vx,y:(Y-X/vx*skew)/vy,r,label}));
 const lines=P.map((p,i)=>{
   const q=P[(i+1)%4],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
   if(d<=Math.abs(p.r-q.r))throw Error('No belt tangent');
   const a=Math.atan2(dy,dx)+Math.asin((p.r-q.r)/d);
   return {a,x:p.x+p.r*S(a),y:p.y-p.r*C(a),length:Math.sqrt(d*d-(p.r-q.r)**2)};
 });
 // The signed pitch radius reverses the wrap on the smooth back of the belt.
 const curve=[];let length=0;
 for(let k=0;k<4;k++){
   let L=lines[k],p=P[(k+1)%4],n=lines[(k+1)%4];
   let sweep=mod((n.a-L.a)*Math.sign(p.r),T)*Math.sign(p.r),arcLen=Math.abs(sweep*p.r);
   curve.push({s:length,len:L.length,pt:u=>[L.x+C(L.a)*u,L.y+S(L.a)*u,L.a]});length+=L.length;
   curve.push({s:length,len:arcLen,pt:u=>{let a=L.a+u/p.r;return [p.x+p.r*S(a),p.y-p.r*C(a),a]}});length+=arcLen;
 }
 const path=[];for(let seg of curve){let n=Math.max(2,Math.ceil(seg.len/3.0));for(let j=0;j<n;j++)path.push([...seg.pt(seg.len*j/n),seg.s+seg.len*j/n])}path.push([...path[0].slice(0,3),length]);
 function sample(t){t=mod(t,length);let seg=curve.find(z=>t<z.s+z.len)||curve[0];return seg.pt(t-seg.s)}
 const screen=(x,y,z)=>[x*vx-.5*z,y*vy+skew*x+.138564*z];
 const canvas=$('pulleys');
 const ctxOpts={antialias:true,alpha:true,depth:true,premultipliedAlpha:true,powerPreference:'low-power',preserveDrawingBuffer:true};
 let gl=canvas.getContext('webgl',ctxOpts);
 const materials=[
 // base tint, gloss, hardness
 [0.096,0.101,0.11,.14,32], // rubber
 [.145,.154,.174,.65,30], // dark metal
 [.42,.45,.48,.84,62], // steel
 [.62,.60,.565,.95,80], // zinc
 [.026,.032,.04,.04,6], // cavity
 [.90,.61,.17,.22,15], // timing paint
 [.82,.83,.79,.37,19], // witness paint
 [.13,.135,.143,.19,30], // belt
 [.25,.27,.29,.62,30] // dark silver
 ];
 function make3D(){
 const vs=`precision highp float;
 attribute vec3 pos, normal, tint;
 attribute vec4 params;
 uniform vec2 pivot,cs;
 varying vec3 vNormal,vCol,vLocal;
 varying vec4 vParam;
 void main(){
  mat2 m=mat2(cs.x,cs.y,-cs.y,cs.x);
  vec3 p=pos; p.xy=m*(p.xy-pivot)+pivot;
  vec3 q=vec3(dot(p,vec3(.8660254,0.,-.5)),dot(p,vec3(.080,.987117,.138564)),dot(p,vec3(.49356,-.16,.854886)));
  gl_Position=vec4(q.x/346.-1.,1.-(q.y-405.)/411.,-q.z/1024.,1.);
  vNormal=vec3(m*normal.xy,normal.z);vCol=tint;vParam=params;vLocal=pos;
 }`;
 const fs=`precision highp float;
 varying vec3 vNormal,vCol,vLocal;
 varying vec4 vParam;
 uniform float travel,loop,blur;
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 void main(){
  vec3 N=normalize(vNormal),V=vec3(.49356,-.16,.854886);
  vec3 L=normalize(vec3(-.44,-.75,.75));
  vec3 R=reflect(-V,N);
  float k=clamp(.53+.51*dot(N,L)+.25*max(0.,N.z),.20,1.14);
  float gloss=vParam.x;
  float soft=pow(max(0.,dot(R,normalize(vec3(-.44,-.56,.72)))),vParam.y*.41);
  float edge=pow(1.-max(0.,dot(N,V)),3.);
  float strip=smoothstep(.79,.94,dot(R,normalize(vec3(.29,-.83,.45))))*.61;
  strip+=smoothstep(.87,.98,dot(R,normalize(vec3(.95,.02,.24))))*.59;
  strip+=smoothstep(.88,.96,dot(R,normalize(vec3(-.85,.33,.46))))*.42;
  vec3 base=vCol;float rough=(hash(floor(vLocal.xy*1.25+vLocal.z))-.5);
  if(vParam.z>-.5){
    float s=mod(vParam.z-travel+loop,loop);
    float w=mod(s,loop/5.);
    float ribs=pow(.5+.5*cos(vLocal.z*0.82),3.);
    float emboss=smoothstep(2.,4.,w)*(1.-smoothstep(20.,22.,w));
    float logo=1.-smoothstep(10.,12.,abs(s-loop*.16));
    float paint=clamp(emboss+logo,0.,1.);
    if(vParam.w<0.){base*=.42+.8*ribs;gloss*=.45;}
    else {
      base*=.97+.045*sin(s*1.47)+.047*rough;
      base+=vec3(.085)*smoothstep(.78,.97,cos(w*.06));
      base=mix(base,vec3(.93,.74,.4),paint*(.98-.68*blur));
      base+=vec3(.09)*(1.-smoothstep(.5,2.,abs(w-28.)));
    }
  }
  vec3 spec=gloss*(vec3(.94,.98,1.)*(.75*soft+strip+.29*edge)+vec3(.21,.18,.14)*pow(max(0.,dot(R,normalize(vec3(.2,.93,.3)))),12.));
  vec3 rgb=base*k+spec+vec3(rough*.035);
  gl_FragColor=vec4(rgb,1.);
 }`;
 function shader(type,src){let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
 let prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 let groups=[],mesh=[];
 function push(a,n,m,s=-1,side=0){let t=materials[m];mesh.push(a[0],a[1],a[2],...n,...t,s,side)}
 function group(p=null,rot=false){if(!mesh.length)return;let buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);groups.push({p,rot,buf,cnt:mesh.length/13});mesh=[]}
 // Surface of revolution with bevelled edges and independent material bands.
 function lathe(p,rings,N=86,start=0,sweep=T,flat=false){
   let x=p.x,y=p.y;
   for(let j=0;j<rings.length-1;j++){
    let [r,z,m]=rings[j],[r1,z1]=rings[j+1],dr=r1-r,dz=z1-z,d=Math.hypot(dr,dz);
    if(d<.0001)continue;
    for(let n=0;n<N;n++){
     let a=start+sweep*n/N,b=start+sweep*(n+1)/N;
     let cosA=C(a),sinA=S(a),cosB=C(b),sinB=S(b);
     let A=[x+r*cosA,y+r*sinA,z],B=[x+r*cosB,y+r*sinB,z],D=[x+r1*cosA,y+r1*sinA,z1],E=[x+r1*cosB,y+r1*sinB,z1];
     let nA=[dz*cosA/d,dz*sinA/d,-dr/d],nB=[dz*cosB/d,dz*sinB/d,-dr/d];
     if(flat)nA=nB=[dz*C((a+b)/2)/d,dz*S((a+b)/2)/d,-dr/d];
     push(A,nA,m);push(B,nB,m);push(D,nA,m);push(B,nB,m);push(E,nB,m);push(D,nA,m);
    }
   }
 }
 function bolts(p,n,rad,r,z,offset=0,mat=3){
  for(let i=0;i<n;i++){
   let a=T*i/n+offset,o={x:p.x+rad*C(a),y:p.y+rad*S(a)};
   lathe(o,[[r*1.33,z-1,1],[r*1.32,z+1,2],[r*1.13,z+3,3],[0,z+3]],24);
   lathe(o,[[r,z+3,2],[r,z+9,3],[r*.81,z+12,mat],[0,z+12]],6,.27+a,T,true);
  }
 }
 for(let p of P){
   let r=Math.abs(p.r)-5,k=p.k;
   // Inner mounting boss, steel running surface, and separate edge lips.
   lathe(p,[[r*.74,-74,1],[r*.76,-52,8],[r*.76,-31,1],[r*.92,-30,2],[r,-27,1],[r,-23,1],[r,21,8],[r-3,24,1],[r-5,3,1],[0,3]]);
   if(k!==1)for(let j=0;j<5;j++){let z=-20+8*j;lathe(p,[[r,z,8],[r+2,z+3,1],[r+2,z+4,8],[r,z+7]])}
   if(k===0){
    lathe(p,[[r+2,21,2],[r+2,25,1],[r,28,1],[r-11,28,8],[r-13,26,0],[r-15,26,0],[r-17,28,1],[r-23,28,8],[r-29,21,1],[r-34,13,1],[r-40,11,1],[42,11,8],[38,21,1],[31,27,2],[30,29,3],[0,29]]);
    lathe(p,[[r-2,29,5],[r-25,29]],12,-1.87,.19);
    lathe(p,[[r-3,29,6],[r-17,29]],8,-1.63,.065);
    for(let j=0;j<5;j++){
     let a=j*T/5+.2;
     lathe(p,[[92,12,1],[86,13,4],[50,13,8],[46,12]],18,a,.78);
     lathe({x:p.x+70*C(a+.38),y:p.y+70*S(a+.38)},[[20,13,8],[18,14,4],[0,14]],25);
    }
    bolts(p,1,0,21,30);
   }else if(k===1){
    lathe(p,[[r+1,20,8],[r+1,24,1],[r-4,27,1],[r-11,27,8],[r-14,22,1],[r-21,16,1],[r-25,15,1],[53,15,8],[48,24,1],[42,28,1],[29,28,8],[27,29,2],[0,29]]);
    bolts(p,3,37,9,28,.9);bolts(p,1,0,13,30);
    lathe(p,[[r-3,28,6],[r-13,28]],10,-.55,.24);
   }else if(k===2){
    lathe(p,[[r+2,21,2],[r+2,25,3],[r-2,29,2],[r-6,29,1],[r-9,24,1],[r-13,18,8],[21,18,2],[20,28,2],[0,28]]);
    bolts(p,1,0,16,29);lathe(p,[[r-2,30,5],[r-9,30]],12,-2.2,.35)
   }else{
    lathe(p,[[r+1,21,2],[r+1,26,8],[r-3,30,1],[r-13,30,8],[r-17,29,1],[r-24,28,4],[0,28]]);
    lathe(p,[[r-3,31,6],[r-15,31]],14,1.77,.19);
    group(p,true);
    // A/C clutch disengaged: the wheel turns around a stationary centre.
    lathe(p,[[r-25,28,1],[r-27,32,8],[r-31,36,1],[r-38,36,8],[r-42,33,8],[37,33,2],[31,38,1],[21,38,8],[0,38]]);
    for(let j=0;j<3;j++)lathe(p,[[69,34,4],[58,34]],18,1.1+j*T/3,1.1);
    bolts(p,3,54,9,34,.59,2);bolts(p,1,0,14,39);
   }
   group(p,k!==3)
 }
 for(let j=0;j<path.length-1;j++){
   const A=path[j],B=path[j+1];
   for(let [r,z,R,Z,side] of [[-4,-20,4,-20,0],[4,-20,4,20,1],[4,20,-4,20,0],[-4,20,-4,-20,-1]]){
    let norm=Math.hypot(Z-z,R-r);
    let v=(b,d,e)=>push([b[0]+S(b[2])*d,b[1]-C(b[2])*d,e],[(Z-z)*S(b[2])/norm,(z-Z)*C(b[2])/norm,(r-R)/norm],7,b[3],side);
    v(A,r,z);v(B,r,z);v(B,R,Z);v(A,r,z);v(B,R,Z);v(A,R,Z);
   }
 }group();
 let un=Object.fromEntries(['pivot','cs','travel','loop','blur'].map(s=>[s,gl.getUniformLocation(prog,s)]));
 let attributes=[['pos',3,0],['normal',3,3],['tint',3,6],['params',4,9]].map(([n,count,off])=>[gl.getAttribLocation(prog,n),count,off*4]);
 gl.uniform1f(un.loop,length);gl.clearColor(0,0,0,0);
 return (turn,rpm)=>{
  gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(un.travel,mod(turn*P[0].r,length));gl.uniform1f(un.blur,Math.min(.95,rpm/1150));
  for(let {p,rot,buf,cnt} of groups){
    let a=rot?mod(turn*P[0].r/p.r,T):0;
    gl.uniform2f(un.pivot,p?.x||0,p?.y||0);gl.uniform2f(un.cs,C(a),S(a));
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let [i,n,offset] of attributes){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,52,offset)}
    gl.drawArrays(gl.TRIANGLES,0,cnt)
  }
 }
 }

 // Device fallback uses the same projected shafts, belt lengths and angles.
 function make2D(){
  const g=canvas.getContext('2d');
  function line(k,clr,w){g.strokeStyle=clr;g.lineWidth=w;g.beginPath();for(let [x,y,a] of path){let [u,v]=screen(x,y,k);g.lineTo(u,v)}g.closePath();g.stroke()}
  function disc(r,fill){g.beginPath();g.arc(0,0,r,0,T);g.fillStyle=fill;g.fill()}
  return(turn,rpm)=>{
   g.setTransform(canvas.width/692,0,0,canvas.height/822,0,-405*canvas.height/822);g.clearRect(0,405,692,822);
   for(let p of P){for(let z=-38;z<21;z+=4){
    g.save();g.translate(...screen(p.x,p.y,z));g.transform(vx,skew,0,vy,0,0);disc(Math.abs(p.r)-3,z%8===-6?'#56555a':'#1b1b1d');g.restore()
   }}
   for(let j=-20;j<=20;j+=2)line(j,j===20?'#606263':j===-20?'#656567':'#202225',j===20?9:8);
   line(20,'#222226',6);
   for(let i=0;i<5;i++){
    let [x,y,a]=sample(turn*142+i*length/5);
    g.strokeStyle='#f9c983';g.lineWidth=6;g.beginPath();g.moveTo(...screen(x,y,20));g.lineTo(...screen(x+C(a)*20,y+S(a)*20,20));g.stroke()
   }
   for(let p of P){
    let r=Math.abs(p.r)-5,a=mod(turn*P[0].r/p.r,T);g.save();g.translate(...screen(p.x,p.y,25));g.transform(vx,skew,0,vy,0,0);
    let grad=g.createLinearGradient(-r,-r,r,r);
    for(let [t,col] of [[0,'#0e1013'],[.3,'#52565b'],[.68,'#18191a'],[1,'#454747']])grad.addColorStop(t,col);
    disc(r,'#858383');disc(r-3,grad);disc(r*.83,'#080b10');disc(r*.75,grad);
    g.save();g.rotate(a);g.beginPath();g.arc(0,0,r-10,-1.5,-1.26);g.lineWidth=12;g.strokeStyle=p.k===0||p.k===2?'#ffc668':'#eae9e1';g.stroke();
    if(p.k===3){g.restore();g.save()}
    let n=p.k===2?0:p.k===0?5:3;
    for(let j=0;j<n;j++){g.rotate(T/n);g.save();g.translate(.51*r,0);disc(r*.14,p.k===0?'#090b0e':'#c6c4bf');if(p.k!==0)disc(r*.09,'#797775');g.restore()}
    disc(27,'#555454');disc(23,'#dad4c8');g.fillStyle='#86827f';g.beginPath();for(let k=0;k<6;k++)g.lineTo(18*C(k*T/6),18*S(k*T/6));g.fill();g.restore();g.restore()
   }
  }
 }
 let render=gl?make3D():make2D(),last=-1;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault()});
 canvas.addEventListener('webglcontextrestored',()=>{render=make3D();last=-1});
 art.dataset.renderer=gl?'3D':'2D';
 function update(turn,rpm){
   if(!Number.isFinite(turn))turn=0;
   if(turn===last)return;
   last=turn;render(turn,rpm);
   art.dataset.crankRad=turn.toFixed(6);
   art.dataset.beltPosition=mod(turn*P[0].r,length).toFixed(5);
   art.dataset.rpm=rpm.toFixed(4);
 }
 return {update,P,lines,curve,length,sample}
}
const drive=buildDrive();
$('inspect').onclick=()=>{const v=$('motor').classList.toggle('inspect');$('inspect').setAttribute('aria-pressed',String(v));$('inspectLabel').textContent=v?'Full engine':'Inspect drive'};

// Angle-domain timing diagram. The pattern is an analytical illustration, not a sampled voltage trace.
function makeScope(svg){
 const green='#53e3bc',blue='#5ad8ff',violet='#cbb1ff',light='#eff8ff',dim='#acc4da';
 const t=(x,y,str,size,color=light,weight=500,id='')=>'<text id="'+id+'" x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" font-weight="'+weight+'">'+str+'</text>';
 const line=(x,y,x2,y2,c,w=1)=>'<path d="M'+x+' '+y+' L'+x2+' '+y2+'" stroke="'+c+'" stroke-width="'+w+'"/>';
 const x=a=>235+1.25*a;
 const pattern=crank=>{
   let d='M235 '+(crank?151:255),low=crank?151:255;
   for(let a=0;a<720;a+=15){
     const s=shaftSignals((a+1)*Math.PI/180,600);
     d+='V'+(low-(crank?s.crankHigh:s.camHigh)*51)+'H'+x(a+15);
   }
   return d;
 };
 const track=(id,y,col)=>'<path id="'+id+'" stroke="'+col+'" fill="none" stroke-width="3.5" stroke-linejoin="round"/><path d="M235 '+y+'H1135" stroke="#59809d" opacity=".3"/>';
 let markup=t(30,35,'Shaft position feedback',25,light,660)+t(405,34,'Four-stroke cycle  /  angle in crank degrees',17,dim)+t(915,34,'',17,green,600,'phaseLabel');
 markup+=line(30,55,1170,55,'#31526f');
 for(let a=0;a<=720;a+=30)markup+=line(x(a),82,x(a),272,a%180?'#17374d':'#3c5a70');
 for(let a=0;a<=720;a+=180)markup+=t(x(a)-12,294,a+'°',16,dim);
 markup+=t(30,106,'CKP  ·  Crankshaft',19,blue,600)+t(30,136,'',17,light,500,'ckSpeed')+t(30,160,'',15,dim,500,'ckState');
 markup+=t(30,209,'CMP  ·  Camshaft',19,violet,600)+t(30,239,'',17,light,500,'cmSpeed')+t(30,263,'',15,dim,500,'cmState');
 markup+=track('ckTrack',151,blue)+track('cmTrack',255,violet);
 markup+='<g id="shaftCursor"><path d="M0 74V274" stroke="#ffca70" stroke-width="2.5"/><path d="M-6 70H6L0 81Z" fill="#ffca70"/><circle id="dotCk" r="5" fill="#ffca70"/><circle id="dotCm" r="5" fill="#ffca70"/></g>';
 markup+=t(30,335,'Illustrative 12−1 wheel  /  one cam pulse per cycle',16,dim)+t(532,335,'',17,light,550,'shaftAngles')+t(908,335,'',17,green,600,'busSpeed');
 svg.innerHTML=markup;
 const ck=pattern(true),cm=pattern(false);
 let was='';
 return frame=>{
   const {r,c}=frame,s=shaftSignals(frame.rad||0,r[8],c.shaft);
   const group=[s.turning,s.ckp,s.cmp].join();
   if(group!==was){
     $('ckTrack').setAttribute('d',s.turning&&s.ckp?ck:'M235 151H1135');
     $('cmTrack').setAttribute('d',s.turning&&s.cmp?cm:'M235 255H1135');
     set('ckState',!s.ckp?'Disconnected':s.turning?'11 pulses / turn':'At rest');
     set('cmState',!s.cmp?'Disconnected':s.turning?'1 pulse / cycle':'At rest');
     set('phaseLabel',!s.ckp?'Crank input lost':!s.cmp?'Cam input lost':s.turning?'Both inputs present':'Waiting for rotation');
     $('phaseLabel').setAttribute('fill',s.ckp&&s.cmp?green:'#ff878a');
     was=group;
   }
   $('shaftCursor').setAttribute('transform','translate('+x(s.angle)+' 0)');
   $('dotCk').setAttribute('cy',151-51*s.crankHigh);
   $('dotCm').setAttribute('cy',255-51*s.camHigh);
   set('ckSpeed',Math.round(s.crankRpm)+' rpm · shaft');
   set('cmSpeed',Math.round(s.camRpm)+' rpm · shaft');
   set('shaftAngles',s.angle.toFixed(1)+'° crank  /  '+s.camAngle.toFixed(1)+'° cam');
   set('busSpeed',r[5]?'CAN  ·  '+r[4]+' rpm':'CAN  ·  speed invalid');
   $('busSpeed').setAttribute('fill',r[5]?green:'#ff878a');
 };
}
const renderScope=makeScope($('scopeSVG'));
function scopeView(on){
 $('scopeSVG').hidden=!on;
 $('scopeSVG').style.display=on?'block':'none';
 $('wires').style.display=on?'none':'block';
 $('scopeButton').setAttribute('aria-pressed',String(on));
 $('scopeButton').textContent=on?'Back to circuit':'CKP + CMP scope';
 $('scopeButton').closest('.legend').classList.toggle('scopeOn',on);
 $('scopeCaption').hidden=!on;
}
$('scopeButton').onclick=()=>scopeView($('scopeSVG').style.display==='none');
$('openScope').onclick=()=>{tab('circuit');scopeView(true)};
scopeView(false);
function diagram(x){
 let {c,r,pressed:p,kind}=x,on=!!r[3]&&c.k1&&c.fuse,run=!!r[7]&&c.k2&&c.fuse,power=c.fuse?'power':'fault',good=!!r[5],auth=p||r[2]||r[1]===2||r[1]===3,spk=!!r[2]||kind==='Voice',sig=good?'can':'fault',live=on||run;
 wire('feed',c.v?'power':'fault',live);wire('bus',c.fuse?'power':'idle',on);wire('s1',c.fuse?'power':'idle',on);wire('s2',c.fuse?'power':'idle',run);
 wire('match',!c.match?'fault':auth?'input':'idle',p||!!r[2]);wire('command',spk?'input':'idle',spk&&r[1]<3);wire('start',!c.k1?'fault':on?'control':'idle');wire('run',!c.k2?'fault':run?'control':'idle');
 wire('toS',on?'power':'idle');wire('bm',on?'power':'idle');wire('shaft',on&&!manual?'mech':'idle');wire('toECU',run?'power':'idle');wire('ignite',manual?'idle':!c.spark||c.shaft==='ckp'||c.shaft==='cmp'?'fault':run?'control':'idle');
 wire('rpmLine',c.shaft==='ckp'?'fault':r[8]>0?'input':'idle');wire('camLine',c.shaft==='cmp'?'fault':r[8]>0?'cam':'idle');wire('network',sig);wire('data',sig);wire('iot',c.monitor?'input':'fault',live&&c.monitor);
 unit('battery','power',c.v.toFixed(1)+' V');unit('fuse',!c.powerOK?'fault':power,c.fuse?c.starterV.toFixed(2)+' V':'Open');
 unit('finger',!c.match?'fault':auth?'input':'idle',c.match?(p?'Reading':auth?'Match':'Ready'):'Rejected');
 unit('voice',spk?'input':'idle',r[2]?'Permitted':kind==='Voice'&&live?'Accepted':'Standby');
 unit('esp',r[1]===4?'fault':live?'control':'input',manual?'Relay test':x.stopStatus?.compact??['Locked','Authorised','Cranking','Running','Fault'][r[1]]);
 for(let [k,state,ok] of [['K1',on,c.k1],['K2',run,c.k2],['sol',on,true]])unit(k,ok?(state?'control':'idle'):'fault',ok?(state?'Closed':'Open'):'Path open',state);
 unit('starter',on?'power':'idle',on?(manual?'Test load':'Engaged'):'Off');unit('engine',r[8]>0?'control':'idle',Math.round(r[8])+' rpm');if(c.shaft==='ckp'||c.shaft==='cmp')unit('ecu','fault',c.shaft==='ckp'?'CKP disconnected':'CMP disconnected');else unit('ecu',c.spark?'input':'fault',!c.spark?'No ignition':run?'Run supply on':'Standby');unit('can',sig,good?r[4]+' rpm':'No valid data');unit('monitor',c.monitor?'input':'fault',c.monitor?'Connected':'Offline')
}
function set(id,str){let el=$(id);if(el.textContent!==String(str))el.textContent=str}

const columns=window.YanksonEngine.columns;
const controller=new AbortController();
const on=(target,type,fn)=>target.addEventListener(type,fn,{signal:controller.signal});
let hadPermission=false,trace,frames,marks,manual=false,play=null,position=0,raf=0,previousTime=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const controls=get('ys-inputs');
const archive=get('ys-output-pane');
const clockControl=get('ys-run');
const toggleClock=document.createElement('button');
toggleClock.type='button';toggleClock.textContent='Run / pause';
toggleClock.onclick=()=>clockControl.click();
$('reset').before(toggleClock);
const helpFields = controls.querySelectorAll('input[type=number]');
for(const input of helpFields){
 const range=[input.min,input.max].filter(Boolean).join(' to ');
 if(!range)continue;
 const hint=document.createElement('small');
 hint.textContent='Range '+range+' · initial '+input.value;
 hint.style.display='block';input.after(hint);
}
const legacy=document.createElement('details');
legacy.innerHTML='<summary>Additional diagnostics, original 3D stand and exports</summary>';
for(const child of [...archive.children])if(child!==root&&child!==tools)legacy.append(child);
archive.append(legacy);
const toggle=get('ys-input-toggle');
if(!controls.hidden)toggle.click();
function labelDrawer(){toggle.textContent=controls.hidden?'Advanced inputs':'Hide advanced inputs'}
labelDrawer();on(toggle,'click',labelDrawer);
get('ys-quick-controls').hidden=true;
get('ys-layout-toolbar').append(get('ys-reset'),get('ys-stop'));
get('ys-reset').textContent='Reset run';
get('ys-reset').onclick=()=>$('reset').click();
get('ys-stop').textContent='Emergency stop';
controls.querySelector('.ys-workflow').hidden=true;
$('yl-touch').append(get('ys-contact-step'));
$('yl-speech').append(get('ys-speech-step'),get('ys-microphone-step'),get('ya-microphone'));
get('ys-speech-step').append(get('ys-permission-countdown'));
const mic=get('ys-microphone-step');
const diagnostics=document.createElement('details');
diagnostics.innerHTML='<summary>Voice diagnostics and on-device recognition</summary>';
diagnostics.append(get('yp-local-controls'),get('ya-microphone'));
mic.append(diagnostics);
$('yl-touch').append(mic);
const status=get('yp-reason');
get('ys-speech-step').append(status,get('yp-start-source'));
on(get('ya-mic-start'),'click',()=>{diagnostics.open=true});


get('ys-microphone-step').querySelector('p.small').textContent='Speak to check the waveform below. Stop the test before listening.';
get('ys-contact-step').querySelector('h3').textContent='Fingerprint · measured contact';
get('yp-hold').innerHTML='<span class="padicon"><svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor"><path d="'+paths.finger+'"/></svg></span>Press and hold';
get('yp-listen').textContent='Enable mic / Listen';
get('ys-input-advanced').open=true;
get('ys-output-advanced').open=true;
$('logs').onclick=()=>{
 if(controls.hidden)toggle.click();
 get('ys-input-advanced').open=true;
 const box=get('ye-record').closest('details'); box.open=true;box.querySelector('summary').focus();
};
function tab(name){
 const engine=name==='engine';
 $('motor').hidden=!engine;$('circuit').hidden=engine;
 $('showEngine').setAttribute('aria-pressed',String(engine));
 $('showCircuit').setAttribute('aria-pressed',String(!engine));
 if(engine)scopeView(false);
 paint();
}
$('showEngine').onclick=()=>tab('engine');
$('showCircuit').onclick=()=>tab('circuit');
let startX;
on($('motor'),'touchstart',e=>{startX=e.target.closest('button')?null:e.touches[0].clientX});
on($('motor'),'touchend',e=>{if(startX!=null&&startX-e.changedTouches[0].clientX>70)tab('circuit')});
function note(text){set('yl-note',text);$('yl-note').hidden=!text}
$('helpCircuit').onclick=()=>note('Select a component to inspect it. Amber supplies power. Cyan carries sensor input, pink carries cam phase and violet carries CAN data. A red path requires investigation.');
for(const unit of root.querySelectorAll('.unit')){
 const show=()=>{const k=unit.dataset.key;note(tips[k].join(' · ')+' Current reading: '+unit.querySelector('.unitword,.relayword').textContent)};
 unit.onfocus=show;
 unit.onclick=show;unit.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();show()}};
}
function fresh(){
 dropAt=null;
 trace=createTraceView(columns,signals?.shaftSignals||shaftSignals,lab.parameters[3]);
 hadPermission=false;frames=[];marks=[];stopPlayback();play=null;
 q('.playback').hidden=true;$('yl-marks').hidden=true;
}
function record(row,delivered,telemetry){
 const profile=$('shaft').value;
 const f=trace.append(row,profile), prev=frames.at(-1);
 const {configuration:cfg,computed:h,fuseOpen}=window.YanksonCircuit.snapshot();
 hadPermission ||= f.permitted;
 const w=cfg.wires, effective=telemetry.effectiveInput.slice(1);
 const fuse=!fuseOpen&&w.power&&w.reference&&!!effective[7];
 const c={shaft:profile,v:cfg.electrical.batteryV,k1:w.starter,k2:w.run,fuse,
  spark:!!effective[14],monitor:!!row[22],match:w.match&&!row[11],
  powerOK:h.powerOK&&fuse,starterV:fuse?h.starterV:0};
 const relays={K1:{command:!!row[3],coil:!!row[3]&&fuse,closed:!!delivered[3]},
   K2:{command:!!row[7],coil:!!row[7]&&fuse,closed:!!delivered[7]}};
 const extra={remainingTicks:telemetry.remainingTicks,schema:1,profile,rad:f.rad,...f.shaft,wires:w,relays,
  currentA:delivered[3]?h.current:0,dropV:delivered[3]?h.drop:0,
  terminalV:delivered[3]?c.starterV:0,faults:h.issues,source:telemetry.commandSource,
  time:f.time,runId:lab.runId,can:{expected:telemetry.expected,received:telemetry.received,age:telemetry.age,valid:telemetry.valid}};
 const r=delivered.slice();
 frames.push({...f,c,r,stopStatus:lab.stopStatus,hadPermission,extra,pressed:!!effective[0],kind:row[14]?'Voice':'',
  exercise,lost:!!effective[9],bad:!!effective[10],period:lab.parameters[8]*1000});
 if(signals){
  extra.schema=2;
  extra.exercise=exercise;
  extra.signals=signals.snapshot(frames);
 }
 for(const [index,title] of [[2,'Permission'],[14,'Voice accepted'],[15,'Voice rejected'],[13,'Request'],[3,'K1'],[16,'Confirmed']]){
   if(row[index]&&!prev?.row[index])marks.push([frames.length-1,title]);
 }
 if(lab.stopStatus&&prev?.stopStatus!==lab.stopStatus)marks.push([frames.length-1,lab.stopStatus.message]);
 if(prev?.row[3]&&!row[3])marks.push([frames.length-1,'Release']);
 if(row[17]>0&&!prev?.row[17])marks.push([frames.length-1,'Qualifying speed']);
 if(!lab.stopStatus&&row[1]!==prev?.state)marks.push([frames.length-1,['Locked','Authorised','Crank','Running',row[27]?'Inhibited':'Timeout'][row[1]]]);
 return {shaft:extra};
}
window.YanksonLearning={
 restrict(u,previous){
   if(manual||play){u[7]=0;u[14]=0;return}
   // Teaching faults may only inhibit a real request or degrade feedback.
   if(exercise==='ign')u[14]=0;
   if(exercise==='bad')u[10]=1;
   if(exercise==='mic'&&u[4]===1)u[4]=2;
   if(exercise==='can'){
     if(previous?.[3]&&dropAt===null)dropAt=frames.length-1+20;
     if(dropAt!==null&&frames.length>=dropAt)u[9]=1;
   }
   const gated=applyShaftFault(u,$('shaft').value,previous||[]);
   u[14]=gated[14];u[9]=gated[9];
 },record
};
function displayed(){return play?play.frames[Math.floor(position)]:frames?.at(-1)}
function paint(){
 const x=displayed();if(!x)return;
 const {r,c,rad,extra}=x;
 const rpm=Math.round(r[8]),n=r[1],permit=play?x.left:window.YanksonPractical.readiness().permissionSecondsRemaining;
 const state=x.stopStatus?.message??['Locked',permit?'Authorised':'Permission closed','Cranking','Running','Fault'][n];
 const instruction=[
  r[27]?'Start inhibited. Check power and interlock.':!r[5]?'CAN invalid. Inspect speed messages.':x.hadPermission&&!permit?'Permission expired. Press again.':'Press briefly for voice or hold for a direct start.',
  permit>0?permit.toFixed(1)+' s remaining · Enable mic and speak the selected phrase.':'Permission closed. Press again.',
  !r[3]?'Starter path open. Check K1 and terminal S.':c.shaft!=='normal'?c.shaft.toUpperCase()+' disconnected · firing inhibited':!r[5]?'CAN invalid · check the receiver.':'Starter engaged · '+(r[0]-r[23]).toFixed(2)+' s',
  'Starter released · run supply '+(r[7]?'on':'off'),
  r[27]?'Start inhibited. Check power and interlock.':'Crank timeout. Check feedback and ignition before resetting.'
 ][n];
 set('state',manual?'Relay exercise':(play?'Replay · ':'')+state);
 set('why',x.stopStatus?x.stopStatus.detail:manual?'Engine isolated. Compare B, S and run voltage.':play?'Recorded sample · '+r[0].toFixed(2)+' s · '+(x.permitted?x.left.toFixed(2)+' s permission remaining':'No active permission'):instruction);
 $('state').style.setProperty('--tone',['#d6e5f8','#70ddff','#ffce65','#55e8c4','#ff878a'][n]);
 $('motor').dataset.state=n;
 $('shaft').disabled=!!play||manual||n!==0||x.pressed||lab.playing;
 $('replay').disabled=manual||!!play;
 $('replay').setAttribute('aria-label','Replay recorded run');
 toggleClock.disabled=manual||!!play;
 toggleClock.textContent=lab.playing?'Pause model':'Run model';
 $('actions').inert=manual||!!play;
 get('ys-input-advanced').inert=manual||!!play;
 legacy.inert=manual||!!play;
 $('actions').hidden=manual||!!play;
 root.classList.toggle('frozen',play?!raf:!lab.playing);
 $('bench').disabled=!!play;
 $('yl-slots').inert=manual;
 if($('assign'))$('assign').disabled=manual||!!play;
 set('rpm',rpm);
 $('needle').setAttribute('transform','rotate('+(-132+Math.min(rpm,1000)*.264)+' 132 127)');
 set('vb',c.v.toFixed(1)+' V');set('relay',!c.k1?'Path open':r[3]?'Closed':'Open');
 set('supply',!c.k2?'Path open':r[7]?'On':'Off');set('can',r[5]?r[4]+' rpm':'Invalid');
 $('can').style.color=r[5]?'#55e8c4':'#ff868a';
 if(!signals&&(!reduced.matches||!lab.playing||!rpm)){
   const next=play?.frames[Math.floor(position)+1];
   drive.update(next?rad+(next.rad-rad)*(position%1):rad,r[8]);
 }
 if(signals){
  displayMode?.(manual,!!play);
  $('state').hidden=$('why').hidden=!manual;
  q('.stage').hidden=!manual;
  if(!manual)panel.render(play?.frames||frames,play?position:frames.length-1,!!play,play?!!raf:lab.playing);
 }else{diagram(x);renderScope(x)}
 set('yl-terminal','B '+(c.fuse?c.v:0).toFixed(2)+' V · S '+(r[3]?c.v:0).toFixed(2)+' V · starter '+extra.terminalV.toFixed(2)+' V · '+extra.currentA.toFixed(1)+' A · drop '+extra.dropV.toFixed(2)+' V · '+(r[21]?'Firing':'No combustion'));
 if(electrical.open){
  const {received:rx,expected,age,valid}=extra.can;
  const diagnosis=!valid?(!rx?'Check transceiver and wiring':rx.identifier!==expected.identifier?'Wrong identifier':rx.dlc!==expected.dlc?'Wrong length':!rx.accepted?'Check RPM range':'Check frame age and bus continuity'):!c.k1?'Check the starter feed':!c.k2?'Check run supply':c.shaft!=='normal'?'Inspect '+c.shaft.toUpperCase()+' on the paired scope':'Check combustion and speed qualification';
  electrical.querySelector('pre').textContent=[
   'Sample '+r[0].toFixed(2)+' s · '+diagnosis,
   ...Object.entries(extra.relays).map(([key,v])=>key+' command '+Number(v.command)+' · coil '+Number(v.coil)+' · delivered '+Number(v.closed)),
   'Expected ID '+expected.identifier+' · DLC '+expected.dlc+' · plant '+rpm+' rpm',
   rx?'Received ID '+rx.identifier+' · DLC '+rx.dlc+' · bytes '+rx.payload.join(' ')+' · '+rx.decodedRPM+' rpm':'No received frame',
   'Age '+age.toFixed(2)+' s · '+(valid?'valid':'invalid'),...extra.faults].join('\n');
 }
 if(play){$('seek').value=Math.floor(position);set('clock',signals?(position/100).toFixed(4)+' s':r[0].toFixed(2)+' s')}
 if(manual)relayTest();
}
const electrical=document.createElement('details');
electrical.innerHTML='<summary>Inspect delivered loads and CAN at this sample</summary><pre></pre>';
$('yl-compare').before(electrical);
const warning=document.createElement('p');
warning.className='small';
warning.textContent='Virtual model only. The 12−1 crank pattern and single cam pulse are illustrative. These are neither measured voltages nor Toyota specifications. Both signals are required for firing in strict exercises. Save the current run before resetting or changing profile.';
$('yl-compare').after(warning);
const terminal=document.createElement('p');terminal.id='yl-terminal';$('actions').before(terminal);
on(electrical,'toggle',paint);
on(window,'yankson:run-start',fresh);
get('ye-play').onclick=()=>{
  $('speed').value=get('ye-replay-speed').value;
  replay({frames,marks});$('pause').click();
};
get('ye-pause').onclick=stopPlayback;

// Catch-up ticks still record every sample. Submit at most one live draw per
// display frame, even if several hundred steps complete in the same task.
let pendingDraw=0;
function schedulePaint(){
 if(!signals)return paint();
 if(!pendingDraw)pendingDraw=requestAnimationFrame(()=>{
  pendingDraw=0;
  if(!play)paint();
 });
}
on(window,'yankson:sample',schedulePaint);
on(window,'yankson:permission',()=>{if(frames?.length)paint()});
on(window,'yankson:pause',()=>{if(frames?.length)paint();if(signals)queueMicrotask(paint);toggleClock.textContent='Run model';root.classList.add('frozen')});
function stopPlayback(){root.classList.add('frozen');cancelAnimationFrame(raf);raf=0;previousTime=0;set('pause','Play')}
function seek(i){position=Math.max(0,Math.min(play.frames.length-1,i));paint()}
function advance(now){
 if(!play)return;
 if(previousTime)seek(position+(now-previousTime)*.1*Number($('speed').value));
 previousTime=now;
 if(position>=play.frames.length-1)stopPlayback();
 else raf=requestAnimationFrame(advance);
}
function replay(data){
 if(manual||!data.frames.length)return;
 lab.pause();stopPlayback();play=data;
 // The live monitor describes the latest controller sample, never the replay cursor.
 const monitor=get('ys-start-monitor');
 if(monitor)monitor.hidden=true;
 $('seek').max=play.frames.length-1;q('.playback').hidden=false;
 const box=$('yl-marks');box.replaceChildren();box.hidden=false;
 for(const [i,label] of data.marks){
   const b=document.createElement('button');b.textContent=label+' '+(i/100).toFixed(2)+' s';
   b.onclick=()=>{stopPlayback();seek(i)};box.append(b);
 }
 seek(0);
}
$('replay').onclick=()=>replay({frames,marks});
$('pause').onclick=()=>{if(raf)return stopPlayback();if(position>=play.frames.length-1)seek(0);set('pause','Pause');raf=requestAnimationFrame(advance)};
$('seek').oninput=()=>{stopPlayback();seek(+$('seek').value)};
for(const [key,amount] of [['step',10],['single',1]])$(key).onclick=()=>{stopPlayback();seek(Math.floor(position)+amount)};
function exit(){stopPlayback();play=null;q('.playback').hidden=true;$('yl-marks').hidden=true;paint()}
$('exit').onclick=exit;
function clearManual(){
 manual=false;$('manual').hidden=true;
 $('m1').checked=$('m2').checked=false;$('mf').checked=true;
}
$('stop').onclick=()=>{clearManual();exit();get('ys-stop').click();paint()};
$('reset').onclick=()=>{clearManual();exit();lab.reset();note('');paint()};
$('restore').onclick=()=>{exercise='normal';panel?.clearFault();clearManual();exit();$('shaft').value='normal';get('ya-good').click();
 for(const wire of controls.querySelectorAll('[id^="yp-wire-"][type=checkbox]'))if(!wire.checked)wire.click();
 lab.reset();note('Standard wiring restored. Use Master reset for all calibration defaults.');paint()};
$('shaft').onchange=()=>{exercise=$('shaft').value;panel?.clearFault(exercise);lab.reset();paint()};
function relayTest(){
 const x=frames.at(-1),c={...x.c,fuse:$('mf').checked&&x.c.fuse};
 const v=c.fuse?c.v:0;
 const r=x.r.slice();r[3]=Number($('m1').checked&&v>0&&c.k1);r[7]=Number($('m2').checked&&v>0&&c.k2);
 for(const [id,value] of [['terminalB',v],['terminalS',r[3]?v:0],['terminalRun',r[7]?v:0]])set(id,value.toFixed(2)+' V');
 set('yl-terminal','Isolated load · B '+v.toFixed(2)+' V · S '+(r[3]?v:0).toFixed(2)+' V · run '+(r[7]?v:0).toFixed(2)+' V');
 set('relay',r[3]?'Test closed':'Open');set('supply',r[7]?'Test on':'Off');
 diagram({...x,c,r});
}
$('bench').onclick=()=>{exit();lab.reset();manual=true;$('manual').hidden=false;tab('circuit');paint()};
$('manual').onchange=relayTest;
$('openRelays').onclick=()=>{$('m1').checked=$('m2').checked=false;relayTest()};
$('exitManual').onclick=()=>$('reset').click();
for(const label of ['Baseline','Fault','Recovery']){
 const line=document.createElement('div'),save=document.createElement('button'),view=document.createElement('button');
 save.textContent='Save '+label;view.disabled=true;view.textContent='No readings';
 save.onclick=()=>{
   if(manual||play)return;
   const run={frames:frames.slice(),marks:marks.slice()},f=run.frames.at(-1);
   view.disabled=false;view.textContent=label+' · '+f.time.toFixed(2)+' s · '+f.rpm.toFixed(0)+' rpm · '+f.extra.terminalV.toFixed(2)+' V';
   view.onclick=()=>replay(run);
 };
 line.append(save,view);$('yl-slots').append(line);
}
on(window,'yankson:recognized',e=>{
 if(e.detail.mode==='diagnostic'||!frames.length)return;
 marks.push([frames.length-1,e.detail.matched?'Final match':'Wrong words']);
});
on(document,'visibilitychange',()=>{if(document.hidden)stopPlayback()});
on(window,'yankson:command',()=>{if(play)exit()});
const dispose=mountLessons($('studySlot'),columns,lessons,glossary,()=>{
 const f=displayed();return {mode:manual?'Isolated relay':play?'Recorded':'Live',row:f.row,extra:{
   'Shaft profile':f.profile,'Starter V':f.extra.terminalV,'Current A':f.extra.currentA,'Cable drop V':f.extra.dropV,
   'Cam rpm':f.shaft.camRpm,'CAN valid':!!f.row[5],...(manual?{B:$('terminalB').textContent,S:$('terminalS').textContent,Run:$('terminalRun').textContent}:{})}};
});
$('yl-print').onclick=()=>{$('learning').open=true;window.print()};
if($('assign'))$('assign').onclick=()=>{
 const cause=$('cause').value;
 $('restore').click();get('yp-wire-'+cause).click();
 set('task',$('difficulty').value+' · Identify one open connection and demonstrate recovery.');
 note($('difficulty').value==='Guided'?'Compare S, run supply, CAN validity and the command gate.':'Identify one open connection. Record your evidence.');
 toggle.click();
};
$('drive').querySelector('img').onerror=()=>note('Engine image unavailable. Reload or use the technical circuit.');
on(window,'yankson:stop',()=>{clearManual();exit()});
on(window,'pagehide',event=>{cancelAnimationFrame(pendingDraw);pendingDraw=0;stopPlayback();if(!event.persisted){dispose();controller.abort()}});
let panel,signalHost,displayMode;
if(signals){
 signalHost=document.createElement('div');
 signalHost.id='yl-signals';
 q('.stage').before(signalHost);
 q('.heading .tabs').hidden=true;
 $('scopeButton').hidden=true;
 $('scopeCaption').hidden=true;
 $('shaftHelp').textContent+=' Select Trigger wheels for tooth count and pickup choices. The gold markers on ECU signals show timed edges. Only the 0x100 speed frame reaches the start controller.';
 $('openScope').onclick=()=>panel.select('scope');
 warning.textContent='Teaching patterns only. The 12−1 crank wheel produces 22 pulses per cycle. Choose 3, 4, 6 or 8 cam teeth. The first is wider. Pickup changes reanalyse the display. Recorded settings stay in the export. Select a fault to reset the run, then use the normal controls.';
 panel=views.mountSignals(signalHost,signals,{
  drive,art:$('drive'),status:()=>$('why').textContent,
  busy:()=>!!play||manual||lab.playing||!!frames?.at(-1)?.pressed||lab.row?.[1]===1,
  reduced:()=>reduced.matches,
  pause:stopPlayback,seek:t=>{stopPlayback();seek(t)},
  fresh:value=>{
   exercise=value;
   $('shaft').value=['cmp','ckp'].includes(value)?value:'normal';
   lab.reset();paint();
  }
 });
 const {mountWorkspace}=await import(window.YanksonAssetURL('./workspace.mjs',import.meta.url));
 displayMode=mountWorkspace(signalHost,{paths,legacy,electrical,warning,on});
}
fresh();lab.reset();paint();
}
