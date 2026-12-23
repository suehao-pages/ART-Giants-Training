/* Local game guidance: visual pose templates, precise countdown, and pre-recorded
 * German/English cues. No camera data or prompts leave the browser. */
const text={
 stance:['Knie leicht beugen · 5 Sekunden halten','Bend knees · hold 5 seconds'],
 bounceR:['Mit rechts kontrolliert dribbeln','Dribble with your right hand'],
 bounceL:['Mit links kontrolliert dribbeln','Dribble with your left hand'],
 cross:['Ball tief von Hand zu Hand wechseln','Switch the ball low from hand to hand'],
 shot:['Knie beugen · Wurfarm nach oben','Bend knees · shooting arm up'],
 layup:['Zwei Schritte · Knie und Wurfarm hoch','Two steps · knee and shooting arm up'],
 tracker:['Spieler und Korb im Bild halten','Keep player and hoop in frame']
};
export function taskPrompt(id,language){return (text[id]||text.stance)[language==='en'?1:0]}
const STORE='hoopslot:academy:audio-enabled';
function getSound(){try{return localStorage.getItem(STORE)!=='0'}catch{return true}}
let ctx=null,enabled=getSound();
const buffers=new Map();
const urlFor=name=>new URL('audio/'+name+'.mp3',import.meta.url).href;
function audioContext(){if(!ctx||ctx.state==='closed'){const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(C)ctx=new C()}return ctx}
function load(name){
 if(!buffers.has(name)){
  const promise=Promise.resolve().then(async()=>{const c=audioContext();if(!c)return null;const res=await fetch(urlFor(name));if(!res.ok)throw Error('audio');return c.decodeAudioData(await res.arrayBuffer())}).catch(()=>{buffers.delete(name);return null});
  buffers.set(name,promise);
 }
 return buffers.get(name)
}
export function createTrainingAudio(language='de'){
 let epoch=0,sources=new Set(),lastBingo=-Infinity;
 const lang=language==='en'?'en':'de';
 function stop(){epoch++;for(const src of sources){try{src.stop()}catch{}}sources.clear()}
 function unlock(id){
  if(!enabled)return;
  // Must run in direct response to the Start/Sound button, before awaiting permission/models.
  try{const c=audioContext();if(c?.state==='suspended')c.resume().catch(()=>{});if(c&&id){load(lang+'-'+id);load('bingo');load('wow')}}catch{}
 }
 function setEnabled(on,id){enabled=!!on;try{localStorage.setItem(STORE,enabled?'1':'0')}catch{}if(!enabled)stop();else unlock(id)}
 function tone(notes){
  if(!enabled)return;
  try{const c=audioContext();if(!c||c.state!=='running')return;let offset=0;
   for(const [hz,duration] of notes){const o=c.createOscillator(),g=c.createGain();const t=c.currentTime+offset;o.type='sine';o.frequency.value=hz;o.connect(g);g.connect(c.destination);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.11,t+.018);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.start(t);o.stop(t+duration+.01);sources.add(o);o.onended=()=>sources.delete(o);offset+=duration*.78}
  }catch{}
 }
 async function play(name,expected=0){
  if(!enabled)return false;const token=epoch;
  try{
   const c=audioContext();if(!c)return false;
   // No indefinite wait or delayed sound playing after navigation.
   const buffer=await Promise.race([load(name),new Promise(r=>setTimeout(()=>r(null),1600))]);
   if(!enabled||token!==epoch||c.state!=='running'||!buffer)return false;
   const source=c.createBufferSource(),gain=c.createGain();
   source.buffer=buffer;gain.gain.value=.78;source.connect(gain);gain.connect(c.destination);
   sources.add(source);source.onended=()=>sources.delete(source);source.start();
   if(expected)await new Promise(r=>setTimeout(r,Math.min(expected,buffer.duration*1000)));
   return token===epoch
  }catch{return false}
 }
 async function instruction(id){return play(lang+'-'+id,5500)}
 function bingo(){const token=epoch,now=performance.now();if(now-lastBingo<1150){tone([[660,.13],[880,.16]]);return}lastBingo=now;play('bingo').then(ok=>{if(!ok&&token===epoch)tone([[660,.15],[880,.22]])})}
 function wow(){const token=epoch;play('wow').then(ok=>{if(!ok&&token===epoch)tone([[523,.14],[659,.14],[784,.14],[1047,.42]])})}
 return {get enabled(){return enabled},setEnabled,unlock,stop,instruction,bingo,wow,beep:n=>tone([[n===0?1047:523,n===0?.20:.13]])}
}
// Translucent child-sized silhouette is an instructional guide, never a scoring mask.
// Anatomical right appears on the viewer's left for an unmirrored frontal camera.
const outlines={
 stance:{arms:'M89 96 Q64 118 48 151 L63 161 Q77 146 96 128 M151 96 Q176 118 192 151 L177 161 Q163 146 144 128',legs:'M98 171 Q75 196 65 230 L48 288 Q47 298 60 299 L81 291 L92 238 L119 200 M142 171 Q165 196 175 230 L192 288 Q193 298 180 299 L159 291 L148 238 L121 200'},
 bounceR:{arms:'M88 96 Q70 114 54 146 L39 184 L52 191 L71 160 L96 128 M152 96 Q179 116 189 150 L175 157 L145 128',legs:'M98 171 Q75 196 65 230 L48 288 Q47 298 60 299 L81 291 L92 238 L119 200 M142 171 Q165 196 175 230 L192 288 Q193 298 180 299 L159 291 L148 238 L121 200',extra:'<circle cx="41" cy="219" r="20"/><path d="M22 219h38 M41 200v38 M41 246v30m-7-8 7 8 7-8"/>'},
 cross:{arms:'M88 96 Q60 132 58 175 L91 191 L98 178 L76 166 L96 128 M152 96 Q180 132 182 175 L149 191 L142 178 L164 166 L144 128',legs:'M98 171 Q69 196 58 230 L43 288 Q42 299 55 299 L77 291 L89 238 L119 200 M142 171 Q171 196 182 230 L197 288 Q198 299 185 299 L163 291 L151 238 L121 200',extra:'<circle cx="120" cy="227" r="18"/><path d="M78 256h84m-74-8-10 8 10 8m64-16 10 8-10 8"/>'},
 shot:{arms:'M88 96 Q69 85 64 67 L69 25 L83 25 L82 64 L105 91 M152 96 Q173 90 177 73 L167 40 L180 34 L195 71 Q196 101 144 128',legs:'M98 171 L91 228 L91 290 Q91 301 104 301 L114 293 L118 230 L119 200 M142 171 L149 228 L149 290 Q149 301 136 301 L126 293 L122 230 L121 200',extra:'<circle cx="76" cy="12" r="10"/><path d="M48 54V15m-7 8 7-8 7 8"/>'},
 layup:{arms:'M88 96 Q66 76 64 57 L70 18 L83 20 L82 56 L105 91 M152 96 Q179 117 189 148 L176 157 L145 128',legs:'M98 171 Q72 192 66 221 L90 241 L102 231 L86 214 L119 200 M142 171 L144 228 L154 288 Q155 301 142 301 L132 294 L125 230 L121 200',extra:'<path d="M44 255V207m-8 9 8-9 8 9"/>'}
};
export function silhouette(id,mirror=false){
 const key=id==='bounceL'?'bounceR':id==='tracker'?'stance':id;
 const form=outlines[key]||outlines.stance;
 const flipped=mirror!==(id==='bounceL');
 return `<svg viewBox="0 0 240 320" aria-hidden="true" focusable="false"><g ${flipped?'transform="translate(240 0) scale(-1 1)"':''} fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="120" cy="56" r="25"/><path d="M110 82V92L87 98 97 128 98 171Q120 181 142 171L143 128 153 98 130 92V82"/><path d="${form.arms}"/><path d="${form.legs}"/><g stroke-dasharray="5 5">${form.extra||''}</g><path stroke-opacity=".7" d="M27 27v-12h14 M199 15h14v12 M27 292v12h14 M199 304h14v-12"/></g></svg>`
}
export function createTrainingCoach({screen,tr,language,id,audio}){
 const stage=screen.querySelector('.ac-stage'),guide=document.createElement('div'),count=document.createElement('div'),task=document.createElement('div'),reward=document.createElement('div');
 guide.className='ac-pose-guide';guide.hidden=true;guide.setAttribute('aria-hidden','true');
 count.className='ac-countdown';count.hidden=true;count.setAttribute('role','status');count.setAttribute('aria-live','polite');
 task.className='ac-task-prompt';task.textContent=taskPrompt(id,language);
 reward.className='ac-reward';reward.hidden=true;reward.setAttribute('aria-hidden','true');
 stage.append(guide,count,reward);
 const top=screen.querySelector('.ac-capture-top'),help=top.querySelector('.ac-capture-help');top.insertBefore(task,help);
 const sound=document.createElement('button');sound.className='ac-sound-toggle';sound.type='button';
 const actions=screen.querySelector('.ac-capture-actions');actions.insertBefore(sound,screen.querySelector('#acStart'));
 function soundLabel(){sound.textContent=audio.enabled?tr('🔊 Ton an','🔊 Sound on'):tr('🔇 Ton aus','🔇 Sound off');sound.setAttribute('aria-pressed',String(audio.enabled))}
 soundLabel();sound.onclick=()=>{audio.setEnabled(!audio.enabled,id);soundLabel()};
 let generation=0,rewardTimer=0;
 function setGuide(facing='environment',hand='right'){
  const mirror=(facing==='user')!==((id==='shot'||id==='layup')&&hand==='left');
  guide.innerHTML=silhouette(id,mirror);guide.hidden=false;
 }
 function bodyFound(found){guide.classList.toggle('has-body',found)}
 function cancel(){generation++;count.hidden=true;guide.hidden=true;reward.hidden=true;clearTimeout(rewardTimer);audio.stop()}
 async function countdown({facing='environment',hand='right',voice=true}={}){
  const token=++generation;setGuide(facing,hand);bodyFound(false);
  count.hidden=false;count.innerHTML='<span class="ac-get-ready">'+tr('Mach dich bereit!','Get ready!')+'</span>';
  if(voice)await audio.instruction(id);
  if(token!==generation||!screen.isConnected)return false;
  // Every digit remains on screen for at least one full second. CPU contention
  // may extend the wait, but must never skip a digit or score early.
  return new Promise(resolve=>{
   let left=3;
   const step=()=>{
    if(token!==generation||!screen.isConnected){resolve(false);return}
    count.innerHTML=left?'<strong>'+left+'</strong>':'<strong>'+tr('LOS!','GO!')+'</strong>';audio.beep(left);
    if(left===0){setTimeout(()=>{if(token===generation)count.hidden=true;resolve(token===generation&&screen.isConnected)},250);return}
    left--;setTimeout(step,1000)
   };step()
  })
 }
 function bingo(){audio.bingo();reward.textContent='BINGO!';reward.hidden=false;clearTimeout(rewardTimer);rewardTimer=setTimeout(()=>reward.hidden=true,670)}
 return {setGuide,bodyFound,cancel,countdown,bingo}
}
