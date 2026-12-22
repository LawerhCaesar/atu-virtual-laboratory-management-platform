/** Original parametric teaching geometry, locally bundled. No manufacturer CAD claim. */
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
export function createAssembly(host,onStatus){
 let renderer;
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:false});}catch{host.hidden=true;onStatus('3D unavailable · use the labelled dynamic schematic below. Numerical controls remain usable.');return null;}
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor('#e5edf1');renderer.toneMapping=T.ACESFilmicToneMapping;
 host.append(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,100);camera.position.set(9,9,13);
 const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1,0);controls.enableDamping=false;controls.minDistance=3;controls.maxDistance=45;controls.maxPolarAngle=Math.PI*.49;
 scene.add(new T.HemisphereLight(0xe7f5ff,0x596475,3));const sun=new T.DirectionalLight(0xffedda,4);sun.position.set(3,12,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-10,right:10,top:8,bottom:-8});scene.add(sun);
 const mat=(color,metalness=.6,roughness=.35)=>new T.MeshStandardMaterial({color,metalness,roughness});const steel=mat('#8f9aa4'),cast=mat('#59636c',.75,.65),copper=mat('#bc6936',.85,.25),rubber=mat('#18232b',.05,.9),teal=mat('#146d74'),amber=mat('#ce942c'),red=mat('#b73a37'),violet=mat('#8b5fb6');
 function mesh(g,m,x=0,y=0,z=0,parent=scene){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 const box=(w,h,d,m,x,y,z,parent)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,parent);
 const cyl=(r,h,m,x,y,z,parent)=>mesh(new T.CylinderGeometry(r,r,h,40),m,x,y,z,parent);
 const shaft=(r,len,m,x,y,z,parent)=>{const o=cyl(r,len,m,x,y,z,parent);o.rotation.z=Math.PI/2;return o;};
 box(15,.12,7,mat('#bdcbd0',.1,.9),0,-.18,0);box(7,.18,2.7,cast,-1,0,0);
 for(const x of [-3.7,1.5])for(const z of [-1,1]){box(.4,.22,.4,rubber,x,.18,z);cyl(.1,.1,steel,x,.34,z);}
 // Tank and connected rubber fuel line.
 const tank=box(1.7,1.3,1.4,steel,-5.5,1,0);for(const x of [-6,-5])box(.12,1.35,1.46,rubber,x,1,0);cyl(.19,.18,cast,-5.3,1.75,0);
 function line(points,m,r=.045){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));const tube=mesh(new T.TubeGeometry(curve,60,r,8,false),m);return{curve,tube};}
 const fuel=line([[-4.65,.8,0],[-4.2,.8,.8],[-3.9,2,.8],[-2.7,2.1,.5]],amber);
 const housing=box(2.4,1.65,1.35,cast,-2.4,1.3,0);const head=box(2.6,.3,1.5,steel,-2.4,2.3,0);for(let j=0;j<12;j++)box(2.62,.035,1.52,cast,-2.4,2.17+j*.035,0);
 for(const x of [-3.5,-1.3])for(const z of [-.6,.6])cyl(.07,.13,steel,x,2.52,z);
 const crank=new T.Group();crank.position.set(-2.4,.85,0);scene.add(crank);shaft(.12,3.1,steel,0,0,0,crank);
 const pistons=[],rods=[];for(let j=0;j<4;j++){const x=-3.3+j*.6,piston=cyl(.22,.28,steel,x,1.65,0);for(const y of [-.07,.02,.08]){const ring=mesh(new T.TorusGeometry(.223,.012,8,40),cast,0,y,0,piston);ring.rotation.x=Math.PI/2;}
 const rod=cyl(.065,.65,copper,x,1.15,0);pistons.push(piston);rods.push(rod);const web=shaft(.27,.16,steel,x+2.4,0,0,crank);}
 const coupling=new T.Group();coupling.position.set(-.55,.85,0);scene.add(coupling);shaft(.25,.55,steel,0,0,0,coupling);for(let j=0;j<6;j++){let a=j*Math.PI/3;shaft(.045,.6,cast,0,.2*Math.cos(a),.2*Math.sin(a),coupling);}
 const genHousing=shaft(.7,1.45,teal,.65,.85,0);for(let j=0;j<12;j++)shaft(.73,.025,cast,.03+j*.115,.85,0);
 const genRotor=new T.Group();genRotor.position.set(.65,.85,0);scene.add(genRotor);shaft(.3,1.6,steel,0,0,0,genRotor);for(let j=0;j<16;j++){const a=j*Math.PI/8;shaft(.075,1.25,copper,.65,.85+.53*Math.cos(a),.53*Math.sin(a));}
 const rotors=[genRotor];const motorHousing=shaft(.6,1.4,teal,5.5,.85,0);const motorRotor=new T.Group();motorRotor.position.set(5.5,.85,0);scene.add(motorRotor);shaft(.27,1.5,steel,0,0,0,motorRotor);shaft(.1,1.2,steel,1,0,0,motorRotor);box(.3,.1,.06,copper,.9,.12,0,motorRotor);
 for(let j=0;j<12;j++){const a=j*Math.PI/6;shaft(.065,1.2,copper,5.5,.85+.46*Math.cos(a),.46*Math.sin(a));}
 const rectifier=box(.7,.65,.9,cast,2.05,.65,-.2),dc=box(.9,.6,1.2,steel,3.1,.65,-.2),inverter=box(.7,.65,.9,cast,4.15,.65,-.2);
 for(const x of [2.05,4.15])for(let j=0;j<9;j++)box(.75,.16,.025,steel,x,1.05,-.65+j*.11);
 for(const z of [-.5,0,.5])cyl(.16,.5,teal,3.1,1.1,z);
 const electrical=line([[1.25,1,.5],[1.6,.55,1],[2.05,.6,1],[3.1,.6,1]],teal,.065);
 const motorFeed=line([[3.1,.6,1],[4.15,.6,1],[4.9,1,.5]],teal,.065);
 const battery=box(.8,.5,.7,cast,3.1,.8,-2.2);line([[3.1,.7,-.5],[3.1,.7,-2.2]],teal);const signal=line([[3.1,1.1,-2.2],[1.5,2.7,-2.2],[-2.4,2.7,-.5]],violet,.018);
 signal.tube.visible=false;const supportSignal=new T.Line(new T.BufferGeometry().setFromPoints(signal.curve.getPoints(80)),new T.LineDashedMaterial({color:'#8b5fb6',dashSize:.12,gapSize:.09}));supportSignal.computeLineDistances();scene.add(supportSignal);
 const losses=[line([[-2.4,2.6,0],[-2.4,3.5,0]],red),line([[.65,1.5,0],[.65,3,0]],red)];
 // Quantitative boundary in a separate vertical frame.
 const boundary=mesh(new T.PlaneGeometry(3.5,3.7),new T.MeshBasicMaterial({color:'#147d84',transparent:true,opacity:.07,side:T.DoubleSide}),3.65,1.5,0);boundary.rotation.y=Math.PI/2;
 const paths=[fuel,electrical,...losses,motorFeed];const pulses=paths.map((path,j)=>Array.from({length:6},(_,n)=>{const p=mesh(new T.SphereGeometry(.07,10,8),j===0?amber:j===1||j===4?teal:red);return p;}));
 // Arrowheads stay legible even when motion is off.
 for(const [index,path]of paths.entries()){const p=path.curve.getPoint(.75),t=path.curve.getTangent(.75),arrow=new T.ArrowHelper(t,p,.42,index===0?0xce942c:index===1||index===4?0x146d74:0xb73a37,.18,.15);scene.add(arrow);}
 const labels=[];for(const[text,pos]of [['Fuel tank',[-5.5,2.3,0]],['Engine',[-2.4,3,0]],['Coupling',[-.55,.3,1]],['Generator',[.65,2.3,0]],['Rectifier',[2.05,.3,1.5]],['DC link · model boundary',[3.1,2.1,0]],['Inverter',[4.15,.3,1.5]],['Motor · illustrative',[5.5,2.1,0]],['External SOC · fixed',[3.1,1.4,-2.2]]]){const el=document.createElement('span');el.className='eg-part-label';el.textContent=text;host.append(el);labels.push({el,p:new T.Vector3(...pos)});}
 const leaders=document.createElementNS('http://www.w3.org/2000/svg','svg');leaders.classList.add('eg-label-leaders');host.append(leaders);
 let sample=null,angle=0,phase=0,motion=false,cutaway=true;const focus={all:[0,1,0],engine:[-2.4,1.3,0],generator:[.65,1,0],'dc-link':[3.1,.8,0],motor:[5.5,1,0]};
 let selectedView='all';const size=()=>{const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;if(selectedView==='all')camera.position.copy(controls.target).add(new T.Vector3(9,8,13).multiplyScalar(Math.max(1,1.5/camera.aspect)));camera.updateProjectionMatrix();render();};
 function render(){if(!renderer)return;const bounds=host.getBoundingClientRect();if(bounds.bottom<0||bounds.top>innerHeight)return;renderer.render(scene,camera);const placed=[];leaders.replaceChildren();leaders.setAttribute('viewBox',`0 0 ${host.clientWidth} ${host.clientHeight}`);for(const{el,p}of labels){const v=p.clone().project(camera),w=host.clientWidth,h=host.clientHeight;const x=Math.max(48,Math.min(w-48,(v.x*.5+.5)*w));let y=Math.max(18,Math.min(h-35,(-v.y*.5+.5)*h-20));while(placed.some(q=>Math.abs(q.x-x)<95&&Math.abs(q.y-y)<24)&&y<h-25)y+=25;placed.push({x,y});el.style.left=x+'px';el.style.top=y+'px';el.hidden=v.z>1;const line=document.createElementNS('http://www.w3.org/2000/svg','line');for(const[k,value]of Object.entries({x1:x,y1:y+8,x2:(v.x*.5+.5)*w,y2:(-v.y*.5+.5)*h}))line.setAttribute(k,value);leaders.append(line);}}

 const resize=new ResizeObserver(size);resize.observe(host);controls.addEventListener('change',render);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onStatus('Graphics context lost · use the labelled dynamic schematic.');host.hidden=true;});
 host.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;e.preventDefault();const delta=camera.position.clone().sub(controls.target);if(e.key.startsWith('Arrow'))delta.applyAxisAngle(new T.Vector3(e.key.includes('Up')||e.key.includes('Down')?1:0,e.key.includes('Left')||e.key.includes('Right')?1:0,0),e.key==='ArrowLeft'||e.key==='ArrowUp'?.12:-.12);else delta.multiplyScalar(e.key==='+'?.9:1.1);camera.position.copy(controls.target).add(delta);controls.update();render();});
 onStatus('Interactive 3D ready · original parametric teaching assembly.');size();
 return{focus(key){selectedView=key;const target=focus[key]??focus.all;controls.target.set(...target);camera.position.copy(controls.target).add(new T.Vector3(...(key==='all'?[9*Math.max(1,1.5/camera.aspect),8*Math.max(1,1.5/camera.aspect),13*Math.max(1,1.5/camera.aspect)]:[3,3,5])));controls.update();render();},update(o,{active,dt=0,reset=false,angleRad=0,animate=true,cut=true}={}){sample=o;cutaway=cut;housing.visible=head.visible=genHousing.visible=motorHousing.visible=!cutaway; // Other fixed fins and windings remain visible.
 angle=animate?angleRad:0;phase=animate?o.timeS:0;
 crank.rotation.x=coupling.rotation.x=genRotor.rotation.x=angle;
 motorRotor.rotation.x=Math.min(Math.max(0,o.demandKW),Math.max(0,o.generatorPowerKW))>0?angle*.6:0;
 for(let j=0;j<4;j++){const a=angle+(j===0||j===3?0:Math.PI),r=.18,l=.65;const py=.85+r*Math.cos(a)+Math.sqrt(l*l-r*r*Math.sin(a)**2);pistons[j].position.y=py;rods[j].position.y=(py+.85+r*Math.cos(a))/2;rods[j].position.z=r*Math.sin(a)/2;rods[j].rotation.x=Math.asin(r*Math.sin(a)/l);}
 const powers=[o.fuelPowerKW,o.generatorPowerKW,o.engineLossKW,o.generatorLossKW,Math.min(Math.max(0,o.demandKW),Math.max(0,o.generatorPowerKW))];paths.forEach((path,j)=>{const power=Math.max(0,powers[j]);path.tube.material.transparent=true; // materials are shared; use flow markers for strength
 pulses[j].forEach((p,n)=>{p.visible=power>1e-9;p.scale.setScalar(.45+Math.min(1,power/30));p.position.copy(path.curve.getPoint((phase*.3+n/6)%1));});});supportSignal.visible=o.socSupportKW>0;
 host.dataset.angle=String(angle);host.dataset.time=String(o.timeS);render();},dispose(){resize.disconnect();controls.dispose();renderer.dispose();renderer=null;}};
}
