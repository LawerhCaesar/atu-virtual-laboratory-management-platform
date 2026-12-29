/* Relocate the existing controls without replacing listeners or the controller. */
const { mountInputLayout } = await import(window.YanksonAssetURL('./layout.mjs', import.meta.url));
export function mountWorkbench() {
  const get=s=>document.querySelector(s), app=get('#yp-workbench');
  const originalSimulation=get('#ys-short').closest('details');
  const bench=document.createElement('div');bench.id='ys-workbench';
  const toolbar=document.createElement('div');toolbar.id='ys-layout-toolbar';toolbar.setAttribute('aria-label','Workspace layout');
  const left=document.createElement('aside');left.id='ys-inputs';left.setAttribute('aria-label','Inputs and controls');
  const right=document.createElement('section');right.id='ys-output-pane';right.setAttribute('aria-label','Outputs and results');
  app.before(toolbar,bench);bench.append(left,right);
  const workflow=document.createElement('p');workflow.className='ys-workflow';
  workflow.textContent='1 · Check microphone → 2 · Authorise by contact → 3 · Say “Start”';left.append(workflow);
  const quick=document.createElement('div');quick.id='ys-quick-controls';
  const quickButtons=document.createElement('div');quickButtons.className='ys-quick-buttons';
  const clock=get('#ys-run').closest('section');
  quickButtons.append(get('#ys-reset'),get('#ys-stop'));quick.append(quickButtons);left.append(quick);
  function details(parent,title,id) {
    const box=document.createElement('details');box.className='ys-input-group';if(id)box.id=id;
    const summary=document.createElement('summary');summary.textContent=title;box.append(summary);parent.append(box);return box;
  }
  function step(title,id) {
    const section=document.createElement('section');section.className='ys-basic-step';section.id=id;
    const heading=document.createElement('h3');heading.textContent=title;section.append(heading);left.append(section);return section;
  }
  const micStep=step('1 · Check microphone','ys-microphone-step');
  micStep.append(get('#ya-mic-start').parentElement);
  const micHelp=document.createElement('p');micHelp.className='small';micHelp.textContent='Allow access and speak; check the waveform on the right.';micStep.append(micHelp);
  const voiceCheck=get('#yp-test-phrase');voiceCheck.textContent='Test spoken command';
  voiceCheck.className='btn btn-outline-primary';micStep.append(voiceCheck,get('#yp-local-controls'));
  const voiceHelp=document.createElement('p');voiceHelp.className='small';voiceHelp.textContent='Check recognition first: say the target phrase and read the transcript. This test never starts the engine and needs no contact hold.';micStep.append(voiceHelp);
  const padHelp=get('#yp-hold').nextElementSibling?.classList.contains('ya-help')?get('#yp-hold').nextElementSibling:null;
  const listenTip=get('#yp-listen').nextElementSibling?.classList.contains('ya-help')?get('#yp-listen').nextElementSibling:null;
  const identityTip=get('#ya-verify').nextElementSibling?.classList.contains('ya-help')?get('#ya-verify').nextElementSibling:null;
  const contactStep=step('2 · Authorise by contact','ys-contact-step');
  const identityControls=document.createElement('div');identityControls.className='ys-identity-controls';
  identityControls.append(get('#ya-verify'));if(identityTip)identityControls.append(identityTip);identityControls.append(get('#yp-practice').closest('label'));contactStep.append(identityControls);
  const controls=document.createElement('div');controls.className='ys-contact-controls';
  controls.append(get('#yp-hold'),get('#yp-contact-timer'));
  if(padHelp){controls.classList.add('ys-contact-with-help');controls.append(padHelp);}
  contactStep.append(controls);contactStep.append(get('#yp-progress'),get('#yp-contact-classification'),get('#yp-thresholds'));
  const longHint=document.createElement('p');longHint.className='small';longHint.textContent='Short release → Listen. Long hold starts directly.';contactStep.append(longHint);
  const speak=step('3 · Say “Start”','ys-speech-step');speak.querySelector('h3').id='ys-say-title';
  const listenButtons=document.createElement('div');listenButtons.className='ys-quick-buttons';
  listenButtons.append(get('#yp-listen'),get('#yp-stop-listening'));if(listenTip)listenButtons.append(listenTip);speak.append(listenButtons,get('#yp-manual-option'),get('#yp-listen-help'));
  listenButtons.append(get('#yp-finish'));
  const advanced=details(left,'Advanced settings','ys-input-advanced');
  function group(title,nodes,id) { const section=details(advanced,title,id);for(const node of nodes.filter(Boolean))section.append(node);return section; }
  group('Device registration and capabilities',[get('.ys-device-panel'),get('#yp-check'),get('#yp-capabilities')]);
  group('Optional command personalisation',[get('#yp-command').closest('section')],'ys-personalisation');
  group('Run clock and model pacing',[clock]);
  const master=get('#lab-master-reset');if(master)group('Master reset',[master.parentElement]);
  group('Simulated test events and original supervisor display',[get('#ys-short').closest('section')],'ys-simulated-inputs');
  group('Components and connections',[get('#yp-circuit')]);
  group('Electrical inputs',[get('#ya-electric-fields'),get('#ya-check').parentElement]);
  group('Calibration and supervisor faults',[get('#yp-parameters').closest('details'),get('#ys-faults')]);
  group('Guided experiments',[get('#yp-experiments').closest('details')]);
  group('Lecturer exercises',[get('#ya-exercise-title').closest('details')]);
  group('Output view and camera',[get('#ya-tab-engine').closest('nav'),get('#ya-camera-wide').parentElement]);
  const title=document.createElement('h2');title.textContent='Live response';right.append(title);
  const strip=document.createElement('div');strip.id='ys-readiness-strip';strip.setAttribute('aria-label','Current starting status');right.append(strip);
  const feedback=document.createElement('section');feedback.id='ys-live-feedback';feedback.className='content-panel';
  const feedbackTitle=document.createElement('h3');feedbackTitle.textContent='Listen and observe';
  const permission=document.createElement('output');permission.id='ys-permission-countdown';permission.setAttribute('aria-label','Voice permission remaining');
  const deviceStatus=get('#ya-device-status');
  get('.ys-device-panel').append(deviceStatus);
  const identityGuidance=document.createElement('p');identityGuidance.id='ys-identity-guidance';identityGuidance.setAttribute('role','status');
  function syncIdentityGuidance() {
    identityGuidance.textContent=get('#yp-practice').checked ? 'Practice identity selected (simulated). Device verification is not required for this practice route; use the contact pad.' : deviceStatus.textContent;
  }
  new MutationObserver(syncIdentityGuidance).observe(deviceStatus,{subtree:true,childList:true,characterData:true});
  get('#yp-practice').addEventListener('change',syncIdentityGuidance);
  syncIdentityGuidance();
  feedback.append(feedbackTitle,identityGuidance,permission,get('#yp-speech'),get('#yp-capture-progress'),get('#yp-transcript'),get('#yp-reason'),get('#yp-start-source'));
  const phraseCheck=get('#yp-phrase-check');phraseCheck.hidden=true;feedback.append(phraseCheck);
  voiceCheck.addEventListener('click',()=>{ phraseCheck.hidden=false; });
  right.append(feedback);
  mountStartReader({speak,micStep,voiceCheck,listenButtons});
  const microphone=get('#ya-microphone');right.append(microphone);microphone.querySelector('details').open=true;
  const technical=details(right,'Advanced settings · diagnostics and records','ys-output-advanced');
  details(technical,'Microphone sample bytes (diagnostic)','ys-microphone-bytes').append(get('#ya-mic-bytes'));
  const oldStatus=get('.yp-status-grid');
  const detailed=details(technical,'Detailed readiness, contact and latest decision','ys-status-details');detailed.append(oldStatus);
  for(const selector of ['#yp-contact-result','#yp-diagnostic-count','#ys-contact','#ys-auth','#ys-reject']) detailed.append(get(selector));
  const latestSpeech=document.createElement('p');latestSpeech.id='ys-latest-speech';latestSpeech.className='small';technical.append(latestSpeech);
  const wiring=get('.yp-diagram-scroll');get('#ya-circuit-panel').prepend(wiring);get('#ya-circuit-panel').append(get('#yp-wiring-status'));
  const results=get('#ya-results');right.insertBefore(results,technical);
  technical.append(get('#ya-signals-panel'),get('#ya-circuit-panel'),get('#ys-supervisor'),get('#ys-chart').closest('section'),get('#ys-results'));
  const guideDownload=get('#ya-learning a[download]');if(guideDownload)technical.append(guideDownload);
  for(const name of ['signals','circuit'])get('#ya-tab-'+name).addEventListener('click',()=>{technical.open=true;});
  const stateOutputs=[];
  function refresh(row=window.YanksonLab.row) {
    syncIdentityGuidance();
    const metadata=window.YanksonPractical.readiness();
    const values=[['Identity',get('#yp-identity-source').textContent.replace('Identity: ','')],['Engine',get('#yp-engine-state').textContent.replace('Virtual engine: ','')],['Starter',row[3]?'ON':'OFF'],['Run supply',row[7]?'ON':'OFF']];
    if(!stateOutputs.length) for(const [label] of values){const card=document.createElement('div'),name=document.createElement('strong'),value=document.createElement('span');name.textContent=label;card.append(name,value);strip.append(card);stateOutputs.push(value);}
    values.forEach((entry,i)=>stateOutputs[i].textContent=entry[1]);
    permission.textContent=metadata.permissionSecondsRemaining>0?metadata.permissionSecondsRemaining.toFixed(1)+' s voice permission remaining':'No current voice permission';
    get('#ys-say-title').textContent='3 · Say “'+metadata.activeCommand+'”';
    workflow.textContent='1 · Check microphone → 2 · Authorise by contact → 3 · Say “'+metadata.activeCommand+'”';
    latestSpeech.textContent=get('#yp-transcript').textContent+' · '+get('#yp-diagnostic-count').textContent;
  }
  for(const name of ['permission','sample','microphone','evidence','command','pause','reset','stop','run-start','speech-status'])window.addEventListener('yankson:'+name,event=>refresh(name==='sample'?event.detail:undefined));
  refresh();mountInputLayout(bench,left,toolbar);
  const guideLauncher=get("#tour-launch");if(guideLauncher)toolbar.append(guideLauncher);
  app.hidden=true;app.setAttribute('aria-hidden','true');
  // The original wrapper is now empty; retain only the moved controls.
  if(originalSimulation && !originalSimulation.querySelector('input,button,section'))originalSimulation.remove();
  window.dispatchEvent(new Event('yankson:workbench-ready'));
}

export function mountStartReader({speak,micStep,voiceCheck,listenButtons}) {
  const get=s=>document.querySelector(s);
  const el=(type,id,style={})=>{
    const node=document.createElement(type);
    node.id=id;
    Object.assign(node.style,style);
    return node;
  };
  function reader(parent, after, prefix) {
    const panel=el('div',prefix,{
      margin:'0.45rem 0',padding:'0.65rem 0.8rem',background:'#eff6ff',color:'#132f47',
      borderLeft:'4px solid #326689',borderRadius:'0.5rem',overflowWrap:'anywhere',minHeight:'4rem'
    });
    panel.setAttribute('role','status'); panel.setAttribute('aria-atomic','false');
    const title=el('strong',prefix+'-title',{display:'block'});
    const message=el('span',prefix+'-message',{display:'block'});
    const words=el('span',prefix+'-preview',{display:'block',fontStyle:'italic'});
    const timer=el('span',prefix+'-time',{display:'block',fontVariantNumeric:'tabular-nums'});
    timer.setAttribute('aria-live','off'); words.setAttribute('aria-live','off');
    panel.append(title,message,words,timer); after.after(panel);
    title.textContent=prefix==='ys-test-reader'?'Test only · Voice reader':'Voice reader';
    message.textContent='Wait for Ready before speaking.';
    return {panel,title,message,words,timer};
  }
  // Keep one reader at each initiating control. Reparenting a reader from
  // Step 1 to Step 3 changes content above Listen and triggers scroll anchoring.
  const production=reader(speak,listenButtons,'ys-reader');
  const diagnostic=reader(micStep,voiceCheck,'ys-test-reader');
  const {panel,title,message,words,timer}=production;
  const finish=get('#yp-finish');
  const diagnosticFinish=el('button','ys-test-finish');
  diagnosticFinish.type='button'; diagnosticFinish.className='btn btn-outline-primary';
  diagnosticFinish.textContent='Finish test phrase'; diagnosticFinish.hidden=true;
  diagnosticFinish.onclick=()=>finish.onclick(); voiceCheck.after(diagnosticFinish);
  const labels={
    REQUESTING:'Requesting microphone', 'STARTING SERVICE':'Connecting…',
    LISTENING:'Ready · speak now', SPEECH:'Speech detected', PROCESSING:'Reading speech…',
    RESULT:'Final words', NO_RESULT:'No final words', NO_MATCH:'No match',
    ERROR:'Recognition error', CANCELLED:'Cancelled', UNSUPPORTED:'Unavailable',
    SESSION_TIMEOUT:'Timed out',STARTUP_TIMEOUT:'Could not start'
  };
  function showSpeech(){
    const {state,mode,message:detail}=get('#yp-speech').dataset;
    const testing=mode==='diagnostic', current=testing?diagnostic:production;
    const idle=!labels[state];
    current.panel.dataset.state=state||'NOT RUN';
    current.panel.style.borderLeftColor=['SPEECH','LISTENING'].includes(state)?'#00775e':
      ['NO_RESULT','NO_MATCH','UNSUPPORTED','ERROR'].includes(state)?'#ad5315':'#326689';
    current.title.textContent=(testing?'Test only · ':'')+(labels[state]||'Voice reader');
    current.message.textContent=idle?'Wait for Ready before speaking.':detail;
    if(idle || !get('#yp-listen').disabled || state==='REQUESTING')current.words.textContent='';
    diagnosticFinish.hidden=!(testing && !finish.hidden);
    diagnosticFinish.disabled=finish.disabled;
    if(testing)finish.hidden=true;
  }
  window.addEventListener('yankson:speech-preview',e=>{
    const current=get('#yp-speech').dataset.mode==='diagnostic'?diagnostic:production;
    current.words.textContent=e.detail?.text?'Preview only · “'+e.detail.text+'”':'';
  });
  window.addEventListener('yankson:speech-status',showSpeech);
  window.addEventListener('yankson:voice-decision',({detail})=>{
    if(!detail.accepted)message.textContent='Words matched. The controller refused the voice request. Check the voice circuit and permission.';
    else if(window.YanksonLab.row[1]!==2 && window.YanksonLab.row[1]!==3)
      message.textContent='Voice accepted. Cranking is blocked. Check CAN and the start conditions.';
  });
  showSpeech();

  // A non-modal display. Only controller transitions can open it.
  const popup=el('aside','ys-start-monitor',{
    position:'fixed',right:'0.8rem',bottom:'0.8rem',zIndex:'1050',
    maxWidth:'min(22rem, calc(100vw - 1.6rem))',boxSizing:'border-box',borderRadius:'0.85rem',
    background:'#102e43',color:'#fff',border:'1px solid #6bbfa8',padding:'0.85rem 1rem',
    boxShadow:'0 8px 24px #0b142840',overflowWrap:'anywhere'
  });
  popup.hidden=true;
  popup.setAttribute('aria-label','Virtual engine response');
  const close=el('button','ys-monitor-close',{float:'right',marginLeft:'0.7rem',border:'1px solid #8ca9bd',
    background:'transparent',color:'#fff',borderRadius:'0.35rem',padding:'0.15rem 0.5rem'});
  close.textContent='Close';
  close.type='button';
  close.onclick=()=>{popup.hidden=true;};
  const state=el('strong','ys-monitor-state',{display:'block',color:'#7de2c4'});
  state.setAttribute('role','status');
  const source=el('div','ys-monitor-source',{fontSize:'0.9rem'});
  const rpm=el('div','ys-monitor-rpm',{fontSize:'1.25rem',fontVariantNumeric:'tabular-nums'});
  const outputs=el('div','ys-monitor-outputs');
  popup.append(close,state,source,rpm,outputs);
  document.body.append(popup);
  window.addEventListener('yankson:permission',()=>{
    timer.textContent='No current voice permission';
    if(production.panel.dataset.state==='RESULT')production.title.textContent='Last transcript';
  });
  let previous=0;
  window.addEventListener('yankson:sample',({detail:r})=>{
    const info=window.YanksonPractical.readiness();
    const time=info.permissionSecondsRemaining;
    const clock=time>0 ? time.toFixed(1)+' s of voice permission left':'No current voice permission';
    if(timer.textContent!==clock)timer.textContent=clock;
    const next=r[1];
    if((next===2 || next===3) && previous!==2 && previous!==3)popup.hidden=false;
    const stop=window.YanksonLab.stopStatus;
    if(!stop && (next===0 || next===1)){popup.hidden=true;state.textContent='';}
    if(!popup.hidden || stop) {
      const caption=stop?stop.message:next===2?'Virtual engine · CRANKING':next===3?'Virtual engine · RUNNING':'Virtual engine · FAULT';
      if(state.textContent!==caption)state.textContent=caption;
      state.style.color=next===4?'#ffc98b':'#7de2c4';
      source.textContent='Source · '+info.startSource;
      rpm.textContent=r[5] && Number.isFinite(r[4])?Math.round(r[4])+' rpm':'RPM unavailable';
      outputs.textContent='Starter '+(r[3]?'ON':'OFF')+' · Run supply '+(r[7]?'ON':'OFF');
    }
    previous=next;
  });
  window.addEventListener('yankson:run-start',()=>{
    previous=0;
    popup.hidden=true;
    for(const current of [production,diagnostic]){current.words.textContent='';current.title.textContent='Voice reader';current.message.textContent='Wait for Ready before speaking.';}
    diagnosticFinish.hidden=true;
    showSpeech();
  });
}
