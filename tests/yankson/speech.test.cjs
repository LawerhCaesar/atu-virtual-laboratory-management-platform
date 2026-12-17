const {test}=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../../static/js/yankson/speech.js');
function harness(){
 const calls={statuses:[],events:[],results:[],progress:[],previews:[]};
 const recognition={start(){this.onstart();},abort(){this.onend?.();}};
 const speech=create({recognitionFactory:()=>recognition,status:(...s)=>calls.statuses.push(s),event:e=>calls.events.push(e),result:r=>calls.results.push(r),progress:p=>calls.progress.push(p),preview:p=>calls.previews.push(p)});
 return {recognition,speech,calls};
}
test('partial words are visible but cannot issue a command; only the final result is consumed once',()=>{
 const {recognition:r,speech,calls}=harness();speech.start('production','Start');
 assert.equal(r.interimResults,true);
 r.onaudiostart();r.onsoundstart();r.onspeechstart();
 r.onresult({results:[Object.assign([{transcript:'start'}],{isFinal:false})]});
 assert.equal(calls.results.length,0);assert.equal(calls.previews.at(-1),'start');
 assert.ok(!JSON.stringify(calls.events).includes('transcript'));
 assert.equal(speech.active.interim,undefined);
 assert.equal(calls.progress.at(-1).speechDetected,true);
 r.onresult({results:[Object.assign([{transcript:'Start!'}],{isFinal:true})]});
 assert.equal(calls.results.length,1);assert.equal(calls.results[0].matched,true);
 r.onresult({results:[Object.assign([{transcript:'Start'}],{isFinal:true})]});
 assert.equal(calls.results.length,1);
});
test('speech without a final transcript reports the service failure and never issues a command',()=>{
 const {recognition:r,speech,calls}=harness();speech.start('diagnostic','Start');
 r.onaudiostart();r.onsoundstart();r.onspeechstart();r.onend();
 assert.equal(calls.results.length,0);assert.equal(calls.statuses.at(-1)[0],'NO_RESULT');
 assert.match(calls.statuses.at(-1)[1],/Speech was detected/);
 assert.equal(calls.events.at(-1).speechDetected,true);
});
test('cancelled requests cannot leak partial words or final commands into a new attempt',()=>{
 const {recognition:r,speech,calls}=harness();speech.start('diagnostic','Start');speech.cancel();
 const count=calls.progress.length;
 r.onresult({results:[Object.assign([{transcript:'start'}],{isFinal:false})]});
 r.onresult({results:[Object.assign([{transcript:'start'}],{isFinal:true})]});
 assert.equal(calls.progress.length,count);assert.equal(calls.results.length,0);
});

test('on-device cancellation closes a microphone stream that resolves late',async()=>{
 const vm=require('node:vm');const fs=require('node:fs');let resolveMedia,stopped=0,started=0;
 const context={setTimeout,clearTimeout,queueMicrotask,addEventListener(){},navigator:{mediaDevices:{getUserMedia:()=>new Promise(resolve=>resolveMedia=resolve)}},Vosk:{Model:class{constructor(){this.ready=true;}on(name,callback){if(name==='load')queueMicrotask(()=>callback({result:true}));}terminate(){}}}};
 vm.createContext(context);vm.runInContext(fs.readFileSync('static/js/yankson/local-recognition.js','utf8'),context);
 await context.YanksonLocalSpeech.prepare('library','model');
 const recognition=new context.YanksonLocalSpeech.Recognition();recognition.onstart=()=>started++;
 recognition.start();recognition.abort();resolveMedia({getTracks:()=>[{stop(){stopped++;}}]});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(stopped,1);assert.equal(started,0);
});

test('manual finish waits for end, combines cumulative finals and ignores secondary alternatives',()=>{
 const {recognition:r,speech,calls}=harness();r.stop=function(){this.stopped=true};
 speech.start('production','Start',{manualFinish:true});
 r.onresult({results:[Object.assign([{transcript:'start'}],{isFinal:true})]});
 assert.equal(calls.results.length,0);assert.equal(r.continuous,true);
 assert.equal(speech.finishPhrase(),true);assert.equal(r.stopped,true);assert.equal(calls.results.length,0);
 r.onresult({results:[Object.assign([{transcript:'start'}],{isFinal:true}),Object.assign([{transcript:'now'}],{isFinal:true})]});
 r.onend();assert.equal(calls.results.length,1);assert.equal(calls.results[0].phrase,'start now');assert.equal(calls.results[0].matched,false);
});
test('a pending interim invalidates a final prefix and provisional words never enter evidence',()=>{
 const {recognition:r,speech,calls}=harness();r.stop=()=>{};
 speech.start('production','Start',{manualFinish:true});
 r.onresult({results:[Object.assign([{transcript:'start'}],{isFinal:true}),Object.assign([{transcript:'private provisional token'}],{isFinal:false})]});
 assert.equal(calls.previews.at(-1),'private provisional token');
 speech.finishPhrase();r.onend();assert.equal(calls.results.length,0);
 assert.equal(calls.statuses.at(-1)[0],'NO_RESULT');assert.equal(calls.previews.at(-1),'');
 assert.ok(!JSON.stringify(calls.events).includes('private provisional token'));
});
test('manual end without Finish, empty finals and secondary matching words cannot issue a command',()=>{
 for(const manual of [true,false]){
  const {recognition:r,speech,calls}=harness();speech.start('production','Start',{manualFinish:manual});
  r.onresult({results:[Object.assign([{transcript:''},{transcript:'start'}],{isFinal:true})]});r.onend();
  assert.equal(calls.results.length,0);
 }
 const {recognition:r,speech,calls}=harness();speech.start('production','Start',{manualFinish:true});
 r.onresult({results:[Object.assign([{transcript:'start'}],{isFinal:true})]});r.onend();assert.equal(calls.results.length,0);
});
