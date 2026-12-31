/* HoopSlot Shooting Lab Beta — local-only video, conservative visible-trajectory estimator.
 * Detector coordinates are normalized center x/y, width/height in the source video.
 * No 3-D/depth, release pose, or distance inference is claimed. */
import {createCameraView} from './camera-view.mjs?v=139';
import {createCameraPreview} from './camera-preview.mjs?v=139';
import {createTrainingAudio,createTrainingCoach} from './training-coach.mjs?v=139';
const finite=n=>Number.isFinite(n);
import {createTrainingScreen,createPose,readPose,drawSkeleton,syncCameraControls} from './training-screen.mjs?v=139';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const isHoop=b=>/^(hoop|rim|basket|basketball[ _-]?(hoop|rim)|korb)$/i.test(String(b?.label||'').trim());
const isBall=b=>/^(ball|basketball|sports[ _-]?ball|basketball[ _-]?ball)$/i.test(String(b?.label||'').trim());
const validBox=b=>b&&[b.x,b.y,b.width,b.height,b.score].every(finite)&&b.score>=.22&&b.width>0&&b.height>0&&b.x>=0&&b.x<=1&&b.y>=0&&b.y<=1;
const normDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function createShotState(){
 return {attempts:0,makes:0,misses:0,unknown:0,phase:'ready',recent:[],trail:[],shot:null,last:null,lastOutcome:null,coolUntil:0,rim:null};
}
export function shotStats(s){
 return {attempts:s.attempts,makes:s.makes,misses:s.misses,unknown:s.unknown+(s.shot?1:0),accuracy:s.attempts?Math.round(s.makes/s.attempts*100):null,resolved:s.makes+s.misses};
}
function finish(s,outcome,t){
 if(!s.shot)return;
 if(outcome==='make'){s.makes++;s.trail=[]}else if(outcome==='miss')s.misses++;else s.unknown++;
 s.lastOutcome=outcome;s.shot=null;s.phase='cool';s.coolUntil=t+550;s.recent=[];s.last=null;
}
export function closePendingShot(s,t){finish(s,'unknown',t);return shotStats(s)}
function frameRim(h){return {x:h.x,y:h.y,width:clamp(h.width,.014,.5),height:clamp(h.height,.006,.15)}}
export function stepShot(s,ball,rim,t){
 if(!finite(t))return s;
 if(!rim||!validBox(ball)){
  if(s.shot&&(t-s.shot.lastSeen>950||t-s.shot.started>4200))finish(s,'unknown',t);
  if(s.last&&t-s.last.t>700){s.recent=[];s.last=null}
  return s
 }
 const h=frameRim(rim);
 if(s.rim&&normDist(s.rim,h)>Math.max(.035,h.width*.7)){
  finish(s,'unknown',t);s.recent=[];s.last=null;s.trail=[]
 }
 s.rim=h;
 if(s.phase==='cool'){
  if(t<s.coolUntil||ball.y<=h.y+Math.max(.018,h.height*.8))return s;
  s.phase='ready'
 }
 const p={x:ball.x,y:ball.y,w:ball.width,h:ball.height,t},prev=s.last;
 // Never join disjoint/implausible detections to manufacture a flight.
 if(prev&&(t<=prev.t||t-prev.t>700||normDist(p,prev)>.31)){
  finish(s,'unknown',t);s.recent=[];s.last=null;return s
 }
 const half=Math.max(h.width*.5,.009),band=Math.max(.008,Math.min(.035,h.height*.55),ball.height*.24);
 const above=p.y<h.y-band,below=p.y>h.y+band,near=Math.abs(p.x-h.x)<Math.max(.13,h.width*3);
 const down=prev&&p.y-prev.y>Math.max(.0025,ball.height*.09);
 s.recent.push(p);s.recent=s.recent.filter(q=>t-q.t<=2200).slice(-60);s.last=p;
 if(!s.shot){
  // The trace starts with real upward observations. Don't paint a predicted arc.
  const backwards=s.recent.slice();let first=backwards.length-1,upward=0;
  while(first>0&&backwards[first-1].y>=backwards[first].y-.007&&backwards[first].t-backwards[first-1].t<=600){
   if(backwards[first-1].y>backwards[first].y+.005)upward++;first--
  }
  const rising=backwards.slice(first),start=rising[0];
  if(upward>=2&&near&&start&&start.y-p.y>.035)s.trail=rising.slice();
  if(above&&near&&start&&upward>=2&&start.y>h.y+band*1.35&&start.y-p.y>Math.max(.035,h.height*.75)&&t-start.t>=70){
   s.attempts++;s.phase='flight';s.trail=rising.slice();s.shot={started:t,lastSeen:t,apex:p.y,cross:null,descending:false}
  }
  return s
 }
 const f=s.shot;f.lastSeen=t;f.apex=Math.min(f.apex,p.y);if(t-f.started>4200){finish(s,'unknown',t);return s}
 s.trail.push(p);if(s.trail.length>450)s.trail.shift();
 if(down)f.descending=true;
 // A falling ball can pass the actual ring BETWEEN detector frames. Use only a
 // bounded, continuous observed segment straddling the rim plane. A long gap,
 // a side pass or an isolated in-ring detection is not a make.
 if(f.descending&&down&&prev.y<=h.y&&p.y>=h.y&&p.y>prev.y&&t-prev.t<=450&&normDist(p,prev)<=Math.max(.11,h.width*2.7)){
  const fraction=(h.y-prev.y)/(p.y-prev.y),crossX=prev.x+(p.x-prev.x)*fraction;
  const opening=Math.max(half*.56,half-Math.min(half*.42,(prev.w+p.w)*.18));
  f.cross={inside:Math.abs(crossX-h.x)<=opening,t,x:crossX};
 }
 if(f.descending&&down&&below){
  if(f.cross?.inside&&t-f.cross.t<=700&&Math.abs(p.x-h.x)<=half*1.08){finish(s,'make',t)}
  else if(f.cross&&!f.cross.inside&&Math.abs(p.x-h.x)>half*1.1&&p.y>h.y+band*1.35){finish(s,'miss',t)}
  else if(p.y>h.y+band*3.1){finish(s,'unknown',t)}
 }
 return s
}
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function visible(b){
 if(!b)return false;
 return b.x-b.width*.35>=0&&b.x+b.width*.35<=1&&b.y-b.height*.35>=0&&b.y+b.height*.35<=1
}
export function mountShotTracker({language='de',back=()=>{},authorized=()=>Promise.resolve(false),detectorFactory}={}){
 const en=language==='en',tr=(de,english)=>en?english:de;
 const shell=createTrainingScreen({tr,title:tr('Wurf-Tracker','Shooting tracker'),back:leave,shot:true,
  badge:'<output class="hs-shot-time ac-xp">00:00</output>',
  metrics:`<div class="hs-shot-stats"><div><output data-stat="attempts">0</output><small>${tr('Erk. Würfe','Detected')}</small></div><div><output data-stat="makes">0</output><small>${tr('Treffer','Makes')}</small></div><div><output data-stat="misses">0</output><small>${tr('Fehlwürfe','Misses')}</small></div><div><output data-stat="unknown">0</output><small>${tr('Unklar','Unknown')}</small></div><div><output data-stat="accuracy">—</output><small>${tr('Quote*','Rate*')}</small></div></div>`,
  help:`<p>${tr('Stelle das Handy stabil ab. Korbring und gesamter Ballflug müssen im sichtbaren Bild liegen. Ein einzelner Ball und ein Korb. Der Timer startet nach stabiler automatischer Ring-Erkennung. Bei Kameraänderung erneut suchen. Kurze Würfe und verdeckte Bälle können fehlen. Treffer werden nur bei sichtbar bestätigtem Flug gezählt. Würfe ohne sichere Auswertung bleiben unklar. *Treffer / alle erkannten Würfe (Mindestquote). Keine Videos werden gespeichert.','Keep the phone steady. Rim and entire ball flight must be in the visible frame. One ball, one hoop. The timer starts after stable automatic rim detection. Reacquire if the camera moves. Short shots or obscured balls may be missed. A make requires a visible, confirmed path. Unresolved shots stay unknown. *Makes / all detected attempts (lower bound). No videos are saved.')}</p><label>${tr('Entfernung (manuell, optional)','Distance (manual, optional)')} <input class="hs-shot-distance" inputmode="decimal" type="number" min=".5" max="30" step=".1" placeholder="m"></label><p class="hs-shot-distance-note">${tr('Keine automatische Distanzmessung ohne Feldkalibrierung.','No automatic distance measurement without court calibration.')}</p><p class="hs-shot-distance-note">${tr('Automatische Ring-Suche: beim ersten Start ca. 36 MB Modell-Download; Beta, nicht für jede Halle zuverlässig.','Automatic rim search: about 36 MB model download on first use; beta, not reliable in every gym.')}</p>`,
  extraStage:'<div class="hs-shot-calibration" hidden></div>',
  extraTop:`<div class="hs-shot-pose-error" role="status" hidden>${tr('Skelett nicht verfügbar.','Skeleton unavailable.')}</div><div class="hs-shot-rimstatus">${tr('Kamera noch nicht gestartet','Camera not started')}</div>`,
  options:`<label class="hs-shot-mode"><span>${tr('Ring-Erkennung','Rim detection')}</span><select class="hs-shot-rim-mode"><option value="auto">${tr('Automatisch · Beta','Automatic · beta')}</option><option value="manual">${tr('Manuell','Manual')}</option></select></label>`,
  feedback:tr('Kamera wird geöffnet…','Opening camera…'),
  extraActions:`<div class="hs-shot-actions">`+`<button class="hs-shot-manual" hidden>${tr('Ring markieren','Mark rim')}</button><button class="hs-shot-auto" hidden>${tr('Auto','Auto')}</button><button class="hs-shot-confirm" hidden>${tr('Ring bestätigen','Confirm rim')}</button><button class="hs-shot-reset">${tr('Neu','Reset')}</button>`+'</div>'});
 const element=shell.screen;const audio=createTrainingAudio(language),coach=createTrainingCoach({screen:element,tr,language,id:'tracker',audio});
 const q=s=>element.querySelector(s),video=q('video'),canvas=q('canvas'),stage=q('.hs-shot-stage'),status=q('.hs-shot-rimstatus'),feedback=q('.hs-shot-feedback'),primary=q('.hs-shot-primary'),pause=q('.hs-shot-pause'),manualBtn=q('.hs-shot-manual'),autoBtn=q('.hs-shot-auto'),confirmBtn=q('.hs-shot-confirm'),cal=q('.hs-shot-calibration');
 const poseError=q('.hs-shot-pose-error');
 const camera=createCameraView({video,canvas,stage}),zoomInput=q(".camera-zoom"),zoomVal=q(".camera-zoom-val"),flipBtn=q(".camera-flip");
 let preview=null,loading=false,disposed=false,running=false,detector=null,pose=null,run=0,raf=0,authTimer=0,timer=0,started=0,elapsed=0,s=createShotState(),autoRim=null,rimCandidate=null,rimVotes=0,lastRimSeen=0,manualRim=null,manualOnly=false,autoConfirmed=false,taps=[],calibrating=false,lastVideoTime=-1,lastBall=null,lastCue=null,frameEpoch=0,cameraRevision=null,lastSnapshot=null,lastPoseTime=0,poseLandmarks=null,flipping=false,zooming=false,zoomTimer=0,cameraFacing="environment",manualCalibration=false,countdownReady=false,countdownRun=0;
 const cue=txt=>{if(lastCue!==txt){feedback.textContent=txt;lastCue=txt}};
 const clock=()=>Math.floor((elapsed+(running&&started?performance.now()-started:0))/1000);
 function refresh(){
  const n=clock();q('.hs-shot-time').textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const st=shotStats(s);for(const field of ['attempts','makes','misses','unknown'])q('[data-stat="'+field+'"]').textContent=String(st[field]);
  q('[data-stat="accuracy"]').textContent=st.accuracy===null?'—':st.accuracy+'%';
 }
 function clearCanvas(){canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height)}
 function reflectControls(){syncCameraControls(element,camera,tr);zoomInput.disabled=!preview?.live||flipping;flipBtn.disabled=!preview?.live||flipping}

 function invalidateCountdown(){countdownRun++;countdownReady=false;coach.cancel()}
 async function beginTrackedSession(){
  const id=++countdownRun;countdownReady=false;started=0;audio.stop();
  cue(tr('Mach dich bereit!','Get ready!'));
  if(await coach.countdown({facing:camera.facing,voice:false})&&running&&!disposed&&id===countdownRun){countdownReady=true;s.recent=[];s.last=null;s.trail=[];const guide=q('.ac-pose-guide');if(guide)guide.hidden=true;started=performance.now();cue(tr('Bereit. Wirf zum Korb.','Ready. Shoot at the hoop.'))}
 }
 function loseCalibration(reason){
  invalidateCountdown();
  frameEpoch++;if(started){elapsed+=performance.now()-started;started=0}closePendingShot(s,performance.now());
  s.phase='ready';s.recent=[];s.last=null;s.trail=[];s.rim=null;lastBall=null;poseLandmarks=null;lastSnapshot=null;autoRim=manualRim=null;autoConfirmed=false;rimCandidate=null;rimVotes=0;lastRimSeen=0;
  confirmBtn.hidden=autoBtn.hidden=true;calibrating=false;taps=[];cal.hidden=true;
  status.textContent=reason;cue(reason);refresh()
 }
 let viewportSize=null;
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  const r=stage.getBoundingClientRect(),size=[r.width,r.height],prior=viewportSize;viewportSize=size;
  if(!prior||!running||flipping||zooming)return;
  if(Math.abs(size[0]-prior[0])>1||Math.abs(size[1]-prior[1])>1){
   loseCalibration(tr('Bildausrichtung geändert · Ring neu markieren','Frame orientation changed · recalibrate rim'));cameraRevision=null;reacquire()
  }
 }):null;observer?.observe(stage);
 function reacquire(){
  if(!running||disposed||flipping||zooming)return;
  if(manualCalibration){manualBtn.click()}else{autoBtn.click()}
 }
 function stopAnalysis(reason,keepPreview=true){
  invalidateCountdown();run++;frameEpoch++;if(running&&started)elapsed+=performance.now()-started;started=0;running=false;loading=false;closePendingShot(s,performance.now());cancelAnimationFrame(raf);clearInterval(timer);clearInterval(authTimer);clearTimeout(zoomTimer);zooming=flipping=false;cameraRevision=null;lastSnapshot=null;
  try{Promise.resolve(detector?.close?.()).catch(()=>{})}catch{}detector=null;try{pose?.close?.()}catch{}pose=null;q('.hs-shot-rim-mode').disabled=false;manualBtn.hidden=autoBtn.hidden=confirmBtn.hidden=true;cal.hidden=true;calibrating=false;taps=[];clearCanvas();refresh();
  if(keepPreview&&preview?.live){shell.setPhase('preview');coach.setGuide(camera.facing);reflectControls();status.textContent=tr('Kamera bereit','Camera ready');cue(reason||tr('Richte die Kamera aus und tippe Starten.','Frame yourself and tap Start.'))}
  else if(reason)cue(reason);
 }
 function stop(reason){stopAnalysis(reason,false);preview?.stop();status.textContent=tr('Kamera gestoppt','Camera stopped')}
 function destroy(){if(disposed)return;stop();disposed=true;preview?.dispose();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',hidden);observer?.disconnect();shell.destroy();}
 function leave(){destroy();back()}
 const hidden=e=>{if(document.hidden||e?.type==='pagehide')stop(tr('Kamera pausiert.','Camera paused.'))};
 document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',hidden);
 q('.hs-shot-back').onclick=leave;pause.onclick=()=>stopAnalysis(tr('Einheit pausiert. Unklare Würfe bleiben separat.','Session paused. Unknown attempts remain separate.'));
 q('.hs-shot-reset').onclick=()=>{if(running||loading)stopAnalysis();s=createShotState();elapsed=0;refresh();cue(tr('Neue Einheit.','New session.'))};
 manualBtn.onclick=()=>{invalidateCountdown();frameEpoch++;manualCalibration=true;detector?.stopHoopSearch?.();if(started){elapsed+=performance.now()-started;started=0}autoConfirmed=false;confirmBtn.hidden=true;closePendingShot(s,performance.now());s.trail=[];lastBall=null;taps=[];calibrating=true;cal.hidden=false;status.textContent=tr('Tippe auf linken und rechten Rand des Korbrings','Tap left and right edges of the rim');cue(tr('Markiere nur den Ring, nicht das Brett.','Mark the rim itself, not the backboard.'))};
 autoBtn.onclick=()=>{invalidateCountdown();frameEpoch++;manualCalibration=false;manualOnly=false;detector?.resetHoop?.();if(started){elapsed+=performance.now()-started;started=0}autoConfirmed=false;confirmBtn.hidden=true;closePendingShot(s,performance.now());manualRim=null;autoRim=null;rimCandidate=null;rimVotes=0;calibrating=false;taps=[];cal.hidden=true;autoBtn.hidden=false;s.trail=[];lastBall=null;status.textContent=tr('Suche Korb…','Finding hoop…')};
 confirmBtn.onclick=()=>{if(!running||!autoRim||manualRim)return;autoConfirmed=true;confirmBtn.hidden=true;s.recent=[];s.last=null;beginTrackedSession()};
 cal.onclick=e=>{
  if(!calibrating||!running||flipping||zooming)return;
  // Rim marking uses normalized viewport coordinates directly. A resize/zoom
  // may temporarily invalidate a detector snapshot, but the live video is ready.
  const rect=stage.getBoundingClientRect();if(!(rect.width>0&&rect.height>0))return;
  const nx=clamp((e.clientX-rect.left)/rect.width,0,1),x=camera.facing==='user'?1-nx:nx,y=clamp((e.clientY-rect.top)/rect.height,0,1);if(!finite(x)||!finite(y))return;taps.push({x,y});
  if(taps.length===1){status.textContent=tr('Jetzt anderen Ringrand antippen','Now tap the other rim edge');return}
  const a=taps[0],b=taps[1],w=Math.abs(a.x-b.x);
  if(w<.012||Math.abs(a.y-b.y)>.07){taps=[];status.textContent=tr('Ringkante zu klein oder schräg. Erneut markieren.','Rim edges too small or tilted. Mark again.');return}
  manualRim={label:'hoop',x:(a.x+b.x)/2,y:(a.y+b.y)/2,width:w,height:Math.max(.009,Math.abs(a.y-b.y)*2),score:1};calibrating=false;cal.hidden=true;autoBtn.hidden=manualOnly;s.recent=[];s.last=null;status.textContent=tr('Korbring manuell markiert','Rim marked manually');beginTrackedSession();
 };
 async function stillAuthorized(){try{return !!(await authorized())}catch{return false}}
 async function start(){
  if(running||loading||!preview?.live||disposed)return;audio.unlock('tracker');preview.gestureRotation();loading=true;poseError.hidden=true;q('.hs-shot-rim-mode').disabled=true;shell.setPhase('loading');const token=++run;
  if(!await stillAuthorized()){if(token===run&&!disposed)leave();return}if(disposed||token!==run||!preview.live)return;
  if(typeof detectorFactory!=='function'){stopAnalysis(tr('Lokales Erkennungsmodell nicht verfügbar.','Local detector unavailable.'));return}
  cue(tr('Lokale Modelle werden geladen…','Loading local models…'));
  try{
   const manual=q('.hs-shot-rim-mode').value==='manual';
   const model=await detectorFactory({manual});
   if(disposed||token!==run){try{Promise.resolve(model?.close?.()).catch(()=>{})}catch{}return}
   if(!model||typeof model.detect!=='function')throw Error('detector');detector=model;
   // The pinned lightweight on-device pose model is optional for shot scoring:
   // if no reliable pose is visible, the skeleton is not drawn.
   const poseModel=await createPose().catch(()=>null);
   if(disposed||token!==run){try{poseModel?.close()}catch{}return}
   pose=poseModel;poseError.hidden=!!pose;lastPoseTime=0;poseLandmarks=null;cancelAnimationFrame(raf);
   manualOnly=model.manualHoop===true;manualCalibration=manual;loading=false;running=true;started=0;autoConfirmed=false;confirmBtn.hidden=true;lastVideoTime=-1;lastBall=null;autoRim=manualRim=null;rimCandidate=null;rimVotes=0;lastRimSeen=0;s.phase='ready';s.recent=[];s.last=null;s.trail=[];s.rim=null;shell.setPhase('training');manualBtn.hidden=false;autoBtn.hidden=false;cameraRevision=null;lastSnapshot=null;reflectControls();
   
   timer=setInterval(refresh,200);status.textContent=manualOnly?tr('Ballmodell aktiv · Ring manuell markieren','Ball model active · mark rim manually'):tr('Suche Korb · Modell wird beim ersten Mal geladen…','Finding hoop · model downloads on first use…');if(manualCalibration){manualBtn.click()}
   coach.setGuide(camera.facing);const guide=q('.ac-pose-guide');if(guide)guide.hidden=true;audio.instruction('tracker');loop(token)
  }catch(e){if(token===run&&!disposed){stopAnalysis(tr('Modell konnte nicht gestartet werden. Tippe erneut Starten.','Detector could not start. Tap Start again.'))}}
 }
 primary.onclick=start;
 zoomInput.oninput=()=>{
  if(!preview?.live||flipping)return;const prior=camera.zoom,actual=camera.setZoom(Number(zoomInput.value));reflectControls();
  if(!running)return;
  if(Math.abs(actual-prior)<.001)return;
  if(!zooming)loseCalibration(tr('Zoom geändert · Ring neu markieren','Zoom changed · recalibrate rim'));else frameEpoch++;
  zooming=true;clearTimeout(zoomTimer);zoomTimer=setTimeout(()=>{if(!running||disposed)return;zooming=false;cameraRevision=null;reacquire()},220)
 };
 flipBtn.onclick=()=>{
  if(disposed||!preview?.live||flipping)return;preview.gestureRotation();
  const target=camera.facing==='user'?'environment':'user';
  stopAnalysis(null,false);preview.request(target);
 };
 function chooseBall(boxes,t){const balls=boxes.filter(b=>validBox(b)&&isBall(b)&&visible(b));if(!balls.length)return null;
  if(lastBall&&t-lastBall.t>700)lastBall=null;
  if(lastBall){
   balls.sort((a,b)=>normDist(a,lastBall)-normDist(b,lastBall));
   if(normDist(balls[0],lastBall)>.31)return null;
   if(balls.length>1&&normDist(balls[1],lastBall)-normDist(balls[0],lastBall)<.018&&normDist(balls[0],balls[1])>.025)return null
  }else{
   balls.sort((a,b)=>b.score-a.score);if(balls.length>1&&balls[0].score-balls[1].score<.10&&normDist(balls[0],balls[1])>.035)return null;
  }
  return balls[0]
 }
 function chooseRim(boxes,t){
  if(manualRim)return visible(manualRim)?manualRim:null;
  if(manualOnly)return null;
  const hoops=boxes.filter(b=>validBox(b)&&isHoop(b)&&visible(b)).sort((a,b)=>b.score-a.score);
  const locked=hoops.find(b=>b.locked===true);
  if(locked){lastRimSeen=t;autoRim=locked;return locked}
  if(autoConfirmed&&autoRim)return autoRim;
  // A candidate is drawn only as a tentative overlay. No shot counts until a
  // distinct rim has been repeatedly confirmed by the hybrid detector.
  return hoops.length===1?hoops[0]:null;
 }
 function draw(ball,rim,landmarks){
  // The shared transparent overlay uses the same centered crop as the native video.
  camera.present((c,w,h)=>{
   c.lineWidth=Math.max(2,w/200);
   drawSkeleton(c,w,h,landmarks);
   if(rim){c.strokeStyle=rim.locked===false?'#ffd17a':'#c2fb6a';c.beginPath();c.moveTo((rim.x-rim.width/2)*w,rim.y*h);c.lineTo((rim.x+rim.width/2)*w,rim.y*h);c.stroke()}
   if(s.trail.length>1){
    c.save();c.lineCap='round';c.lineJoin='round';c.strokeStyle='#ffb940';c.shadowColor='#ff8a24';c.shadowBlur=Math.max(4,w*.008);c.lineWidth=Math.max(2.5,w*.006);c.beginPath();
    for(let i=0;i<s.trail.length;i++){const p=s.trail[i];if(i===0||p.t-s.trail[i-1].t>450)c.moveTo(p.x*w,p.y*h);else c.lineTo(p.x*w,p.y*h)}
    c.stroke();c.shadowBlur=0;c.strokeStyle='#fff0bb';c.lineWidth=Math.max(1,w*.0025);c.stroke();c.restore()
   }
   if(ball){c.save();c.strokeStyle='#ffcb66';c.shadowColor='#ff8a24';c.shadowBlur=4;c.beginPath();c.ellipse(ball.x*w,ball.y*h,Math.max(3,ball.width*w*.55),Math.max(3,ball.height*h*.55),0,0,Math.PI*2);c.stroke();c.restore()}
  })
 }
 async function loop(token){
  if(disposed||!running||token!==run||document.hidden)return;
  if(flipping||video.readyState<2||video.currentTime===lastVideoTime){raf=requestAnimationFrame(()=>loop(token));return}
  lastVideoTime=video.currentTime;
  let frame;try{frame=camera.capture()}catch{if(token===run&&!disposed)stopAnalysis(tr('Erkennung unterbrochen. Bitte Starten tippen.','Detection interrupted. Tap Start.'));return}
  if(!frame){raf=requestAnimationFrame(()=>loop(token));return}
  const revision=camera.revision;
  if(cameraRevision!==null&&revision!==cameraRevision&&!zooming){loseCalibration(tr('Bildausrichtung geändert · Ring neu markieren','Frame orientation changed · recalibrate rim'));reacquire()}
  cameraRevision=revision;lastSnapshot={width:frame.width,height:frame.height};
  if((manualRim||autoConfirmed)&&!countdownReady&&!calibrating){draw(null,manualRim||autoRim,null);raf=requestAnimationFrame(()=>loop(token));return}
  if(zooming){draw(null,null,null);raf=requestAnimationFrame(()=>loop(token));return}
  const frameId=frameEpoch;
  try{
   const t=performance.now();let landmarks=poseLandmarks;
   if(pose&&t-lastPoseTime>=140)try{
    lastPoseTime=Math.max(t,lastPoseTime+.01);
    landmarks=readPose(pose,frame,lastPoseTime).landmarks;poseLandmarks=landmarks;coach.bodyFound(!!landmarks)
   }catch{try{pose.close()}catch{}pose=null;poseLandmarks=landmarks=null;poseError.hidden=false}
   draw(null,manualRim||autoRim,landmarks);
   const expiry=setTimeout(()=>{if(!disposed&&running&&token===run&&frameId===frameEpoch)draw(null,manualRim||autoRim,null)},300);
   let boxes;try{boxes=await detector.detect(frame,{rim:manualRim||autoRim})}finally{clearTimeout(expiry)}
   if(disposed||!running||token!==run)return;
   if(frameId!==frameEpoch||revision!==camera.revision||flipping||zooming){raf=requestAnimationFrame(()=>loop(token));return}
   if(!manualRim&&!calibrating&&detector.manualHoop===true){manualOnly=true}
   const all=Array.isArray(boxes)?boxes:[],rim=chooseRim(all,t),ball=chooseBall(all,t);if(ball)lastBall={...ball,t};
   const timely=performance.now()-t<500;
   if(!calibrating&&!manualRim&&!autoConfirmed&&rim?.locked===true){autoConfirmed=true;confirmBtn.hidden=true;beginTrackedSession();draw(null,rim,null);raf=requestAnimationFrame(()=>loop(token));return}
   if(!calibrating){
    const finished=s.makes+s.misses+s.unknown;const madeBefore=s.makes;const calibrated=!!manualRim||autoConfirmed;const ready=calibrated&&countdownReady;
    if(ready)stepShot(s,ball,rim,t);if(s.makes>madeBefore)coach.bingo();refresh();draw(timely?ball:null,rim,timely?landmarks:null);
    confirmBtn.hidden=true;
    if(calibrated&&!countdownReady){raf=requestAnimationFrame(()=>loop(token));return}
    if(!rim){status.textContent=(manualOnly||detector.calibrationFailed)?tr('Ring nicht sicher erkannt · Auto erneut versuchen','Rim not clear · retry Auto'):tr('Korb wird automatisch gesucht…','Searching for hoop automatically…');cue(tr('Halte Ring und Ballflug sichtbar.','Keep rim and ball flight visible.'))}
    else if(!ready){status.textContent=tr('Korb erkannt · Position wird geprüft','Hoop candidate · checking position');cue(tr('Halte die Kamera ruhig.','Keep the camera steady.'))}
    else{status.textContent=manualRim?tr('Ring manuell markiert','Rim manually marked'):tr('Automatischer Ring bestätigt (Beta)','Automatic rim confirmed (beta)');
     if(s.makes+s.misses+s.unknown>finished&&s.lastOutcome){cue(s.lastOutcome==='make'?tr('Treffer erkannt!','Make detected!'):s.lastOutcome==='miss'?tr('Fehlwurf erkannt','Miss detected'):tr('Wurf ohne sicheren Ausgang','Shot outcome unknown'))}
     else if(s.shot)cue(tr('Ballflug wird ausgewertet…','Tracking shot…'));
     else if(!ball)cue(tr('Warte auf sichtbaren Ball…','Waiting for visible ball…'));
     else if(s.phase==='ready')cue(tr('Bereit. Wirf zum Korb.','Ready. Shoot at the hoop.'))
    }
   }else draw(timely?ball:null,manualRim||autoRim,timely?landmarks:null);
  }catch{if(token===run&&!disposed)stopAnalysis(tr('Erkennung unterbrochen. Bitte Starten tippen.','Detection interrupted. Tap Start.'));return}
  raf=requestAnimationFrame(()=>loop(token))
 }
 preview=createCameraPreview({shell,camera,tr,language,authorized:stillAuthorized,onDenied:leave,onReady:()=>{
  cameraFacing=camera.facing;coach.setGuide(camera.facing);status.textContent=tr('Kamera bereit','Camera ready');reflectControls();

 },onError:()=>{stopAnalysis(null,false);status.textContent=tr('Kamera nicht verfügbar','Camera unavailable')}});
 q('#acRetryCamera').onclick=()=>preview.request();
 refresh();q('.hs-shot-back').focus({preventScroll:true});preview.request('environment');return destroy
}

