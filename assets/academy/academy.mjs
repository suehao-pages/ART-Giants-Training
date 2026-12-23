import {createCameraView} from './camera-view.mjs?v=135';
import {LESSONS,DAY_BONUS,dailyDay,dayState,dayXP,record,fresh,features,update,clamp} from './logic.mjs';
let stopCurrent=()=>{};
export function closeAcademy(){stopCurrent()}
const mediaBase=new URL('.',import.meta.url);
const asset=name=>new URL(name,mediaBase).href;
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[28,30],[29,31],[30,32]];
// CSS object-fit:cover and centered object-position crop the same normalized source rectangle
// in both camera and skeleton. Keep original pixel coordinates for the existing motion rules.
export function coverBounds(sourceW,sourceH,viewW,viewH){
 if(!(sourceW>0&&sourceH>0&&viewW>0&&viewH>0))return null;
 const scale=Math.max(viewW/sourceW,viewH/sourceH),w=viewW/(sourceW*scale),h=viewH/(sourceH*scale);
 return {left:(1-w)/2,right:(1+w)/2,top:(1-h)/2,bottom:(1+h)/2};
}
const inside=(p,b,margin=0)=>!!p&&!!b&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=b.left+(b.right-b.left)*margin&&p.x<=b.right-(b.right-b.left)*margin&&p.y>=b.top+(b.bottom-b.top)*margin&&p.y<=b.bottom-(b.bottom-b.top)*margin;
export function frameForCover(landmarks,ball,bounds,sourceW,sourceH,lessonId,hand='right'){
 const required=[11,12,23,24,25,26,27,28];
 if(lessonId==='bounceL')required.push(15);
 if(lessonId==='bounceR')required.push(16);
 if(lessonId==='cross')required.push(15,16);
 if(lessonId==='shot'||lessonId==='layup')required.push(hand==='left'?13:14,hand==='left'?15:16);
 const croppedPose=!!landmarks&&(!bounds||required.some(i=>{
  const p=landmarks[i];return !!p&&(p.visibility??1)>=.6&&(p.presence??1)>=.55&&!inside(p,bounds,.015);
 }));
 const clipped=landmarks?.map(p=>inside(p,bounds,.015)?p:{...p,visibility:0,presence:0})||null;
 let visibleBall=ball,croppedBall=false;
 if(ball){
  const box=ball.box,tl={x:box.originX/sourceW,y:box.originY/sourceH},br={x:(box.originX+box.width)/sourceW,y:(box.originY+box.height)/sourceH};
  if(!inside(tl,bounds)||!inside(br,bounds)){visibleBall=null;croppedBall=true}
 }
 return {landmarks:clipped,ball:visibleBall,cropped:croppedPose||croppedBall};
}
let runtimePromise=null;
async function models(ballNeeded){
 if(!runtimePromise)runtimePromise=import('./vision_bundle.mjs').then(async runtime=>({runtime,files:await runtime.FilesetResolver.forVisionTasks(asset('wasm'))})).catch(e=>{runtimePromise=null;throw e});
 const {runtime,files}=await runtimePromise;
 const pose=await runtime.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:asset('pose_landmarker_lite.task'),delegate:'CPU'},runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.6,minPosePresenceConfidence:.6,minTrackingConfidence:.55});
 let detector=null;
 try{if(ballNeeded)detector=await runtime.ObjectDetector.createFromOptions(files,{baseOptions:{modelAssetPath:asset('efficientdet_lite0.tflite'),delegate:'CPU'},runningMode:'VIDEO',scoreThreshold:.30,categoryAllowlist:['sports ball'],maxResults:4})}
 catch(e){pose.close();throw e}
 return {pose,detector};
}
const safeJSON=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{return {}}};
export function mountAcademy({root,user,language,back,authorized}){
 closeAcademy();
 const en=language==='en',tr=(de,english)=>en?english:de,lang=en?'en':'de',key='hoopslot:academy-beta:v132:'+user;
 let data=safeJSON(key),run=0,view=null,pose=null,detector=null,raf=0,disposed=false,speech=false,current=null,session=null,activeDay=dailyDay(),selectedHand='right',lastSpeech=0,checking=false,lastCheck=0,freePractice=false;
 let capture=null,previousAppInert=false,shotCleanup=null,shotOpening=false;
 function leaveShot(){const cleanup=shotCleanup;shotCleanup=null;if(cleanup)try{cleanup()}catch{}}
 const q=s=>(capture||root).querySelector(s),on=(s,fn)=>{const el=q(s);if(el)el.onclick=fn};
 function releaseCapture(){if(!capture)return;capture.remove();capture=null;document.documentElement.classList.remove('ac-capture-open');const app=document.getElementById('app');if(app)app.inert=previousAppInert;}
 function createCapture(){releaseCapture();capture=document.createElement('section');capture.className='ac-capture';capture.setAttribute('role','dialog');capture.setAttribute('aria-modal','true');capture.setAttribute('aria-labelledby','acCaptureTitle');document.body.append(capture);document.documentElement.classList.add('ac-capture-open');const app=document.getElementById('app');previousAppInert=!!app?.inert;if(app)app.inert=true;capture.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();map();return}if(e.key==='Tab'){const focusable=[...capture.querySelectorAll('button:not(:disabled),input,select,summary')].filter(el=>el.getClientRects().length);if(!focusable.length)return;const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});return capture}
 function syncCameraControls(){if(!view)return;const slider=q('#acZoom'),value=q('#acZoomValue'),flip=q('#acFlip');if(slider)slider.value=String(view.zoom);if(value)value.textContent=view.zoom.toFixed(1)+'×';if(flip)flip.setAttribute('aria-label',view.facing==='user'?tr('Rückkamera','Rear camera'):tr('Frontkamera','Front camera'))}
 function cameraUi(active){if(!capture)return;capture.classList.toggle('is-capturing',active);q('#acStart').hidden=active;q('#acStop').hidden=!active;q('#acPlaceholder').hidden=active;q('.camera-controls').hidden=!active;const help=q('.ac-capture-help');if(help&&active)help.open=false;if(active)syncCameraControls();}
 function stopCamera(){run++;cancelAnimationFrame(raf);raf=0;view?.stop();view=null;try{pose?.close()}catch{}try{detector?.close()}catch{}pose=detector=null;const video=q('video');if(video){video.pause();video.srcObject=null}if(speech&&'speechSynthesis' in window)window.speechSynthesis.cancel()}
 const hidden=()=>{if(document.hidden){stopCamera();if(current)detail(current,true)}};
 document.addEventListener('visibilitychange',hidden);
 stopCurrent=()=>{disposed=true;leaveShot();stopCamera();document.removeEventListener('visibilitychange',hidden);releaseCapture();root.replaceChildren()};
 function persist(){try{const dates=Object.keys(data).sort();for(const d of dates.slice(0,Math.max(0,dates.length-365)))delete data[d];localStorage.setItem(key,JSON.stringify(data))}catch{}}
 function speak(str){if(!speech||!('speechSynthesis'in window)||performance.now()-lastSpeech<1800)return;lastSpeech=performance.now();try{const u=new SpeechSynthesisUtterance(str);u.lang=en?'en-GB':'de-DE';const voice=window.speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith(en?'en':'de'));if(!voice)return;u.voice=voice;window.speechSynthesis.speak(u)}catch{}}
 // On every course start and periodically during use an online server-side entitlement must still exist.
 async function check(){if(disposed)return false;try{const permitted=await authorized();if(!permitted&&!disposed){stopCamera();back();return false}lastCheck=performance.now();return permitted&&!disposed}catch{if(!disposed){stopCamera();back()}return false}}
 const reasonText={
 frame:tr('Halte den ganzen Körper im Bild.','Keep your entire body in frame.'),
 crop:tr('Gehe etwas zurück. Körper und benötigter Ball müssen im sichtbaren Bild bleiben.','Step back a little. Keep your body and any required ball inside the visible frame.'),
 multi:tr('Bitte nur eine Person im Bild.','Only one person in frame, please.'),
 ball:tr('Ball nicht sicher erkannt – bleib gut sichtbar.','Ball not detected confidently – stay visible.'),
 stance:tr('Füße bequem auseinander, Knie locker beugen.','Feet comfortably apart, knees gently bent.'),
 bounce:tr('Kontrolliert hoch und tief prellen.','Bounce the ball up and down under control.'),
 cross:tr('Tiefer Wechsel – der Ball muss sichtbar bleiben.','Switch low – keep the ball visible.'),
 shot:tr('Beugen, strecken, Arm nach oben.','Bend, extend, arm up.'),
 layup:tr('Zwei ruhige Schritte, dann Knie und Arm hoch.','Two easy steps, then knee and arm up.'),
 good:tr('Gut gemacht! Weiter so!','Nice work! Keep going!')
 };
 function titlebar(sub){return '<div class="ac-top"><button class="ac-back" type="button" aria-label="'+tr('Zurück','Back')+'">‹</button><div><h2>'+sub+'</h2></div><div class="ac-xp">⚡ '+dayXP(data)+' XP</div></div>'}
 function map(){if(disposed)return;leaveShot();stopCamera();releaseCapture();current=null;activeDay=dailyDay();const d=dayState(data,activeDay),complete=LESSONS.filter(l=>d[l.id]>=l.goal).length;const total=LESSONS.reduce((s,l)=>s+l.xp,0)+DAY_BONUS;
  root.innerHTML=titlebar('Academy')+'<section class="ac-hero"><strong>'+complete+' / '+LESSONS.length+' '+tr('Challenges','challenges')+'</strong><div class="ac-progress"><i style="width:'+Math.round(complete/LESSONS.length*100)+'%"></i></div><div class="ac-bonus">🏆 '+tr('Tagesbonus','Daily bonus')+' +'+DAY_BONUS+' XP · '+dayXP(data)+'/'+total+' XP</div></section><button type="button" class="ac-shot-launch" id="acShotTracker"><span class="ac-medal">🏀</span><span><b>'+tr('Wurf-Tracker','Shot tracker')+'</b></span><i>›</i></button><button class="ac-secondary ac-free" id="acFree" type="button">'+(freePractice?tr('✓ Alle Kurse testbar','✓ All lessons testable'):tr('Alle Kurse frei testen','Test any lesson'))+'</button><div class="ac-path">'+LESSONS.map((l,i)=>{const done=d[l.id]>=l.goal,unlocked=freePractice||i===0||d[LESSONS[i-1].id]>=LESSONS[i-1].goal||done;return '<button class="ac-node '+(done?'done':unlocked?'ready':'locked')+'" data-course="'+l.id+'" '+(unlocked?'':'disabled')+'><span class="ac-medal">'+(done?'✓':unlocked?l.icon:'🔒')+'</span><span class="ac-node-copy">'+(l.id==='cross'||l.id==='layup'?'<small>EXPERIMENTAL</small>':'')+'<b>'+l[lang][0]+'</b><span>'+d[l.id]+'/'+l.goal+' '+(l.unit==='seconds'?tr('Sek.','sec.'):tr('Bewegungen','moves'))+' · +'+l.xp+' XP</span></span><i>›</i></button>'}).join('')+'</div><p class="ac-note">'+tr('Lokales Testtraining · Kamera nur bei aktiver Übung · Keine Videos gespeichert.','Local test training · Camera only while practising · No videos saved.')+'</p>';
  on('.ac-back',back);on('#acShotTracker',openShot);on('#acFree',()=>{freePractice=!freePractice;map()});for(const b of root.querySelectorAll('[data-course]:not(:disabled)'))b.onclick=()=>detail(LESSONS.find(l=>l.id===b.dataset.course));
 }
 async function openShot(){
  if(disposed||shotOpening||shotCleanup)return;shotOpening=true;const button=q('#acShotTracker');if(button)button.disabled=true;
  try{
   if(!await check()||disposed||!button?.isConnected)return;
   const {mountShotTracker}=await import('./shot-tracker.mjs?v=135');
   const createDetector=async(options)=>{const m=await import('./hybrid-detector.mjs?v=134');return m.createDetector(options)};
   if(disposed||!button.isConnected)return;
   shotCleanup=mountShotTracker({language,back:map,authorized:check,detectorFactory:createDetector});
  }catch(e){if(!disposed&&button?.isConnected){button.disabled=false;const label=button.querySelector('b');if(label)label.textContent=tr('MODELL NICHT VERFÜGBAR · ERNEUT VERSUCHEN','MODEL UNAVAILABLE · RETRY')}}
  finally{shotOpening=false}
 }
 function detail(l,resume=false){if(disposed)return;stopCamera();current=l;activeDay=dailyDay();session=fresh();session.count=dayState(data,activeDay)[l.id];if(session.count>=l.goal)session.count=0;if(l.id==='stance')session.held=session.count*1000;
  const screen=createCapture();
  screen.innerHTML='<div class="ac-stage"><video playsinline muted></video><canvas></canvas><div class="ac-camera-placeholder" id="acPlaceholder"><span>📷</span><strong>'+tr('Bereit für deine Challenge?','Ready for your challenge?')+'</strong></div></div><div class="ac-capture-top"><div class="ac-top"><button class="ac-back" type="button" aria-label="'+tr('Zurück zur Academy','Back to Academy')+'">‹</button><div><h2 id="acCaptureTitle">'+l[lang][0]+'</h2></div><div class="ac-xp">⚡ '+dayXP(data)+' XP</div></div><div class="ac-capture-meter"><div class="ac-target"><b id="acPercent">'+Math.round(session.count/l.goal*100)+'%</b><span id="acCount">'+Math.min(session.count,l.goal)+' / '+l.goal+'</span></div><div class="ac-progress"><i id="acBar" style="width:'+clamp(session.count/l.goal*100,0,100)+'%"></i></div></div><details class="ac-capture-help"><summary>'+tr('Übungsanleitung','Instructions')+'</summary><div class="ac-capture-help-body"><p class="ac-instruction">'+l[lang][1]+'</p><div class="ac-angle">📷 '+l[lang][2]+'</div>'+((l.id==='shot'||l.id==='layup')?'<div class="ac-hand"><label>'+tr('Wurfhand','Shooting hand')+' <select id="acHand"><option value="right">'+tr('Rechts','Right')+'</option><option value="left">'+tr('Links','Left')+'</option></select></label></div>':'')+'<p class="ac-note">'+tr('Testregeln, keine Trainerbewertung. Es zählen nur deutlich beobachtete Bewegungen. Keine Aussage über Korberfolg.','Experimental rules, not a coach assessment. Only clearly observed movements count. No claim about made baskets.')+'</p></div></details></div><div class="ac-capture-bottom"><div class="camera-controls" hidden><label class="camera-zoom"><span>Zoom</span><input id="acZoom" type="range" min="1" max="4" step="0.1" value="1" aria-label="Zoom"><output class="camera-zoom-val" id="acZoomValue">1.0×</output></label><button class="camera-flip" id="acFlip" type="button" aria-label="'+tr('Frontkamera','Front camera')+'">↺ <span>'+tr('Kamera','Camera')+'</span></button></div><p class="ac-feedback" id="acFeedback" role="status">'+(resume?tr('Kamera pausiert. Starte sie erneut.','Camera paused. Start it again.'):tr('Die Kamera wird erst nach deinem Start eingeschaltet.','Your camera only starts when you choose.'))+'</p><div class="ac-capture-actions"><label class="ac-voice"><input type="checkbox" id="acVoice" '+(speech?'checked':'')+'> <span>'+tr('Sprachhinweise (Gerätestimme)','Voice cues (device voice)')+'</span></label><button class="ac-primary" id="acStart" type="button">'+tr('Kamera starten','Start camera')+'</button><button class="ac-secondary" id="acStop" type="button" hidden>'+tr('Pause','Pause')+'</button></div></div>';

  if(q('#acHand')){q('#acHand').value=selectedHand;q('#acHand').onchange=e=>{selectedHand=e.target.value;session=fresh();session.count=dayState(data,activeDay)[l.id]}}
  q('#acVoice').onchange=e=>speech=e.target.checked;q('#acZoom').oninput=e=>{if(view){view.setZoom(e.target.value);syncCameraControls()}};on('.ac-back',map);on('#acStart',()=>start(l));on('#acStop',()=>detail(l,true));q('.ac-back').focus({preventScroll:true});
 }
 function draw(camera,landmarks,ball){
  camera.present((ctx,w,h)=>{
   ctx.lineWidth=Math.max(2,w/180);ctx.strokeStyle='#c0f650';ctx.fillStyle='#fff';
   if(landmarks){for(const [a,b] of edges){const x=landmarks[a],y=landmarks[b];if(!x||!y||(x.visibility??1)<.6||(y.visibility??1)<.6)continue;ctx.beginPath();ctx.moveTo(x.x*w,x.y*h);ctx.lineTo(y.x*w,y.y*h);ctx.stroke()}for(const i of [11,12,13,14,15,16,23,24,25,26,27,28]){const p=landmarks[i];if(!p||(p.visibility??1)<.6)continue;ctx.beginPath();ctx.arc(p.x*w,p.y*h,Math.max(3,w/140),0,Math.PI*2);ctx.fill()}}
   if(ball){ctx.strokeStyle='#ffb547';ctx.strokeRect(ball.box.originX,ball.box.originY,ball.box.width,ball.box.height)}
  });
 }
 async function start(l){
  if(disposed||current!==l)return;const startButton=q('#acStart');startButton.disabled=true;
  const feedback=q('#acFeedback');feedback.textContent=tr('Zugriff wird geprüft…','Checking access…');
  if(!await check()||current!==l||!startButton.isConnected)return;
  if(!navigator.mediaDevices?.getUserMedia){feedback.textContent=tr('Kamera benötigt HTTPS und einen kompatiblen Browser.','Camera needs HTTPS and a supported browser.');startButton.disabled=false;return}
  stopCamera();const token=run,qvideo=q('video'),canvas=q('canvas'),camera=createCameraView({video:qvideo,canvas,stage:q('.ac-stage')});view=camera;
  try{
   feedback.textContent=tr('Kamerazugriff erlauben.','Allow camera access.');
   await camera.start('environment');
   if(disposed||token!==run||!qvideo.isConnected){camera.stop();return}
   cameraUi(true);feedback.textContent=tr('KI wird lokal geladen…','Loading on-device AI…');
   q('#acFlip').disabled=true;
   const preview=()=>{if(disposed||token!==run)return;if(camera.capture())camera.present();raf=requestAnimationFrame(preview)};
   raf=requestAnimationFrame(preview);
   let m=await models(l.ball);
   if(disposed||token!==run){m.pose.close();m.detector?.close();return}
   cancelAnimationFrame(raf);pose=m.pose;detector=m.detector;q('#acFlip').disabled=false;
   session=fresh();session.count=dayState(data,activeDay)[l.id];if(session.count>=l.goal)session.count=0;if(l.id==='stance')session.held=session.count*1000;
   let last=0,lastVideo=-1,lastCount=session.count,interval=82,frameRevision=-1,switching=false;
   q('#acFlip').onclick=async()=>{
    if(switching||disposed||token!==run)return;
    const flip=q('#acFlip');switching=true;flip.disabled=true;
    feedback.textContent=tr('Kamera wird gewechselt…','Switching camera…');
    try{if(!await check()||disposed||token!==run)return;await camera.start(camera.facing==='user'?'environment':'user');if(disposed||token!==run)return;lastVideo=-1;syncCameraControls();feedback.textContent=reasonText.frame}
    catch(error){if(disposed||token!==run)return;stopCamera();feedback.textContent=tr('Kamerawechsel nicht möglich. Starte die Kamera erneut.','Camera switch failed. Restart the camera.');startButton.disabled=false;cameraUi(false)}
    finally{switching=false;if(flip.isConnected)flip.disabled=false}
   };
   const tick=now=>{
    if(disposed||token!==run||current!==l||document.hidden)return;
    if(activeDay!==dailyDay()){map();return}
    if(now-lastCheck>60000&&!checking){checking=true;check().finally(()=>checking=false)}
    if(switching||now-last<interval||qvideo.readyState<2||qvideo.currentTime===lastVideo){raf=requestAnimationFrame(tick);return}
    last=now;lastVideo=qvideo.currentTime;
    try{
     const started=performance.now(),frame=camera.capture();if(!frame){raf=requestAnimationFrame(tick);return}
     if(camera.revision!==frameRevision){frameRevision=camera.revision;session={...fresh(),count:session.count,held:session.held,lastRep:session.lastRep,last:now}}
     const pr=pose.detectForVideo(frame,now),all=pr.landmarks||[],landmarks=all.length===1?all[0]:null;
     let ball=null;
     if(detector&&landmarks){const results=detector.detectForVideo(frame,now).detections||[];const candidates=results.filter(d=>d.categories?.some(c=>c.categoryName==='sports ball'&&c.score>=.30)).map(d=>({box:d.boundingBox,x:(d.boundingBox.originX+d.boundingBox.width/2)/frame.width,y:(d.boundingBox.originY+d.boundingBox.height/2)/frame.height,score:d.categories[0].score}));const hip=(landmarks[23].x+landmarks[24].x)/2;ball=candidates.filter(b=>Math.abs(b.x-hip)<.42).sort((a,b)=>Math.abs(a.x-hip)-Math.abs(b.x-hip)||b.score-a.score)[0]||null;}
     // The model sees only the displayed crop; still reject required points against its edges.
     const framed=frameForCover(landmarks,ball,{left:0,right:1,top:0,bottom:1},frame.width,frame.height,l.id,selectedHand);
     if(framed.cropped){session={...fresh(),count:session.count,held:session.held,lastRep:session.lastRep,last:now}}
     draw(camera,landmarks,framed.ball);
     const f=framed.cropped?null:features(framed.landmarks,frame.width/frame.height);
     const result=update(session,l.id,f,framed.ball,now,selectedHand),n=clamp(result.count,0,l.goal),pct=Math.round(n/l.goal*100);
     q('#acPercent').textContent=pct+'%';q('#acCount').textContent=n+' / '+l.goal;q('#acBar').style.width=pct+'%';
     const msg=reasonText[all.length>1?'multi':framed.cropped?'crop':result.reason];feedback.textContent=msg;
     if(n>lastCount){data=record(data,l.id,n,activeDay);persist();lastCount=n;q('.ac-xp').textContent='⚡ '+dayXP(data)+' XP';speak(reasonText.good)}
     if(n>=l.goal){
      stopCamera();releaseCapture();current=null;data=record(data,l.id,n,activeDay);persist();
      root.innerHTML=titlebar(tr('Geschafft!','Challenge complete!'))+'<div class="ac-win"><span>🏆</span><h2>'+tr('100% geschafft!','100% complete!')+'</h2><p>'+tr('Deine Übung ist abgeschlossen. Tagespunkte werden nur einmal vergeben.','Your drill is complete. Daily points are awarded only once.')+'</p><div class="ac-xp">⚡ '+dayXP(data)+' XP</div><button class="ac-primary" id="acNext">'+tr('Weiter zur Academy','Back to Academy')+'</button></div>';
      on('#acNext',map);on('.ac-back',map);return
     }
     interval=clamp(Math.max(82,(performance.now()-started)*1.25),82,250);
    }catch(error){stopCamera();feedback.textContent=tr('Analyse unterbrochen. Versuche es erneut oder nutze einen anderen Browser.','Analysis interrupted. Retry or use another browser.');startButton.disabled=false;cameraUi(false);return}
    raf=requestAnimationFrame(tick);
   };
   feedback.textContent=reasonText.frame;raf=requestAnimationFrame(tick);
  }catch(error){if(disposed||token!==run)return;stopCamera();feedback.textContent=error?.name==='NotAllowedError'?tr('Kamera nicht erlaubt. Bitte erlaube den Zugriff in den Einstellungen.','Camera permission denied. Allow it in your settings.'):tr('Kamera oder Modell konnte nicht gestartet werden. Erneut versuchen.','Camera or model could not start. Try again.');startButton.disabled=false;cameraUi(false)}
 }
 map();
}
