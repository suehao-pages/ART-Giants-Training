/* V170: character-specific free-play skills; times are ACTIVE game seconds. */
export const ICE_COMBO=10, ICE_SECONDS=3, ELECTRIC_COMBO=3, FIRE_COMBO=6;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const ninjaSkill=character=>character==='Hoppy'?'ice':character==='Rocky'?'lightning':'fire';
export const chainLevel=combo=>Math.min(3,Math.max(0,Math.floor(combo/ELECTRIC_COMBO)));
export const fireLevel=combo=>Math.min(3,Math.max(0,Math.floor(combo/FIRE_COMBO)));
export const iceLevel=combo=>Math.min(3,Math.max(0,Math.floor(combo/ICE_COMBO)));
export const skillScale=level=>[1,1,1.25,1.5][clamp(level,0,3)];
export const flameLimit=level=>[0,2,4,8][clamp(level,0,3)];
export const chainLimit=level=>[0,1,2,4][clamp(level,0,3)];
export const makeSkillState=()=>({until:0,pending:false,level:0,pendingLevel:0,freezeAt:0,flames:[]});
export function liveFlames(state,now){state.flames=state.flames.filter(f=>f.until>now);return state.flames}
export function leaveFlame(state,now,level,p,w,h,r){
 if(!level||!p||w<=0||h<=0)return;
 const flames=liveFlames(state,now);
 flames.push({x:p.x/w,y:p.y/h,r:r/h,until:now+1});
 state.flames=flames.slice(-flameLimit(level));
}
export function flameHit(fruit,flames,w,h){
 return flames.some(f=>{const x=f.x*w,y=f.y*h,r=f.r*h;return Math.hypot(fruit.x-x,fruit.y-y)<=fruit.r+r*.88||Math.hypot(fruit.x-x,fruit.y-y+r*.75)<=fruit.r+r*.56});
}
export const iceActive=(state,now)=>state.until>now;
export const iceLeft=(state,now)=>Math.max(0,state.until-now);
export const iceMilestone=combo=>combo>0&&combo%ICE_COMBO===0;
// Leave a minimum 0.75s to drop the unfrozen fruit before the stage boundary.
// If too close to the wave boundary, carry activation into the next wave.
export function activateIce(state,now,stage,tier){
 const level=clamp(tier||state.pendingLevel||1,1,3),remaining=stage*20-.75-now;
 // One coordinated gathering interval, followed by the full 1/2/3 s freeze.
 const gather=.45,duration=level+gather;
 if(remaining<duration){if(stage<3){state.pending=true;state.pendingLevel=level}return false}
 state.level=level;state.freezeAt=now+gather;state.until=Math.max(state.until,now+duration);
 state.pending=false;state.pendingLevel=0;return true;
}
export function clearIce(state){state.until=0;state.pending=false;state.pendingLevel=0;state.level=0}
const linear=(a,b,t)=>a+(b-a)*clamp(t,0,1);
export function fruitProgress(f,now){
 if(now<f.t||now>=fruitExpiry(f))return null;
 const m=f.ice;
 if(!m)return clamp((now-f.t)/f.fall,0,1);
 if(now<m.arrive)return linear(m.start,m.stop,(now-m.at)/Math.max(.001,m.arrive-m.at));
 if(now<m.until)return m.stop;
 return linear(m.stop,1,(now-m.until)/Math.max(.001,m.end-m.until));
}
export const fruitExpiry=f=>f.ice?.end??(f.t+f.fall);
export const isFrozen=(f,now)=>!!f.ice&&now>=f.ice.arrive&&now<f.ice.until;
export function catchInIce(f,now,until,stage,freezeAt=now+.45){
 if(until<=now||now>=fruitExpiry(f))return false;
 const start=fruitProgress(f,now)??0;
 const stop=.50+((f.id%5)-2)*.036;
 const remaining=Math.max(.65,f.fall*(1-stop));
 const travel=Math.max(.08,freezeAt-now);
 // Fruit still visibly falls first; already low fruit gently moves into the central band.
 const arrive=Math.min(until,now+travel);
 const end=Math.min(stage*20-.04,Math.max(fruitExpiry(f),until+remaining));
 if(end<=until||arrive>=until)return false;
 f.ice={at:now,start,stop,arrive,until,end};return true;
}
// Find nearest still-available visible fruit for each hop. No recursion through
// score events, no crossing lanes, no duplicate IDs, and a hard max of 4 extra fruits.
export function chooseChain(origin,candidates,limit,maxDistance,player,excluded=new Set()){
 const selected=[],seen=new Set(excluded);let from=origin;
 for(let i=0;i<Math.min(4,limit);i++){
  let best=null,dist=Infinity;
  for(const candidate of candidates){
   if(candidate.f.player!==player||seen.has(candidate.f.id)||!candidate.p)continue;
   const d=Math.hypot(candidate.p.x-from.x,candidate.p.y-from.y);
   if(d<=maxDistance+candidate.p.r&&d<dist){best=candidate;dist=d}
  }
  if(!best)break;
  selected.push({from,to:best.p,f:best.f});seen.add(best.f.id);from=best.p;
 }
 return selected;
}
