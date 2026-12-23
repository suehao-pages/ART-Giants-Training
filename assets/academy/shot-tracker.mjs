/* HoopSlot Shooting Lab Beta — local-only video, conservative visible-trajectory estimator.
 * Detector coordinates are normalized center x/y, width/height in the source video.
 * No 3-D/depth, release pose, or distance inference is claimed. */
const finite=n=>Number.isFinite(n);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const isHoop=b=>/^(hoop|rim|basket|basketball[ _-]?(hoop|rim)|korb)$/i.test(String(b?.label||'').trim());
const isBall=b=>/^(ball|basketball|sports[ _-]?ball|basketball[ _-]?ball)$/i.test(String(b?.label||'').trim());
const validBox=b=>b&&[b.x,b.y,b.width,b.height,b.score].every(finite)&&b.score>=.3&&b.width>0&&b.height>0&&b.x>=0&&b.x<=1&&b.y>=0&&b.y<=1;
const normDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function createShotState(){
 return {attempts:0,makes:0,misses:0,unknown:0,phase:'ready',recent:[],shot:null,last:null,lastOutcome:null,coolUntil:0,rim:null};
}
export function shotStats(s){
 return {attempts:s.attempts,makes:s.makes,misses:s.misses,unknown:s.unknown+(s.shot?1:0),accuracy:s.attempts?Math.round(s.makes/s.attempts*100):null,resolved:s.makes+s.misses};
}
function finish(s,outcome,t){
 if(!s.shot)return;
 if(outcome==='make')s.makes++;else if(outcome==='miss')s.misses++;else s.unknown++;
 s.lastOutcome=outcome;s.shot=null;s.phase='cool';s.coolUntil=t+1000;s.recent=[];s.last=null;
}
export function closePendingShot(s,t){finish(s,'unknown',t);return shotStats(s)}
function frameRim(h){return {x:h.x,y:h.y,width:clamp(h.width,.018,.5),height:clamp(h.height,.008,.15)}}
export function stepShot(s,ball,rim,t){
 if(!finite(t))return s;
 if(!rim||!validBox(ball)){
  if(s.shot&&t-s.shot.lastSeen>650)finish(s,'unknown',t);
  if(s.last&&t-s.last.t>450){s.recent=[];s.last=null}
  return s
 }
 const h=frameRim(rim);
 if(s.rim&&normDist(s.rim,h)>Math.max(.035,h.width*.7)){
  finish(s,'unknown',t);s.recent=[];s.last=null
 }
 s.rim=h;
 if(s.phase==='cool'){
  if(t<s.coolUntil||ball.y<=h.y+Math.max(.02,h.height*.8))return s;
  s.phase='ready'
 }
 const p={x:ball.x,y:ball.y,w:ball.width,h:ball.height,t},prev=s.last;
 // A long gap or implausible jump is not interpolated into a score.
 if(prev&&(t-prev.t>550||normDist(p,prev)>.31)){
  finish(s,'unknown',t);s.recent=[];s.last=null;return s
 }
 const half=Math.max(h.width*.5,.014),band=Math.max(.012,Math.min(.045,h.height*.55),ball.height*.28);
 const above=p.y<h.y-band,below=p.y>h.y+band,near=Math.abs(p.x-h.x)<Math.max(.09,h.width*2.7),inside=Math.abs(p.x-h.x)<=half*.82;
 const down=prev&&p.y-prev.y>Math.max(.004,ball.height*.15);
 s.recent.push(p);s.recent=s.recent.filter(q=>t-q.t<=1700).slice(-20);s.last=p;
 if(!s.shot){
  // Beginning below the rim, clearly rising, and reaching the near-above rim area.
  if(above&&near&&s.recent.length>=3){
   const start=s.recent.find(q=>q.y>h.y+band*1.7);
   const upward=s.recent.slice(1).filter((q,i)=>q.y<s.recent[i].y-.007).length;
   if(start&&upward>=2&&start.y-p.y>Math.max(.045,h.height)&&t-start.t>=110){
    s.attempts++;s.phase='flight';s.shot={started:t,lastSeen:t,apex:p.y,aboveSeen:true,insideSeen:false,insideT:0,outsideSeen:false,descending:false}
   }
  }
  return s
 }
 const f=s.shot;f.lastSeen=t;f.apex=Math.min(f.apex,p.y);if(t-f.started>3500){finish(s,'unknown',t);return s}
 if(down){f.descending=true}
 // Require an actual descending detection inside the rim band. Do not infer this across gaps.
 if(f.descending&&down&&inside&&Math.abs(p.y-h.y)<=band){f.insideSeen=true;f.insideT=t}
 if(f.descending&&down&&Math.abs(p.x-h.x)>half*1.3&&Math.abs(p.y-h.y)<=band*1.9){f.outsideSeen=true}
 if(f.descending&&down&&below){
  if(f.insideSeen&&t-f.insideT<=650&&Math.abs(p.x-h.x)<=half*1.22){finish(s,'make',t)}
  else if(f.outsideSeen&&Math.abs(p.x-h.x)>half*1.3&&p.y>h.y+band*1.4){finish(s,'miss',t)}
  else if(p.y>h.y+band*2.6){finish(s,'unknown',t)}
 }
 return s
}
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function coverGeom(video,stage){
 const r=stage.getBoundingClientRect(),vw=video.videoWidth||r.width,vh=video.videoHeight||r.height;
 const scale=Math.max(r.width/Math.max(1,vw),r.height/Math.max(1,vh));
 const w=vw*scale,h=vh*scale;return {r,vw,vh,w,h,left:(r.width-w)/2,top:(r.height-h)/2}
}
function visible(b,g){
 if(!b)return false;const x=b.x*g.w+g.left,y=b.y*g.h+g.top;
 // A detection cut by the crop is not reliable for outcome scoring.
 return x-b.width*g.w*.35>=0&&x+b.width*g.w*.35<=g.r.width&&y-b.height*g.h*.35>=0&&y+b.height*g.h*.35<=g.r.height
}
export function mountShotTracker({language='de',back=()=>{},authorized=()=>Promise.resolve(false),detectorFactory}={}){
 const en=language==='en',tr=(de,english)=>en?english:de;
 const element=document.createElement('section');element.className='hs-shot-screen';element.setAttribute('role','dialog');element.setAttribute('aria-modal','true');element.setAttribute('aria-label',tr('Wurf-Tracker Beta','Shooting tracker beta'));
 element.innerHTML=`<div class="hs-shot-stage"><video playsinline muted></video><canvas></canvas><div class="hs-shot-calibration" hidden></div></div><div class="hs-shot-top"><header><button class="hs-shot-back" aria-label="${tr('Zurück','Back')}">‹</button><div><small>HOOPSLOT · BETA</small><strong>${tr('Wurf-Tracker','Shooting tracker')}</strong></div><output class="hs-shot-time">00:00</output></header><div class="hs-shot-stats"><div><output data-stat="attempts">0</output><small>${tr('Erk. Würfe','Detected')}</small></div><div><output data-stat="makes">0</output><small>${tr('Treffer','Makes')}</small></div><div><output data-stat="misses">0</output><small>${tr('Fehlwürfe','Misses')}</small></div><div><output data-stat="unknown">0</output><small>${tr('Unklar','Unknown')}</small></div><div><output data-stat="accuracy">—</output><small>${tr('Quote*','Rate*')}</small></div></div><div class="hs-shot-rimstatus">${tr('Kamera noch nicht gestartet','Camera not started')}</div></div><div class="hs-shot-bottom"><details><summary>${tr('Aufbau & Genauigkeit','Setup & accuracy')}</summary><p>${tr('Stelle das Handy stabil ab. Korbring und gesamter Ballflug müssen im sichtbaren Bild liegen. Ein einzelner Ball und ein Korb. Der Timer startet nach Ringbestätigung. Bei Kameraänderung Ring neu markieren. Kurze Würfe und verdeckte Bälle können fehlen. Treffer werden nur bei sichtbar bestätigtem Flug gezählt. Würfe ohne sichere Auswertung bleiben unklar. *Treffer / alle erkannten Würfe (Mindestquote). Keine Videos werden gespeichert.','Keep the phone steady. Rim and entire ball flight must be in the visible frame. One ball, one hoop. The timer starts after rim confirmation. Recalibrate if the camera moves. Short shots or obscured balls may be missed. A make requires a visible, confirmed path. Unresolved shots stay unknown. *Makes / all detected attempts (lower bound). No videos are saved.')}</p><label>${tr('Entfernung (manuell, optional)','Distance (manual, optional)')} <input class="hs-shot-distance" inputmode="decimal" type="number" min=".5" max="30" step=".1" placeholder="m"></label><p class="hs-shot-distance-note">${tr('Keine automatische Distanzmessung ohne Feldkalibrierung.','No automatic distance measurement without court calibration.')}</p><p class="hs-shot-distance-note">${tr('Automatische Ring-Suche: beim ersten Start ca. 36 MB Modell-Download; Beta, nicht für jede Halle zuverlässig.','Automatic rim search: about 36 MB model download on first use; beta, not reliable in every gym.')}</p></details><label class="hs-shot-mode"><span>${tr('Ring-Erkennung','Rim detection')}</span><select class="hs-shot-rim-mode"><option value="manual">${tr('Manuell · empfohlen','Manual · recommended')}</option><option value="auto">${tr('Automatisch · Beta','Automatic · beta')}</option></select></label><div class="hs-shot-feedback" role="status">${tr('Tippe auf Start, um die lokale Kamera zu öffnen.','Tap Start to open the local camera.')}</div><div class="hs-shot-actions"><button class="hs-shot-primary">${tr('Start','Start')}</button><button class="hs-shot-pause" hidden>${tr('Stopp','Stop')}</button><button class="hs-shot-manual" hidden>${tr('Ring markieren','Mark rim')}</button><button class="hs-shot-auto" hidden>${tr('Auto','Auto')}</button><button class="hs-shot-confirm" hidden>${tr('Ring bestätigen','Confirm rim')}</button><button class="hs-shot-reset">${tr('Neu','Reset')}</button></div></div>`;
 document.body.append(element);const app=document.getElementById('app'),wasInert=!!app?.inert;if(app)app.inert=true;document.documentElement.classList.add('hs-shot-open');
 const q=s=>element.querySelector(s),video=q('video'),canvas=q('canvas'),stage=q('.hs-shot-stage'),status=q('.hs-shot-rimstatus'),feedback=q('.hs-shot-feedback'),primary=q('.hs-shot-primary'),pause=q('.hs-shot-pause'),manualBtn=q('.hs-shot-manual'),autoBtn=q('.hs-shot-auto'),confirmBtn=q('.hs-shot-confirm'),cal=q('.hs-shot-calibration');
 let disposed=false,running=false,stream=null,detector=null,run=0,raf=0,authTimer=0,timer=0,started=0,elapsed=0,s=createShotState(),autoRim=null,rimCandidate=null,rimVotes=0,lastRimSeen=0,manualRim=null,manualOnly=false,autoConfirmed=false,taps=[],calibrating=false,lastVideoTime=-1,lastBall=null,lastCue=null;
 const cue=txt=>{if(lastCue!==txt){feedback.textContent=txt;lastCue=txt}};
 const clock=()=>Math.floor((elapsed+(running&&started?performance.now()-started:0))/1000);
 function refresh(){
  const n=clock();q('.hs-shot-time').textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const st=shotStats(s);for(const field of ['attempts','makes','misses','unknown'])q('[data-stat="'+field+'"]').textContent=String(st[field]);
  q('[data-stat="accuracy"]').textContent=st.accuracy===null?'—':st.accuracy+'%';
 }
 function clearCanvas(){canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height)}
 function stop(reason){
  run++;if(running&&started)elapsed+=performance.now()-started;started=0;running=false;closePendingShot(s,performance.now());cancelAnimationFrame(raf);clearInterval(timer);clearInterval(authTimer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.pause();video.srcObject=null;
  try{detector?.close?.()}catch{}detector=null;primary.hidden=false;primary.disabled=false;q('.hs-shot-rim-mode').disabled=false;primary.textContent=tr('Weiter','Resume');pause.hidden=true;manualBtn.hidden=autoBtn.hidden=confirmBtn.hidden=true;cal.hidden=true;calibrating=false;taps=[];clearCanvas();refresh();
  if(reason)cue(reason);status.textContent=tr('Kamera gestoppt','Camera stopped')
 }
 function destroy(){if(disposed)return;stop();disposed=true;document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',hidden);element.remove();document.documentElement.classList.remove('hs-shot-open');if(app)app.inert=wasInert;}
 function leave(){destroy();back()}
 const hidden=e=>{if(document.hidden||e?.type==='pagehide')stop(tr('Kamera pausiert.','Camera paused.'))};
 document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',hidden);
 q('.hs-shot-back').onclick=leave;pause.onclick=()=>stop(tr('Einheit beendet. Unklare Würfe bleiben separat.','Session stopped. Unknown attempts remain separate.'));
 q('.hs-shot-reset').onclick=()=>{if(running)stop();s=createShotState();elapsed=0;refresh();cue(tr('Neue Einheit.','New session.'))};
 manualBtn.onclick=()=>{detector?.stopHoopSearch?.();if(started){elapsed+=performance.now()-started;started=0}autoConfirmed=false;confirmBtn.hidden=true;closePendingShot(s,performance.now());taps=[];calibrating=true;cal.hidden=false;status.textContent=tr('Tippe auf linken und rechten Rand des Korbrings','Tap left and right edges of the rim');cue(tr('Markiere nur den Ring, nicht das Brett.','Mark the rim itself, not the backboard.'))};
 autoBtn.onclick=()=>{detector?.resetHoop?.();if(started){elapsed+=performance.now()-started;started=0}autoConfirmed=false;confirmBtn.hidden=true;closePendingShot(s,performance.now());manualRim=null;autoRim=null;rimCandidate=null;rimVotes=0;calibrating=false;taps=[];cal.hidden=true;autoBtn.hidden=true;status.textContent=tr('Suche Korb…','Finding hoop…')};
 confirmBtn.onclick=()=>{if(!running||!autoRim||manualRim)return;autoConfirmed=true;confirmBtn.hidden=true;s.recent=[];s.last=null;if(!started)started=performance.now();cue(tr('Bereit. Wirf zum Korb.','Ready. Shoot at the hoop.'))};
 cal.onclick=e=>{
  if(!calibrating||!running)return;const g=coverGeom(video,stage),x=clamp((e.clientX-g.r.left-g.left)/g.w,0,1),y=clamp((e.clientY-g.r.top-g.top)/g.h,0,1);taps.push({x,y});
  if(taps.length===1){status.textContent=tr('Jetzt anderen Ringrand antippen','Now tap the other rim edge');return}
  const a=taps[0],b=taps[1],w=Math.abs(a.x-b.x);
  if(w<.012||Math.abs(a.y-b.y)>.07){taps=[];status.textContent=tr('Ringkante zu klein oder schräg. Erneut markieren.','Rim edges too small or tilted. Mark again.');return}
  manualRim={label:'hoop',x:(a.x+b.x)/2,y:(a.y+b.y)/2,width:w,height:Math.max(.009,Math.abs(a.y-b.y)*2),score:1};calibrating=false;cal.hidden=true;autoBtn.hidden=manualOnly;if(!started)started=performance.now();s.recent=[];s.last=null;status.textContent=tr('Korbring manuell markiert','Rim marked manually');
 };
 async function stillAuthorized(){try{return !!(await authorized())}catch{return false}}
 async function start(){
  if(running||primary.disabled||disposed)return;primary.disabled=true;q('.hs-shot-rim-mode').disabled=true;const token=++run;
  if(!await stillAuthorized()){if(token===run&&!disposed)leave();return}if(disposed||token!==run)return;
  if(!navigator.mediaDevices?.getUserMedia||typeof detectorFactory!=='function'){primary.disabled=false;q('.hs-shot-rim-mode').disabled=false;cue(tr('Lokales Erkennungsmodell oder Kamera nicht verfügbar.','Local detector or camera unavailable.'));return}
  cue(tr('Kamera wird geöffnet…','Opening camera…'));
  try{
   const landscape=innerWidth>innerHeight;const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:landscape?1280:720},height:{ideal:landscape?720:1280},frameRate:{ideal:30,max:30}},audio:false});
   if(disposed||token!==run||document.hidden){media.getTracks().forEach(t=>t.stop());return}
   stream=media;video.srcObject=media;await video.play();if(disposed||token!==run)return;
   cue(tr('Lokales Modell wird geladen…','Loading local model…'));const model=await detectorFactory({manual:q('.hs-shot-rim-mode').value==='manual'});
   if(disposed||token!==run){try{model?.close?.()}catch{}return}
   if(!model||typeof model.detect!=='function')throw Error('detector');detector=model;
   manualOnly=model.manualHoop===true;running=true;started=0;autoConfirmed=false;confirmBtn.hidden=true;lastVideoTime=-1;lastBall=null;autoRim=manualRim=null;rimCandidate=null;rimVotes=0;lastRimSeen=0;s.phase='ready';s.recent=[];s.last=null;s.rim=null;primary.hidden=true;pause.hidden=false;manualBtn.hidden=false;autoBtn.hidden=true;
   authTimer=setInterval(async()=>{if(!await stillAuthorized()&&running&&token===run)leave()},30000);
   timer=setInterval(refresh,200);status.textContent=manualOnly?tr('Ballmodell aktiv · Ring manuell markieren','Ball model active · mark rim manually'):tr('Suche Korb · Modell wird beim ersten Mal geladen…','Finding hoop · model downloads on first use…');if(manualOnly){manualBtn.click()}
   loop(token)
  }catch(e){if(token===run&&!disposed){stop(tr('Kamera oder Modell konnte nicht gestartet werden.','Camera or detector could not start.'))}}
 }
 primary.onclick=start;
 function chooseBall(boxes,g){const balls=boxes.filter(b=>validBox(b)&&isBall(b)&&visible(b,g));if(!balls.length)return null;
  if(balls.length>1){if(!lastBall)return null;balls.sort((a,b)=>normDist(a,lastBall)-normDist(b,lastBall));if(normDist(balls[0],lastBall)>.22||normDist(balls[1],lastBall)-normDist(balls[0],lastBall)<.025)return null}
  return balls[0]
 }
 function chooseRim(boxes,g,t){
  if(manualRim)return visible(manualRim,g)?manualRim:null;
  if(manualOnly)return null;const hoops=boxes.filter(b=>validBox(b)&&isHoop(b)&&visible(b,g)).sort((a,b)=>b.score-a.score);
  if(hoops.length!==1){if(t-lastRimSeen>550)autoRim=null;return null}
  const h=hoops[0];lastRimSeen=t;
  if(rimCandidate&&normDist(rimCandidate,h)<Math.max(.025,h.width*.35)){rimVotes++;rimCandidate={...h,x:rimCandidate.x*.7+h.x*.3,y:rimCandidate.y*.7+h.y*.3,width:rimCandidate.width*.7+h.width*.3,height:rimCandidate.height*.7+h.height*.3}}
  else{rimCandidate={...h};rimVotes=1;autoRim=null}
  if(rimVotes>=3)autoRim=rimCandidate;
  return autoRim
 }
 function draw(ball,rim){
  if(!video.videoWidth||!video.videoHeight)return;if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){canvas.width=video.videoWidth;canvas.height=video.videoHeight}
  const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.lineWidth=Math.max(2,canvas.width/200);
  if(rim){c.strokeStyle='#c2fb6a';c.beginPath();c.moveTo((rim.x-rim.width/2)*canvas.width,rim.y*canvas.height);c.lineTo((rim.x+rim.width/2)*canvas.width,rim.y*canvas.height);c.stroke();}
  if(ball){c.strokeStyle='#ffcb66';c.strokeRect((ball.x-ball.width/2)*canvas.width,(ball.y-ball.height/2)*canvas.height,ball.width*canvas.width,ball.height*canvas.height)}
 }
 async function loop(token){
  if(disposed||!running||token!==run||document.hidden)return;
  if(video.readyState<2||video.currentTime===lastVideoTime){raf=requestAnimationFrame(()=>loop(token));return}
  lastVideoTime=video.currentTime;
  try{
   const t=performance.now(),boxes=await detector.detect(video);if(disposed||!running||token!==run)return;
   if(!manualRim&&!calibrating&&(detector.manualHoop===true||detector.calibrationFailed===true)){manualOnly=detector.manualHoop===true;manualBtn.click()}
   const g=coverGeom(video,stage),all=Array.isArray(boxes)?boxes:[],rim=chooseRim(all,g,t),ball=chooseBall(all,g);if(ball)lastBall=ball;
   if(!calibrating){
    const finished=s.makes+s.misses+s.unknown;const ready=!!manualRim||autoConfirmed;
    if(ready)stepShot(s,ball,rim,t);refresh();draw(ball,rim);
    confirmBtn.hidden=!rim||!!manualRim||autoConfirmed;
    if(!rim){status.textContent=manualOnly?tr('Ballmodell aktiv · Ring manuell markieren','Ball model active · mark rim manually'):tr('Korb nicht eindeutig erkannt · Ring markieren','Hoop not clear · mark rim');cue(tr('Halte Ring und Ballflug sichtbar.','Keep rim and ball flight visible.'))}
    else if(!ready){status.textContent=tr('KI-Vorschlag · Ring visuell bestätigen','AI suggestion · confirm rim visually');cue(tr('Prüfe, ob die grüne Linie genau am Korbring liegt.','Check that the green line is exactly on the rim.'))}
    else{status.textContent=manualRim?tr('Ring manuell markiert','Rim manually marked'):tr('Automatischer Ring bestätigt (Beta)','Automatic rim confirmed (beta)');
     if(s.makes+s.misses+s.unknown>finished&&s.lastOutcome){cue(s.lastOutcome==='make'?tr('Treffer erkannt!','Make detected!'):s.lastOutcome==='miss'?tr('Fehlwurf erkannt','Miss detected'):tr('Wurf ohne sicheren Ausgang','Shot outcome unknown'))}
     else if(s.shot)cue(tr('Ballflug wird ausgewertet…','Tracking shot…'));
     else if(!ball)cue(tr('Warte auf sichtbaren Ball…','Waiting for visible ball…'));
     else if(s.phase==='ready')cue(tr('Bereit. Wirf zum Korb.','Ready. Shoot at the hoop.'))
    }
   }else draw(ball,manualRim||autoRim);
  }catch{if(token===run&&!disposed)stop(tr('Erkennung unterbrochen. Bitte neu starten.','Detection interrupted. Please restart.'));return}
  raf=requestAnimationFrame(()=>loop(token))
 }
 element.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();leave()}});
 refresh();q('.hs-shot-back').focus({preventScroll:true});return destroy
}
