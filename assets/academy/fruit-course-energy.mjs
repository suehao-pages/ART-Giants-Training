/* V162 course-only energy and on-device vertical wrist cycle detection. */
export const COURSE_CHARGE_COUNT=12, COURSE_FIRE_SECONDS=6, COURSE_IDLE_GRACE=.8, COURSE_IDLE_DECAY=.1;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createCourseEnergy(){
 let value=0,fire=0,idle=0;
 function reset(){value=fire=idle=0}
 function snapshot(){return {value:fire>0?fire/COURSE_FIRE_SECONDS:value,active:fire>0,remaining:fire,capacity:COURSE_CHARGE_COUNT}}
 function charge(){
  if(fire>0)return false;
  idle=0;value=Math.min(1,value+1/COURSE_CHARGE_COUNT);
  if(value>=1-1e-8){value=0;fire=COURSE_FIRE_SECONDS;return true}return false;
 }
 function advance(dt){
  if(!Number.isFinite(dt)||dt<=0)return snapshot();
  if(fire>0){fire=Math.max(0,fire-dt);if(fire<1e-8)fire=0;idle=0}
  else {const before=idle;idle+=dt;const decay=Math.max(0,idle-COURSE_IDLE_GRACE)-Math.max(0,before-COURSE_IDLE_GRACE);value=clamp(value-decay*COURSE_IDLE_DECAY,0,1)}
  return snapshot();
 }
 return {reset,snapshot,charge,advance};
}
export function createDribbleCycle(){
 let hand=null,last=null,top=null,bottom=null,downAt=0,phase='down';
 function reset(){hand=null;last=top=bottom=null;downAt=0;phase='down'}
 function observe(pose,side,now){
  const i=side==='left'?0:1,w=pose?.wrists?.[i],c=pose?.shoulders?.[i],H=pose?.H;
  if(!w||!c||!(H>0)||!Number.isFinite(now)){reset();return false}
  // Shoulder-relative coordinates suppress crouching/whole-body motion.
  const raw={x:(w.x-c.x)/H,y:(w.y-c.y)/H,t:now};
  const span=pose.shoulders?.every(Boolean)?Math.hypot(pose.shoulders[0].x-pose.shoulders[1].x,pose.shoulders[0].y-pose.shoulders[1].y)/H:.2;
  const amplitude=clamp(span*.23,.035,.075);
  if(hand!==side||!last||now-last.t>440||now<=last.t||Math.hypot(raw.x-last.x,raw.y-last.y)>.36){reset();hand=side;last=top=raw;return false}
  // Hysteresis: travel down from a top extremum and return upward by a
  // comparable distance. An isolated jerk or horizontal sweep cannot count.
  const p={x:raw.x*.8+last.x*.2,y:raw.y*.8+last.y*.2,t:now};last=p;
  if(phase==='down'){
   if(p.y<top.y||now-top.t>1800){top=p;return false}
   if(p.y-top.y>=amplitude){
    if(Math.abs(p.x-top.x)>Math.max(.055,(p.y-top.y)*.9)){top=p;return false}
    bottom=p;downAt=top.t;phase='up';
   }
   return false;
  }
  if(now-downAt>1650||Math.abs(p.x-top.x)>Math.max(.11,Math.abs(bottom.y-top.y)*1.25)){top=p;bottom=null;phase='down';return false}
  if(p.y>bottom.y){bottom=p;return false}
  if(bottom.y-p.y>=amplitude*.85){
   const duration=now-downAt,depth=bottom.y-top.y,vertical=Math.abs(bottom.y-p.y);
   const valid=duration>=220&&duration<=1650&&depth>=amplitude&&Math.abs(bottom.x-top.x)<=Math.max(.055,depth*.85)&&Math.abs(p.x-bottom.x)<=Math.max(.055,vertical*.85);
   top=p;bottom=null;phase='down';return valid;
  }
  return false;
 }
 return {reset,observe};
}
