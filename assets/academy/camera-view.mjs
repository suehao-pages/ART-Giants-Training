/* Shared native video preview and transparent AI overlay. The AI input is
 * a centered crop matching the visible zoom and aspect ratio.
 * Native video is never hidden or painted through a GPU-backed canvas. */
// Manifest keeps its portrait default. Only a live camera requests unrestricted orientation.
// Serialize global orientation requests: a delayed lock cannot win over a later stop/close.
let orientationOwner=null,orientationQueue=Promise.resolve(),orientationChanged=false;
function queueOrientation(){
 orientationQueue=orientationQueue.catch(()=>{}).then(async()=>{
  const orientation=globalThis.screen?.orientation;if(!orientation)return;
  if(orientationOwner){
   try{await orientation.lock?.('any');orientationChanged=typeof orientation.lock==='function'}catch{}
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
 if(active)orientationOwner=owner;
 else if(orientationOwner===owner)orientationOwner=null;
 else return;
 queueOrientation();
}
globalThis.document?.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&!orientationOwner&&orientationChanged)queueOrientation();
});
export function createCameraView({video,canvas,stage}){
 if(!video||!canvas||!stage)throw new TypeError('Camera view requires video, canvas and stage');
 const source=document.createElement('canvas'),sourceCtx=source.getContext('2d',{alpha:false}),out=canvas.getContext('2d',{alpha:true});
 const orientationToken={};let stream=null,generation=0,revision=0,zoom=1,facing='environment',signature='',ready=false;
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
  generation++;if(restoreOrientation)cameraOrientation(orientationToken,false);stopTracks(stream);stream=null;
  try{video.pause()}catch{}
  video.srcObject=null;signature='';revision++;clear();
 }
 function stop(){shutdown(true)}
 async function start(nextFacing='environment'){
  // Keep the live orientation exception during a lens switch; restore on failure or true stop.
  shutdown(false);const token=generation;facing=nextFacing==='user'?'user':'environment';zoom=1;revision++;
  let incoming;
  try{
   incoming=await navigator.mediaDevices.getUserMedia({video:{
    facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30}
   },audio:false});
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
   syncVideo();video.srcObject=incoming;await video.play();
   if(token!==generation){stopTracks(incoming);throw abort()}
   cameraOrientation(orientationToken,true);
   return incoming;
  }catch(error){
   if(token===generation){cameraOrientation(orientationToken,false);stopTracks(incoming);stream=null;try{video.pause()}catch{}video.srcObject=null;ready=false;clear()}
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
 return {start,stop,setZoom,get zoom(){return zoom},get facing(){return facing},capture,present,mapPoint,get revision(){return revision}};
}
