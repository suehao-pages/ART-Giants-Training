/* Shared full-screen Academy training UI and pose pipeline.
 * Only drill-specific instructions, counters, and controls differ. */
const base=new URL('.',import.meta.url),asset=n=>new URL(n,base).href;
let runtimePromise=null;
export async function visionRuntime(){
 if(!runtimePromise)runtimePromise=import('./vision_bundle.mjs').then(async runtime=>({runtime,files:await runtime.FilesetResolver.forVisionTasks(asset('wasm'))})).catch(e=>{runtimePromise=null;throw e});
 return runtimePromise;
}
export async function createPose(){
 const {runtime,files}=await visionRuntime();
 return runtime.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:asset('pose_landmarker_lite.task'),delegate:'CPU'},runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.6,minPosePresenceConfidence:.6,minTrackingConfidence:.55});
}
export function readPose(model,frame,time){
 const all=model.detectForVideo(frame,time).landmarks||[];
 return {landmarks:all.length===1?all[0]:null,count:all.length};
}
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[28,30],[29,31],[30,32]];
export function drawSkeleton(ctx,w,h,landmarks){
 if(!landmarks)return;
 const ok=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.6&&(p.presence??1)>=.55&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
 ctx.lineWidth=Math.max(2,w/180);ctx.strokeStyle='#c0f650';ctx.fillStyle='#fff';
 for(const [a,b] of edges){const x=landmarks[a],y=landmarks[b];if(!ok(x)||!ok(y))continue;ctx.beginPath();ctx.moveTo(x.x*w,x.y*h);ctx.lineTo(y.x*w,y.y*h);ctx.stroke()}
 for(const i of [11,12,13,14,15,16,23,24,25,26,27,28]){const p=landmarks[i];if(!ok(p))continue;ctx.beginPath();ctx.arc(p.x*w,p.y*h,Math.max(3,w/140),0,Math.PI*2);ctx.fill()}
}
export const cameraText=(tr,facing)=>facing==='user'?tr('Rückkamera','Rear camera'):tr('Frontkamera','Front camera');
export function syncCameraControls(screen,camera,tr){
 const slider=screen.querySelector('input.camera-zoom'),value=screen.querySelector('.camera-zoom-val'),flip=screen.querySelector('.camera-flip');
 slider.value=String(camera.zoom);value.textContent=camera.zoom.toFixed(1)+'×';flip.setAttribute('aria-label',cameraText(tr,camera.facing));flip.title=cameraText(tr,camera.facing);
}
export function createTrainingScreen({tr,title,badge='',metrics='',help='',options='',extraStage='',extraTop='',extraActions='',feedback='',shot=false,helpAfterExtraTop=false,back}){
 const screen=document.createElement('section');
 screen.className='ac-capture training-camera-screen'+(shot?' hs-shot-screen':'');
 screen.setAttribute('role','dialog');screen.setAttribute('aria-modal','true');screen.setAttribute('aria-labelledby','acCaptureTitle');
 screen.innerHTML=`<div class="ac-stage${shot?' hs-shot-stage':''}"><video playsinline muted autoplay></video><canvas></canvas><div class="ac-camera-placeholder" id="acPlaceholder"><span aria-hidden="true">📷</span><strong id="acCameraState"></strong></div>${extraStage}</div>
 <div class="ac-capture-top">
 <div class="ac-top"><button class="ac-back${shot?' hs-shot-back':''}" type="button" aria-label="${tr('Zurück zur Academy','Back to Academy')}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div><h2 id="acCaptureTitle">${title}</h2></div>${badge}</div>
 ${metrics}
 ${helpAfterExtraTop?extraTop:''}
 <details class="ac-capture-help"><summary>${tr('Übungsanleitung','Instructions')}</summary><div class="ac-capture-help-body">${help}</div></details>
 ${helpAfterExtraTop?'':extraTop}
 </div>
 <div class="ac-capture-bottom">${options}
 <div class="ac-prompt-stack"><p class="ac-feedback${shot?' hs-shot-feedback':''}" id="acFeedback" role="status">${feedback}</p></div>
 <div class="camera-controls" hidden><label class="camera-zoom-label"><span>Zoom</span><input id="acZoom" class="camera-zoom" type="range" min="1" max="4" step="0.1" value="1" aria-label="Zoom"><output class="camera-zoom-val" id="acZoomValue">1.0×</output></label><button class="camera-flip" id="acFlip" type="button" aria-label="${cameraText(tr,'environment')}">↺ <span>${tr('Kamera','Camera')}</span></button></div>
 
 <div class="ac-capture-actions">${extraActions}<button class="ac-camera-retry" id="acRetryCamera" type="button">${tr('📷 Kamera öffnen','📷 Open camera')}</button><button class="ac-primary${shot?' hs-shot-primary':''}" id="acStart" type="button">${tr('Starten','Start')}</button><button class="ac-secondary${shot?' hs-shot-pause':''}" id="acStop" type="button" hidden>${tr('Pause','Pause')}</button></div>
 </div>`;
 const app=document.getElementById('app'),wasInert=!!app?.inert;
 document.body.append(screen);document.documentElement.classList.add('ac-capture-open');if(app)app.inert=true;
 screen.querySelector('.ac-back').onclick=back;
 screen.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();back();return}if(e.key==='Tab'){const focusable=[...screen.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary')].filter(el=>el.getClientRects().length);if(!focusable.length)return;const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
 let destroyed=false;
 function setPhase(phase){
  const live=phase==='preview'||phase==='loading'||phase==='training';
  const capturing=phase==='loading'||phase==='training';
  screen.dataset.cameraPhase=phase;screen.classList.toggle('is-capturing',capturing);screen.classList.toggle('has-camera',live);
  screen.querySelector('#acStart').hidden=capturing;screen.querySelector('#acStart').disabled=phase!=='preview';
  screen.querySelector('#acStop').hidden=!capturing;
  screen.querySelector('#acRetryCamera').hidden=live;screen.querySelector('#acRetryCamera').disabled=phase==='requesting';
  screen.querySelector('#acRetryCamera').textContent=phase==='error'?tr('📷 Kamera erneut öffnen','📷 Retry camera'):tr('📷 Kamera öffnen','📷 Open camera');
  screen.querySelector('#acPlaceholder').hidden=live;
  screen.querySelector('#acCameraState').textContent=phase==='requesting'?tr('Kamera wird geöffnet…','Opening camera…'):'';
  screen.querySelector('.camera-controls').hidden=!live;
  screen.querySelector('#acZoom').disabled=!live;screen.querySelector('#acFlip').disabled=!live;
  if(capturing)screen.querySelector('.ac-capture-help').open=false;
 }
 function setActive(active){setPhase(active?'training':'idle')}
 setPhase('idle');
 function destroy(){if(destroyed)return;destroyed=true;screen.remove();document.documentElement.classList.remove('ac-capture-open');if(app)app.inert=wasInert;}
 return {screen,setPhase,setActive,destroy};
}
