// Local ball detector. One inference per frame; cropped search gives small balls
// more pixels without uploading video or loading a second continuous model.
const base=new URL('.',import.meta.url),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export async function createDetector(){
 const m=await import('./vision_bundle.mjs'),files=await m.FilesetResolver.forVisionTasks(new URL('wasm',base).href);
 const detector=await m.ObjectDetector.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('efficientdet_lite0.tflite',base).href,delegate:'CPU'},runningMode:'VIDEO',scoreThreshold:.22,categoryAllowlist:['sports ball'],maxResults:6});
 const crop=document.createElement('canvas'),ctx=crop.getContext('2d',{alpha:false});
 let last=0,prior=null,previous=null,frameNo=0,misses=0;
 function region(cx,cy,fw,fh,w,h){
  const rw=Math.min(w,Math.round(w*fw)),rh=Math.min(h,Math.round(h*fh));
  return {x:Math.round(clamp(cx*w-rw/2,0,w-rw)),y:Math.round(clamp(cy*h-rh/2,0,h-rh)),w:rw,h:rh};
 }
 return {manualHoop:true,reset(){prior=previous=null;misses=0;frameNo=0},async detect(input,{rim}={}){
  const w=input.videoWidth||input.width,h=input.videoHeight||input.height;if(!w||!h)return[];
  const now=performance.now();last=Math.max(last+.01,now);frameNo++;
  if(prior&&now-prior.t>750){prior=previous=null;misses=0}
  let roi={x:0,y:0,w,h};
  if(prior&&misses<3&&frameNo%7!==0){
   const dt=previous?Math.max(1,prior.t-previous.t):1,look=Math.min(1.0,(now-prior.t)/dt);
   const cx=prior.x+(previous?clamp((prior.x-previous.x)*look,-.12,.12):0),
         cy=prior.y+(previous?clamp((prior.y-previous.y)*look,-.18,.18):0);
   roi=region(cx,cy,Math.max(.32,prior.width*8),Math.max(.52,prior.height*8),w,h);
  }else if(!prior||misses>=3){
   // Full frame + overlapping tiles, including the area below the locked hoop.
   // Rotate search rather than running four detectors on each phone frame.
   const tiles=rim?[[rim.x,rim.y+.28,.62,.80],[.27,.55,.57,.90],[.73,.55,.57,.90]]:[[.5,.58,.64,.85],[.25,.5,.56,.95],[.75,.5,.56,.95]];
   const j=frameNo%4;if(j){roi=region(...tiles[j-1],w,h)}
  }
  let source=input;if(roi.w!==w||roi.h!==h){crop.width=roi.w;crop.height=roi.h;ctx.drawImage(input,roi.x,roi.y,roi.w,roi.h,0,0,roi.w,roi.h);source=crop}
  const out=(detector.detectForVideo(source,last).detections||[]).flatMap(d=>{
   const b=d.boundingBox,c=d.categories.find(c=>c.categoryName==='sports ball'&&c.score>=.22);
   if(!c||b.width<=0||b.height<=0)return[];
   const aspect=b.width/b.height;if(aspect<.48||aspect>2.1)return[];
   return [{label:'ball',x:(roi.x+b.originX+b.width/2)/w,y:(roi.y+b.originY+b.height/2)/h,width:b.width/w,height:b.height/h,score:c.score}];
  }).filter(b=>b.x>=0&&b.x<=1&&b.y>=0&&b.y<=1);
  // Keep the search window on a plausible continuation, not another player's ball.
  const sorted=out.slice().sort((a,b)=>prior?Math.hypot(a.x-prior.x,a.y-prior.y)-Math.hypot(b.x-prior.x,b.y-prior.y):b.score-a.score);
  const next=sorted[0];if(next&&(!prior||Math.hypot(next.x-prior.x,next.y-prior.y)<.29)){previous=prior;prior={...next,t:now};misses=0}else misses++;
  return out;
 },close(){detector.close();crop.width=crop.height=1}};
}
