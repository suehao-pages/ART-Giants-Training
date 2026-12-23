/* Shared native video preview and transparent AI overlay. The AI input is
 * a centered crop matching the visible zoom and aspect ratio.
 * Native video is never hidden or painted through a GPU-backed canvas. */
// Manifest keeps its portrait default. Only a live camera requests unrestricted orientation.
// Serialize global orientation requests: a delayed lock cannot win over a later stop/close.
let orientationOwner=null,orientationQueue=Promise.resolve(),orientationChanged=false;
const tr=(language,de,en)=>language==='en'?en:de;
function cameraError(name,phase='request'){const e=new DOMException(name,name);e.cameraPhase=phase;return e}
function annotate(error,phase){try{error.cameraPhase=phase}catch{}return error}
export function cameraErrorMessage(error,language='de'){
 const n=error?.name||'',phase=error?.cameraPhase;
 if(n==='NotAllowedError'||n==='PermissionDeniedError'||n==='SecurityError'){
  if(phase==='preview')return tr(language,'Kameravorschau blockiert. Tippe erneut auf Kamera öffnen. (Video-Wiedergabe)','Camera preview blocked. Tap Retry camera. (Video playback)');
  if(globalThis.isSecureContext===false)return tr(language,'Kamera nur über HTTPS verfügbar. Öffne HoopSlot über die sichere Website.','Camera is available only over HTTPS. Open HoopSlot on the secure website.');
  const ua=globalThis.navigator?.userAgent||'',ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&(globalThis.navigator?.maxTouchPoints||0)>1);
  if(ios)return tr(language,'Kamera blockiert. Öffne HoopSlot einmal in Safari → Seitenmenü → Website-Einstellungen → Kamera → Erlauben. Prüfe auch Einstellungen → Safari (bzw. Apps → Safari) → Kamera. Danach erneut starten. (NotAllowed)','Camera blocked. Open HoopSlot in Safari → Page Menu → Website Settings → Camera → Allow. Also check Settings → Safari (or Apps → Safari) → Camera. Then retry. (NotAllowed)');
  if(!/Android/i.test(ua))return tr(language,'Kamera blockiert. Erlaube der Website den Kamerazugriff in den Browser-Einstellungen und prüfe die Kamera-Berechtigung des Browsers in den Geräteeinstellungen. Danach erneut starten. (NotAllowed)','Camera blocked. Allow this website to use the camera in browser settings and check the browser’s camera access in device settings. Then retry. (NotAllowed)');
  return tr(language,'Kamera blockiert. Android: „Kamerazugriff“ in den Schnelleinstellungen aktivieren. Dann in Chrome/Samsung Internet die Website-Kameraberechtigung erlauben (ggf. HoopSlot dort einmal öffnen) sowie unter Einstellungen → Apps → Browser → Berechtigungen → Kamera prüfen. Danach erneut starten. (NotAllowed)','Camera blocked. On Android enable Camera access in Quick Settings. Allow camera for this website in Chrome/Samsung Internet (open HoopSlot there once if needed), and check Settings → Apps → browser → Permissions → Camera. Then retry. (NotAllowed)');
 }
 if(n==='NotSupportedError'||n==='InsecureContext')return tr(language,'Kamera in diesem Browser nicht verfügbar. Öffne die HTTPS-Website in einem aktuellen Chrome, Samsung Internet oder Safari.','Camera unavailable in this browser. Open the HTTPS website in current Chrome, Samsung Internet or Safari.');
 if(n==='NotFoundError'||n==='DevicesNotFoundError')return tr(language,'Keine nutzbare Kamera gefunden. Prüfe den Kamerazugriff und starte erneut.','No usable camera found. Check camera access and retry.');
 if(n==='NotReadableError'||n==='TrackStartError'||n==='AbortError')return tr(language,'Kamera konnte nicht geöffnet werden. Schließe andere Kamera-Apps, prüfe den Kamerazugriff und tippe erneut auf Kamera öffnen. ('+n+')','Camera could not open. Close other camera apps, check camera access and tap Retry camera. ('+n+')');
 if(n==='OverconstrainedError'||n==='ConstraintNotSatisfiedError')return tr(language,'Kameraeinstellungen nicht unterstützt. Versuche es erneut oder öffne HoopSlot im Browser.','Camera settings unsupported. Retry or open HoopSlot in your browser.');
 if(n==='TimeoutError')return tr(language,'Keine Antwort von der Kameraberechtigung. Prüfe den Kamerazugriff in den Browser- und Geräteeinstellungen. Falls kein Dialog erscheint, öffne HoopSlot einmal direkt im Browser und versuche es erneut.','No response to the camera request. Check browser and device permissions. If no prompt appears, open HoopSlot directly in your browser once and retry.');
 if(n==='InvalidStateError')return tr(language,'Öffne HoopSlot im Vordergrund und tippe erneut auf Kamera öffnen.','Bring HoopSlot to the foreground and tap Retry camera.');
 return tr(language,'Kamera oder Modell konnte nicht gestartet werden. Prüfe die Kameraberechtigung und versuche es erneut.'+(n?' ('+n+')':''),'Camera or model could not start. Check camera permission and retry.'+(n?' ('+n+')':''));
}
// Invoke the initial getUserMedia synchronously from start(), which is called directly by the
// user's click. Never try to bypass a permission rejection; only retry incompatible constraints.
async function requestCamera(facing,isCurrent,stopTracks){
 if(globalThis.isSecureContext===false)throw cameraError('InsecureContext');
 if(typeof navigator.mediaDevices?.getUserMedia!=='function')throw cameraError('NotSupportedError');
 const options=[
  {video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}},audio:false},
  {video:{facingMode:{ideal:facing}},audio:false},
  {video:true,audio:false}
 ];
 const retryNames=new Set(['OverconstrainedError','ConstraintNotSatisfiedError','NotFoundError','DevicesNotFoundError','TypeError']);
 let last;
 for(let i=0;i<options.length;i++){
  if(!isCurrent())throw cameraError('AbortError');
  try{
   // A hung permission prompt can otherwise disable Start indefinitely. A late stream is stopped.
   let timedOut=false,id;
   const pending=Promise.resolve(navigator.mediaDevices.getUserMedia(options[i])).then(media=>{if(timedOut||!isCurrent()){stopTracks(media);throw cameraError('AbortError')}return media});
   const timer=new Promise((_,reject)=>{id=setTimeout(()=>{timedOut=true;reject(cameraError('TimeoutError'))},30000)});
   try{return await Promise.race([pending,timer])}finally{clearTimeout(id)}
  }catch(error){last=annotate(error,'request');if(!isCurrent()||!retryNames.has(error?.name)||i===options.length-1)throw last}
 }
 throw last;
}
function queueOrientation(){
 orientationQueue=orientationQueue.catch(()=>{}).then(async()=>{
  const orientation=globalThis.screen?.orientation;if(!orientation){if(orientationOwner)orientationOwner.rotationStatus='unsupported';return;}
  if(orientationOwner){
   const owner=orientationOwner;if(typeof orientation.lock!=='function'){owner.rotationStatus='unsupported';return}
   if(document.hidden){owner.rotationStatus='pending';return}
   try{await orientation.lock('any');orientationChanged=true;owner.rotationStatus='applied'}catch{owner.rotationStatus='blocked'}
  }else if(orientationChanged){
   // Hidden documents may reject unlock; retain the pending restore until visible again.
   try{orientation.unlock?.();orientationChanged=false}catch{return}
   if(globalThis.matchMedia?.('(display-mode: standalone)').matches&&orientation.type?.startsWith('landscape')){
    try{await orientation.lock?.('portrait-primary')}catch{}
   }
  }
 });
}
function cameraOrientation(owner,active){
 if(active){orientationOwner=owner;owner.rotationStatus='pending'}
 else if(orientationOwner===owner){orientationOwner=null;owner.rotationStatus='inactive'}
 else return;
 queueOrientation();
}
globalThis.document?.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&(orientationOwner||orientationChanged))queueOrientation();
});
globalThis.document?.addEventListener('fullscreenchange',()=>{
 if(orientationOwner&&!document.hidden)queueOrientation();
});
export function createCameraView({video,canvas,stage}){
 if(!video||!canvas||!stage)throw new TypeError('Camera view requires video, canvas and stage');
 const source=document.createElement('canvas'),sourceCtx=source.getContext('2d',{alpha:false}),out=canvas.getContext('2d',{alpha:true});
 const orientationToken={rotationStatus:'inactive'};let stream=null,generation=0,revision=0,zoom=1,facing='environment',signature='',ready=false,ownedFullscreen=null,fullscreenPending=false;
 function exitOwnedFullscreen(){
  const target=ownedFullscreen;ownedFullscreen=null;
  if(target&&document.fullscreenElement===target)try{Promise.resolve(document.exitFullscreen()).catch(()=>{})}catch{}
 }
 // Called synchronously by the existing Starten/flip click, only after permission & preview.
 // Some Android browsers allow ScreenOrientation.lock() only in fullscreen; do not force
 // fullscreen before the camera permission prompt or exit fullscreen created by someone else.
 function ensureOrientationFromGesture(){
  if(!stream||fullscreenPending||orientationToken.rotationStatus!=='blocked'||document.hidden)return Promise.resolve(false);
  if(document.fullscreenElement){queueOrientation();return Promise.resolve(true)}
  if(globalThis.navigator.userActivation?.isActive===false)return Promise.resolve(false);
  const target=stage.closest('.training-camera-screen,.ac-capture,.hs-shot-screen')||stage.parentElement||stage;
  if(!document.fullscreenEnabled||typeof target.requestFullscreen!=='function')return Promise.resolve(false);
  const token=generation;fullscreenPending=true;
  let request;try{request=target.requestFullscreen()}catch{fullscreenPending=false;return Promise.resolve(false)}
  return Promise.resolve(request).then(()=>{
   if(token!==generation||!stream){if(document.fullscreenElement===target)try{Promise.resolve(document.exitFullscreen()).catch(()=>{})}catch{}return false}
   if(document.fullscreenElement===target)ownedFullscreen=target;
   queueOrientation();return true;
  },()=>false).finally(()=>{fullscreenPending=false});
 }
 const abort=()=>new DOMException('Camera view changed','AbortError');
 const stopTracks=s=>s?.getTracks().forEach(t=>t.stop());
 function clear(){
  ready=false;
  out.save();out.setTransform(1,0,0,1,0,0);out.clearRect(0,0,canvas.width,canvas.height);out.restore();
 }
 function syncVideo(){
  video.style.transform='scale('+zoom+')'+(facing==='user'?' scaleX(-1)':'');
 }
 function shutdown(restoreOrientation=true){
  generation++;if(restoreOrientation){cameraOrientation(orientationToken,false);exitOwnedFullscreen()}stopTracks(stream);stream=null;
  try{video.pause()}catch{}
  video.srcObject=null;signature='';revision++;clear();
 }
 function stop(){shutdown(true)}
 async function start(nextFacing='environment'){
  // Keep the live orientation exception during a lens switch; restore on failure or true stop.
  shutdown(false);const token=generation;facing=nextFacing==='user'?'user':'environment';zoom=1;revision++;
  let incoming;
  try{
   // Set mobile autoplay properties before assigning the stream, and request permission immediately.
   video.muted=true;video.defaultMuted=true;video.playsInline=true;video.setAttribute('playsinline','');
   incoming=await requestCamera(facing,()=>token===generation,stopTracks);
   if(token!==generation){stopTracks(incoming);throw abort()}
   stream=incoming;const track=incoming.getVideoTracks()[0];
   if(!track)throw new Error('No video track');
   // Prefer physical 1x if supported; digital zoom is handled by the compositor.
   try{
    const z=track.getCapabilities?.().zoom;
    if(z&&Number.isFinite(z.min)&&Number.isFinite(z.max)&&z.min<=1&&z.max>=1)await track.applyConstraints({advanced:[{zoom:1}]});
   }catch{}
   if(token!==generation){stopTracks(incoming);throw abort()}
   const actualFacing=track.getSettings?.().facingMode;
   if(actualFacing==='user'||actualFacing==='environment')facing=actualFacing;
   syncVideo();video.srcObject=incoming;try{await video.play()}catch(error){throw annotate(error,'preview')}
   if(token!==generation){stopTracks(incoming);throw abort()}
   cameraOrientation(orientationToken,true);
   return incoming;
  }catch(error){
   if(token===generation){cameraOrientation(orientationToken,false);exitOwnedFullscreen();stopTracks(incoming);stream=null;try{video.pause()}catch{}video.srcObject=null;ready=false;clear()}
   else stopTracks(incoming);
   throw error;
  }
 }
 function setZoom(value){
  const n=Number(value),next=Number.isFinite(n)?Math.min(4,Math.max(1,n)):zoom;
  if(next!==zoom){zoom=next;signature='';revision++;syncVideo();clear()}
  return zoom;
 }
 function geometry(){
  const sw=video.videoWidth,sh=video.videoHeight,r=canvas.getBoundingClientRect(),vw=r.width||stage.clientWidth,vh=r.height||stage.clientHeight;
  if(!(sw>0&&sh>0&&vw>0&&vh>0))return null;
  const ratio=vw/vh,baseW=Math.min(sw,sh*ratio),baseH=Math.min(sh,sw/ratio),cropW=baseW/zoom,cropH=baseH/zoom;
  const scale=Math.min(1,960/Math.max(baseW,baseH));
  const w=Math.max(2,Math.round(baseW*scale)),h=Math.max(2,Math.round(baseH*scale));
  const key=[sw,sh,Math.round(vw*10),Math.round(vh*10),zoom,facing,w,h].join(':');
  if(key!==signature){signature=key;revision++;clear()}
  return {x:(sw-cropW)/2,y:(sh-cropH)/2,cropW,cropH,w,h};
 }
 function capture(){
  if(!stream||video.readyState<2)return null;const g=geometry();if(!g)return null;
  if(source.width!==g.w||source.height!==g.h){source.width=g.w;source.height=g.h}
  sourceCtx.setTransform(1,0,0,1,0,0);
  sourceCtx.drawImage(video,g.x,g.y,g.cropW,g.cropH,0,0,g.w,g.h);
  ready=true;return source;
 }
 function present(drawOverlay){
  if(!ready)return;
  if(canvas.width!==source.width||canvas.height!==source.height){canvas.width=source.width;canvas.height=source.height}
  const w=source.width,h=source.height;
  out.save();
  try{
   out.setTransform(1,0,0,1,0,0);
   out.clearRect(0,0,w,h);
   if(facing==='user'){out.translate(w,0);out.scale(-1,1)}
   drawOverlay?.(out,w,h);
  }finally{out.restore()}
 }
 function mapPoint(clientX,clientY){
  const r=canvas.getBoundingClientRect(),w=source.width,h=source.height;
  const nx=Math.min(1,Math.max(0,(clientX-r.left)/Math.max(1,r.width)));
  return {x:(facing==='user'?1-nx:nx)*w,y:Math.min(1,Math.max(0,(clientY-r.top)/Math.max(1,r.height)))*h};
 }
 return {start,stop,ensureOrientationFromGesture,setZoom,get zoom(){return zoom},get facing(){return facing},capture,present,mapPoint,get revision(){return revision},get rotationStatus(){return orientationToken.rotationStatus}};
}
