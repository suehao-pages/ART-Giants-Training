/* HoopSlot Shooting Lab Beta — local-only video, conservative visible-trajectory estimator.
 * Detector coordinates are normalized center x/y, width/height in the source video.
 * No 3-D/depth, release pose, or distance inference is claimed. */
import {createCameraView} from './camera-view.mjs?v=138';
import {createCameraPreview} from './camera-preview.mjs?v=138';
import {createTrainingAudio,createTrainingCoach} from './training-coach.mjs?v=138';
const finite=n=>Number.isFinite(n);
import {createTrainingScreen,createPose,readPose,drawSkeleton,syncCameraControls} from './training-screen.mjs?v=138';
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
function visible(b){
 if(!b)return false;
 return b.x-b.width*.35>=0&&b.x+b.width*.35<=1&&b.y-b.height*.35>=0&&b.y+b.height*.35<=1
}
export function mountShotTracker({language='de',back=()=>{},authorized=()=>Promise.resolve(false),detectorFactory}={}){
 const en=language==='en',tr=(de,english)=>en?english:de;
 const shell=createTrainingScreen({tr,title:tr('Wurf-Tracker','Shooting tracker'),back:leave,shot:true,
  badge:'<output class="hs-shot-time ac-xp">00:00</output>',
  metrics:`<div class="hs-shot-stats"><div><output data-stat="attempts">0</output><small>${tr('Erk. Würfe','Detected')}</small></div><div><output data-stat="makes">0</output><small>${tr('Treffer','Makes')}</small></div><div><output data-stat="misses">0</output><small>${tr('Fehlwürfe','Misses')}</small></div><div><output data-stat="unknown">0</output><small>${tr('Unklar','Unknown')}</small></div><div><output data-stat="accuracy">—</output><small>${tr('Quote*','Rate*')}</small></div></div>`,
  help:`<p>${tr('Stelle das Handy stabil ab. Korbring und gesamter Ballflug müssen im sichtbaren Bild liegen. Ein einzelner Ball und ein Korb. Der Timer startet nach Ringbestätigung. Bei Kameraänderung Ring neu markieren. Kurze Würfe und verdeckte Bälle können fehlen. Treffer werden nur bei sichtbar bestätigtem Flug gezählt. Würfe ohne sichere Auswertung bleiben unklar. *Treffer / alle erkannten Würfe (Mindestquote). Keine Videos werden gespeichert.','Keep the phone steady. Rim and entire ball flight must be in the visible frame. One ball, one hoop. The timer starts after rim confirmation. Recalibrate if the camera moves. Short shots or obscured balls may be missed. A make requires a visible, confirmed path. Unresolved shots stay unknown. *Makes / all detected attempts (lower bound). No videos are saved.')}</p><label>${tr('Entfernung (manuell, optional)','Distance (manual, optional)')} <input class="hs-shot-distance" inputmode="decimal" type="number" min=".5" max="30" step=".1" placeholder="m"></label><p class="hs-shot-distance-note">${tr('Keine automatische Distanzmessung ohne Feldkalibrierung.','No automatic distance measurement without court calibration.')}</p><p class="hs-shot-distance-note">${tr('Automatische Ring-Suche: beim ersten Start ca. 36 MB Modell-Download; Beta, nicht für jede Halle zuverlässig.','Automatic rim search: about 36 MB model download on first use; beta, not reliable in every gym.')}</p>`,
  extraStage:'<div class="hs-shot-calibration" hidden></div>',
  extraTop:`<div class="hs-shot-pose-error" role="status" hidden>${tr('Skelett nicht verfügbar.','Skeleton unavailable.')}</div><div class="hs-shot-rimstatus">${tr('Kamera noch nicht gestartet','Camera not started')}</div>`,
  options:`<label class="hs-shot-mode"><span>${tr('Ring-Erkennung','Rim detection')}</span><select class="hs-shot-rim-mode"><option value="manual">${tr('Manuell · empfohlen','Manual · recommended')}</option><option value="auto">${tr('Automatisch · Beta','Automatic · beta')}</option></select></label>`,
  feedback:tr('Kamera wird geöffnet…','Opening camera…'),
  extraActions:`<div class="hs-shot-actions">`+`<button class="hs-shot-manual" hidden>${tr('Ring markieren','Mark rim')}</button><button class="hs-shot-auto" hidden>${tr('Auto','Auto')}</button><button class="hs-shot-confirm" hidden>${tr('Ring bestätigen','Confirm rim')}</button><button class="hs-shot-reset">${tr('Neu','Reset')}</button>`+'</div>'});
 const element=shell.screen;const audio=createTrainingAudio(language),coach=createTrainingCoach({screen:element,tr,language,id:'tracker',audio});
 const q=s=>element.querySelector(s),video=q('video'),canvas=q('canvas'),stage=q('.hs-shot-stage'),status=q('.hs-shot-rimstatus'),feedback=q('.hs-shot-feedback'),primary=q('.hs-shot-primary'),pause=q('.hs-shot-pause'),manualBtn=q('.hs-shot-manual'),autoBtn=q('.hs-shot-auto'),confirmBtn=q('.hs-shot-confirm'),cal=q('.hs-shot-calibration');
 const poseError=q('.hs-shot-pose-error');
 const camera=createCameraView({video,canvas,stage}),zoomInput=q(".camera-zoom"),zoomVal=q(".camera-zoom-val"),flipBtn=q(".camera-flip");
 let preview=null,previewAuth=0,loading=false,disposed=false,running=false,detector=null,pose=null,run=0,raf=0,authTimer=0,timer=0,started=0,elapsed=0,s=createShotState(),autoRim=null,rimCandidate=null,rimVotes=0,lastRimSeen=0,manualRim=null,manualOnly=false,autoConfirmed=false,taps=[],calibrating=false,lastVideoTime=-1,lastBall=null,lastCue=null,frameEpoch=0,cameraRevision=null,lastSnapshot=null,lastPoseTime=0,flipping=false,zooming=false,zoomTimer=0,cameraFacing="environment",manualCalibration=false,countdownReady=false,countdownRun=0;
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
  if(await coach.countdown({facing:camera.facing,voice:false})&&running&&!disposed&&id===countdownRun){countdownReady=true;s.recent=[];s.last=null;started=performance.now();cue(tr('Bereit. Wirf zum Korb.','Ready. Shoot at the hoop.'))}
 }
 function loseCalibration(reason){
  invalidateCountdown();
  frameEpoch++;if(started){elapsed+=performance.now()-started;started=0}closePendingShot(s,performance.now());
  s.phase='ready';s.recent=[];s.last=null;s.rim=null;lastBall=null;lastSnapshot=null;autoRim=manualRim=null;autoConfirmed=false;rimCandidate=null;rimVotes=0;lastRimSeen=0;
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
  if(manualOnly||manualCalibration){manualBtn.click()}else{autoBtn.click()}
 }
 function stopAnalysis(reason,keepPreview=true){
  invalidateCountdown();run++;frameEpoch++;if(running&&started)elapsed+=performance.now()-started;started=0;running=false;loading=false;closePendingShot(s,performance.now());cancelAnimationFrame(raf);clearInterval(timer);clearInterval(authTimer);clearTimeout(zoomTimer);zooming=flipping=false;cameraRevision=null;lastSnapshot=null;
  try{Promise.resolve(detector?.close?.()).catch(()=>{})}catch{}detector=null;try{pose?.close?.()}catch{}pose=null;q('.hs-shot-rim-mode').disabled=false;manualBtn.hidden=autoBtn.hidden=confirmBtn.hidden=true;cal.hidden=true;calibrating=false;taps=[];clearCanvas();refresh();
  if(keepPreview&&preview?.live){shell.setPhase('preview');coach.setGuide(camera.facing);reflectControls();status.textContent=tr('Kamera bereit','Camera ready');cue(reason||tr('Richte die Kamera aus und tippe Starten.','Frame yourself and tap Start.'))}
  else if(reason)cue(reason);
 }
 function stop(reason){stopAnalysis(reason,false);clearInterval(previewAuth);previewAuth=0;preview?.stop();status.textContent=tr('Kamera gestoppt','Camera stopped')}
 function destroy(){if(disposed)return;stop();disposed=true;preview?.dispose();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',hidden);observer?.disconnect();shell.destroy();}
 function leave(){destroy();back()}
 const hidden=e=>{if(document.hidden||e?.type==='pagehide')stop(tr('Kamera pausiert.','Camera paused.'))};
 document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',hidden);
 q('.hs-shot-back').onclick=leave;pause.onclick=()=>stopAnalysis(tr('Einheit pausiert. Unklare Würfe bleiben separat.','Session paused. Unknown attempts remain separate.'));
 q('.hs-shot-reset').onclick=()=>{if(running||loading)stopAnalysis();s=createShotState();elapsed=0;refresh();cue(tr('Neue Einheit.','New session.'))};
 manualBtn.onclick=()=>{invalidateCountdown();frameEpoch++;manualCalibration=true;detector?.stopHoopSearch?.();if(started){elapsed+=performance.now()-started;started=0}autoConfirmed=false;confirmBtn.hidden=true;closePendingShot(s,performance.now());taps=[];calibrating=true;cal.hidden=false;status.textContent=tr('Tippe auf linken und rechten Rand des Korbrings','Tap left and right edges of the rim');cue(tr('Markiere nur den Ring, nicht das Brett.','Mark the rim itself, not the backboard.'))};
 autoBtn.onclick=()=>{invalidateCountdown();frameEpoch++;manualCalibration=false;detector?.resetHoop?.();if(started){elapsed+=performance.now()-started;started=0}autoConfirmed=false;confirmBtn.hidden=true;closePendingShot(s,performance.now());manualRim=null;autoRim=null;rimCandidate=null;rimVotes=0;calibrating=false;taps=[];cal.hidden=true;autoBtn.hidden=true;status.textContent=tr('Suche Korb…','Finding hoop…')};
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
   pose=poseModel;poseError.hidden=!!pose;lastPoseTime=0;cancelAnimationFrame(raf);
   manualOnly=model.manualHoop===true;manualCalibration=manual||manualOnly;loading=false;running=true;started=0;autoConfirmed=false;confirmBtn.hidden=true;lastVideoTime=-1;lastBall=null;autoRim=manualRim=null;rimCandidate=null;rimVotes=0;lastRimSeen=0;s.phase='ready';s.recent=[];s.last=null;s.rim=null;shell.setPhase('training');manualBtn.hidden=false;autoBtn.hidden=true;cameraRevision=null;lastSnapshot=null;reflectControls();
   
   timer=setInterval(refresh,200);status.textContent=manualOnly?tr('Ballmodell aktiv · Ring manuell markieren','Ball model active · mark rim manually'):tr('Suche Korb · Modell wird beim ersten Mal geladen…','Finding hoop · model downloads on first use…');if(manualCalibration){manualBtn.click()}
   coach.setGuide(camera.facing);audio.instruction('tracker');loop(token)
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
 function chooseBall(boxes){const balls=boxes.filter(b=>validBox(b)&&isBall(b)&&visible(b));if(!balls.length)return null;
  if(balls.length>1){if(!lastBall)return null;balls.sort((a,b)=>normDist(a,lastBall)-normDist(b,lastBall));if(normDist(balls[0],lastBall)>.22||normDist(balls[1],lastBall)-normDist(balls[0],lastBall)<.025)return null}
  return balls[0]
 }
 function chooseRim(boxes,t){
  if(manualRim)return visible(manualRim)?manualRim:null;
  if(manualOnly)return null;const hoops=boxes.filter(b=>validBox(b)&&isHoop(b)&&visible(b)).sort((a,b)=>b.score-a.score);
  if(hoops.length!==1){if(t-lastRimSeen>550)autoRim=null;return null}
  const h=hoops[0];lastRimSeen=t;
  if(rimCandidate&&normDist(rimCandidate,h)<Math.max(.025,h.width*.35)){rimVotes++;rimCandidate={...h,x:rimCandidate.x*.7+h.x*.3,y:rimCandidate.y*.7+h.y*.3,width:rimCandidate.width*.7+h.width*.3,height:rimCandidate.height*.7+h.height*.3}}
  else{rimCandidate={...h};rimVotes=1;autoRim=null}
  if(rimVotes>=3)autoRim=rimCandidate;
  return autoRim
 }
 function draw(ball,rim,landmarks){
  // The shared transparent overlay uses the same centered crop as the native video.
  camera.present((c,w,h)=>{
   c.lineWidth=Math.max(2,w/200);
   drawSkeleton(c,w,h,landmarks);
   if(rim){c.strokeStyle='#c2fb6a';c.beginPath();c.moveTo((rim.x-rim.width/2)*w,rim.y*h);c.lineTo((rim.x+rim.width/2)*w,rim.y*h);c.stroke()}
   if(ball){c.strokeStyle='#ffcb66';c.strokeRect((ball.x-ball.width/2)*w,(ball.y-ball.height/2)*h,ball.width*w,ball.height*h)}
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
   const t=performance.now();let landmarks=null;
   if(pose)try{
    lastPoseTime=Math.max(t,lastPoseTime+.01);
    landmarks=readPose(pose,frame,lastPoseTime).landmarks;coach.bodyFound(!!landmarks)
   }catch{try{pose.close()}catch{}pose=null;poseError.hidden=false}
   draw(null,manualRim||autoRim,landmarks);
   const expiry=setTimeout(()=>{if(!disposed&&running&&token===run&&frameId===frameEpoch)draw(null,manualRim||autoRim,null)},300);
   let boxes;try{boxes=await detector.detect(frame)}finally{clearTimeout(expiry)}
   if(disposed||!running||token!==run)return;
   if(frameId!==frameEpoch||revision!==camera.revision||flipping||zooming){raf=requestAnimationFrame(()=>loop(token));return}
   if(!manualRim&&!calibrating&&(detector.manualHoop===true||detector.calibrationFailed===true)){manualOnly=detector.manualHoop===true;manualBtn.click()}
   const all=Array.isArray(boxes)?boxes:[],rim=chooseRim(all,t),ball=chooseBall(all);if(ball)lastBall=ball;
   const timely=performance.now()-t<300;
   if(!calibrating){
    const finished=s.makes+s.misses+s.unknown;const madeBefore=s.makes;const calibrated=!!manualRim||autoConfirmed;const ready=calibrated&&countdownReady;
    if(ready)stepShot(s,ball,rim,t);if(s.makes>madeBefore)coach.bingo();refresh();draw(timely?ball:null,rim,timely?landmarks:null);
    confirmBtn.hidden=!rim||!!manualRim||autoConfirmed;
    if(calibrated&&!countdownReady){raf=requestAnimationFrame(()=>loop(token));return}
    if(!rim){status.textContent=manualOnly?tr('Ballmodell aktiv · Ring manuell markieren','Ball model active · mark rim manually'):tr('Korb nicht eindeutig erkannt · Ring markieren','Hoop not clear · mark rim');cue(tr('Halte Ring und Ballflug sichtbar.','Keep rim and ball flight visible.'))}
    else if(!ready){status.textContent=tr('KI-Vorschlag · Ring visuell bestätigen','AI suggestion · confirm rim visually');cue(tr('Prüfe, ob die grüne Linie genau am Korbring liegt.','Check that the green line is exactly on the rim.'))}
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
  cameraFacing=camera.facing;coach.setGuide(camera.facing);status.textContent=tr('Kamera bereit','Camera ready');reflectControls();clearInterval(previewAuth);
  previewAuth=setInterval(async()=>{if(!await stillAuthorized()&&!disposed)leave()},60000)
 },onError:()=>{stopAnalysis(null,false);clearInterval(previewAuth);previewAuth=0;status.textContent=tr('Kamera nicht verfügbar','Camera unavailable')}});
 q('#acRetryCamera').onclick=()=>preview.request();
 refresh();q('.hs-shot-back').focus({preventScroll:true});preview.request('environment');return destroy
}
