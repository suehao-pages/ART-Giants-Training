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
export function displayPose(raw,w,h,mirror=false){if(!raw||!(w>0&&h>0)||![11,12,23,24].every(i=>ok(raw[i])))return null;const p=raw.map(x=>ok(x)?{x:(mirror?1-x.x:x.x)*w,y:x.y*h}:null),should=mid(p[11],p[12]),hips=mid(p[23],p[24]),scale=d(should,hips);if(scale<h*.12||hips.y-should.y<h*.08||d(p[11],p[12])<w*.035)return null;const arms=[0,1].map(i=>p[13+i]&&p[15+i]?{shoulder:p[11+i],elbow:p[13+i],wrist:p[15+i],hand:i?'right':'left'}:null);if(!arms.some(Boolean))return null;return {p,should,hips,scale,arms,w,h};}
export function reachZone(p){const {w,h,should,hips,scale,arms}=p,r=clamp(scale*.21,19,43);const lengths=arms.filter(Boolean).map(a=>d(a.shoulder,a.elbow)+d(a.elbow,a.wrist));const arm=clamp(Math.max(...lengths,scale*.95),scale*.8,scale*1.35);const rx=clamp(d(p.p[11],p.p[12])*.5+arm*.78,scale*.7,w*.43);const minX=clamp(should.x-rx,r+6,w-r-6),maxX=clamp(should.x+rx,r+6,w-r-6);const top=clamp(should.y-scale*.53,r+2,h-r-2),bottom=clamp(hips.y-scale*.05,top+Math.min(scale*.5,h*.13),h-r-2);if(maxX-minX<r*1.5||bottom-top<r)return null;return {minX,maxX,top,bottom,r};}
/* Reject low mostly vertical dribbling, stationary or whole-body translation, lost
 * landmarks, implausible tracking jumps. Either hand can make a real high swipe.
 * This does not claim to identify which hand holds/dribbles a ball. */
export function armSwipes(previous,current,dt){if(!previous||!current||dt<28||dt>340)return [];const s=Math.min(previous.scale,current.scale),movingBody={x:current.should.x-previous.should.x,y:current.should.y-previous.should.y};if(Math.hypot(movingBody.x,movingBody.y)>s*.72)return [];const eligible=[];
 for(let i=0;i<2;i++){const a=previous.arms[i],b=current.arms[i];if(!a||!b)continue;const dx=b.wrist.x-a.wrist.x-movingBody.x,dy=b.wrist.y-a.wrist.y-movingBody.y,dist=Math.hypot(dx,dy);if(dist<s*.095||dist>s*1.65||dist/(dt/1000)<s*.55||Math.abs(dx)<s*.065||Math.abs(dx)<Math.abs(dy)*.38)continue;
  if(Math.min(a.wrist.y,b.wrist.y)>Math.min(previous.hips.y,current.hips.y)+s*.02||b.wrist.y>current.hips.y+s*.22||Math.max(d(a.wrist,a.shoulder),d(b.wrist,b.shoulder))<s*.25)continue;
  const paths=[{a:a.wrist,b:b.wrist},{a:mid(a.elbow,a.wrist),b:mid(b.elbow,b.wrist)}].filter(p=>d(p.a,p.b)>=s*.045);
  if(paths.length)eligible.push({hand:b.hand,paths,strength:dist});
 }
 // A single strongest deliberate swing per frame; simultaneous hand jitter cannot double-count.
 return eligible.sort((a,b)=>b.strength-a.strength).slice(0,1);
}
/* Screen-side player slots, never face recognition or model array index. If two
 * people overlap/leave their half there is no scoring until both are in frame. */
export const modePlayers=mode=>mode==='team'||mode==='duel'?2:1;
export const modeTotal=mode=>FRUIT_TOTAL*modePlayers(mode);
export function playerLayout(raw,w,h,mirror,players,divider=null){
 if(!Array.isArray(raw)||raw.length!==players)return null;
 const poses=raw.map(p=>displayPose(p,w,h,mirror));if(poses.some(p=>!p))return null;
 if(players===1){const z=reachZone(poses[0]);return z?{poses,zones:[z],divider:null}:null}
 poses.sort((a,b)=>a.should.x-b.should.x);const [l,r]=poses,scale=Math.max(l.scale,r.scale);const boundary=divider??(l.should.x+r.should.x)/2;
 const gap=Math.max(15,scale*.20);if(r.should.x-l.should.x<scale*.95||l.should.x>boundary-gap||r.should.x<boundary+gap)return null;
 const zones=poses.map(reachZone);if(zones.some(z=>!z))return null;
 zones[0].maxX=Math.min(zones[0].maxX,boundary-zones[0].r-8);zones[1].minX=Math.max(zones[1].minX,boundary+zones[1].r+8);
 if(zones.some(z=>z.maxX-z.minX<z.r*1.35))return null;
 return {poses,zones,divider:boundary};
}
export function roundFruitIds(index,players){return Array.from({length:players},(_,p)=>({player:p,id:index*players+p}))}
export function scoreSummary(mode,counts){const players=modePlayers(mode),hits=Array.from({length:players},(_,i)=>clamp(Math.floor(Number(counts?.[i])||0),0,FRUIT_TOTAL)),total=modeTotal(mode),sum=hits.reduce((a,b)=>a+b,0);return {hits,total,sum,missed:total-sum,points:sum*100,percent:Math.round(sum/total*100),rank:grade(sum,total),winner:mode==='duel'?(hits[0]===hits[1]?-1:hits[0]>hits[1]?0:1):null,individual:hits.map(n=>({hits:n,missed:FRUIT_TOTAL-n,points:n*100,percent:Math.round(n/FRUIT_TOTAL*100),rank:grade(n)}))}}
