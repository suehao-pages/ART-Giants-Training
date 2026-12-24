import {palmPoint} from './fruit-palm.mjs?v=146';
/* Fruit Ninja motion rules. All inputs are current on-device pose landmarks;
 * coordinates are mapped from the exact visible camera crop to displayed pixels. */
export const ROUND_SECONDS=60;
const times=[1,4.6,8.0,11.3,14.4,17.4,20.2,22.9,25.5,28,30.4,32.7,34.9,37,39,40.9,42.7,44.4,46,47.5,48.9,50.2,51.4,52.5,53.55,54.55,55.5,56.4];
export const FRUIT_SCHEDULE=Object.freeze(times.map(t=>Object.freeze({t,stage:t<20?1:t<40?2:3,fall:5.4-2*t/60})));
export const FRUIT_TOTAL=FRUIT_SCHEDULE.length;
export const grade=(hits,total=FRUIT_TOTAL)=>{const x=total?Math.max(0,Math.min(1,hits/total)):0;return x===1?'SSS':x>=.95?'SS':x>=.85?'S':x>=.70?'A':x>=.50?'B':'C'};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const mid=(a,b,k=.5)=>({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k});
export function distanceToSegment(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,z=dx*dx+dy*dy;const u=z?clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/z,0,1):0;return Math.hypot(p.x-a.x-u*dx,p.y-a.y-u*dy)}
const ok=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.56&&(p.presence??1)>=.52&&p.x>.015&&p.x<.985&&p.y>.015&&p.y<.985;
export function displayPose(raw,w,h,mirror=false){if(!raw||!(w>0&&h>0))return null;
 const p=raw.map(x=>handOK(x)?{x:(mirror?1-x.x:x.x)*w,y:x.y*h}:null);
 if(!p[11]||!p[12])return null;const should=mid(p[11],p[12]),span=d(p[11],p[12]);if(span<h*.035)return null;
 // Upper body is sufficient. Missing hips/elbow may affect reach geometry,
 // but only observed wrists can generate a cut.
 const measured=p[23]&&p[24]?mid(p[23],p[24]):null;
 const hips=measured&&measured.y-should.y>=h*.06?measured:{x:should.x,y:should.y+Math.max(h*.13,span*1.35)};
 const scale=d(should,hips);
 const arms=[0,1].map(i=>p[15+i]?{shoulder:p[11+i],elbow:p[13+i]??mid(p[11+i],p[15+i]),wrist:palmPoint(raw,i?'right':'left',w,h,mirror)??p[15+i],hand:i?'right':'left'}:null);
 if(!arms.some(Boolean))return null;return {p,should,hips,scale,arms,w,h};}
export function reachZone(p){const {w,h,should,hips,scale,arms}=p,r=clamp(h*.085,23,46);const lengths=arms.filter(Boolean).map(a=>d(a.shoulder,a.elbow)+d(a.elbow,a.wrist));const arm=clamp(Math.max(...lengths,scale*.95),scale*.8,scale*1.35);const rx=clamp(d(p.p[11],p.p[12])*.5+arm*.78,scale*.7,w*.43);const minX=clamp(should.x-rx,r+6,w-r-6),maxX=clamp(should.x+rx,r+6,w-r-6);if(maxX-minX<r*1.5)return null;return {minX,maxX,top:-r-4,bottom:h+r*1.25+5,r};}
/* Reject low mostly vertical dribbling, stationary or whole-body translation, lost
 * landmarks, implausible tracking jumps. Either hand can make a real high swipe.
 * This does not claim to identify which hand holds/dribbles a ball. */
export function armSwipes(previous,current,dt){if(!previous||!current||dt<28||dt>340)return [];const s=Math.min(previous.scale,current.scale),movingBody={x:current.should.x-previous.should.x,y:current.should.y-previous.should.y};if(Math.hypot(movingBody.x,movingBody.y)>s*.72)return [];const eligible=[];
 for(let i=0;i<2;i++){const a=previous.arms[i],b=current.arms[i];if(!a||!b)continue;const dx=b.wrist.x-a.wrist.x-movingBody.x,dy=b.wrist.y-a.wrist.y-movingBody.y,dist=Math.hypot(dx,dy);if(dist<s*.095||dist>s*1.65||dist/(dt/1000)<s*.55||Math.abs(dx)<s*.065||Math.abs(dx)<Math.abs(dy)*.38)continue;
  if(Math.max(d(a.wrist,a.shoulder),d(b.wrist,b.shoulder))<s*.25)continue;
  const paths=[{a:a.wrist,b:b.wrist}].filter(p=>d(p.a,p.b)>=s*.045);
  if(paths.length)eligible.push({hand:b.hand,paths,strength:dist});
 }
 // A single strongest deliberate swing per frame; simultaneous hand jitter cannot double-count.
 return eligible.sort((a,b)=>b.strength-a.strength).slice(0,1);
}
/* Dual play: only the two wrist landmarks per player gate readiness. Hips,
 * legs, head and elbows may be outside the camera crop. Optional shoulders
 * improve screen-side ordering and subtract whole-body motion, never gate. */
const handOK=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.48&&(p.presence??1)>=.48&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
export function dualHandPoses(raw,w,h,mirror=false,divider=w/2){
 if(!Array.isArray(raw)||!(w>0&&h>0))return [null,null];
 const mapped=raw.map(p=>{
  const pt=i=>handOK(p?.[i])?{x:(mirror?1-p[i].x:p[i].x)*w,y:p[i].y*h}:null;
  const wrists=[palmPoint(p,'left',w,h,mirror),palmPoint(p,'right',w,h,mirror)],visible=wrists.filter(Boolean);if(!visible.length)return null;
  const shoulders=[pt(11),pt(12)],should=shoulders.every(Boolean)?mid(...shoulders):null;
  const center=should??(visible.length===2?mid(...visible):visible[0]);
  return {wrists,should,center,w,h,complete:visible.length===2};
 }).filter(Boolean).sort((a,b)=>a.center.x-b.center.x);
 if(mapped.length===2)return mapped;
 if(mapped.length===1)return mapped[0].center.x<divider?[mapped[0],null]:[null,mapped[0]];
 return [null,null];
}
export const DUAL_TRACK_GRACE_MS=750;
function handZone(p,i,boundary){
 const {w,h}=p,r=clamp(h*.085,23,46);
 const minX=i===0?r+8:boundary+r+8,maxX=i===0?boundary-r-8:w-r-8;
 if(maxX-minX<r)return null;
 return {minX,maxX,top:-r-4,bottom:h+r*1.25+5,r};
}
export function wristSwipes(previous,current,dt){
 if(!previous||!current||dt<28||dt>340)return [];
 const s=current.h,body=previous.should&&current.should?{x:current.should.x-previous.should.x,y:current.should.y-previous.should.y}:{x:0,y:0};
 if(Math.hypot(body.x,body.y)>s*.55)return [];
 const eligible=[];
 for(let i=0;i<2;i++){
  const a=previous.wrists[i],b=current.wrists[i];if(!a||!b)continue;
  const dx=b.x-a.x-body.x,dy=b.y-a.y-body.y,dist=Math.hypot(dx,dy);
  if(dist<s*.027||Math.abs(dx)<s*.025||Math.abs(dx)<Math.abs(dy)*.38||dist>s*.78||dist/(dt/1000)<s*.18)continue;
  eligible.push({hand:i?'right':'left',paths:[{a,b}],strength:dist});
 }
 return eligible.sort((a,b)=>b.strength-a.strength).slice(0,1);
}
export const modePlayers=mode=>mode==='team'||mode==='duel'?2:1;
export const modeTotal=mode=>FRUIT_TOTAL*modePlayers(mode);
export function playerLayout(raw,w,h,mirror,players,divider=null){
 if(!Array.isArray(raw)||raw.length!==players)return null;
 if(players===1){const p=displayPose(raw[0],w,h,mirror);if(!p)return null;const z=reachZone(p);return z?{poses:[p],zones:[z],divider:null}:null}
 const boundary=divider??w/2,poses=dualHandPoses(raw,w,h,mirror,boundary);
 if(poses.some(p=>!p?.complete))return null;
 const zones=poses.map((p,i)=>handZone(p,i,boundary));if(zones.some(z=>!z))return null;
 return {poses,zones,divider:boundary};
}
export function roundFruitIds(index,players){return Array.from({length:players},(_,p)=>({player:p,id:index*players+p}))}
export function scoreSummary(mode,counts){const players=modePlayers(mode),hits=Array.from({length:players},(_,i)=>clamp(Math.floor(Number(counts?.[i])||0),0,FRUIT_TOTAL)),total=modeTotal(mode),sum=hits.reduce((a,b)=>a+b,0);return {hits,total,sum,missed:total-sum,points:sum*100,percent:Math.round(sum/total*100),rank:grade(sum,total),winner:mode==='duel'?(hits[0]===hits[1]?-1:hits[0]>hits[1]?0:1):null,individual:hits.map(n=>({hits:n,missed:FRUIT_TOTAL-n,points:n*100,percent:Math.round(n/FRUIT_TOTAL*100),rank:grade(n)}))}}

/* The fruit centre travels from just outside the top to entirely outside
 * the bottom. Its remaining visible edge is hittable up to the exit time. */
export function fruitPosition(z,f,elapsed){
 if(!z||elapsed<f.t||elapsed>=f.t+f.fall)return null;
 const p=clamp((elapsed-f.t)/f.fall,0,1);
 return {x:z.minX+(z.maxX-z.minX)*f.lane,y:z.top+(z.bottom-z.top)*p,r:z.r};
}
export const COMET_MS=240;
export function appendComet(old,wrist,now,h){
 if(!wrist)return [];
 const fresh=(old||[]).filter(p=>now-p.t<=COMET_MS);
 const last=fresh.at(-1),point={x:wrist.x,y:wrist.y,t:now};
 if(!last||now-last.t>COMET_MS||d(last,point)>h*.65)return [point];
 if(d(last,point)<2)return fresh;
 const points=[...fresh,point].slice(-6);
 // Cap the luminous tail at 23% of viewport height, not an entire arm swing.
 let length=0;
 for(let i=points.length-1;i>0;i--){
  const step=d(points[i],points[i-1]);
  if(length+step>h*.23){const f=(h*.23-length)/step;return [{...mid(points[i],points[i-1],f),t:points[i-1].t},...points.slice(i)]}
  length+=step;
 }
 return points;
}
