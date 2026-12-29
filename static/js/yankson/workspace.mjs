// Keep every controller lookup and event listener on the original light DOM nodes.
// Slots position them in the approved display without creating another input path.
export function mountWorkspace(host, {paths, legacy, electrical, warning, on}) {
  const get = id => document.getElementById(id);
  const shadow = host.shadowRoot;
  const ui = id => shadow.getElementById(id);
  const slot = (name, ...nodes) => {
    for (const node of nodes) {
      node.slot = name;
      host.append(node);
    }
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='finger'?1.25:1.75}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  shadow.querySelectorAll('[data-icon]').forEach(node => node.innerHTML = icon(node.dataset.icon));
  const drawer = get('ys-inputs'), toggle = get('ys-input-toggle');
  const model=window.YanksonLab, range=ui('runSeconds');
  function showDuration(){
    const s=model.duration, locked=model.durationLocked;
    range.value=s;
    ui('runValue').textContent=[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');
    const m=Math.floor(s/60), sec=s%60;
    range.setAttribute('aria-valuetext',[m?m+' minute'+(m===1?'':'s'):'',sec?sec+' second'+(sec===1?'':'s'):''].filter(Boolean).join(' '));
    ui('runHint').textContent=locked?'Reset to choose a new duration.':'Timing starts when the engine reaches Running.';
    range.disabled=locked;
    ui('runMinus').disabled=locked||s===1;
    ui('runPlus').disabled=locked||s===1800;
  }
  function adjust(s){if(!model.durationLocked)model.setDuration(s);showDuration()}
  on(range,'input',()=>adjust(range.valueAsNumber));
  on(ui('runMinus'),'click',()=>adjust(model.duration-1));
  on(ui('runPlus'),'click',()=>adjust(model.duration+1));
  on(window,'yankson:sample',()=>{if(range.disabled!==model.durationLocked)showDuration()});
  showDuration();
  const toolbar = get('ys-layout-toolbar');
  const lab = get('yl');
  const width = get('ys-input-width');
  const sync = () => {
    ui('inputs').hidden = drawer.hidden;
    ui('advanced').setAttribute('aria-expanded', String(!drawer.hidden));
    ui('atu-shaft-lab').style.setProperty('--pane', width.value+'px');
  };
  ui('reset').onclick = () => get('ys-reset').click();
  ui('advanced').onclick = () => toggle.click();
  ui('close').onclick = () => { toggle.click(); ui('advanced').focus(); };
  on(toggle,'click',sync);
  on(width,'input',sync);
  on(host,'keydown',e=>{
    if(e.key==='Escape' && e.composedPath()[0]!==ui('more') && !drawer.hidden && !e.defaultPrevented) ui('close').click();
  });
  const dialog = document.createElement('dialog');
  dialog.id='ys-guide-overlay';
  dialog.setAttribute('aria-labelledby','ys-guide-heading');
  dialog.innerHTML='<button type="button" class="btn btn-outline-primary float-end">Close</button><h2 id="ys-guide-heading">Lab guide and navigation</h2><p></p>';
  dialog.querySelector('button').onclick=()=>dialog.close();
  ui('guide').onclick=()=>{
    dialog.querySelector('p').textContent=ui('note').textContent;
    dialog.showModal();
  };
  const main=get('main-content');
  document.body.append(dialog);
  for (const node of [...main.children]) {
    if (!['SCRIPT','LINK','TEMPLATE'].includes(node.tagName) &&
        !['ys-layout-loading','ys-layout-source','simulation-walkthrough'].includes(node.id)) dialog.append(node);
  }
  for (const node of document.querySelectorAll('body > nav, body > footer, #tour-launch')) dialog.append(node);
  get('tour-launch')?.addEventListener('click',()=>dialog.close());
  const monitor=get('ys-start-monitor');
  if(monitor) drawer.prepend(monitor);
  drawer.prepend(toolbar.querySelector('.ys-width-control'),get('ys-contact-step'),get('ys-speech-step'),get('ys-microphone-step'));
  drawer.append(lab.querySelector('.bottom'),get('yl-marks'),get('yl-note'),get('yl-terminal'),electrical,get('yl-compare'),warning,legacy);
  const task=get('task-capture');
  if(task) drawer.prepend(task);
  const draft=get('yp-command'), group=draft.closest('section');
  const save=get('yp-save').parentElement, match=get('yp-phrase-check');
  const options=document.createElement('label');
  options.innerHTML='<input type="checkbox" id="yp-hints"> Suggest the phrase to supported browser recognisers (optional)';
  options.hidden=!window.SpeechRecognitionPhrase;
  on(options.firstChild,'change',()=>draft.dispatchEvent(new Event('input')));
  match.hidden=false;
  const notice=document.createElement('p');
  notice.textContent='Browser speech may send audio to the provider. Choose on-device voice for local processing. Testing or listening shares the transcript and timing with this experiment. No audio is saved.';
  group.querySelector('h3').textContent='Personal command · draft';
  const levelOption=document.createElement('label');
  levelOption.innerHTML='<input type="checkbox" id="yp-meter"> Measure microphone level and clipping during browser phrase tests (optional, no recording)';
  group.append(levelOption);
  group.append(get('yp-active-command'),get('yp-local-controls'),notice,options,get('yp-test-phrase'),get('ys-test-finish'),get('ys-test-reader'),match,save);
  get('ys-microphone-step').append(get('ys-personalisation'));
  slot('drawer',drawer);
  slot('transport',get('stop'),get('replay'));
  get('stop').textContent='Emergency stop';
  get('replayLabel').textContent='Replay';
  slot('playback',lab.querySelector('.playback'));
  slot('manual',lab.querySelector('.stage'));
  const pad=get('yp-hold'), timer=get('yp-contact-timer'), meter=get('yp-progress');
  pad.innerHTML=`<span class="padicon">${icon('finger')}</span><span class="padmain"><span class="padtitle"><strong>Fingerprint</strong></span><span class="identity"></span><span class="tips"><span>Short press for voice</span><span class="limit"></span></span></span>`;
  pad.querySelector('.padtitle').append(timer);
  pad.querySelector('.tips').before(meter);
  slot('pad',pad);
  const listen=get('yp-listen');
  listen.innerHTML=icon('mic')+' Enable mic';
  slot('listen',listen);
  slot('speech',get('yp-stop-listening'),get('yp-finish'));
  const test=get('ya-mic-start'), end=get('ya-mic-stop');
  test.textContent='Test mic';
  end.textContent='Stop test';
  slot('test',test,end);
  slot('wave',get('ya-mic-wave'));
  const feedback=ui('feedback');
  get('ys-reader').hidden=true;
  const identity=pad.querySelector('.identity'), limit=pad.querySelector('.limit');
  const write=(node,value)=>{if(node.textContent!==value)node.textContent=value};
  function update() {
    const reader=get('ys-reader');
    const checking=test.disabled;
    test.hidden=checking;
    end.hidden=!checking;
    get('yp-stop-listening').hidden=!listen.disabled;
    write(ui('command'),'“'+window.YanksonPractical.readiness().activeCommand+'”');
    const source=get('yp-identity-source').textContent;
    write(identity,get('yp-practice').checked?'Practice identity · simulated match':
      /none|not selected/i.test(source)?'Choose identity in Advanced inputs':source);
    write(limit,'Hold '+Number(window.YanksonLab.parameters[2]).toFixed(2)+' s to start');
    const status=get('ya-mic-status');
    const speech=[...reader.children].map(n=>n.textContent).filter(Boolean).join(' · ');
    const fault=get('yp-contact-classification').textContent;
    write(feedback, checking || /ERROR|DENIED|BLOCKED|UNAVAILABLE/.test(status.dataset.state)
      ? status.textContent : fault.startsWith('Rejected') ? fault : model.stopStatus && !listen.disabled ? model.stopStatus.message : speech);
  }
  const observer=new MutationObserver(update);
  for(const id of ['ys-reader','yp-contact-classification','ya-mic-status','yp-identity-source','yp-listen','ya-mic-start']){
    observer.observe(get(id),{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','data-state']});
  }
  on(window,'pagehide',event=>{if(!event.persisted)observer.disconnect()});
  on(window,'yankson:command',update);
  on(get('yp-practice'),'change',update);
  document.body.classList.add('ys-fixed');
  sync();
  update();
  return (manual,replay)=>{
    ui('actions').hidden=manual||replay;
    ui('tabs').hidden=manual;
    shadow.querySelector('.desk').hidden=manual;
    ui('atu-shaft-lab').classList.toggle('manual',manual);
    update();
  };
}
