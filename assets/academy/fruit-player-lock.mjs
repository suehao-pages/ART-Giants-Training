/* V156: ephemeral pose continuity, not facial recognition or individual identification.
 * Initial calibration assigns stable slots. No image, landmark or signature is persisted. */
export const REACQUIRE_MS=1200;
export const RELOCK_HOLD_MS=750;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const good=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.48&&(p.presence??1)>=.48&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const dist=(a,b,aspect)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
export function poseAnchor(raw,aspect=1,mirror=false){
 const point=i=>good(raw?.[i])?{x:mirror?1-raw[i].x:raw[i].x,y:raw[i].y}:null;
 const a=point(11),b=point(12);if(!a||!b)return null;
 const center=mid(a,b),span=dist(a,b,aspect),c=point(23),d=point(24),torso=c&&d?dist(center,mid(c,d),aspect):null;
 if(span<.035||span>.8)return null;
 return {raw,center,span,torso};
}
export function createPlayerLock(){
 let tracks=[],aspect=1,mirror=false;
 const active=()=>tracks.length>0;
 function clear(){tracks=[]}
 function begin(raw,now,w,h,mirrored=false){
  aspect=w/Math.max(1,h);mirror=mirrored;
  const found=raw.map(p=>poseAnchor(p,aspect,mirror)).filter(Boolean).sort((a,b)=>a.center.x-b.center.x);
  if(found.length!==raw.length||!found.length||found.length>2){clear();return false}
  tracks=found.map((a,i)=>({anchor:a,reference:a.span,referenceTorso:a.torso,velocity:{x:0,y:0},at:now,missed:false,recover:0,expired:false,lane:found.length===2?i:null}));return true;
 }
 function cost(t,c,now){
  if(t.expired)return Infinity;
  const dt=Math.max(0,now-t.at),seconds=Math.min(.25,dt/1000);
  // Fixed left/right lanes prevent slot swapping even if detector order changes.
  if(t.lane!==null&&(t.lane===0?c.center.x>=.5:c.center.x<.5))return Infinity;
  const ratio=c.span/t.reference;if(ratio<.60||ratio>1.55)return Infinity;
  const torsoRatio=t.referenceTorso&&c.torso?c.torso/t.referenceTorso:1;if(torsoRatio<.62||torsoRatio>1.55)return Infinity;
  const expected={x:t.anchor.center.x+t.velocity.x*seconds,y:t.anchor.center.y+t.velocity.y*seconds};
  const radius=t.missed?Math.max(.09,t.reference*.65):clamp(t.anchor.span*.85+dt*.00010,.09,.28);
  const delta=dist(expected,c.center,aspect);if(delta>radius)return Infinity;
  return delta/radius+.48*Math.abs(Math.log(c.span/t.anchor.span))+.35*Math.abs(Math.log(torsoRatio));
 }
 function match(raw,now,eligible=null){
  if(!active())return {slots:[],complete:false,expired:false};
  const candidates=raw.map(p=>poseAnchor(p,aspect,mirror)).filter(Boolean);
  for(const t of tracks)if(now-t.at>REACQUIRE_MS)t.expired=true;
  const options=tracks.map(t=>candidates.map((c,i)=>({i,c,score:cost(t,c,now)})).filter(a=>Number.isFinite(a.score)).sort((a,b)=>a.score-b.score));
  const picks=options.map(o=>o[0]&&(!o[1]||o[1].score-o[0].score>=.20)?o[0]:null);
  if(picks.length===2&&picks[0]&&picks[1]&&picks[0].i===picks[1].i){picks[0]=picks[1]=null}
  const assigned=new Set(picks.filter(Boolean).map(p=>p.i));
  const relocked=[],previewSlots=[];
  const slots=tracks.map((t,i)=>{
   // After genuine expiry, an empty slot can be occupied by the first
   // eligible, continuously visible player in its own recognition lane.
   // Do not change any still-tracked player or use a background candidate.
   if(t.expired&&typeof eligible==='function'){
    const available=candidates.map((c,j)=>({c,j})).filter(({c,j})=>!assigned.has(j)&&(t.lane===null||(t.lane===0?c.center.x<.5:c.center.x>=.5))&&eligible(c.raw,i));
    const pending=t.pending;
    let chosen=null;
    if(pending&&now-pending.at<=350){
     const close=available.filter(({c})=>dist(c.center,pending.anchor.center,aspect)<=Math.max(.09,pending.anchor.span*.70)&&c.span/pending.anchor.span>=.65&&c.span/pending.anchor.span<=1.5).sort((a,b)=>dist(a.c.center,pending.anchor.center,aspect)-dist(b.c.center,pending.anchor.center,aspect));
     chosen=close[0]||null;
    }
    const continuing=!!chosen;
    chosen=chosen||available[0]||null;
    if(!chosen){t.pending=null;return null}
    assigned.add(chosen.j);
    const c=chosen.c,started=continuing?pending.started:now;
    t.pending={anchor:c,started,at:now};previewSlots[i]=c.raw;
    if(now-started<RELOCK_HOLD_MS)return null;
    Object.assign(t,{anchor:c,reference:c.span,referenceTorso:c.torso,velocity:{x:0,y:0},at:now,missed:false,recover:0,expired:false,pending:null});
    relocked.push(i);return c.raw;
   }
   const p=picks[i];if(!p){t.missed=true;t.recover=0;t.velocity={x:0,y:0};return null}
   const c=p.c,sec=Math.max(.07,(now-t.at)/1000);
   const v={x:clamp((c.center.x-t.anchor.center.x)/sec,-.6,.6),y:clamp((c.center.y-t.anchor.center.y)/sec,-.6,.6)};
   t.velocity=t.missed?{x:0,y:0}:{x:t.velocity.x*.4+v.x*.6,y:t.velocity.y*.4+v.y*.6};
   t.anchor=c;t.at=now;
   // Reacquire conservatively, two consecutive matches before restoring input.
   if(t.missed){if(++t.recover<2)return null;t.missed=false;t.recover=0}
   return c.raw;
  });
  return {slots,complete:slots.every(Boolean),expired:tracks.some(t=>t.expired),relocked,previewSlots:slots.map((p,i)=>p||previewSlots[i]||null),progress:Math.min(1,...tracks.filter(t=>t.expired).map(t=>t.pending?(now-t.pending.started)/RELOCK_HOLD_MS:0))};
 }
 function geometry(w,h,mirrored=false){const next=w/Math.max(1,h);if(mirror!==mirrored||Math.abs(aspect-next)>.05){aspect=next;mirror=mirrored;for(const t of tracks){t.expired=true;t.pending=null}}}
 return {begin,match,clear,active,geometry};
}
// Keep the existing shared model configuration for other Academy features unchanged;
// Fruit Ninja detects one extra candidate for background filtering.
export async function createFruitPose(visionRuntime,players){
 const {runtime,files}=await visionRuntime();
 const options={baseOptions:{modelAssetPath:new URL('./pose_landmarker_lite.task',import.meta.url).href,delegate:'CPU'},runningMode:'VIDEO',numPoses:players===2?3:2,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5};
 try{return await runtime.PoseLandmarker.createFromOptions(files,{...options,outputSegmentationMasks:true})}catch{return runtime.PoseLandmarker.createFromOptions(files,options)}
}

// Initial selection is separate from the round lock. A bystander never makes
// the number of detected poses itself a calibration failure.
export const INITIAL_HOLD_MS=1100, INITIAL_GRACE_MS=650, COUNTDOWN_GRACE_MS=1250;
export function recognitionCandidate(raw,w,h,mirror,players=1,lane=0){
 const a=poseAnchor(raw,w/Math.max(1,h),mirror);if(!a)return null;
 const n=players===2?2:1, left=lane/n,right=(lane+1)/n;
 if(a.center.x<left+.06/n||a.center.x>right-.06/n||a.center.y<.03||a.center.y>.86)return null;
 const wrists=[15,16].map(i=>good(raw[i])?{x:mirror?1-raw[i].x:raw[i].x,y:raw[i].y}:null);
 // Slightly allow hands over the central border; shoulder position owns the lane.
 const valid=wrists.every(p=>p&&p.x>=Math.max(.005,left-.04)&&p.x<=Math.min(.995,right+.04)&&p.y>=.01&&p.y<=.96);
 return {...a,wrists,valid,score:a.span/(1+Math.abs(a.center.x-(left+right)/2)*3)};
}
export function createInitialRecognition(holdMs=INITIAL_HOLD_MS){
 let slots=[],last=-Infinity,held=0,lastSample=-Infinity,wasValid=false;
 function clear(){slots=[];last=-Infinity;held=0;lastSample=-Infinity;wasValid=false}
 function update(raw,now,w,h,mirror,n=1){
  const gap=now-lastSample;if(now-last>INITIAL_GRACE_MS){slots=[];held=0}
  const previous=slots.slice();let changed=false;
  const selected=Array.from({length:n},(_,i)=>{
   const candidates=raw.map(p=>recognitionCandidate(p,w,h,mirror,n,i)).filter(Boolean);
   const old=previous[i],near=old?candidates.filter(c=>dist(c.center,old.center,w/h)<Math.max(.09,old.span*.8)&&c.span/old.span>=.60&&c.span/old.span<=1.60).sort((a,b)=>dist(a.center,old.center,w/h)-dist(b.center,old.center,w/h)): [];
   // Prefer the same person even if one of their hands momentarily disappears.
   const pick=near[0]??candidates.filter(c=>c.valid).sort((a,b)=>b.score-a.score)[0]??candidates.sort((a,b)=>b.score-a.score)[0]??null;
   if(pick&&old&&!near.length)changed=true;
   return pick;
  });
  if(changed)held=0;
  const valid=selected.every(c=>c?.valid);
  // Only real valid observations accumulate. A short missed frame freezes progress.
  if(valid){if(wasValid&&previous.length===n&&!changed&&gap<=INITIAL_GRACE_MS)held+=Math.min(gap,500);last=now;}
  slots=selected.map((c,i)=>c??(now-last<=INITIAL_GRACE_MS?previous[i]:null));
  // Do not mistake a retained pose for a fresh observation.
  if(now-last>INITIAL_GRACE_MS){held=0;slots=selected}
  lastSample=now;wasValid=valid;return {raw:selected.map(c=>c?.raw??null),progress:Math.min(1,held/holdMs),ready:valid&&held>=holdMs,valid};
 }
 return {clear,update};
}
