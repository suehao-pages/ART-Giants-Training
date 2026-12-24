/* V150 free-play only: round density, fruit sizes, streak scoring. */
import {ROUND_SECONDS,FRUIT_SCHEDULE,grade,modePlayers,distanceToSegment} from './fruit-motion.mjs?v=146';
export const DENSITIES=Object.freeze([28,42,56,84]);
export const DEFAULT_DENSITY=28;
export const SIZE_RULES=Object.freeze([
 Object.freeze({scale:.95,points:100}),      // apple
 Object.freeze({scale:.65,points:125}),    // orange
 Object.freeze({scale:.76,points:120}),    // pear
 Object.freeze({scale:1.50,points:75}),    // watermelon
 Object.freeze({scale:.48,points:150}),    // plum
 Object.freeze({scale:1.18,points:90})     // peach
]);
export function makeSchedule(count=DEFAULT_DENSITY){
 if(!DENSITIES.includes(count))throw new RangeError('Unsupported fruit density');
 // Keep the density and original stage distribution, but remap each wave
 // into its own 20-second active-time window. The final fruit finishes
 // at least 0.65s before the next stage; no fruit is clipped or discarded.
 const base=count===DEFAULT_DENSITY?FRUIT_SCHEDULE:Array.from({length:count},(_,i)=>{
  const p=i*(FRUIT_SCHEDULE.length-1)/(count-1),lo=Math.floor(p),hi=Math.min(lo+1,FRUIT_SCHEDULE.length-1);
  const t=FRUIT_SCHEDULE[lo].t+(FRUIT_SCHEDULE[hi].t-FRUIT_SCHEDULE[lo].t)*(p-lo);
  return {t,stage:t<20?1:t<40?2:3,fall:Math.min(5.4-2*t/60,ROUND_SECONDS-t)};
 });
 return [1,2,3].flatMap(stage=>{
  const wave=base.filter(f=>f.stage===stage),start=(stage-1)*20+.65,end=stage*20-.65;
  const first=wave[0].t,last=wave.at(-1).t,span=last-first;
  const lastSpawn=end-wave.at(-1).fall;
  return wave.map(f=>{
   const t=start+(span?(f.t-first)/span:0)*(lastSpawn-start);
   return Object.freeze({...f,t,fall:Math.min(f.fall,end-t)});
  });
 });
}
export function fruitKind(index){return (index*5+Math.floor(index/6))%SIZE_RULES.length}
export function newPlayer(){return {hits:0,points:0,combo:0,maxCombo:0,bonus:0,misses:0}}
export function scoreHit(p,kind){
 const base=SIZE_RULES[kind].points;
 p.hits++;p.combo++;p.maxCombo=Math.max(p.maxCombo,p.combo);
 const bonus=Math.min(100,(p.combo-1)*25);
 p.bonus+=bonus;p.points+=base+bonus;
 return {base,bonus,points:base+bonus,combo:p.combo};
}
export function scoreMiss(p){p.misses++;p.combo=0}
export function freeSummary(mode,players,count){
 const individual=players.slice(0,modePlayers(mode)).map(p=>({...p,missed:count-p.hits,percent:Math.round(p.hits/count*100),rank:grade(p.hits,count)}));
 const sum=individual.reduce((s,p)=>s+p.hits,0),total=count*individual.length,points=individual.reduce((s,p)=>s+p.points,0);
 return {individual,sum,total,points,missed:total-sum,percent:Math.round(sum/total*100),rank:grade(sum,total),winner:mode==='duel'?(individual[0].points===individual[1].points?-1:individual[0].points>individual[1].points?0:1):null};
}

// The flame has an enlarged base and a tapered upward contact lobe. Fire is earned
// by consecutive hits, never by mere hand motion; normal points still apply.
export const FIRE_COMBO=3;
export const fireActive=p=>p?.combo>=FIRE_COMBO;
export function markerRadius(height){return Math.max(10,Math.min(20,height*.034))}
export function fireRadius(height,combo){return markerRadius(height)*2.24*(1+.5*Math.min(1,Math.max(0,(combo-FIRE_COMBO)/12)))}
export function fireTouches(fruit,point,radius,previous=null,maxSweep=0){
 if(!fruit||!point||!Number.isFinite(radius)||radius<=0)return false;
 const sweep=!!previous&&maxSweep>0&&Math.hypot(point.x-previous.x,point.y-previous.y)<=maxSweep;
 // Two overlapping lobes approximate the stable visible flame, independent of flicker.
 return [[0,radius*.91],[-radius*.75,radius*.54]].some(([dy,r])=>{
  const center={x:point.x,y:point.y+dy},limit=fruit.r+r+1e-6;
  if(Math.hypot(fruit.x-center.x,fruit.y-center.y)<=limit)return true;
  return sweep&&distanceToSegment(fruit,{x:previous.x,y:previous.y+dy},center)<=limit;
 });
}
