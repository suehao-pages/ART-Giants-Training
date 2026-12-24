/* V148 free-play only: round density, fruit sizes, streak scoring. */
import {ROUND_SECONDS,FRUIT_SCHEDULE,grade,modePlayers} from './fruit-motion.mjs?v=146';
export const DENSITIES=Object.freeze([28,42,56,84]);
export const DEFAULT_DENSITY=28;
export const SIZE_RULES=Object.freeze([
 Object.freeze({scale:1,points:100}),      // apple
 Object.freeze({scale:.88,points:125}),    // orange
 Object.freeze({scale:.90,points:120}),    // pear
 Object.freeze({scale:1.16,points:75}),    // watermelon
 Object.freeze({scale:.70,points:150}),    // plum
 Object.freeze({scale:1.05,points:90})     // peach
]);
export function makeSchedule(count=DEFAULT_DENSITY){
 if(!DENSITIES.includes(count))throw new RangeError('Unsupported fruit density');
 if(count===DEFAULT_DENSITY)return FRUIT_SCHEDULE;
 return Array.from({length:count},(_,i)=>{
  const p=i*(FRUIT_SCHEDULE.length-1)/(count-1),lo=Math.floor(p),hi=Math.min(lo+1,FRUIT_SCHEDULE.length-1);
  const t=FRUIT_SCHEDULE[lo].t+(FRUIT_SCHEDULE[hi].t-FRUIT_SCHEDULE[lo].t)*(p-lo);
  return {t,stage:t<20?1:t<40?2:3,fall:Math.min(5.4-2*t/60,ROUND_SECONDS-t)};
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
