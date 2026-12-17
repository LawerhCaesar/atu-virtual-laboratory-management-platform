// Run with Node 22+ and the three patched scripts, engine.js and layout.mjs.
// No browser, credentials, network service, live microphone or hardware required.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const js=path.resolve(process.argv[2]||path.join(__dirname,'candidate'));
const base=path.resolve(process.argv[3]||js);
const at=(dir,name)=>path.join(dir,name);
const read=(dir,name)=>fs.readFileSync(at(dir,name),'utf8');
const observed=JSON.parse(read(__dirname,'Yankson_Test_Evidence.json')).liveSpeechCheck;
const checks=[];
let mount;
function trial(name,fn){
  const h=setup();
  fn(h);
  checks.push(name);
  console.log('PASS  '+name);
}
function setup(){
  const nodes=new Map(),events=[],recognitions=[],timeouts=new Map();
  let time=0,next=0,model,input,calls=0,extraMs=0;
  class Hub{
    handlers={};
    addEventListener(key,fn){(this.handlers[key]??=[]).push(fn)}
    dispatchEvent(e){for(const fn of this.handlers[e.type]||[])fn(e)}
  }
  class Element extends Hub{
    style={};dataset={};textContent='';value='';hidden=false;disabled=false;checked=false;
    set id(s){this._id=s;nodes.set('#'+s,this)}
    get id(){return this._id}
    append(...kids){for(const kid of kids)if(typeof kid==='object')kid.parentElement=this}
    before(...kids){for(const kid of kids)kid.parentElement=this.parentElement}
    after(...kids){for(const kid of kids)kid.parentElement=this.parentElement}
    setAttribute(k,v){this[k]=v}
    querySelector(s){return get(s)}
    insertAdjacentHTML(){}
    scrollIntoView(){throw Error('Never force scrolling')}
    focus(){throw Error('Never force focus')}
  }
  const get=id=>{if(!nodes.has(id)){const n=new Element();n.id=id.slice(1);n.parentElement=new Element()}return nodes.get(id)};
  const doc=Object.assign(new Hub(),{body:new Element(),querySelector:get,querySelectorAll:()=>[],createElement:()=>new Element(),createTextNode:s=>s});
  const win=new Hub();
  global.window=win;global.document=doc;
  const fire=(key,detail)=>win.dispatchEvent({type:'yankson:'+key,detail});
  class Speech {
    constructor(){recognitions.push(this)}
    start(){this.started=true}
    abort(){this.aborted=true}
    stop(){this.stops=(this.stops||0)+1}
    send(...parts){this.onresult({results:parts.map(([transcript,isFinal=true,alternate])=>Object.assign([{transcript},{transcript:alternate}],{isFinal}))})}
    begin(){this.onstart();this.onaudiostart();this.onsoundstart();this.onspeechstart()}
    end(){this.onspeechend();this.onsoundend();this.onaudioend();this.onend()}
  }
  win.SpeechRecognition=Speech;
  win.localStorage={getItem(){return null},setItem(){}};
  const ctx=vm.createContext({document:doc,window:win,console,Event,CustomEvent,localStorage:win.localStorage,
    performance:{now:()=>time+extraMs},requestAnimationFrame:()=>1,cancelAnimationFrame(){},
    setTimeout:(fn,ms)=>{timeouts.set(++next,{fn,ms});return next},clearTimeout:k=>timeouts.delete(k)});
  function load(dir,file){vm.runInContext(read(dir,file),ctx,{filename:file})}
  load(base,'engine.js');load(js,'speech.js');
  const E=ctx.YanksonEngine;
  win.YanksonEvidence={add:(type,data)=>events.push({type,data}),snapshot:()=>({trials:[]})};
  const lab=win.YanksonLab={runId:'check',generation:1,playing:true,parameters:E.defaults.slice(),debt:0,
    start(){lab.playing=true},syncClock(){},
    pause(){lab.playing=false;fire('pause')},
    get time(){return lab.row[0]},
    step(){
      const u=input.slice();
      win.YanksonPractical?.mapInputs(u);
      lab.row=model.step(u);
      input[1]=0; time=Math.round(lab.time*1000);
      fire('tick',lab.row);fire('sample',lab.row);
    },
    contact(down,match=0){input[0]=Number(down);input[1]=match;lab.step()},
    voice(when){calls++;input[2]++;input[3]=when;input[4]=1;lab.step()},
    reset(){model=E.createEngine();input=E.defaultInput();lab.generation++;lab.runId='check-'+lab.generation;fire('run-start');if(lab.row)lab.step()}
  };
  get('#ys-speed').value='1';
  load(js,'practical.js');
  const speak=new Element(),micStep=new Element(),listenButtons=new Element();
  speak.append(listenButtons,get('#yp-manual-option'));
  listenButtons.append(get('#yp-listen'),get('#yp-finish'));
  micStep.append(get('#yp-test-phrase'));
  mount({speak,micStep,listenButtons,voiceCheck:get('#yp-test-phrase')});
  get('#yp-practice').checked=true;get('#yp-practice').onchange();
  const click=s=>get('#yp-'+s).onclick();
  const steps=n=>{for(let i=0;i<n;i++)lab.step()};
  const until=t=>{const d=Math.round((t-lab.time)*100);assert.ok(d>=0);steps(d)};
  const hold=(n=45)=>{
    const pad=get('#yp-hold'),key={key:' ',preventDefault(){}};
    pad.onkeydown(key);steps(n-1);pad.onkeyup(key);
  };
  // Real speech arrives after the authorisation sample. Same-sample events are stale.
  const auth=()=>{hold();assert.equal(lab.row[2],1);steps(25)};
  const listen=(diagnostic=false,manual=false)=>{
    if(manual&&get('#yp-manual-option').hidden){click('listen');const failed=recognitions.at(-1);failed.begin();failed.end();}
    get('#yp-manual').checked=manual;
    const n=recognitions.length;
    click(diagnostic?'test-phrase':'listen');
    assert.equal(recognitions.length,n+1);
    return recognitions.at(-1);
  };
  return {get,win,fire,events,lab,steps,until,click,listen,hold,auth,recognitions,
    late:ms=>{extraMs+=ms},calls:()=>calls,timeout:ms=>[...timeouts.values()].find(t=>t.ms===ms).fn(),
    popup:get('#ys-start-monitor'),title:get('#ys-reader-title'),message:get('#ys-reader-message'),words:get('#ys-reader-preview')};
}
async function main(){
  global.window={YanksonAssetURL:()=>pathToFileURL(at(base,'layout.mjs')).href};
  mount=(await import(pathToFileURL(at(js,'workbench.mjs')).href)).mountStartReader;
  assert.equal(typeof mount,'function');
  assert.doesNotMatch(read(js,'workbench.mjs'),/\b(?:scrollIntoView|scrollTo|scrollBy|focus)\s*\(/);
  trial('Capture 25 timing and all three observed NO_RESULT sequences',h=>{
    for(const t of observed.trials){
      const count=Math.round(t.pressModelSeconds*100);
      h.until(t.authorized-(count+1)/100);h.hold(count);
      assert.equal(h.lab.row[2],1);
      assert.equal(+h.lab.time.toFixed(2),t.authorized);
      h.until(t.timeline.REQUESTING);const rec=h.listen();
      for(const [event,at] of Object.entries(t.timeline)){
        if(['REQUESTING','NO_RESULT'].includes(event))continue;
        h.until(at);rec['on'+event]();
      }
      assert.match(h.message.textContent,/Speech was detected.*no final transcript/i);
      assert.equal(h.get('#yp-manual-option').hidden,false);
      assert.equal(h.lab.row[2],1);
      h.until(t.locked);assert.equal(h.lab.row[2],0);
      assert.match(h.get('#yp-reason').textContent,/Speech was detected.*expired/i);

      assert.equal(h.popup.hidden,true);
    }
    assert.equal(h.calls(),0);
    assert.equal(h.events.filter(e=>e.type==='speech'&&e.data.code==='NO_RESULT').length,3);
    assert.equal(h.events.filter(e=>e.type==='speech-attempt').length,0);
  });
  trial('A diagnostic match cannot start the engine or leave stale words on a retry',h=>{
    const a=h.listen(true);a.begin();a.send(['Start']);
    assert.match(h.get('#yp-transcript').textContent,/Start/);
    const b=h.listen(true);assert.equal(h.get('#yp-transcript').textContent,'');
    b.begin();b.end();assert.doesNotMatch(h.get('#yp-transcript').textContent,/Start/);
    assert.equal(h.calls(),0);assert.ok(h.popup.hidden);
  });
  trial('No permission blocks a microphone request',h=>{
    h.click('listen');assert.equal(h.recognitions.length,0);assert.match(h.get('#yp-listen-help').textContent,/Unavailable/);
  });
  trial('Inline Ready, speech, ephemeral partial, final match, cranking and running',h=>{
    h.auth();const r=h.listen();assert.match(h.title.textContent,/Connecting/);
    r.onstart();assert.match(h.title.textContent,/Ready/);r.onaudiostart();r.onspeechstart();
    assert.match(h.title.textContent,/Speech detected/);
    r.send(['Star',false]);assert.match(h.words.textContent,/Preview only.*Star/);assert.ok(h.popup.hidden);
    r.send([' START! ']);r.onend();r.send(['Start']);
    assert.equal(h.words.textContent,'');assert.equal(h.calls(),1);assert.equal(h.lab.row[14],1);
    assert.ok(!h.popup.hidden);assert.match(h.get('#ys-monitor-state').textContent,/CRANKING/);
    assert.match(h.get('#ys-monitor-source').textContent,/accepted voice/);
    h.steps(200);assert.match(h.get('#ys-monitor-state').textContent,/RUNNING/);
    assert.match(h.get('#ys-monitor-outputs').textContent,/Starter OFF.*Run supply ON/);
    assert.match(h.get('#ys-monitor-rpm').textContent,/rpm/);
    h.get('#ys-monitor-close').onclick();h.steps(3);assert.ok(h.popup.hidden);
  });
  trial('Interim-only text is never accepted, saved or retained',h=>{
    h.auth();const r=h.listen();r.begin();r.send(['private draft',false]);r.end();
    assert.doesNotMatch(JSON.stringify(h.events),/private draft/);assert.equal(h.words.textContent,'');
    assert.match(h.message.textContent,/Incomplete/);assert.equal(h.calls(),0);
  });
  trial('Manual retry requests finalisation and waits for end and all final words',h=>{
    h.auth();const first=h.listen();first.begin();first.end();const r=h.listen(false,true);
    assert.equal(r.continuous,true);r.begin();r.send(['Start',false]);
    assert.equal(h.get('#yp-finish').hidden,false);h.click('finish');h.click('finish');
    assert.equal(r.stops,1);r.send(['Start']);assert.equal(h.calls(),0);r.end();
    assert.equal(h.calls(),1);assert.equal(h.lab.row[14],1);assert.equal(h.get('#yp-manual').checked,false);
  });
  trial('An extra word in a later manual segment rejects the full phrase',h=>{
    h.auth();const r=h.listen(false,true);r.begin();r.send(['Start']);r.send(['Start'],['later']);h.click('finish');r.end();
    assert.equal(h.calls(),0);assert.match(h.message.textContent,/NO MATCH/);assert.ok(h.popup.hidden);
  });
  trial('Manual mode cannot start without Finish phrase',h=>{
    h.auth();const r=h.listen(false,true);r.begin();r.send(['Start']);r.end();assert.equal(h.calls(),0);
  });
  trial('An unfinished ending invalidates an earlier manual prefix',h=>{
    h.auth();const r=h.listen(false,true);r.begin();r.send(['Start']);r.send(['Start'],['later',false]);h.click('finish');r.end();
    assert.equal(h.calls(),0);assert.ok(h.popup.hidden);
  });
  trial('Wrong first alternative, empty finals and punctuation cannot start',h=>{
    h.auth();
    for(const item of [['Stop',true,'Start'],[''],['?!'],[undefined]]){
      const r=h.listen();r.begin();r.send(item);r.end();assert.equal(h.calls(),0);assert.ok(h.popup.hidden);
    }
  });
  trial('Late callbacks after cancellation cannot affect a new request',h=>{
    h.auth();const a=h.listen();a.begin();h.click('stop-listening');const b=h.listen();b.begin();
    a.send(['Start']);a.onend();assert.match(h.title.textContent,/Speech detected/);b.end();assert.equal(h.calls(),0);
  });
  trial('Expiry while waiting for a manual final discards that result',h=>{
    h.auth();const r=h.listen(false,true);r.begin();h.click('finish');h.steps(1001);r.send(['Start']);r.onend();
    assert.equal(h.calls(),0);assert.ok(h.popup.hidden);
  });
  trial('Browser service errors and watchdog timeouts remain distinct',h=>{
    h.auth();const a=h.listen();a.onerror({error:'network'});a.onend();assert.match(h.message.textContent,/network/);
    h.listen();h.timeout(8000);assert.equal(h.get('#yp-speech').dataset.state,'STARTUP_TIMEOUT');
    const b=h.listen();b.begin();h.timeout(20000);assert.equal(h.get('#yp-speech').dataset.state,'SESSION_TIMEOUT');assert.equal(h.calls(),0);
  });
  trial('A changed clock rejects a matching transcript',h=>{
    h.auth();const r=h.listen();r.begin();h.late(350);r.send(['Start']);assert.equal(h.calls(),0);assert.ok(h.popup.hidden);
  });
  trial('Reset and pause prevent stale speech and clear the monitor',h=>{
    h.auth();const a=h.listen();a.begin();h.lab.pause();a.send(['Start']);assert.equal(h.calls(),0);
    h.lab.reset();h.auth();const b=h.listen();b.begin();h.lab.reset();b.send(['Start']);
    assert.equal(h.calls(),0);assert.ok(h.popup.hidden);assert.equal(h.words.textContent,'');
  });
  trial('Matching words with the voice wire disconnected never open the engine panel',h=>{
    const wire=h.get('#yp-wire-voice');wire.checked=false;wire.onchange();
    h.auth();const r=h.listen();r.begin();r.send(['Start']);
    assert.equal(h.lab.row[14],0);assert.ok(h.popup.hidden);
    assert.match(h.message.textContent,/refused/);
  });
  trial('Invalid CAN prevents cranking even after an accepted command',h=>{
    const wire=h.get('#yp-wire-canh');wire.checked=false;wire.onchange();
    h.auth();const r=h.listen();r.begin();r.send(['Start']);
    assert.equal(h.lab.row[5],0);assert.equal(h.lab.row[14],1);
    assert.equal(h.lab.row[3],0);assert.ok(h.popup.hidden);assert.match(h.message.textContent,/CAN/);
  });
  trial('A matching personalised diagnostic and the active phrase stay separate',h=>{
    h.get('#yp-command').value='Hey Start';
    const a=h.listen(true);a.begin();a.send(['hey, start!']);
    assert.equal(h.calls(),0);assert.equal(h.win.YanksonPractical.readiness().activeCommand,'Start');
    h.click('save');assert.equal(h.win.YanksonPractical.readiness().activeCommand,'Hey Start');
    h.auth();const b=h.listen();b.begin();b.send(['Start']);assert.equal(h.calls(),0);
    const c=h.listen();c.begin();c.send(['hey START']);assert.equal(h.calls(),1);assert.equal(h.lab.row[14],1);
  });
  trial('Direct long contact is labelled independently of voice',h=>{
    h.hold(185);assert.equal(h.calls(),0);assert.ok(!h.popup.hidden);
    assert.match(h.get('#ys-monitor-source').textContent,/long contact/);
    h.lab.reset();assert.ok(h.popup.hidden);
  });
  trial('The open monitor reports the real crank-deadline fault after CAN feedback is lost',h=>{
    h.auth();const r=h.listen();r.begin();r.send(['Start']);
    assert.match(h.get('#ys-monitor-state').textContent,/CRANKING/);
    const wire=h.get('#yp-wire-canh');wire.checked=false;wire.onchange();h.steps(310);
    assert.equal(h.lab.row[1],4);assert.match(h.get('#ys-monitor-state').textContent,/FAULT/);
    assert.match(h.get('#ys-monitor-outputs').textContent,/Starter OFF/);
  });
  console.log(checks.length+' checks passed. Browser events are simulated. No human speech was recognised by these checks.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
