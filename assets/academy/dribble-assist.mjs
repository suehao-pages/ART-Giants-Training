/* Observed hand -> low ball -> same hand cycle. No inferred missing floor contact.
   All positions use aspect-corrected camera crop coordinates. */
const d=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const clean=()=>({start:null,low:null,last:null});
const MAX_GAP=320, MAX_CYCLE=1750;
const point=(ball,f)=>({x:ball.x*f.aspect,y:ball.y});
function handTop(b,f,idx){
 const target=f.wrists[idx],other=f.wrists[1-idx],near=d(target,b);
 return finite(target)&&near<.80*f.torso&&(!other||near+.12*f.torso<d(other,b))&&b.y<f.hips.y+.60*f.torso;
}
function bodyRelative(b,f){return (b.y-f.hips.y)/f.torso}
function validBall(ball){return finite(ball)&&ball.x>0&&ball.x<1&&ball.y>0&&ball.y<1&&(ball.score==null||ball.score>=.30)}
/* AI model outputs only; sort by actual hand/trajectory rather than center of torso.
   For an ambiguous association return null, rather than selecting another ball. */
export function chooseDribbleBall(candidates,f,id,session,now){
 if(!f)return null;
 const idx=id==='bounceL'?0:1,state=session?.dribble,last=state?.last;
 const track=last&&now-last.t<=MAX_GAP?last:null;
 const matches=[];
 for(const raw of candidates||[]){
  if(!validBall(raw))continue;
  const b=point(raw,f),top=handTop(b,f,idx);
  if(Math.abs(b.x-f.hips.x)>f.torso*2.7||b.y<f.should.y-f.torso*.3||b.y>f.feet.y+f.torso*.48)continue;
  if(!top&&!track)continue;
  const distance=track?d(b,track)/f.torso:d(b,f.wrists[idx])/f.torso;
  if(track&&distance>Math.min(3.0,.48+(now-track.t)*.011))continue;
  if(state?.start&&!top&&Math.abs(b.x-state.start.x)>f.torso*1.35)continue;
  matches.push({raw,b,rank:(raw.score??.5)*.8-distance*.45+(top?.18:0)});
 }
 matches.sort((a,b)=>b.rank-a.rank);
 if(matches.length>1&&matches[0].rank-matches[1].rank<.13&&d(matches[0].b,matches[1].b)>.45*f.torso)return null;
 return matches[0]?.raw||null;
}
export function updateDribble(s,id,f,ball,now){
 const idx=id==='bounceL'?0:1;
 if(!s.dribble)s.dribble=clean();
 let r=s.dribble;
 const respond=reason=>({count:s.count,reason});
 const reset=()=>{r=s.dribble=clean()};
 if(!f||!finite(f.wrists[idx])){reset();return respond('frame')}
 if(!validBall(ball)){if(r.last&&now-r.last.t>MAX_GAP)reset();return respond('ball')}
 const b=point(ball,f),top=handTop(b,f,idx),rel=bodyRelative(b,f);
 const sample={...b,t:now,rel,torso:f.torso,top};
 if(r.last&&(now-r.last.t>MAX_GAP||now<=r.last.t))reset();
 if(r.start&&now-r.start.t>MAX_CYCLE)reset();
 const anchor=()=>{r.start=sample;r.low=null};
 if(!r.start){
  if(top)anchor();
  r.last=sample;return respond('bounce');
 }
 const scale=Math.min(r.start.torso,f.torso);
 const minTravel=Math.max(.045,scale*.46);
 const wrongHand=f.wrists[1-idx]&&d(b,f.wrists[1-idx])<scale*.46&&d(b,f.wrists[idx])>d(b,f.wrists[1-idx])+scale*.15;
 if(wrongHand||Math.abs(b.x-r.start.x)>scale*1.4||b.y>f.feet.y+scale*.48){
  reset();if(top)anchor();r.last=sample;return respond('bounce');
 }
 // A visible low sample must approach knee height, move relative to both body
 // and camera, and be separated from the wrist (not a ball carried in the hand).
 const knee=Math.min(f.knee[0].y,f.knee[1].y);
 const low=b.y>=knee-scale*.23&&b.y-r.start.y>=minTravel&&rel-r.start.rel>=.48&&d(b,f.wrists[idx])>scale*.26;
 if(!r.low){
  if(low&&now-r.start.t>=45)r.low=sample;
  else if(top)anchor();
 }else{
  if(b.y>r.low.y&&rel>=r.low.rel-.10)r.low=sample;
  const rise=r.low.y-b.y>=minTravel*.83&&r.low.rel-rel>=.38;
  const cycleMs=now-r.start.t,upMs=now-r.low.t;
  if(top&&rise&&upMs>=45&&cycleMs>=200){
   if(!s.lastRep||now-s.lastRep>=240){s.count++;s.lastRep=now;anchor();r.last=sample;return respond('good')}
   anchor();
  }
 }
 r.last=sample;return respond('bounce');
}
/* Optional crop for the small-ball problem: use model inference on the player
   bounding region, with enough room for both hands and the low bounce.
   Source frame remains unchanged; map bbox back for overlay and features. */
export function dribbleROI(landmarks,w,h){
 if(!landmarks||!(w>0&&h>0))return null;
 const ps=[11,12,23,24,25,26,27,28,15,16].map(i=>landmarks[i]).filter(p=>finite(p)&&(p.visibility??1)>=.6&&(p.presence??1)>=.55);
 if(ps.length<8)return null;
 const hip=landmarks[23],other=landmarks[24],shoulder=landmarks[11];
 if(!finite(hip)||!finite(other)||!finite(shoulder))return null;
 const t=Math.max(.09,Math.abs((hip.y+other.y)/2-(shoulder.y+landmarks[12].y)/2));
 const left=Math.max(0,Math.min(...ps.map(p=>p.x))-t*h/w*.80);
 const right=Math.min(1,Math.max(...ps.map(p=>p.x))+t*h/w*.80);
 const top=Math.max(0,Math.min(...ps.map(p=>p.y))-t*.4);
 const bottom=Math.min(1,Math.max(...ps.map(p=>p.y))+t*.50);
 const x=Math.floor(left*w),y=Math.floor(top*h),cw=Math.ceil(right*w)-x,ch=Math.ceil(bottom*h)-y;
 if(cw<100||ch<100||cw*ch>w*h*.83)return null;
 return {x,y,width:cw,height:ch};
}
