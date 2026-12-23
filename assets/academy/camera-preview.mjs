/* One gesture-driven live preview lifecycle for all Academy cards. The first
 * camera call is made synchronously on the actual card/retry/flip click;
 * online Testzugang is checked in parallel and any revoked stream is stopped. */
import * as cameraModule from './camera-view.mjs?v=139';
import {syncCameraControls} from './training-screen.mjs?v=139';
const fallbackMessage=(err,language)=>{
 const en=language==='en',tr=(d,e)=>en?e:d;
 if(err?.name==='NotAllowedError'||err?.name==='SecurityError'||err?.name==='PermissionDeniedError')return tr('Kamera blockiert. Erlaube den Kamerazugriff in den Android/iOS- und Website-Einstellungen (art-giants-training.de). Tippe dann erneut auf Kamera öffnen.','Camera blocked. Allow camera in your phone and website settings (art-giants-training.de), then tap Retry camera.');
 if(err?.name==='NotReadableError')return tr('Kamera nicht verfügbar. Schließe andere Kamera-Apps und versuche es erneut.','Camera busy or unavailable. Close other camera apps and retry.');
 if(err?.name==='NotFoundError')return tr('Keine Kamera gefunden.','No camera found.');
 return tr('Kamera konnte nicht geöffnet werden. Prüfe Browser und Berechtigungen.','Camera could not open. Check browser and permissions.');
};
export function createCameraPreview({shell,camera,tr,language,authorized,onReady,onDenied,onError}){
 const screen=shell.screen,feedback=screen.querySelector('#acFeedback');
 let generation=0,live=false,busy=false,closed=false,facing='environment',tracks=[],orientationTimer=0;
 const android=/Android/i.test(navigator.userAgent||'');
 function gestureRotation(){if(android&&live)camera.ensureOrientationFromGesture?.()}
 function unbind(){for(const [t,h] of tracks)t.removeEventListener?.('ended',h);tracks=[]}
 function stop({silent=false}={}){clearTimeout(orientationTimer);generation++;live=false;busy=false;unbind();camera.stop();if(!closed&&!silent)shell.setPhase('idle')}
 function dispose(){if(closed)return;closed=true;stop({silent:true})}
 async function errorMessage(err){try{return await cameraModule.cameraErrorMessage?.(err,language)||fallbackMessage(err,language)}catch{return fallbackMessage(err,language)}}
 async function request(target=facing){
  if(closed||busy)return false;
  clearTimeout(orientationTimer);const token=++generation;busy=true;live=false;unbind();facing=target;
  shell.setPhase('requesting');feedback.textContent=tr('Kamerazugriff erlauben.','Allow camera access.');
  // Start permission prompt BEFORE any await / server round trip.
  // The account entered from an already test-enabled Academy screen; check again now.
  let incoming;
  try{
   const opening=camera.start(target);
   const grant=Promise.resolve().then(()=>authorized()).then(Boolean,()=>false);
   grant.then(yes=>{if(!yes&&token===generation&&!closed){stop();onDenied?.()}});
   incoming=await opening;
   if(closed||token!==generation){incoming?.getTracks?.().forEach(t=>t.stop());return false}
   if(!await grant||closed||token!==generation){incoming?.getTracks?.().forEach(t=>t.stop());return false}
   live=true;busy=false;facing=camera.facing;syncCameraControls(screen,camera,tr);shell.setPhase('preview');
   feedback.textContent=tr('Richte die Kamera aus und tippe Starten.','Frame yourself and tap Start.');
   for(const t of incoming?.getVideoTracks?.()||[]){
    const lost=()=>{if(token!==generation||closed)return;stop();shell.setPhase('error');feedback.textContent=tr('Kamera unterbrochen. Tippe auf Kamera erneut öffnen.','Camera interrupted. Tap Retry camera.');onError?.()};
    t.addEventListener?.('ended',lost);tracks.push([t,lost])
   }
   onReady?.();
   // If the original Android card gesture is still active after permission/play,
   // try the fullscreen orientation fallback now, not only after Starten.
   if(android)orientationTimer=setTimeout(()=>{if(token===generation&&live&&navigator.userActivation?.isActive===true)gestureRotation()},140);
   return true
  }catch(err){
   if(closed||token!==generation)return false;
   camera.stop();busy=false;live=false;
   shell.setPhase('error');const message=await errorMessage(err);
   if(token===generation&&!closed){feedback.textContent=message;onError?.()}
   return false
  }
 }
 return {request,stop,dispose,gestureRotation,get live(){return live},get busy(){return busy},get facing(){return facing}}
}
