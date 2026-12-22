/** Original parametric teaching geometry, locally bundled. No manufacturer CAD claim. */
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
export function createAssembly(host,onStatus){
 let renderer;
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:false});}catch{host.hidden=true;onStatus('3D unavailable · use the labelled dynamic schematic below. Numerical controls remain usable.');return null;}
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor('#e5edf1');renderer.toneMapping=T.ACESFilmicToneMapping;
 host.append(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,100);camera.position.set(9,9,13);
 const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1,0);controls.enableDamping=false;controls.minDistance=3;controls.maxDistance=45;controls.maxPolarAngle=Math.PI*.49;
 const pmrem=new T.PMREMGenerator(renderer),studio=new RoomEnvironment();
 const reflection=pmrem.fromScene(studio,.04,.1,100,{size:64});scene.environment=reflection.texture;scene.environmentIntensity=.64;
 studio.dispose();pmrem.dispose();sunlight();
 function sunlight(){const rim=new T.DirectionalLight(0xbfdcff,2);rim.position.set(-3,4,-6);scene.add(rim);}
 scene.add(new T.HemisphereLight(0xe7f5ff,0x596475,1.25));const sun=new T.DirectionalLight(0xffedda,4);sun.position.set(3,12,7);sun.shadow.normalBias=.018;sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-10,right:10,top:8,bottom:-8});scene.add(sun);
 const mat=(color,metalness=.6,roughness=.35)=>new T.MeshStandardMaterial({color,metalness,roughness});const steel=mat('#8f9aa4'),cast=mat('#59636c',.75,.65),copper=mat('#bc6936',.85,.25),rubber=mat('#18232b',.05,.9),teal=mat('#146d74'),amber=mat('#ce942c'),red=mat('#b73a37'),violet=mat('#8b5fb6');
 function mesh(g,m,x=0,y=0,z=0,parent=scene){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 const box=(w,h,d,m,x,y,z,parent)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,parent);
 const cyl=(r,h,m,x,y,z,parent)=>mesh(new T.CylinderGeometry(r,r,h,40),m,x,y,z,parent);
 const shaft=(r,len,m,x,y,z,parent)=>{const o=cyl(r,len,m,x,y,z,parent);o.rotation.z=Math.PI/2;return o;};
 const detail=new T.Group(),shell=new T.Group();scene.add(detail,shell);
 const alloy=mat('#c5cbd0',.84,.23),paint=mat('#203746',.45,.28),orange=mat('#e85d12',.12,.48);
 const rounded=(w,h,d,r,m,x,y,z,parent=detail)=>mesh(new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z,parent);
 const bolt=(x,y,z,parent=detail)=>mesh(new T.CylinderGeometry(.045,.045,.045,6),alloy,x,y,z,parent);
 // Fabricated skid, crossmembers and resilient feet.
 box(15,.12,6,mat('#8296a2',.28,.73),0,-.18,0);
 for(const z of [-.87,.87]){
  rounded(14,.19,.2,.035,paint,0,0,z);
  for(const x of [-6,-5,-3.5,-1.25,.1,1.18,2.5,3.8,5,6]){
   cyl(.115,.13,rubber,x,.15,z,detail);bolt(x,.27,z);
  }
 }
 for(const x of [-6,-5,-3.5,-1.25,.1,1.18,2.5,3.8,5,6])box(.22,.1,1.95,steel,x,.21,0,detail);
 rounded(1.78,1.36,1.4,.19,steel,-5.5,.96,0);
 rounded(1.83,.064,1.45,.03,alloy,-5.5,.96,0);
 for(const x of [-6,-5])rounded(.11,1.4,1.44,.05,paint,x,.96,0);
 cyl(.18,.17,alloy,-5.42,1.68,0,detail);cyl(.21,.09,rubber,-5.42,1.8,0,detail);
 for(let j=0;j<18;j++)cyl(.019,.085,rubber,-5.42+.21*Math.cos(j*.349),1.8,.21*Math.sin(j*.349),detail);
 function line(points,m,r=.045){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));const tube=mesh(new T.TubeGeometry(curve,60,r,8,false),m);return{curve,tube};}
 const fuel=line([[-4.65,.8,0],[-4.16,.8,.92],[-3.94,1.86,.94],[-3.58,2.08,.69],[-2.7,2.1,.5]],amber);
 // The rear casting and oil pan stay in place when the front wall is lifted.
 rounded(2.56,1.62,.32,.07,cast,-2.4,1.25,-.47);
 rounded(2.55,1.56,.92,.08,cast,-2.4,1.26,.12,shell);
 rounded(2.42,.25,1.17,.09,paint,-2.4,.4,0);
 rounded(2.68,.23,1.36,.055,steel,-2.4,2.06,0);
 rounded(2.58,.31,1.21,.12,paint,-2.4,2.32,0);
 for(const z of [-.43,.43])rounded(2.18,.07,.08,.03,alloy,-2.4,2.47,z);
 for(let j=0;j<5;j++){
  const x=-3.6+j*.6;
  for(const z of [-.54,.54])bolt(x,2.2,z);
  box(.075,1.32,.12,steel,x,1.27,.59,shell);
 }
 const crank=new T.Group();crank.position.set(-2.4,.85,0);scene.add(crank);
 const pistons=[],rods=[];
 for(let j=0;j<4;j++){
  const x=-3.3+j*.6,offset=j===0||j===3?.18:-.18;
  rounded(.32,.1,.31,.04,rubber,x,2.5,0);
  line([[x,2.1,-.6],[x,2.12,-1],[x,1.5,-1.12],[x,1.18,-.95]],steel,.11);
  mesh(new T.CylinderGeometry(.254,.254,.77,32,1,true,Math.PI*.55,Math.PI*.9),steel,x,1.56,0,detail);
  const piston=cyl(.235,.31,alloy,x,1.65,0);
  for(const y of [.025,.072,.12])cyl(.239,.014,cast,0,y,0,piston);
  shaft(.065,.49,steel,0,0,0,piston);
  const rod=box(.11,.65,.098,steel,x,1.15,0);
  box(.115,.43,.055,cast,0,0,.026,rod);
  for(const y of [-.325,.325])shaft(y<0?.117:.077,.16,alloy,0,y,0,rod);
  pistons.push(piston);rods.push(rod);
  shaft(.075,.27,copper,x+2.4,offset,0,crank);
  for(const dx of [-.16,.16]){
   rounded(.095,.46,.21,.045,steel,x+2.4+dx,0,0,crank);
   shaft(.135,.105,cast,x+2.4+dx,-offset*.78,0,crank);
   shaft(.092,.16,alloy,x+2.4+dx*1.42,0,0,crank);
  }
 }
 shaft(.11,.48,alloy,1.4,0,0,crank);
 shaft(.41,.12,cast,1.37,0,0,crank);
 const coupling=new T.Group();coupling.position.set(-.55,.85,0);scene.add(coupling);
 shaft(.14,.87,alloy,0,0,0,coupling);shaft(.246,.18,rubber,0,0,0,coupling);
 for(const x of [-.13,.13])shaft(.29,.095,steel,x,0,0,coupling);
 for(let j=0;j<6;j++)shaft(.034,.41,j?alloy:amber,0,.215*Math.cos(j*Math.PI/3),.215*Math.sin(j*Math.PI/3),coupling);
 // Concentric laminations, wound stator slots and keyed shafts.
 function machine(x,r){
  const rotor=new T.Group();scene.add(rotor);rotor.position.set(x,.85,0);
  shaft(.115,1.69,alloy,0,0,0,rotor);shaft(.31,1.17,cast,0,0,0,rotor);
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6;
   box(1.09,.035,.09,j===0?amber:steel,0,.31*Math.cos(a),.31*Math.sin(a),rotor).rotation.x=a;
  }
  shaft(r,1.33,paint,x,.85,0,shell);
  for(let j=0;j<14;j++)shaft(r+.035,.025,steel,x-.6+j*.092,.85,0,shell);
  for(const sign of [-1,1]){
   shaft(.205,.12,steel,x+sign*.697,.85,0,detail);
   shaft(r,.08,cast,x+sign*.68,.85,0,shell);
   for(let j=0;j<10;j++){
    const a=j*Math.PI/5;
    shaft(.028,.09,alloy,x+sign*.71,.85+.51*Math.cos(a),.51*Math.sin(a),shell);
   }
  }
  for(let j=0;j<24;j++){
   const a=j*Math.PI/12,group=j>1&&j<10?shell:detail;
   const coil=rounded(1.31,.118,.092,.044,copper,x,.85+.46*Math.cos(a),.46*Math.sin(a),group);coil.rotation.x=a;
   for(const sign of [-1,1])shaft(.055,.14,copper,x+sign*.625,.85+.4*Math.cos(a),.4*Math.sin(a),group);
  }
  for(const dx of [-.48,.48])rounded(.24,.27,1.34,.04,paint,x+dx,.34,0);
  rounded(.5,.22,.54,.045,cast,x,1.48,-.16);
  return rotor;
 }
 const genRotor=machine(.65,.637),motorRotor=machine(5.5,.61);
 shaft(.112,1,alloy,1.03,0,0,motorRotor);box(.52,.04,.055,cast,1.26,.11,0,motorRotor);
 const rectifier=box(.7,.65,.9,cast,2.05,.65,-.2),dc=box(.9,.6,1.2,steel,3.1,.65,-.2),inverter=box(.7,.65,.9,cast,4.15,.65,-.2);
 for(const x of [2.05,4.15])for(let j=0;j<9;j++)box(.75,.16,.025,steel,x,1.05,-.65+j*.11);
 for(const z of [-.5,0,.5])cyl(.16,.5,teal,3.1,1.1,z);
 for(const x of [2.05,3.1,4.15]){
  rounded(.69,.11,1.1,.04,rubber,x,.31,-.12);
  for(const z of [-.56,.22])for(const dx of [-.26,.26])bolt(x+dx,1.12,z);
  for(const dx of [-.14,.14]){
   cyl(.076,.14,rubber,x+dx,.93,.32,detail);
   line([[x+dx,.95,.32],[x+dx,1.08,.58],[x+dx,.61,1]],orange,.043);
  }
 }
 for(const z of [-.5,0,.5]){cyl(.167,.045,alloy,3.1,1.35,z,detail);bolt(3.1,1.39,z);}
 for(const x of [.65,5.5])for(const dx of [-.09,.09])
  line([[x+dx,1.58,.09],[x+(x<2?.62:-.62)+dx,1.69,.34],[x+(x<2?.8:-.8)+dx,1.2,.88],[x<2?1.6:4.48,.58,1+dx]],orange,.052);
 // Combine fixed, same-material parts to keep draw calls low on phones.
 for(const group of [detail,shell,crank,coupling,genRotor,motorRotor]){
  const batches=new Map();
  for(const part of group.children){
   part.updateMatrix();
   const geometry=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
   geometry.applyMatrix4(part.matrix);
   if(!batches.has(part.material))batches.set(part.material,[]);
   batches.get(part.material).push(geometry);
  }
  group.clear();
  for(const [material,pieces] of batches)mesh(mergeGeometries(pieces),material,0,0,0,group);
 }
 const electrical=line([[1.25,1,.5],[1.6,.55,1],[2.05,.6,1],[3.1,.6,1]],teal,.065);
 const motorFeed=line([[3.1,.6,1],[4.15,.6,1],[4.9,1,.5]],teal,.065);
 const battery=box(.8,.5,.7,cast,3.1,.8,-2.2);line([[3.1,.7,-.5],[3.1,.7,-2.2]],teal);const signal=line([[3.1,1.1,-2.2],[1.5,2.7,-2.2],[-2.4,2.7,-.5]],violet,.018);
 signal.tube.visible=false;const supportSignal=new T.Line(new T.BufferGeometry().setFromPoints(signal.curve.getPoints(80)),new T.LineDashedMaterial({color:'#8b5fb6',dashSize:.12,gapSize:.09}));supportSignal.computeLineDistances();scene.add(supportSignal);
 const losses=[line([[-2.4,2.6,0],[-2.4,3.5,0]],red),line([[.65,1.5,0],[.65,3,0]],red)];
 // Quantitative boundary in a separate vertical frame.
 const boundary=mesh(new T.PlaneGeometry(3.5,3.7),new T.MeshBasicMaterial({color:'#147d84',transparent:true,opacity:.07,side:T.DoubleSide}),3.65,1.5,0);boundary.rotation.y=Math.PI/2;
 const paths=[fuel,electrical,...losses,motorFeed];const pulses=paths.map((path,j)=>Array.from({length:6},(_,n)=>{const p=mesh(new T.SphereGeometry(.07,10,8),j===0?amber:j===1||j===4?teal:red);return p;}));
 // Arrowheads stay legible even when motion is off.
 for(const [index,path]of paths.entries()){const p=path.curve.getPoint(.75),t=path.curve.getTangent(.75),arrow=new T.ArrowHelper(t,p,.42,index===0?0xce942c:index===1||index===4?0x146d74:0xb73a37,.18,.15);scene.add(arrow);path.arrow=arrow;}
 const labels=[];for(const[text,pos]of [['Fuel tank',[-5.5,2.3,0]],['Engine',[-2.4,3,0]],['Coupling',[-.55,.3,1]],['Generator',[.65,2.3,0]],['Rectifier',[2.05,.3,1.5]],['DC link · model boundary',[3.1,2.1,0]],['Inverter',[4.15,.3,1.5]],['Motor · illustrative',[5.5,2.1,0]],['External SOC · fixed',[3.1,1.4,-2.2]]]){const el=document.createElement('span');el.className='eg-part-label';el.textContent=text;host.append(el);labels.push({el,p:new T.Vector3(...pos)});}
 const leaders=document.createElementNS('http://www.w3.org/2000/svg','svg');leaders.classList.add('eg-label-leaders');host.append(leaders);
 let angle=0,phase=0,cutaway=true,lastSample,lastMotion;const focus={all:[0,1,0],engine:[-2.4,1.3,0],generator:[.65,1,0],'dc-link':[3.1,.8,0],motor:[5.5,1,0]};
 let selectedView='all';const size=()=>{const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;if(selectedView==='all')camera.position.copy(controls.target).add(new T.Vector3(6,6,13).multiplyScalar(Math.max(1,1.5/camera.aspect)));camera.updateProjectionMatrix();render();};
 function render(){if(!renderer)return;const bounds=host.getBoundingClientRect();if(bounds.bottom<0||bounds.top>innerHeight)return;renderer.render(scene,camera);const w=host.clientWidth,h=host.clientHeight;
  leaders.replaceChildren();
  leaders.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const rows=[[],[]];
  for(const {el,p} of labels){
   const v=p.clone().project(camera);
   el.hidden=Math.abs(v.z)>1||Math.abs(v.x)>1||Math.abs(v.y)>1||
      (selectedView!=='all'&&Math.abs(p.x-focus[selectedView][0])>1.48);
   if(el.hidden)continue;
   const upper=p.y>1.2&&p.z>=0;
   rows[upper?0:1].push({el,x:(v.x*.5+.5)*w,y:(.5-v.y*.5)*h});
  }
  // Sort by projected position so labels follow the parts even after orbit.
  rows.forEach((row,side)=>{
   row.sort((a,b)=>a.x-b.x);
   const slot=w/row.length;
   row.forEach(({el,x,y},i)=>{
    const labelX=(i+.5)*slot;
    const offset=(slot<105&&i%2?42:0);
    const labelY=side?h-32-offset:32+offset;
    el.style.left=labelX+'px';el.style.top=labelY+'px';
    el.style.width=Math.min(135,slot*(slot<105?1.45:1)-5)+'px';
    if(i===0||i===row.length-1)el.style.maxWidth=(slot-4)+'px';
    const leader=document.createElementNS('http://www.w3.org/2000/svg','line');
    for(const [key,value] of Object.entries({x1:labelX,y1:labelY,x2:x,y2:y}))leader.setAttribute(key,value);
    leaders.append(leader);
   });
  });
 }
 const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting)render();});observer.observe(host);const resize=new ResizeObserver(size);resize.observe(host);controls.addEventListener('change',render);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onStatus('Graphics context lost · use the labelled dynamic schematic.');host.hidden=true;});
 host.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;e.preventDefault();const delta=camera.position.clone().sub(controls.target);if(e.key.startsWith('Arrow'))delta.applyAxisAngle(new T.Vector3(e.key.includes('Up')||e.key.includes('Down')?1:0,e.key.includes('Left')||e.key.includes('Right')?1:0,0),e.key==='ArrowLeft'||e.key==='ArrowUp'?.12:-.12);else delta.multiplyScalar(e.key==='+'?.9:1.1);camera.position.copy(controls.target).add(delta);controls.update();render();});
 onStatus('Interactive 3D ready · original parametric teaching assembly.');size();
 return{focus(key){selectedView=key;const target=focus[key]??focus.all;controls.target.set(...target);camera.position.copy(controls.target).add(new T.Vector3(...(key==='all'?[6*Math.max(1,1.5/camera.aspect),6*Math.max(1,1.5/camera.aspect),13*Math.max(1,1.5/camera.aspect)]:[3,3,5])));controls.update();render();},update(o,{active,dt=0,reset=false,angleRad=0,animate=true,cut=true}={}){if(lastSample===o&&animate===lastMotion&&cut===cutaway&&!reset)return;lastSample=o;lastMotion=animate;cutaway=cut;shell.visible=!cutaway; // Other fixed fins and windings remain visible.
 angle=animate?angleRad:0;phase=animate?o.timeS:0;
 crank.rotation.x=coupling.rotation.x=genRotor.rotation.x=angle;
 motorRotor.rotation.x=Math.min(Math.max(0,o.demandKW),Math.max(0,o.generatorPowerKW))>0?phase*1.4:0;
 for(let j=0;j<4;j++){const a=angle+(j===0||j===3?0:Math.PI),r=.18,l=.65;const py=.85+r*Math.cos(a)+Math.sqrt(l*l-r*r*Math.sin(a)**2);pistons[j].position.y=py;rods[j].position.y=(py+.85+r*Math.cos(a))/2;rods[j].position.z=r*Math.sin(a)/2;rods[j].rotation.x=-Math.asin(r*Math.sin(a)/l);}
 const powers=[o.fuelPowerKW,o.generatorPowerKW,o.engineLossKW,o.generatorLossKW,Math.min(Math.max(0,o.demandKW),Math.max(0,o.generatorPowerKW))];paths.forEach((path,j)=>{const power=Math.max(0,powers[j]);path.arrow.visible=power>1e-9;if(j===2||j===3)path.tube.visible=power>1e-9; // materials are shared; use flow markers for strength
 pulses[j].forEach((p,n)=>{p.visible=power>1e-9;p.scale.setScalar(.45+Math.min(1,power/30));p.position.copy(path.curve.getPoint((phase*.3+n/6)%1));});});supportSignal.visible=o.socSupportKW>0;
 host.dataset.angle=String(angle);host.dataset.time=String(o.timeS);render();},dispose(){observer.disconnect();resize.disconnect();controls.dispose();reflection.dispose();renderer.dispose();renderer=null;}};
}
