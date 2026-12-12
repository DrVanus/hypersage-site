(() => {
'use strict';
const gallery = document.querySelector('.screen-gallery');
const previous = document.querySelector('.gallery-prev');
const next = document.querySelector('.gallery-next');
if (gallery && previous && next) {
 const update = () => { previous.disabled = gallery.scrollLeft < 4; next.disabled = gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 4; };
 const move = direction => gallery.scrollBy({left: direction * (gallery.querySelector('.screen-card').offsetWidth + parseFloat(getComputedStyle(gallery).gap)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
 previous.addEventListener('click', () => move(-1)); next.addEventListener('click', () => move(1));
 gallery.addEventListener('scroll', update, {passive:true}); window.addEventListener('resize', update); update();
}
const narr = document.getElementById('listen-audio');
const room = document.getElementById('ambient-audio');
if (!narr || !room) return;
const voiceButtons = [...document.querySelectorAll('.voice-option')];
const soundButtons = [...document.querySelectorAll('.sound-tile')];
const status = document.getElementById('audio-status');
const stop = document.getElementById('stop-preview');
const toggle = document.getElementById('room-toggle');
const volume = document.getElementById('room-volume');
const roomNow = document.getElementById('room-now');
let activeVoice = null, activeSound = null, voiceRequest = 0, soundRequest = 0, explicitlyStopped = false;
let audioContext, roomFade, roomGain, roomSource, narratorGain;
narr.defaultPlaybackRate = .85; narr.playbackRate = .85;
narr.preservesPitch = true; narr.webkitPreservesPitch = true;
const playing = audio => !audio.paused && !audio.ended;
const format = seconds => {const value = Math.max(0, Math.ceil(seconds)); return Math.floor(value/60)+':'+String(value%60).padStart(2,'0');};
function announce(message, isError=false) {status.textContent=message;status.dataset.error=String(isError);}
function setupMix() {
 if (audioContext) {audioContext.resume().catch(()=>{});return;}
 const AudioContextClass = window.AudioContext || window.webkitAudioContext;
 if (!AudioContextClass) return;
 try {
  audioContext = new AudioContextClass();
  roomSource = audioContext.createMediaElementSource(room);
  narratorGain = audioContext.createGain();
  audioContext.createMediaElementSource(narr).connect(narratorGain).connect(audioContext.destination);
  narratorGain.gain.value=Number(activeVoice?.dataset.gain || 1);
  roomFade = audioContext.createGain(); roomGain = audioContext.createGain();
  roomSource.connect(roomFade).connect(roomGain).connect(audioContext.destination);
  room.volume=1; // The graph owns volume once connected; avoid applying it twice.
  roomFade.gain.value=0; roomGain.gain.value=Number(volume.value)/100;
  audioContext.resume().catch(()=>{});
 } catch (_) {audioContext=null;roomFade=null;roomGain=null;}
}
function mixLevel() {
 const target = Number(volume.value)/100 * (playing(narr) ? .70 : 1);
 if(roomGain && audioContext) {
  roomGain.gain.cancelScheduledValues(audioContext.currentTime);
  roomGain.gain.setTargetAtTime(target,audioContext.currentTime,.08);
 } else room.volume=target;
}
function openingFade() {
 mixLevel();
 if(roomFade && audioContext) {
  const now=audioContext.currentTime;
  roomFade.gain.cancelScheduledValues(now);roomFade.gain.setValueAtTime(0,now);
  roomFade.gain.linearRampToValueAtTime(1,now+2.5);
 }
}
function update() {
 const voicePlaying=playing(narr), soundPlaying=playing(room);
 voiceButtons.forEach(button=>{
  const on=button===activeVoice && voicePlaying;
  button.classList.toggle('playing',on);button.setAttribute('aria-pressed',String(on));
  button.setAttribute('aria-label',(on?'Pause ':'Play ')+button.dataset.name+' narrator preview');
  button.querySelector('.voice-state').textContent=on?'Pause':'Play';
 });
 soundButtons.forEach(button=>{
  const selected=button===activeSound, on=selected&&soundPlaying;
  button.classList.toggle('selected',selected);button.classList.toggle('playing',on);
  button.setAttribute('aria-pressed',String(selected));
  button.setAttribute('aria-label',(on?'Pause ':'Play ')+button.dataset.name+' preview');
 });
 toggle.disabled=!activeSound;
 toggle.textContent=soundPlaying?'Pause sound':'Play sound';
 toggle.setAttribute('aria-label',(soundPlaying?'Pause ':'Play ')+(activeSound?activeSound.dataset.name:'background sound'));
 roomNow.textContent=activeSound ? activeSound.dataset.name+(soundPlaying?' · Playing':' · Paused') : 'Sound off';
 stop.disabled=!voicePlaying&&!soundPlaying;
 mixLevel();
}
function describe() {
 const voicePlaying=playing(narr), soundPlaying=playing(room);
 if(voicePlaying&&soundPlaying) announce(activeVoice.dataset.name+' with '+activeSound.dataset.name+'.');
 else if(voicePlaying) announce('Playing '+activeVoice.dataset.name+'.');
 else if(soundPlaying) announce('Playing '+activeSound.dataset.name+'. Add a narrator to hear them together.');
 else announce('Previews paused.');
}
function begin(audio) {
 explicitlyStopped=false;
 setupMix();
 const token=audio===narr?++voiceRequest:++soundRequest;
 if(audio===narr){
  audio.playbackRate=.85;audio.preservesPitch=true;
  const gain=Number(activeVoice?.dataset.gain || 1);
  if(narratorGain) narratorGain.gain.value=gain;
  else audio.volume=gain;
 }
 announce('Loading '+(audio===narr?activeVoice.dataset.name:activeSound.dataset.name)+'…');
 audio.play().catch(error=>{
  if(error.name==='AbortError')return;
  if(token!==(audio===narr?voiceRequest:soundRequest))return;
  announce('This preview could not play. Please try again.',true);update();
 });
}
voiceButtons.forEach(button=>button.addEventListener('click',()=>{
 if(activeVoice===button && playing(narr)){narr.pause();return;}
 if(activeVoice!==button) {narr.pause();activeVoice=button;narr.src=button.dataset.audio;narr.load();document.getElementById('listen-fill').style.width='0%';}
 begin(narr);
}));
soundButtons.forEach(button=>button.addEventListener('click',()=>{
 if(activeSound===button && playing(room)){room.pause();return;}
 if(activeSound!==button) {room.pause();activeSound=button;room.src=button.dataset.audio;room.load();document.getElementById('ambient-fill').style.width='0%';}
 begin(room);
}));
toggle.addEventListener('click',()=>{if(!activeSound)return;if(playing(room))room.pause();else begin(room);});
volume.addEventListener('input',()=>{
 document.getElementById('room-volume-value').textContent=volume.value+'%';
 volume.setAttribute('aria-valuetext',volume.value+' percent');mixLevel();
});
for(const audio of [narr,room]){
 audio.addEventListener('play',update);
 audio.addEventListener('playing',()=>{if(audio===room)openingFade();update();describe();});
 audio.addEventListener('waiting',()=>{if(!explicitlyStopped)announce('Loading preview…');});
 audio.addEventListener('pause',()=>{
  update();
  // A failed load can queue pause after error. Keep its recovery message visible.
  if(!explicitlyStopped && !audio.error && status.dataset.error!=='true')describe();
 });
 audio.addEventListener('ended',()=>{
  update();
  if(!playing(narr)&&!playing(room)) announce('Preview finished. Choose another voice or sound.');
  else describe();
 });
 audio.addEventListener('error',()=>{update();announce('This preview could not load. Please try another.',true);});
}
narr.addEventListener('loadedmetadata',()=>{narr.playbackRate=.85;});
narr.addEventListener('timeupdate',()=>{
 if(Number.isFinite(narr.duration)){
  document.getElementById('listen-fill').style.width=100*narr.currentTime/narr.duration+'%';
  document.getElementById('listen-time').textContent=(activeVoice?activeVoice.dataset.name+' · ':'')+format((narr.duration-narr.currentTime)/.85)+' remaining';
 }
});
room.addEventListener('timeupdate',()=>{if(Number.isFinite(room.duration))document.getElementById('ambient-fill').style.width=100*room.currentTime/room.duration+'%';});
function stopAll(){explicitlyStopped=true;voiceRequest++;soundRequest++;narr.pause();room.pause();narr.currentTime=0;room.currentTime=0;update();announce('All previews stopped.');}
stop.addEventListener('click',stopAll);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll();});
update();
})();

// Progressive screenshot viewer. Original image links remain useful without JS.
(() => {
 const dialog = document.querySelector('.screen-dialog');
 if (!dialog || typeof dialog.showModal !== 'function') return;
 const links = [...document.querySelectorAll('.screen-open')];
 const pane = dialog.querySelector('.screen-dialog-image');
 const title = dialog.querySelector('#screen-dialog-title');
 const count = dialog.querySelector('.screen-dialog-count');
 const status = dialog.querySelector('.screen-dialog-status');
 const reduce = matchMedia('(prefers-reduced-motion: reduce)');
 let requested = 0, version = 0, opener = null, tapped = false;
 let picture = null, leaving = null, swipe = null;
 // iPhone Safari rings whatever a script focuses. After a tap that ring is left out; after a key press it stays.
 const focusOn = element => {if(tapped&&element.matches(':focus-visible'))element.blur();element.focus({preventScroll:true,focusVisible:!tapped});};
 const settle = () => { leaving?.remove(); leaving = null; };
 reduce.addEventListener?.('change', () => { if (reduce.matches) settle(); });

 async function load(src, source) {
  const image = new Image(840, 1825);
  image.alt = source.alt;
  image.src = src;
  let timer;
  try {
   const timeout = new Promise((_,reject) => { timer = setTimeout(reject, 8000); });
   await Promise.race([image.decode(), timeout]);
   return image;
  } finally { clearTimeout(timer); }
 }
 async function show(index) {
  requested = (index + links.length) % links.length;
  const ticket = ++version;
  const link = links[requested], source = link.querySelector('img');
  const first = !picture;
  status.textContent = first ? 'Opening screenshot…' : '';
  pane.setAttribute('aria-busy', 'true');
  // Open on the gallery’s cached WebP while the larger file arrives.
  // On later turns, keep the previous page in place until the next can paint.
  let preview;
  if (first && source.complete && source.naturalWidth && source.currentSrc !== link.href) {
   preview = load(source.currentSrc, source).catch(() => null);
   preview.then(image => {
    if (!image || picture || ticket !== version || !dialog.open) return;
    status.textContent = '';
    picture = image;
    pane.prepend(image);
   });
  }
  let next;
  try {
   next = await load(link.href, source);
  } catch {
   if (ticket !== version || !dialog.open) return;
   if (source.currentSrc && source.currentSrc !== link.href) {
    next = await (preview || load(source.currentSrc, source).catch(() => null));
   }
  }
  if (ticket !== version || !dialog.open) return;
  pane.removeAttribute('aria-busy');
  if (!next) {
   status.textContent = 'This screenshot couldn’t load. Try another one.';
   return;
  }
  status.textContent = '';
  settle();
  const previous = picture;
  picture = next;
  pane.prepend(next);
  if (!first) pane.scrollTop = 0;
  title.textContent = link.closest('figure').querySelector('h3').textContent;
  count.textContent = (requested + 1) + ' / ' + links.length;
  if (!previous || previous === next) return;
  if (first || reduce.matches || !previous.animate || previous.src === next.src) { previous.remove(); return; }
  leaving = previous;
  previous.setAttribute('aria-hidden','true');
  const fade = previous.animate([{opacity:1},{opacity:0}], {duration:210,easing:'ease-in-out',fill:'both'});
  fade.onfinish = fade.oncancel = () => { if (leaving === previous) settle(); };
 }
 links.forEach((link,index) => {
  link.setAttribute('aria-haspopup','dialog');
  link.addEventListener('click',event => {
   if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
   event.preventDefault();
   opener = link;
   title.textContent = link.closest('figure').querySelector('h3').textContent;
   dialog.showModal();
   pane.scrollTop = 0;
   show(index);
   tapped=event.detail>0;focusOn(dialog.querySelector('.screen-dialog-close'));
   document.body.classList.add('screenshot-open');
  });
 });
 dialog.querySelector('.screen-dialog-close').addEventListener('click',()=>dialog.close());
 dialog.querySelector('.screen-dialog-prev').addEventListener('click',()=>show(requested-1));
 dialog.querySelector('.screen-dialog-next').addEventListener('click',()=>show(requested+1));
 dialog.addEventListener('keydown',event=>{
  tapped=false;
  if(event.metaKey || event.ctrlKey || event.altKey) return;
  if(event.key==='ArrowRight'){event.preventDefault();show(requested+1);}
  if(event.key==='ArrowLeft'){event.preventDefault();show(requested-1);}
 });
 // Native vertical panning and pinch zoom cancel the pointer stream.
 pane.addEventListener('pointerdown',event=>{
  swipe = event.pointerType==='touch' && event.isPrimary ? event : null;
 });
 pane.addEventListener('pointercancel',()=>{swipe=null;});
 pane.addEventListener('pointerup',event=>{
  const start = swipe;
  swipe = null;
  if (!start || event.pointerId !== start.pointerId) return;
  const dx = event.clientX - start.clientX, dy = event.clientY - start.clientY;
  if (Math.abs(dx) >= 48 && Math.abs(dx) > 2*Math.abs(dy)) show(requested + (dx < 0 ? 1 : -1));
 });
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
 });
 dialog.addEventListener('close',()=>{
  if (dialog.open) return;
  version++;
  settle();
  swipe = picture = null;
  pane.replaceChildren();
  pane.removeAttribute('aria-busy');
  status.textContent = count.textContent = '';
  document.body.classList.remove('screenshot-open');
  if (opener) focusOn(opener);
 });
 const menu=document.querySelector('.mobile-nav');
 menu?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{menu.open=false;}));
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu?.open){menu.open=false;menu.querySelector('summary').focus();}});
 document.addEventListener('pointerdown',event=>{if(menu?.open&&!menu.contains(event.target))menu.open=false;});
})();

// Living covers: muted loops of real app screens, laid over a still of their first frame.
// Nothing loads without script, with reduced motion, or with Save-Data; a Play button
// stays available. Loops pause off screen, in hidden tabs, and when the visitor asks.
(() => {
 const videos = [...document.querySelectorAll('video[data-living]')];
 const toggles = [...document.querySelectorAll('.living-toggle')];
 if (!videos.length) return;
 const reduce = matchMedia('(prefers-reduced-motion: reduce)');
 let motion = !reduce.matches && !navigator.connection?.saveData;
 const near = new Set();
 const render = () => toggles.forEach(button => {
  button.hidden = false;
  button.dataset.motion = motion ? 'on' : 'off';
  button.setAttribute('aria-label', motion ? 'Pause cover motion' : 'Play cover motion');
 });
 const start = video => {
  if (!video.getAttribute('src')) { video.src = video.dataset.src; video.preload = 'auto'; }
  video.play().catch(error => {
   if (error.name === 'AbortError') return;
   // Autoplay refused (Low Power Mode, for one): keep the still and offer Play.
   motion = false; render(); sync();
  });
 };
 const sync = () => videos.forEach(video => {
  if (motion && !document.hidden && near.has(video)) { if (video.paused) start(video); }
  else if (!video.paused) video.pause();
 });
 videos.forEach(video => {
  video.muted = true; // Inline autoplay needs the property as well as the attribute.
  video.addEventListener('playing', () => video.classList.add('is-playing'));
  video.addEventListener('error', () => video.classList.remove('is-playing'));
 });
 if ('IntersectionObserver' in window) {
  const watcher = new IntersectionObserver(entries => {
   entries.forEach(entry => entry.isIntersecting ? near.add(entry.target) : near.delete(entry.target));
   sync();
  }, {rootMargin: '150px 0px'});
  videos.forEach(video => watcher.observe(video));
 } else videos.forEach(video => near.add(video));
 toggles.forEach(button => button.addEventListener('click', () => { motion = !motion; render(); sync(); }));
 const onReduce = () => { if (reduce.matches) motion = false; render(); sync(); };
 if (reduce.addEventListener) reduce.addEventListener('change', onReduce); else reduce.addListener?.(onReduce);
 document.addEventListener('visibilitychange', sync);
 render(); sync();
})();
