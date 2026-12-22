/* HoopSlot Academy experimental observation rules. Not clinical or coach-certified metrics. */
export const LESSONS = [
 {id:'stance',icon:'🛡️',goal:5,xp:10,unit:'seconds',ball:false,angle:'front',de:['Bereit zum Spiel','Gehe bequem in die Basketball-Grundstellung. Halte den ganzen Körper im Bild und bleibe fünf Sekunden stabil.','Vorne • ganzer Körper'],en:['Ready stance','Get into a comfortable basketball stance. Keep your entire body in frame and hold for five seconds.','Front • full body']},
 {id:'bounceR',icon:'🏀',goal:8,xp:15,unit:'reps',ball:true,angle:'front',de:['Dribbeln rechts','Prelle den Ball mit rechts kontrolliert neben dem Körper. Schau nach vorne.','Vorne • freier Blick auf Ball und Füße'],en:['Right-hand dribble','Bounce the ball with your right hand beside your body. Look forward.','Front • see ball and feet']},
 {id:'bounceL',icon:'🏀',goal:8,xp:15,unit:'reps',ball:true,angle:'front',de:['Dribbeln links','Jetzt mit links! Bleibe entspannt und kontrolliere den Ball.','Vorne • freier Blick auf Ball und Füße'],en:['Left-hand dribble','Now use your left hand! Stay relaxed and keep control.','Front • see ball and feet']},
 {id:'cross',icon:'↔️',goal:4,xp:20,unit:'reps',ball:true,angle:'front',de:['Tiefe Handwechsel','Übe langsam einen tiefen Handwechsel, auch zwischen den Beinen. Die Kamera zählt sichtbare Wechsel unterhalb der Hüfte; ob der Ball wirklich zwischen den Beinen war, kann sie nicht sicher erkennen.','Schräg von vorne • Ball sichtbar'],en:['Low hand switches','Slowly practise a low crossover, including between the legs. The camera counts visible switches below the hips; it cannot reliably prove the ball went between your legs.','Diagonal front • keep ball visible']},
 {id:'shot',icon:'🎯',goal:4,xp:20,unit:'reps',ball:false,angle:'side',de:['Wurfbewegung','Übe einen ruhigen Wurf aus kurzer Entfernung oder ohne Ball. Beuge die Knie leicht, strecke dich und führe den Wurfarm nach oben.','Seitlich • Wurfarm sichtbar'],en:['Shooting motion','Practise an easy close-range shot or a no-ball motion. Bend your knees comfortably, extend and bring your shooting arm up.','Side • shooting arm visible']},
 {id:'layup',icon:'⚡',goal:3,xp:20,unit:'reps',ball:false,angle:'side',de:['Korbleger-Rhythmus','Übe langsam zwei Schritte und führe dann Knie und Wurfarm nach oben. Die Kamera erkennt nur den Bewegungsrhythmus, nicht den regelgerechten Korbleger oder Korberfolg.','Seitlich • beide Füße und Arm sichtbar'],en:['Layup rhythm','Practise two slow steps, then bring the knee and shooting arm up. The camera measures rhythm, not legal footwork or whether the ball scores.','Side • both feet and arm visible']}
];
export const DAY_BONUS=25;
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const point=(p,i)=>p?.[i];
const valid=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.6&&(p.presence??1)>=.55&&p.x>.015&&p.x<.985&&p.y>.015&&p.y<.985;
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b,c)=>{const u=[a.x-b.x,a.y-b.y],v=[c.x-b.x,c.y-b.y],d=Math.hypot(...u)*Math.hypot(...v);return d>1e-8?Math.acos(clamp((u[0]*v[0]+u[1]*v[1])/d,-1,1))*180/Math.PI:NaN};
export function features(raw,aspect=1){
 const p=raw?.map(x=>({...x,x:x.x*aspect})); // aspect-correct distances and angles
 if(!raw||![11,12,23,24,25,26,27,28].every(i=>valid(raw[i])))return null;
 const hips=mid(p[23],p[24]),should=mid(p[11],p[12]),torso=dist(hips,should),feet=mid(p[27],p[28]);
 if(torso<.065||feet.y-hips.y<.1)return null;
 const kneeL=angle(p[23],p[25],p[27]),kneeR=angle(p[24],p[26],p[28]);
 return {p,raw,hips,should,feet,torso,kneeL,kneeR,head:valid(raw[0])?p[0]:null,
  wrists:[15,16].map(i=>valid(raw[i])?p[i]:null),elbows:[13,14].map(i=>valid(raw[i])?p[i]:null),
  ankle:[p[27],p[28]],knee:[p[25],p[26]],aspect};
}
export function fresh(){return {count:0,held:0,last:0,stage:'start',since:0,low:0,steps:0,lastFoot:-1,lifted:-1,lastRep:0,previousSide:0,previousBall:null,ready:false};}
export function update(s,id,f,ball,now,hand='right'){
 const dt=s.last?Math.min(180,Math.max(0,now-s.last)):0;s.last=now;
 const fail=(reason)=>{if(s.since&&now-s.since>1000){s.stage='start';s.ready=false;s.steps=0;s.lifted=-1;s.lastFoot=-1;s.previousSide=0;s.previousBall=null}return {count:s.count,reason}};
 if(!f)return fail('frame');
 const {hips,should,torso,feet,ankle,knee,kneeL,kneeR,wrists,elbows,p,aspect}=f;
 const handIdx=hand==='left'?0:1,idx=id==='bounceL'?0:id==='bounceR'?1:handIdx;
 const rep=()=>{if(now-s.lastRep>550){s.count++;s.lastRep=now}};
 if(id==='stance'){
  const width=Math.abs(ankle[0].x-ankle[1].x),spine=Math.abs(should.x-hips.x);
  const ok=width>torso*.42&&width<torso*1.95&&kneeL>103&&kneeL<174&&kneeR>103&&kneeR<174&&spine<torso*.55&&Math.abs(feet.x-hips.x)<torso*.6;
  if(ok)s.held+=dt;
  s.count=Math.floor(s.held/1000);return {count:s.count,reason:ok?'good':'stance'};
 }
 if(id.startsWith('bounce')||id==='cross'){
  if(!ball||!Number.isFinite(ball.x)||!Number.isFinite(ball.y))return fail('ball');
  const b={x:ball.x*aspect,y:ball.y},near=(w)=>w&&dist(w,b)<torso*.62;
  if(id.startsWith('bounce')){
   if(!wrists[idx])return fail('frame');
   const upper=b.y<hips.y+torso*.40&&near(wrists[idx]);
   const lower=b.y>Math.max(knee[0].y,knee[1].y)-torso*.12&&b.y<feet.y+torso*.45;
   if(s.stage==='start'&&upper){s.stage='down';s.since=now}
   if(s.stage==='down'&&lower&&now-s.since>100){s.stage='up';s.since=now}
   if(s.stage==='up'&&upper&&now-s.since>100){rep();s.stage='down';s.since=now;return {count:s.count,reason:'good'}}
   if(s.since&&now-s.since>1800){s.stage='start'}
   return {count:s.count,reason:'bounce'};
  }
  // Low crossover candidate. No claim about occluded depth or actual through-leg trajectory.
  if(!wrists[0]||!wrists[1])return fail('frame');
  const side=b.x<hips.x-torso*.18?-1:b.x>hips.x+torso*.18?1:0;
  const wside=side===0?null:[...wrists].sort((a,c)=>side===-1?a.x-c.x:c.x-a.x)[0];
  const low=b.y>hips.y+torso*.08;
  if(s.since&&now-s.since>2200){s.previousSide=0;s.ready=false}
  if(side!==0&&near(wside)&&!s.previousSide){s.previousSide=side;s.since=now}
  if(s.previousSide&&low&&Math.abs(b.x-hips.x)<torso*.42){s.ready=true}
  if(s.ready&&side===-s.previousSide&&near(wside)&&now-s.since>=160){rep();s.previousSide=side;s.since=now;s.ready=false;return {count:s.count,reason:'good'}}
  return {count:s.count,reason:'cross'};
 }
 const arm=wrists[handIdx],elbow=elbows[handIdx],shoulder=p[11+handIdx];
 if(!arm||!elbow)return fail('frame');
 const extension=angle(shoulder,elbow,arm),raised=arm.y<shoulder.y-torso*.2&&extension>140;
 if(id==='shot'){
  const load=(Math.min(kneeL,kneeR)<161)&&arm.y>shoulder.y-torso*.28&&extension<155;
  if((s.stage==='start'||s.stage==='load')&&load){if(s.stage!=='load')s.since=now;s.stage='load'}
  if(s.stage==='load'&&raised&&now-s.since>140&&now-s.since<3200){rep();s.stage='finish';s.since=now;return {count:s.count,reason:'good'}}
  if(s.stage==='finish'&&arm.y>shoulder.y){s.stage='start'}
  if(s.stage==='load'&&now-s.since>3200)s.stage='start';
  return {count:s.count,reason:'shot'};
 }
 if(id==='layup'){
  // Observable alternating foot lifts (coarse rhythm, not travel or step legality).
  const dy=ankle[0].y-ankle[1].y,lift=dy< -torso*.24?0:dy>torso*.24?1:-1;
  if(s.since&&now-s.since>4000){s.steps=0;s.lastFoot=-1;s.lifted=-1;s.stage='start'}
  if(s.stage==='finish'){if(!raised&&lift===-1){s.stage='start';s.steps=0;s.lastFoot=-1;s.lifted=-1}return {count:s.count,reason:'layup'}}
  if(lift>=0&&s.lifted===-1){s.lifted=lift;if(s.steps===0)s.since=now}
  if(lift===-1&&s.lifted!==-1){if(s.lifted!==s.lastFoot){s.steps++;s.lastFoot=s.lifted;s.since=now}s.lifted=-1}
  if(s.steps>=2&&raised&&knee[handIdx].y<hips.y+torso*.65&&lift===handIdx){rep();s.stage='finish';s.since=now;return {count:s.count,reason:'good'}}
  return {count:s.count,reason:'layup'};
 }
 return {count:s.count,reason:'frame'};
}
export function dailyDay(date=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)}
export function dayState(data,day=dailyDay()){const raw=data?.[day]||{};return Object.fromEntries(LESSONS.map(l=>[l.id,clamp(Math.floor(Number(raw[l.id])||0),0,l.goal)]))}
export function dayXP(data,day=dailyDay()){const x=dayState(data,day);const count=LESSONS.filter(l=>x[l.id]>=l.goal).length;return LESSONS.reduce((a,l)=>a+(x[l.id]>=l.goal?l.xp:0),0)+(count===LESSONS.length?DAY_BONUS:0)}
export function record(data,id,count,day=dailyDay()){const lesson=LESSONS.find(l=>l.id===id);if(!lesson)return data;const x=dayState(data,day);x[id]=Math.max(x[id],clamp(Math.floor(count),0,lesson.goal));return {...data,[day]:x}}
