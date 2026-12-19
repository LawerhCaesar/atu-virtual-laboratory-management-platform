/** One scene, one clock: every fact owns its photograph and attribution. */
const hero=document.querySelector('.unified-hero');
if(hero){
 const stories=JSON.parse(document.getElementById('welcome-stories').textContent),$=id=>document.getElementById(id),base=new URL($('story-image').getAttribute('src'),location.href).href.split('images/welcome/')[0];
 let current=stories.find(x=>x.id===hero.dataset.storyId)||stories[0],timer=null,paused=false,pending=false,filter=null,destroyed=false,sequence=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function clear(){if(timer!==null)clearTimeout(timer);timer=null;}
 function schedule(){clear();if(!paused&&!document.hidden&&!destroyed)timer=setTimeout(()=>{timer=null;change();},60000);}
 function choose(category){const pool=stories.filter(x=>(!category||x.category===category)&&x.id!==current.id);return pool.length?pool[Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*pool.length)]:null;}
 async function load(story){const img=new Image();img.id='story-image';img.className='story-photo';img.alt=story.alt;img.decoding='async';img.style.objectPosition=story.focalPoint;const ready=new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Photo unavailable'));});img.src=base+story.imagePath;let timeout;try{await Promise.race([ready,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Photo timed out')),8000);})]);await img.decode();return img;}finally{clearTimeout(timeout);img.onload=img.onerror=null;}}
 async function change(category=filter,preferredId=null){if(pending||destroyed)return;const next=preferredId?stories.find(x=>x.id===preferredId&&x.id!==current.id):choose(category);if(!next){schedule();return;}clear();pending=true;const ticket=++sequence;$('learning-next').disabled=true;try{const image=await load(next);if(destroyed||ticket!==sequence)return;
  // All values commit within the same task, after the new image is decoded.
  if(!reduced.matches)image.classList.add('story-enter');$('story-image').replaceWith(image);$('learning-topic').textContent=next.title;$('learning-text').textContent=next.summary;$('story-category').textContent=next.category;$('learning-source').textContent='Explore the science · '+next.factSourceName+' ↗';$('learning-source').href=next.factSource;$('photo-source').textContent='Photo: '+next.creator;$('photo-source').href=next.imageSource;$('photo-license').textContent=next.imageLicense;$('photo-license').href=next.imageLicenseUrl;
  for(const b of hero.querySelectorAll('[data-topic]'))b.setAttribute('aria-pressed',String(b.dataset.topic===next.category));current=next;hero.dataset.storyId=next.id;$('learning-note').textContent=paused?'Rotation paused. You can still choose another fact.':'A new fact and photograph every 60 seconds.';$('learning-announcement').textContent=next.category+': '+next.title;checkFit();
 }catch{$('learning-note').textContent='Unable to load the next photograph. The current fact and credits are retained.';}finally{pending=false;$('learning-next').disabled=false;schedule();}}
 $('learning-next').addEventListener('click',()=>change());$('learning-pause').addEventListener('click',()=>{paused=!paused;$('learning-pause').textContent=paused?'Resume rotation':'Pause rotation';$('learning-pause').setAttribute('aria-pressed',String(paused));$('learning-note').textContent=paused?'Rotation paused. You can still choose another fact.':'A new fact and photograph every 60 seconds.';schedule();});
 for(const button of hero.querySelectorAll('[data-topic]'))button.addEventListener('click',()=>{filter=button.dataset.topic;change(filter);});
 document.addEventListener('visibilitychange',schedule);
 // Never trade enlarged text for clipping: use normal document scrolling if
 // the actual content cannot fit, independently of viewport-specific styles.
 function checkFit(){if(document.body.classList.contains('accessible-overflow'))return;const content=hero.querySelector('.hero-content');if(content.scrollHeight>content.clientHeight+2||document.documentElement.scrollWidth>innerWidth+1)document.body.classList.add('accessible-overflow');}
 const fit=new ResizeObserver(checkFit);fit.observe(hero.querySelector('.hero-content'));document.fonts.ready.then(checkFit);window.addEventListener('resize',checkFit);
 window.addEventListener('pagehide',()=>{destroyed=true;sequence++;clear();fit.disconnect();window.removeEventListener('resize',checkFit);document.removeEventListener('visibilitychange',schedule);},{once:true});
 const initial=$('story-image'),recover=()=>change(null,current.fallbackId);initial.addEventListener('error',recover,{once:true});if(initial.complete&&!initial.naturalWidth)recover();
 schedule();window.WelcomeStories={get current(){return {...current};},get paused(){return paused;},get pending(){return pending;}};
}
