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
const legDetail='M108 88 Q120 98 132 88 M99 163 Q120 169 141 163 M120 172 L120 195';
const outlines={
stance:{body:'M120 18 C135 18 143 30 143 46 C143 61 138 70 131 76 L133 87 C146 89 155 94 163 106 L188 139 Q197 150 193 156 Q188 163 180 157 L154 127 Q150 123 148 126 L145 163 Q145 173 152 184 L170 214 Q176 225 180 243 L188 281 Q190 287 198 291 Q207 296 202 301 Q198 306 182 304 L172 302 Q165 301 165 294 L157 251 Q155 242 147 232 L127 207 Q120 200 113 207 L93 232 Q85 242 83 251 L75 294 Q75 301 68 302 L58 304 Q42 306 38 301 Q33 296 42 291 Q50 287 52 281 L60 243 Q64 225 70 214 L88 184 Q95 173 95 163 L92 126 Q90 123 86 127 L60 157 Q52 163 47 156 Q43 150 52 139 L77 106 C85 94 94 89 107 87 L109 76 C102 70 97 61 97 46 C97 30 105 18 120 18 Z',details:legDetail,cue:'M53 264 Q47 246 54 229 M46 239 L54 229 63 237 M187 264 Q193 246 186 229 M177 237 L186 229 194 239'},
bounceR:{body:'M120 18 C135 18 143 30 143 46 C143 61 138 70 131 76 L133 87 C147 88 159 98 168 111 L184 135 Q191 147 185 154 Q180 160 173 153 L154 130 Q150 124 148 127 L145 163 Q145 172 152 183 L170 214 Q176 225 180 243 L188 281 Q190 287 198 291 Q207 296 202 301 Q198 306 182 304 L172 302 Q165 301 165 294 L157 251 Q155 242 147 232 L127 207 Q120 200 113 207 L93 232 Q85 242 83 251 L75 294 Q75 301 68 302 L58 304 Q42 306 38 301 Q33 296 42 291 Q50 287 52 281 L60 243 Q64 225 70 214 L88 184 Q95 173 95 163 L92 128 L72 151 L49 190 Q46 199 38 198 Q30 195 33 186 L51 141 L76 106 C85 94 94 89 107 87 L109 76 C102 70 97 61 97 46 C97 30 105 18 120 18 Z',details:legDetail,ball:[38,223,18],cue:'M20 249 Q15 262 20 277 M14 269 L20 277 27 269 M56 277 Q61 265 56 251 M49 259 L56 251 63 259'},
cross:{body:'M120 18 C135 18 143 30 143 46 C143 61 138 70 131 76 L133 87 C146 89 157 95 166 109 L179 131 Q184 141 180 150 L169 177 Q165 185 158 182 Q152 180 155 170 L163 141 L150 124 L145 163 Q145 174 154 184 L176 213 Q184 224 188 241 L199 280 Q201 287 209 291 Q216 297 211 302 Q207 307 191 305 L181 303 Q174 302 173 295 L164 253 Q161 244 154 234 L128 207 Q120 199 112 207 L86 234 Q79 244 76 253 L67 295 Q66 302 59 303 L49 305 Q33 307 29 302 Q24 297 31 291 Q39 287 41 280 L52 241 Q56 224 64 213 L86 184 Q95 174 95 163 L90 124 L77 141 L85 170 Q88 180 82 182 Q75 185 71 177 L60 150 Q56 141 61 131 L74 109 C83 95 94 89 107 87 L109 76 C102 70 97 61 97 46 C97 30 105 18 120 18 Z',details:legDetail,ball:[120,230,18],cue:'M84 258 Q120 273 156 258 M92 251 L84 258 94 265 M146 251 L156 258 146 265'},
shot:{body:'M120 38 C135 38 143 50 143 65 C143 80 136 89 130 93 L132 103 C145 101 153 94 158 86 L167 66 L152 43 Q148 37 151 31 Q155 27 162 33 L182 57 Q189 67 183 80 L169 111 Q163 122 149 130 L145 169 Q144 177 147 188 L153 231 L153 282 Q153 289 161 292 Q171 298 165 304 Q160 308 143 306 L135 304 Q128 302 128 294 L126 236 L120 205 L114 236 L112 294 Q112 302 105 304 L97 306 Q80 308 75 304 Q69 298 79 292 Q87 289 87 282 L87 231 L93 188 Q96 177 95 169 L91 130 C77 122 66 107 59 86 Q55 78 59 66 L68 39 Q72 30 80 32 Q88 34 85 43 L78 72 Q76 81 82 90 L93 100 L108 103 L110 93 C104 89 97 80 97 65 C97 50 105 38 120 38 Z',details:'M108 104 Q120 113 132 104 M99 169 Q120 175 141 169 M120 177 L120 199',ball:[79,16,12],cue:'M44 76 Q40 52 51 24 M43 32 L51 24 54 35'},
layup:{body:'M120 38 C135 38 143 50 143 65 C143 80 136 89 130 93 L132 103 C146 104 157 112 166 126 L188 145 Q196 152 191 159 Q186 166 178 159 L153 139 L146 132 L143 169 Q142 178 146 190 L153 236 L155 281 Q156 288 168 292 Q177 297 171 303 Q166 308 148 306 L137 303 Q130 301 130 294 L126 242 L120 202 Q106 211 93 211 L102 232 Q112 243 107 250 Q100 257 90 247 L73 232 Q65 224 61 211 Q56 197 65 187 L93 169 L93 130 C80 121 66 106 59 85 Q55 76 59 64 L68 37 Q72 28 80 30 Q88 32 85 41 L78 70 Q76 79 82 88 L94 100 L108 103 L110 93 C104 89 97 80 97 65 C97 50 105 38 120 38 Z',details:'M108 104 Q120 113 132 104 M99 169 Q120 175 139 169 M120 177 L120 197',ball:[79,15,12],cue:'M43 235 Q32 217 49 186 M39 193 L49 186 51 198 M40 77 Q36 49 48 24 M41 31 L48 24 52 34'}
};
export function silhouette(id,mirror=false){
 const key=id==='bounceL'?'bounceR':id==='tracker'?'stance':id,form=outlines[key]||outlines.stance,flipped=mirror!==(id==='bounceL');
 const ball=form.ball?(()=>{const [x,y,r]=form.ball;return `<circle cx="${x}" cy="${y}" r="${r}" stroke-width="2.3"/><path stroke-width="1.3" d="M${x-r} ${y} Q${x} ${y-r*.45} ${x+r} ${y} M${x} ${y-r} Q${x+r*.45} ${y} ${x} ${y+r}"/>`})():'';
 return `<svg viewBox="0 0 240 320" aria-hidden="true" focusable="false"><g ${flipped?'transform="translate(240 0) scale(-1 1)"':''} fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${form.body}" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-width="2.8"/><path d="${form.details}" stroke="currentColor" stroke-opacity=".5" stroke-width="1.5"/><g stroke="#fdd17a" stroke-opacity=".95">${ball}<path d="${form.cue}" stroke-width="2"/></g></g></svg>`;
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
