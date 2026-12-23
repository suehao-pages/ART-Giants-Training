/* V139: measured ball + hand trajectories only. No claimed through-leg depth;
   audio is optional corroboration for a short partially observed bounce. */
const d=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const clean=()=>({start:null,low:null,last:null,partial:null,missing:false,period:120});
const MAX_CYCLE=1900;
const point=(ball,f)=>({x:ball.x*f.aspect,y:ball.y});
const scoreOf=b=>b?.score??.5;
const strong=b=>scoreOf(b)>=.30;
const gap=r=>Math.min(460,Math.max(300,r.period*2.35));
function handTop(b,f,idx){
 const target=f.wrists[idx],other=f.wrists[1-idx],near=d(target,b);
 return finite(target)&&near<.93*f.torso&&(!other||near+.08*f.torso<d(other,b))&&b.y<f.hips.y+.88*f.torso;
}
function bodyRelative(b,f){return (b.y-f.hips.y)/f.torso}
function validBall(ball){return finite(ball)&&ball.x>0&&ball.x<1&&ball.y>0&&ball.y<1&&scoreOf(ball)>=.22}
function handFor(b,f,id){
 const ids=id==='cross'?[0,1]:[id==='bounceL'?0:1];
 return ids.find(i=>handTop(b,f,i))??-1;
}
export function chooseDribbleBall(candidates,f,id,session,now){
 if(!f)return null;
 const state=session?.dribble,last=state?.last;
 const track=last&&now-last.t<=gap(state)?last:null;
 const matches=[];
 for(const raw of candidates||[]){
  if(!validBall(raw))continue;
  const b=point(raw,f),idx=handFor(b,f,id),top=idx>=0;
  if(Math.abs(b.x-f.hips.x)>f.torso*2.9||b.y<f.should.y-f.torso*.35||b.y>f.feet.y+f.torso*.55)continue;
  if((!top||!strong(raw))&&!track)continue;
  const distance=track?d(b,track)/f.torso:d(b,f.wrists[idx])/f.torso;
  // Weak model outputs can only bridge a recently anchored, nearby track.
  if(track&&distance>Math.min(strong(raw)?3.3:2.1,(strong(raw)?.72:.43)+(now-track.t)*.011))continue;
  if(!strong(raw)&&(!state?.start?.strong||now-state.start.t>MAX_CYCLE))continue;
  if(id!=='cross'&&state?.start&&!top&&Math.abs(b.x-state.start.x)>f.torso*1.6)continue;
  matches.push({raw,b,rank:scoreOf(raw)*.8-distance*.37+(top?.18:0)});
 }
 matches.sort((a,b)=>b.rank-a.rank);
 if(matches.length>1&&matches[0].rank-matches[1].rank<.13&&d(matches[0].b,matches[1].b)>.45*f.torso)return null;
 return matches[0]?.raw||null;
}
export function updateDribble(s,id,f,ball,now,options={}){
 const cross=id==='cross',idx=id==='bounceL'?0:1;
 if(!s.dribble)s.dribble=clean();
 let r=s.dribble;
 const respond=(reason,evidence)=>({count:s.count,reason,...(evidence?{evidence}:{})});
 const reset=()=>{r=s.dribble=clean()};
 if(!f||(!cross&&!finite(f.wrists[idx]))||(cross&&!f.wrists.some(finite))){reset();return respond('frame')}
 if(!validBall(ball)){
  if(r.last&&now-r.last.t<=gap(r)){r.missing=true;return respond(cross?'cross':'bounce')}
  reset();return respond('ball')
 }
 const b=point(ball,f),hand=handFor(b,f,id),top=hand>=0,rel=bodyRelative(b,f);
 const sample={...b,t:now,rel,torso:f.torso,top,hand,strong:strong(ball),hipx:f.hips.x};
 if(r.last&&(now-r.last.t>gap(r)||now<=r.last.t))reset();
 if(r.start&&now-r.start.t>MAX_CYCLE)reset();
 const anchor=()=>{r.start=sample;r.low=null;r.partial=null;r.missing=false};
 const finish=(reason,evidence)=>{if(!s.lastRep||now-s.lastRep>=210){s.count++;s.lastRep=now;if(sample.strong)anchor();else{reset()}r.last=sample;return respond(reason,evidence)}if(sample.strong)anchor();r.last=sample;return respond(cross?'cross':'bounce')};
 if(r.last){const elapsed=now-r.last.t;if(!r.missing&&elapsed>30&&elapsed<460)r.period=.7*r.period+.3*elapsed}
 if(!r.start){
  if(top&&sample.strong)anchor();
  r.last=sample;return respond(cross?'cross':'bounce')
 }
 const scale=Math.min(r.start.torso,f.torso),travel=Math.max(.033,scale*.33);
 if(cross){
  const startSide=r.start.x-r.start.hipx,endSide=b.x-f.hips.x;
  const lowZone=b.y>=f.hips.y+scale*.03&&Math.abs(endSide)<scale*.65;
  const separate=Math.min(...f.wrists.map(w=>d(b,w)))>scale*.18;
  // A low center observation can be weak only on this anchored trajectory.
  if(lowZone&&separate&&now-r.start.t>=45)r.low=sample;
  const opposite=top&&hand!==r.start.hand&&startSide*endSide<0&&Math.abs(startSide-endSide)>=scale*.52;
  if(opposite&&r.low&&now-r.start.t>=160&&now-r.low.t>=35&&(sample.strong||r.low.strong)){
   return finish('good',r.missing?'visual-occlusion':'visual')
  }
  if(opposite&&!r.low&&r.last&&r.missing&&sample.strong&&r.last.y>=f.hips.y&&
   Math.abs(r.last.x-f.hips.x)<scale*.78&&Math.min(...f.wrists.map(w=>d(r.last,w)))>scale*.16&&
   now-r.last.t<=gap(r)&&now-r.start.t>=170){
   // Observed low approach, then visible opposite-hand reception after short occlusion.
   // Counts only a probable projected low switch, never a proven between-leg path.
   return finish('good','visual-occlusion')
  }
  if(top&&sample.strong&&(hand===r.start.hand||hand!==r.start.hand&&!r.low))anchor();
  r.last=sample;return respond('cross')
 }
 const wrongHand=f.wrists[1-idx]&&d(b,f.wrists[1-idx])<scale*.45&&d(b,f.wrists[idx])>d(b,f.wrists[1-idx])+scale*.15;
 if(wrongHand||Math.abs(b.x-r.start.x)>scale*1.6||b.y>f.feet.y+scale*.53){reset();if(top&&sample.strong)anchor();r.last=sample;return respond('bounce')}
 const down=b.y-r.start.y,relative=rel-r.start.rel,separated=d(b,f.wrists[idx])>scale*.20;
 const knee=Math.min(f.knee[0].y,f.knee[1].y);
 const low=b.y>=Math.min(knee-scale*.32,r.start.y+scale*.75)&&down>=travel&&relative>=.33&&separated;
 const partial=down>=Math.max(.023,scale*.23)&&relative>=.23&&separated&&now-r.start.t>=35;
 if(partial&&(!r.partial||b.y>r.partial.y))r.partial=sample;
 if(!r.low){
  if(low&&now-r.start.t>=40)r.low=sample;
  else if(top&&sample.strong&&!r.partial)anchor();
 }else if(b.y>r.low.y&&rel>=r.low.rel-.13)r.low=sample;
 const cycleMs=now-r.start.t;
 if(top&&cycleMs>=190){
  if(r.low&&now-r.low.t>=40&&r.low.y-b.y>=travel*.85&&r.low.rel-rel>=.29&&(sample.strong||r.low.strong)){
   return finish('good',r.missing?'visual-occlusion':'visual')
  }
  const peak=options?.bounceAudioAt;
  // Never count sound with mere hand movement. Both top ball detections strong,
  // intermediate ball down and return seen, actual short gap, unique peak in cycle.
  if(!r.low&&r.partial&&r.missing&&sample.strong&&Number.isFinite(peak)&&peak>(s.lastAudioPeak??-Infinity)&&
   peak>r.partial.t-60&&peak<now-30&&peak>r.start.t+60&&now-peak<=gap(r)&&
   now-r.partial.t<=gap(r)&&r.partial.y-b.y>=Math.max(.020,scale*.20)&&r.partial.rel-rel>=.19){
   s.lastAudioPeak=peak;return finish('good','audio-assisted')
  }
  if(sample.strong&&cycleMs>gap(r))anchor();
 }
 r.last=sample;return respond('bounce')
}
/* Optional crop for the small-ball problem: use model inference on the player
   bounding region, with enough room for both hands and the low bounce.
   Source frame remains unchanged; map bbox back for overlay and features. */
export function dribbleROI(landmarks,w,h){
 if(!landmarks||!(w>0&&h>0))return null;
 const ps=[11,12,23,24,25,26,27,28,15,16].map(i=>landmarks[i]).filter(p=>finite(p)&&(p.visibility??1)>=.6&&(p.presence??1)>=.55);
 if(ps.length<8)return null;
 const hip=landmarks[23],other=landmarks[24],shoulder=landmarks[11];
 if(!finite(hip)||!finite(other)||!finite(shoulder)||!finite(landmarks[12]))return null;
 const t=Math.max(.09,Math.abs((hip.y+other.y)/2-(shoulder.y+landmarks[12].y)/2));
 const left=Math.max(0,Math.min(...ps.map(p=>p.x))-t*h/w*.80);
 const right=Math.min(1,Math.max(...ps.map(p=>p.x))+t*h/w*.80);
 const top=Math.max(0,Math.min(...ps.map(p=>p.y))-t*.4);
 const bottom=Math.min(1,Math.max(...ps.map(p=>p.y))+t*.50);
 const x=Math.floor(left*w),y=Math.floor(top*h),cw=Math.ceil(right*w)-x,ch=Math.ceil(bottom*h)-y;
 if(cw<100||ch<100||cw*ch>w*h*.83)return null;
 return {x,y,width:cw,height:ch};
}
