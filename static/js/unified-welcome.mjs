/** One coordinated clock owns overview, subject, text and credits. No visitor API calls. */
const hero=document.querySelector('.unified-hero');
if(hero){
 const $=id=>document.getElementById(id),stories=JSON.parse($('welcome-stories').textContent),overviews=JSON.parse($('welcome-overviews').textContent),base=hero.dataset.staticBase;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),queues=new Map(),cache=new Map();
 let current=overviews.ICE,phase='overview',target=null,timer=null,paused=false,suspended=document.hidden,pending=false,destroyed=false,sequence=0,cycleLeft=60000,introLeft=5000,last=performance.now(),categoryQueue=[],textAnimation=null;
 function shuffle(items){for(let i=items.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[items[i],items[j]]=[items[j],items[i]];}return items;}
 function choose(category){let queue=queues.get(category);if(!queue?.length){queue=shuffle(stories.filter(s=>s.category===category&&s.id!==current.id));queues.set(category,queue);}let i=queue.findIndex(s=>s.id!==current.id&&s.imageSource!==current.imageSource);if(i<0)i=queue.findIndex(s=>s.id!==current.id);return i<0?null:queue.splice(i,1)[0];}
 function nextCategory(){if(!categoryQueue.length)categoryQueue=shuffle(Object.keys(overviews).filter(c=>c!==current.category));return categoryQueue.shift();}
 function accrue(){const now=performance.now();if(!paused&&!suspended&&!pending){const elapsed=now-last;cycleLeft=Math.max(0,cycleLeft-elapsed);if(phase==='overview')introLeft=Math.max(0,introLeft-elapsed);}last=now;}
 function clear(){if(timer!==null)clearTimeout(timer);timer=null;}
 function schedule(){clear();last=performance.now();if(!paused&&!suspended&&!pending&&!destroyed)timer=setTimeout(tick,Math.max(1,phase==='overview'?Math.min(introLeft,cycleLeft):cycleLeft));}
 async function load(story){
  if(cache.has(story.imagePath))return cache.get(story.imagePath);
  const promise=(async()=>{const img=new Image();img.className='story-photo';img.alt=story.alt;img.decoding='async';img.style.objectPosition=story.focalPoint;img.sizes='100vw';if(story.variants)img.srcset=story.variants.map(v=>`${base}${v.path} ${v.width}w`).join(', ');let timeout;const ready=new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Image unavailable'));timeout=setTimeout(()=>reject(Error('Image timed out')),8000);});img.src=base+story.imagePath;try{await ready;await img.decode();return img;}finally{clearTimeout(timeout);img.onload=img.onerror=null;}})();cache.set(story.imagePath,promise);if(cache.size>6)cache.delete(cache.keys().next().value);try{return await promise;}catch(error){cache.delete(story.imagePath);throw error;}
 }
 function commit(story,image,newPhase){
  const old=$('story-image'),next=image.cloneNode();next.id='story-image';next.alt=story.alt;next.style.objectPosition=story.focalPoint;if(!reduced.matches)next.classList.add('story-enter');
  // A decoded image and every description/credit commit together in this task.
  old.removeAttribute('id');old.setAttribute('aria-hidden','true');old.after(next);if(reduced.matches)old.remove();else{setTimeout(()=>old.remove(),750);}
  $('learning-topic').textContent=story.title;$('learning-text').textContent=story.summary;$('story-category').textContent=story.category;$('learning-phase').textContent=newPhase==='overview'?'Category overview':'A minute of discovery';
  $('learning-source').textContent='Explore the science · '+story.factSourceName+' ↗';$('learning-source').href=story.factSource;$('photo-source').textContent=(story.imageType.startsWith('AI')?'Illustration: ':'Photo: ')+story.creator;$('photo-source').href=story.imageSource;$('photo-license').textContent=story.imageLicense;$('photo-license').href=story.imageLicenseUrl;$('photo-adaptation').textContent=story.imageType.startsWith('AI')?'AI-generated teaching illustration; not an OEM service diagram.':'Resized / cropped for display.';
  for(const button of hero.querySelectorAll('[data-topic]'))button.setAttribute('aria-pressed',String(button.dataset.topic===story.category));
  textAnimation?.cancel();if(!reduced.matches)textAnimation=hero.querySelector('.hero-discovery').animate([{opacity:.55},{opacity:1}],{duration:700,easing:'ease'});
  current=story;phase=newPhase;hero.dataset.storyId=story.id;hero.dataset.phase=phase;$('learning-announcement').textContent=story.category+': '+story.title;note();checkFit();
 }
 function note(){ $('learning-note').textContent=paused?'Rotation paused. You can still choose another fact.':phase==='overview'?'Category overview · a matching discovery follows in 5 seconds.':'A new discovery every 60 seconds. Choose a topic to explore.';}
 async function showFact(story,ticket,automatic=false){
  const candidates=[story,...shuffle(stories.filter(s=>s.category===story.category&&s.id!==story.id&&s.id!==current.id))];
  for(const candidate of candidates){try{const image=await load(candidate);if(ticket!==sequence||destroyed)return;if(automatic&&(paused||suspended))return null;commit(candidate,image,'fact');return true;}catch{if(ticket!==sequence||destroyed)return;}}
  $('learning-note').textContent='Unable to load a matching photograph. The current scene and credits are retained.';return false;
 }
 async function change(category=current.category,overview=category!==current.category,automatic=false){
  accrue();clear();const ticket=++sequence;pending=true;const next=choose(category);if(!next){pending=false;schedule();return;}
  try{
   if(overview){const image=await load(overviews[category]);if(ticket!==sequence||destroyed)return;if(automatic&&(paused||suspended))return;target=next;cycleLeft=60000;introLeft=5000;commit(overviews[category],image,'overview');load(next).catch(()=>{});}
   else {const shown=await showFact(next,ticket);if(shown)cycleLeft=60000;else cycleLeft=Math.max(cycleLeft,60000);}
  }catch{if(ticket===sequence)$('learning-note').textContent='Unable to load a matching photograph. The current scene and credits are retained.';cycleLeft=60000;}
  finally{if(ticket===sequence){pending=false;schedule();}}
 }
 async function tick(){accrue();clear();if(cycleLeft<=0){change(nextCategory(),true,true);return;}if(phase==='overview'&&introLeft<=0){const ticket=++sequence;pending=true;const shown=await showFact(target,ticket,true);if(ticket!==sequence)return;if(shown===false){introLeft=5000;cycleLeft=Math.max(cycleLeft,10000);}pending=false;schedule();}else schedule();}
 $('learning-next').addEventListener('click',()=>change(current.category,false));
 $('learning-pause').addEventListener('click',()=>{accrue();paused=!paused;$('learning-pause').textContent=paused?'Resume rotation':'Pause rotation';$('learning-pause').setAttribute('aria-pressed',String(paused));note();schedule();});
 for(const button of hero.querySelectorAll('[data-topic]'))button.addEventListener('click',()=>change(button.dataset.topic,button.dataset.topic!==current.category));
 function visibility(){accrue();suspended=document.hidden;schedule();}document.addEventListener('visibilitychange',visibility);
 function checkFit(){if(document.body.classList.contains('accessible-overflow'))return;const content=hero.querySelector('.hero-content');if(content.scrollHeight>content.clientHeight+2||document.documentElement.scrollWidth>innerWidth+1)document.body.classList.add('accessible-overflow');}
 const fit=new ResizeObserver(checkFit);fit.observe(hero.querySelector('.hero-content'));document.fonts.ready.then(checkFit);window.addEventListener('resize',checkFit);
 window.addEventListener('pagehide',()=>{destroyed=true;sequence++;clear();fit.disconnect();window.removeEventListener('resize',checkFit);document.removeEventListener('visibilitychange',visibility);},{once:true});
 target=choose('ICE');load(target).catch(()=>{});const initial=$('story-image');initial.style.objectPosition=current.focalPoint;
 if(initial.complete&&!initial.naturalWidth)change('ICE',false);else initial.addEventListener('error',()=>change('ICE',false),{once:true});
 note();schedule();window.WelcomeStories={get current(){return {...current};},get paused(){return paused;},get pending(){return pending;},get phase(){return phase;}};
}
