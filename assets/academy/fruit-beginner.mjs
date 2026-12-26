import {createNinjaAvatar,previewHeadSlots} from './ninja-avatar.mjs?v=177';
import {createCourseEnergy,createDribbleCycle,COURSE_CHARGE_COUNT,COURSE_FIRE_SECONDS} from './fruit-course-energy.mjs?v=162';
import {fireTouches} from './fruit-free-score.mjs?v=158';
import {createPlayerLock,createFruitPose,createInitialRecognition,recognitionCandidate,COUNTDOWN_GRACE_MS} from './fruit-player-lock.mjs?v=169';
import {createFruitSound as createSound} from './fruit-sound.mjs?v=158';
/* V147 Fruit Ninja courses. All camera processing is on-device. */
import {createCameraView} from './camera-view.mjs?v=139';
import {createCameraPreview} from './camera-preview.mjs?v=139';
import {createTrainingScreen,visionRuntime,syncCameraControls} from './training-screen.mjs?v=147';
import {distanceToSegment,fruitPosition,appendComet,COMET_MS,grade} from './fruit-motion.mjs?v=144';
import {palmPoint} from './fruit-palm.mjs?v=146';
import {createFruitReady,READY_HOLD_MS,recognitionRegions,insideRecognition} from './fruit-ready.mjs?v=177';
import {createTutorialGuide} from './fruit-tutorial-guide.mjs?v=165';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const BEGINNER_SECONDS=30;
export const BEGINNER_TOTAL=12;
export const BEGINNER_WIDTH=.85;
export const BEGINNER_FRUITS=Object.freeze(Array.from({length:BEGINNER_TOTAL},(_,i)=>Object.freeze({id:i,t:.8+i*2.08,fall:5.7,lane:[.49,.28,.68,.36,.78,.20,.57,.72,.32,.61,.24,.49][i],kind:i%5,rot:(i%2?1:-1)*.14})));
export const FRUIT_COURSES=Object.freeze({
 beginner:Object.freeze({level:'beginner',title:'Beginner',number:1,seconds:30,width:.85,waveSeconds:30,waves:1,total:12,fruits:BEGINNER_FRUITS}),
 advanced:Object.freeze({level:'advanced',title:'Advanced',number:2,seconds:45,width:.70,waveSeconds:15,waves:3,total:18,fruits:makeWaveFruits(3,15,6,1.6,5.4)}),
 pro:Object.freeze({level:'pro',title:'Pro',number:3,seconds:60,width:.60,waveSeconds:10,waves:6,total:24,fruits:makeWaveFruits(6,10,4,1.3,4.6)})
});
function makeWaveFruits(waves,waveSeconds,totalPerWave,spacing,fall){
 return Object.freeze(Array.from({length:waves*totalPerWave},(_,id)=>{const wave=Math.floor(id/totalPerWave),slot=id%totalPerWave;return Object.freeze({id,t:wave*waveSeconds+.65+slot*spacing,fall,lane:[.49,.28,.68,.36,.78,.20,.57,.72,.32,.61,.24,.49][id%12],kind:id%5,rot:(id%2?1:-1)*.14,wave})}))
}
export function courseDribbleHand(initial,course,elapsed){const wave=Math.min(course.waves-1,Math.floor(Math.max(0,elapsed)/course.waveSeconds));return wave%2?beginnerFreeHand(initial):initial;}
export function courseTutorialKey(user,stage){return 'hoopslot:fruit-tutorial:v152:'+encodeURIComponent(String(user??'demo'))+':'+stage;}
export const beginnerFreeHand=hand=>hand==='left'?'right':'left';
export const beginnerSide=(hand,mirror)=>((beginnerFreeHand(hand)==='left')===mirror?'left':'right');
const pointOK=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.48&&(p.presence??1)>=.48&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
export function beginnerPose(raw,W,H,mirror=false){if(!Array.isArray(raw))return null;
 const pt=i=>pointOK(raw[i])?{x:(mirror?1-raw[i].x:raw[i].x)*W,y:raw[i].y*H}:null;
 const shoulders=[pt(11),pt(12)],elbows=[pt(13),pt(14)],wrists=[pt(15),pt(16)],palms=[palmPoint(raw,'left',W,H,mirror)||pt(15),palmPoint(raw,'right',W,H,mirror)||pt(16)],hips=[pt(23),pt(24)];
 if(shoulders.some(p=>!p))return null;
 const center={x:(shoulders[0].x+shoulders[1].x)/2,y:(shoulders[0].y+shoulders[1].y)/2};
 return {shoulders,elbows,wrists,palms,hips,center,W,H};
}
export function beginnerCalibration(p,mirror=false,width=BEGINNER_WIDTH){if(!p||p.wrists.some(x=>!x))return false;
 const {W,H,wrists,shoulders,elbows,center}=p,edge=(1-width)*W/2,expected=mirror?1:-1;
 if(center.x<W*.32||center.x>W*.68||center.y<H*.12||center.y>H*.66)return false;
 const span=dist(shoulders[0],shoulders[1]);
 if(span<H*.06||dist(wrists[0],wrists[1])<Math.max(span*2.35,W*.15))return false;
 for(let i=0;i<2;i++){
  const w=wrists[i],s=shoulders[i],e=elbows[i],sign=i===0?-expected:expected;
  if(w.x<edge||w.x>W-edge||w.y<H*.06||w.y>H*.88||(w.x-s.x)*sign<span*.42||Math.abs(w.y-s.y)>H*.12||(e&&dist(s,w)<(dist(s,e)+dist(e,w))*.78))return false;
 }
 return true;
}
export function beginnerZone(W,H,side){const r=Math.min(clamp(H*.09,24,46),W*.12),margin=r+8,edge=W/2;
 return {r,minX:side==='left'?margin:edge+margin,maxX:side==='left'?edge-margin:W-margin,top:-r-4,bottom:H+r*1.25+5};
}
export function beginnerSwipe(previous,current,dt,hand){
 if(!previous||!current||dt<28||dt>350)return null;
 const i=beginnerFreeHand(hand)==='left'?0:1,a=previous.palms?.[i]||previous.wrists[i],b=current.palms?.[i]||current.wrists[i];
 if(!a||!b)return null;
 const body={x:current.center.x-previous.center.x,y:current.center.y-previous.center.y};
 const dx=b.x-a.x-body.x,dy=b.y-a.y-body.y,H=current.H,m=Math.hypot(dx,dy);
 if(Math.hypot(body.x,body.y)>H*.22||m<H*.028||Math.abs(dx)<H*.023||Math.abs(dx)<Math.abs(dy)*.38||m>H*.69||m/(dt/1000)<H*.18)return null;
 return {a,b};
}
export function beginnerAward(combo){const next=combo+1;return 100+(next%5===0?100:0)}
const PALETTE=[['#ff6e62','#bd263f','#ffb9a2','apple'],['#ffbd55','#ef7b30','#ffe8a3','orange'],['#c4f069','#69ae3b','#efffba','pear'],['#9bdd66','#389d75','#e7ffc1','melon'],['#e78cec','#923ebf','#ffd4f7','plum']];
function fruitShape(ctx,x,y,r,kind,rotation=0){const [light,dark,shine,type]=PALETTE[kind%PALETTE.length];ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.shadowColor='#0008';ctx.shadowBlur=9;ctx.shadowOffsetY=4;const g=ctx.createRadialGradient(-r*.34,-r*.43,r*.06,0,0,r*1.15);g.addColorStop(0,light);g.addColorStop(.63,light);g.addColorStop(1,dark);ctx.fillStyle=g;ctx.beginPath();if(type==='pear'){ctx.moveTo(0,-r*.96);ctx.bezierCurveTo(r*.52,-r*.94,r*.40,-r*.50,r*.94,-r*.04);ctx.bezierCurveTo(r*1.2,r*.60,r*.62,r,r*.02,r);ctx.bezierCurveTo(-r*.68,r,-r*1.15,r*.58,-r*.94,-r*.04);ctx.bezierCurveTo(-r*.40,-r*.50,-r*.52,-r*.94,0,-r*.96)}else if(type==='apple'){ctx.moveTo(0,-r*.62);ctx.bezierCurveTo(r*.58,-r*1.26,r*1.17,-r*.45,r*.92,r*.29);ctx.bezierCurveTo(r*.66,r*1.08,r*.2,r*1.00,0,r*.85);ctx.bezierCurveTo(-r*.2,r*1.00,-r*.66,r*1.08,-r*.92,r*.29);ctx.bezierCurveTo(-r*1.17,-r*.45,-r*.58,-r*1.26,0,-r*.62)}else ctx.ellipse(0,0,r,r*.94,0,0,Math.PI*2);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
 if(type==='melon'){ctx.save();ctx.clip();ctx.strokeStyle='#306d4c';ctx.lineWidth=r*.16;ctx.globalAlpha=.72;for(const dx of [-.54,0,.54]){ctx.beginPath();ctx.moveTo(r*dx,-r);ctx.bezierCurveTo(r*(dx-.28),-r*.4,r*(dx+.25),r*.45,r*dx,r);ctx.stroke()}ctx.restore()}
 ctx.fillStyle=shine;ctx.globalAlpha=.55;ctx.beginPath();ctx.ellipse(-r*.36,-r*.37,r*.22,r*.11,-.65,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 if(type!=='melon'){ctx.strokeStyle='#775742';ctx.lineWidth=Math.max(2,r*.11);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,-r*.65);ctx.lineTo(r*.11,-r*1.10);ctx.stroke();ctx.fillStyle='#a5e76a';ctx.beginPath();ctx.moveTo(r*.08,-r*.83);ctx.quadraticCurveTo(r*.67,-r*1.43,r*.70,-r*.85);ctx.quadraticCurveTo(r*.34,-r*.66,r*.08,-r*.83);ctx.fill()}
 ctx.restore()}
function halfShape(ctx,p){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=clamp(p.life/.46,0,1);const [light,dark,shine]=PALETTE[p.kind%PALETTE.length];ctx.fillStyle=dark;ctx.beginPath();ctx.arc(0,0,p.r,Math.PI/2,Math.PI*1.5,p.side>0);ctx.closePath();ctx.fill();ctx.fillStyle=shine;ctx.beginPath();ctx.arc(0,0,p.r*.83,Math.PI/2,Math.PI*1.5,p.side>0);ctx.closePath();ctx.fill();ctx.strokeStyle=light;ctx.lineWidth=2;ctx.stroke();ctx.restore()}
function courseFlame(ctx,x,y,r,t,combo){
 ctx.save();ctx.translate(x,y);const time=t*.008;
 const flicker=(phase,amp=.13)=>Math.sin(time+phase)*amp+Math.sin(time*1.72+phase*2)*amp*.38;
 const glow=ctx.createRadialGradient(0,-r*.30,r*.13,0,-r*.30,r*1.43);
 glow.addColorStop(0,'#ffd57b83');glow.addColorStop(.58,'#ff852b40');glow.addColorStop(1,'#ff4a1700');
 ctx.fillStyle=glow;ctx.beginPath();ctx.ellipse(0,-r*.29,r*1.25,r*1.53,0,0,Math.PI*2);ctx.fill();
 ctx.shadowColor='#ff6c20';ctx.shadowBlur=12;
 // All tongues share a low base and cusp upwards. Wiggle their bends, not their angle.
 const layers=[
  {w:1.04,h:1.64,base:.78,dx:0,c:['#ff5721','#ff8622','#d92b10']},
  {w:.73,h:1.29,base:.67,dx:-.12,c:['#ffa02e','#ffbd32','#ff6520']},
  {w:.43,h:.91,base:.54,dx:.10,c:['#fff3a7','#ffd951','#ffac28']}
 ];
 for(let k=0;k<layers.length;k++){const a=layers[k],w=r*a.w,h=r*a.h,b=r*a.base,dx=r*a.dx,f=flicker(k*2.7),g=flicker(k*3.1+1.3,.19);
  ctx.beginPath();ctx.moveTo(dx,-h*(1+f));
  ctx.bezierCurveTo(dx+w*.12,-h*.72,dx+w*.65,-h*.55,dx+w*.36,-h*.36);
  ctx.bezierCurveTo(dx+w*.64,-h*.43,dx+w*.72,-h*(.75+g),dx+w*.70,-h*.57);
  ctx.bezierCurveTo(dx+w*1.04,-h*.17,dx+w*1.10,b*.55,dx+w*.48,b*.87);
  ctx.bezierCurveTo(dx+w*.05,b*1.17,dx-w*.62,b*1.12,dx-w*.88,b*.52);
  ctx.bezierCurveTo(dx-w*1.16,-h*.05,dx-w*.78,-h*.49,dx-w*.57,-h*(.71-g));
  ctx.bezierCurveTo(dx-w*.70,-h*.28,dx-w*.25,-h*.34,dx-w*.30,-h*.66);
  ctx.bezierCurveTo(dx-w*.38,-h*.88,dx-w*.04,-h*.93,dx,-h*(1+f));ctx.closePath();
  const grad=ctx.createLinearGradient(0,-h,0,b);grad.addColorStop(0,a.c[0]);grad.addColorStop(.55,a.c[1]);grad.addColorStop(1,a.c[2]);ctx.fillStyle=grad;ctx.fill();
 }
 ctx.shadowBlur=0;
 // Embers travel straight upwards and fade; never orbit the hand.
 for(let i=0;i<(combo>=5?7:5);i++){const p=((t*.0011+i*.217)%1+1)%1,dx=r*(Math.sin(i*2.4)*.64+Math.sin(time*.42+i)*.15*p);ctx.globalAlpha=(1-p)*.86;ctx.fillStyle=i%2?'#ffba47':'#fff0a5';ctx.beginPath();ctx.arc(dx,r*(.3-p*2.12),Math.max(1,r*.057*(1-p*.45)),0,Math.PI*2);ctx.fill()}
 ctx.restore()
}

const courseFlameRadius=h=>clamp(h*.034,10,20)*2.24*1.5;
const COURSE_READY_MS=2000;
const STYLE=`
@keyframes fruit152-count-enter{0%{opacity:.45;transform:scale(.75)}24%{opacity:1;transform:scale(1.09)}48%,100%{opacity:1;transform:scale(1)}}
.fb-course .fb-count{animation:fruit152-count-enter .7s ease-out both}
@media(prefers-reduced-motion:reduce){.fb-course .fb-count{animation:none}}

.fb-course .ac-stage{background:#101a24}
.fb-course #fbField{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;background:transparent}
.fb-course .fb-tutorial{position:absolute;inset:0;z-index:10;display:flex;flex-direction:column;justify-content:center;align-items:center;background:radial-gradient(ellipse at 50% 50%,#263d46,#091722);color:white;overflow:hidden}
.fb-course .fb-tutorial[hidden],.fb-course .fb-result[hidden],.fb-course .fb-center[hidden],.fb-course .fb-message[hidden]{display:none!important}
.fb-course .fb-tutorial video{position:absolute!important;inset:0;width:100%;height:100%;object-fit:contain!important;pointer-events:none}
.fb-course .fb-tutorial #fbTutorialGuide{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none}
.fb-course .fb-tut-head{position:absolute;top:calc(12px + env(safe-area-inset-top));left:calc(12px + env(safe-area-inset-left));padding:8px 13px;background:#0a1724db;border:1px solid #fff3;border-radius:12px;font-weight:900;font-size:clamp(16px,4vw,25px)}
.fb-course .fb-tut-copy{position:absolute;left:8%;right:8%;bottom:calc(60px + env(safe-area-inset-bottom));text-align:center;background:#101b27dd;padding:10px 12px;border-radius:12px;font-weight:800;font-size:clamp(14px,3vw,23px)}
.fb-course .fb-tut-actions{position:absolute;right:calc(14px + env(safe-area-inset-right));bottom:calc(12px + env(safe-area-inset-bottom));display:flex;gap:8px}
.fb-course .fb-tut-pref{position:absolute;left:calc(14px + env(safe-area-inset-left));bottom:calc(12px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:7px;max-width:60%;padding:8px 10px;background:#10232add;border-radius:10px;color:#f5fff0;font-size:clamp(12px,2.7vw,15px);font-weight:750}.fb-course .fb-tut-pref input{width:20px;height:20px;accent-color:#c5f888;flex:none}
.fb-course .fb-tut-actions button{background:#def7b3;color:#193018;border:0;border-radius:12px;padding:12px 20px;font-weight:900}
.fb-course #fbPlay{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border:1px solid #fff9;background:#152838dd;color:#e5ffbd;border-radius:20px;padding:13px;font-size:clamp(16px,4vw,25px);font-weight:900}.fb-course #fbPlay[hidden]{display:none!important}
.fb-course #fbTutBack{position:absolute;top:calc(12px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));background:#0b1524dd;color:#fff;border:1px solid #fff3;border-radius:12px;padding:8px 15px;font-size:22px;line-height:1}
.fb-course .fb-score{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;border:1px solid #ffffff30;border-radius:14px;background:#122231d9;padding:7px;text-align:center}
.fb-course .fb-score b{display:block;color:#e4ffb4;font-size:clamp(18px,4vw,25px);font-variant-numeric:tabular-nums}.fb-course .fb-score small{font-size:11px;color:#d4e4ed}
.fb-course .fb-center{position:absolute;inset:0;z-index:5;pointer-events:none;display:grid;place-items:center}
.fb-course .fb-count{font-size:clamp(62px,22vw,140px);font-weight:950;color:#efffca;text-shadow:0 6px 24px #000b}
.fb-course .fb-check{--check-size:min(27vw,24vh,140px);width:var(--check-size);height:var(--check-size);min-width:var(--check-size);min-height:var(--check-size);max-width:var(--check-size);max-height:var(--check-size);box-sizing:border-box;aspect-ratio:1;flex:none;justify-self:center;align-self:center;border:8px solid #dbffa2;background:#318f3bce;box-shadow:0 0 35px #b8ff6a90;border-radius:50%;display:grid;place-items:center;font-size:clamp(40px,11vw,90px);font-weight:950;color:white}
.fb-course .fb-message{position:absolute;top:12%;left:50%;transform:translateX(-50%);z-index:4;border-radius:13px;border:1px solid #c7f7a280;background:#0c1a28e8;color:#e8ffca;font-size:clamp(15px,3.8vw,25px);font-weight:900;text-align:center;padding:8px 14px;max-width:85%;pointer-events:none}
.fb-course .ac-prompt-stack{display:none!important}
.fb-course .fb-result{position:absolute;inset:0;z-index:9;background:radial-gradient(ellipse at center,#203d49,#0b1522 80%);display:grid;place-items:center;padding:12px;overflow:auto;color:white}
.fb-course .fb-card{width:min(90%,420px);text-align:center;border:1px solid #d5f7bc55;background:#0b1c2a;border-radius:18px;padding:16px;box-shadow:0 10px 35px #0006}
.fb-course .fb-card h3{margin:0 0 6px;color:#edffca}.fb-course .fb-card .fb-rank{font-size:clamp(42px,11vw,78px);font-weight:950;color:#dfff9f;line-height:1}
.fb-course .fb-totals{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:9px 0}.fb-course .fb-totals>div{border:1px solid #fff3;background:#fff1;border-radius:9px;padding:7px}.fb-course .fb-totals b{display:block;font-size:19px;color:#e3ffb2}.fb-course .fb-totals small{font-size:11px}
.fb-course .fb-card p{margin:5px 0;color:#d9ffbd;font-weight:800;font-size:13px}.fb-course .fb-buttons{display:flex;gap:8px;margin-top:8px}.fb-course .fb-buttons button{flex:1;background:#ffffff16;border:1px solid #fff4;color:white;font-weight:900;border-radius:10px;padding:10px}.fb-course .fb-buttons button:last-child{background:#c9f39c;color:#173019}
.fb-course[data-fb-phase=tutorial] :is(.ac-capture-top,.ac-capture-bottom),.fb-course[data-fb-phase=demo] :is(.ac-capture-top,.ac-capture-bottom),.fb-course[data-fb-phase=result] :is(.ac-capture-top,.ac-capture-bottom){display:none!important}
.fb-course[data-fb-phase=playing]:not(.fb-controls) :is(.ac-capture-top,.ac-capture-bottom){visibility:hidden;pointer-events:none!important}
.fb-course[data-fb-phase=playing]:not(.fb-controls) :is(.ac-capture-top,.ac-capture-bottom)>*{pointer-events:none!important}
.fb-course .fb-live{position:absolute;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);background:#10232add;border:1px solid #dfefba70;border-radius:18px;padding:5px 12px;color:#ecffca;font-size:14px;font-weight:850;font-variant-numeric:tabular-nums;z-index:3;pointer-events:none;white-space:nowrap}
.fb-course .fb-live[hidden]{display:none!important}

.fb-course[data-fb-phase=calibrating] .fruit-ready[data-region=true]{top:50%;bottom:auto;transform:translate(-50%,-50%);width:min(68%,390px);min-width:min(220px,70%);z-index:6;padding:12px;border:1px solid #d5f8aaaa;border-radius:14px;background:#10232aec;box-shadow:0 6px 24px #0007}
.fb-course[data-fb-phase=calibrating] .fruit-ready-progress{height:15px;margin:6px 2px}
.fb-course[data-fb-phase=calibrating] .fruit-ready-copy{border:0;box-shadow:none;background:none;padding:3px;font-size:clamp(12px,2.4vw,16px);color:#eaffd8;white-space:pre-line}
.fb-course .fb-energy{position:absolute;z-index:4;bottom:calc(10px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(53%,380px);min-width:min(190px,85%);box-sizing:border-box;padding:8px 11px;background:#0d202ce8;border:1px solid #6bd8ff8a;border-radius:13px;color:#a8e8ff;pointer-events:none;box-shadow:0 3px 14px #0006}
.fb-course .fb-energy[hidden]{display:none!important}.fb-course .fb-energy-row{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:clamp(10px,2.1vw,14px);font-weight:850;font-variant-numeric:tabular-nums;white-space:nowrap}
.fb-course .fb-energy-track{height:10px;border-radius:7px;overflow:hidden;background:#314653;margin-top:5px}.fb-course .fb-energy-fill{height:100%;width:0%;border-radius:7px;background:linear-gradient(90deg,#168ee9,#79e4ff);transition:width 80ms linear}
.fb-course .fb-energy[data-fire=true]{color:#ffdc94;border-color:#ffaa48;background:#392215ec;box-shadow:0 0 15px #ff8a4155}.fb-course .fb-energy[data-fire=true] .fb-energy-fill{background:linear-gradient(90deg,#ff4b18,#ffd365)}
@media(prefers-reduced-motion:reduce){.fb-course .fb-energy-fill{transition:none}}

@media (orientation:landscape) and (max-height:500px){.fb-course .fb-card{padding:9px}.fb-course .fb-card h3{font-size:18px}.fb-course .fb-card .fb-rank{font-size:38px}.fb-course .fb-totals>div{padding:4px}.fb-course .fb-totals{margin:5px 0}.fb-course .fb-buttons button{padding:7px}.fb-course .fb-tut-copy{font-size:14px;bottom:60px;left:12px;right:12px;text-align:center}}
`;
function addStyle(){if(document.getElementById('fb-course-style'))return;const el=document.createElement('style');el.id='fb-course-style';el.textContent=STYLE;document.head.append(el)}
export function mountFruitBeginner({language='de',back=()=>{},authorized=async()=>true,user='demo',character='Foxy',hand='right',level='beginner',tutorialOnly=false,onResult=()=>null,onNext=()=>{}}={}){
 hand=hand==='left'?'left':'right';const course=FRUIT_COURSES[level]||FRUIT_COURSES.beginner;level=course.level;addStyle();const tr=(de,en)=>language==='en'?en:de,handLabel=h=>h==='left'?tr('linken','left'):tr('rechten','right'),freeLabel=handLabel(beginnerFreeHand(hand)),dribbleLabel=handLabel(hand);
 const shell=createTrainingScreen({tr,title:'Fruit Ninja · '+course.title,back:exit,badge:`<div class="ac-xp">${course.number} / 3</div>`,
  metrics:`<div class="fb-score"><div><b id="fbTime">${course.seconds===60?'01:00':'00:'+course.seconds}</b><small>${tr('Zeit','Time')}</small></div><div><b id="fbScore">0</b><small>${tr('Punkte','Points')}</small></div><div><b id="fbHits">0/${course.total}</b><small>${tr('Treffer','Hits')}</small></div></div>`,
  help:`<p>${tr('Handy quer und sicher aufstellen. Mittig im Erkennungsbereich stehen, Oberkörper vollständig sichtbar, beide Hände sichtbar halten. Mit einer Hand dribbeln, mit der anderen Früchte schneiden.','Place the phone sideways on a stable stand. Stand in the centre of the recognition area, upper body fully visible, and keep both hands visible. Dribble with one hand and slice fruit with the other.')}</p>`,
  extraStage:`<canvas id="fbField" aria-hidden="true"></canvas><div id="fbLive" class="fb-live" hidden></div><div id="fbEnergy" class="fb-energy" hidden data-fire="false"><div class="fb-energy-row"><span id="fbEnergyLabel"></span><span id="fbEnergyValue">0%</span></div><div class="fb-energy-track" role="progressbar" aria-label="Dribbel-Energie" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="fb-energy-fill"></div></div></div><div id="fbMessage" class="fb-message" hidden></div><div id="fbCenter" class="fb-center" hidden></div><div class="fb-tutorial" id="fbTutorial"><video id="fbTutorialVideo" loop muted autoplay playsinline preload="auto" aria-hidden="true"></video><canvas id="fbTutorialGuide" width="960" height="540" aria-hidden="true"></canvas><div class="fb-tut-head">Fruit Ninja · ${course.title}</div><button type="button" id="fbPlay" hidden>${tr('▶ Abspielen','▶ Play')}</button><button id="fbTutBack" aria-label="${tr('Zurück','Back')}">‹</button><div class="fb-tut-copy" id="fbTutCopy"></div><label class="fb-tut-pref"><input type="checkbox" id="fbNever"><span>${tr('Nicht mehr anzeigen','Don’t show again')}</span></label><div class="fb-tut-actions"><button type="button" id="fbSkip">Skip ›</button></div></div><div class="fb-result" id="fbResult" hidden></div>`,
  feedback:tr('Beide Hände sichtbar halten.','Keep both hands visible.'),extraActions:'<button type="button" class="ac-sound-toggle" id="fbSound"></button>'});
 const screen=shell.screen;screen.classList.add('fb-course');const q=s=>screen.querySelector(s),stage=q('.ac-stage'),video=q('.ac-stage>video'),canvas=q('#fbField'),ctx=canvas.getContext('2d'),audio=createSound(),camera=createCameraView({video,canvas:q('.ac-stage>canvas'),stage});
 const avatar=createNinjaAvatar({stage,video,cameraCanvas:q('.ac-stage>canvas'),character,language});
 const tutorial=q('#fbTutorialVideo'),layer=q('#fbTutorial'),center=q('#fbCenter'),feedback=q('#acFeedback'),ready=createFruitReady(stage,feedback),guide=createTutorialGuide(q('#fbTutorialGuide'),tutorial,language);
 let closed=false,phase='tutorial',model=null,modelLoad=null,raf=0,epoch=0,preview=null,elapsed=0,idx=0,hits=0,score=0,combo=0,fruits=[],pieces=[],sparks=[],W=0,H=0,dpr=1,zone=null,prev=null,pose=null,lastPoseTime=0,lastVideo=-1,lastRevision=-1,lastFrame=0,lastValid=-Infinity,calStart=0,calPrev=null,confirmedAt=0,countdownAt=0,countdownDigit=0,comets=[[],[]],hideTimer=0,autostart=false,portraitAsked=false,recorded=false, bannerUntil=0,feedbackText='',activeHand=hand,activeWave=0;
 const playerLock=createPlayerLock(),initial=createInitialRecognition(COURSE_READY_MS),energy=createCourseEnergy(),dribble=createDribbleCycle();let playerLost=false,lastLockedAt=-Infinity,calFullAt=null,energyStamp="";
 const instructions=()=>tr('Dribble mit der ','Dribble with your ')+handLabel(activeHand)+tr(' Hand. Schneide mit der ',' hand. Slice with your ')+handLabel(beginnerFreeHand(activeHand))+tr(' Hand.',' hand.');
 const pref=stage=>{if(tutorialOnly)return false;try{return localStorage.getItem(courseTutorialKey(user,stage))==='1'}catch{return false}};
 const stagePref=()=>phase==='demo'?'calibration':'play';
 const tutorialInstructions=tr('Breit stehen, Knie beugen. Blaue Hand: dribbeln. Grüne Hand: schneiden. 12 Dribblings = 6 Sekunden Feuer.','Feet wide, knees bent. Blue hand: dribble. Green hand: slice. 12 dribbles = 6 seconds of fire.');
 const calibrationText=tr('Mittig im Rahmen stehen · Oberkörper sichtbar · beide Hände sichtbar halten.','Stand in the centre of the frame · upper body visible · keep both hands visible and hold still.');
 const regionLabel=tr('Erkennungsbereich','Recognition area');
 const showCalibration=(progress=0)=>{q('#fbMessage').hidden=true;const p=clamp(progress,0,1);ready.setRegion(true,p>=1,.90,regionLabel);ready.show((playerLost?tr('Spieler verloren · zurück in den Rahmen · automatische Erkennung','Player lost · return to the frame · automatic recognition'):p>0?tr('Beide Hände erkannt · halten','Both hands detected · hold'):calibrationText)+'\n'+(p*COURSE_READY_MS/1000).toFixed(1)+' / 2.0 s',p)};
 const isMirroredReady=s=>s==='preview'||s==='loading';
 const msg=v=>{feedbackText=v;if(feedback.textContent!==v)feedback.textContent=v;if(isMirroredReady(phase))ready.show(v)};
 const state=s=>{if(s==='calibrating'&&phase!==s){initial.clear();calFullAt=null;playerLock.clear();playerLost=false;lastLockedAt=-Infinity;zone=null}phase=s;avatar.setPhase(s);screen.dataset.fbPhase=s;q('#fbLive').hidden=s!=='playing';q('#fbEnergy').hidden=s!=='playing';if(s!=='playing')dribble.reset();if(s!=='playing')reveal(true,false);ready.setRegion(['calibrating','confirmed','countdown'].includes(s),s!=='calibrating',.90,regionLabel);ready.mirror(isMirroredReady(s));if(s==='calibrating')showCalibration(0);else if(!isMirroredReady(s))ready.hide();else if(feedback.textContent)ready.show(feedback.textContent)};
 const showMessage=(s,seconds=1.3)=>{q('#fbMessage').textContent=s;q('#fbMessage').hidden=false;bannerUntil=elapsed+seconds};
 function tryClip(){if(closed||!['tutorial','demo'].includes(phase))return;const retry=q('#fbPlay');try{const play=tutorial.play();play?.catch(()=>{if(!closed&&!layer.hidden)retry.hidden=false})}catch{retry.hidden=false}}
 function replayClip(name){q('#fbPlay').hidden=true;tutorial.src=new URL(name,import.meta.url).href;tutorial.muted=true;tutorial.loop=true;tutorial.playsInline=true;guide.start(phase==='demo'?'calibration':'play',phase!=='demo'&&hand==='left');tryClip()}
 function stopClip(){guide.stop();try{tutorial.pause();tutorial.removeAttribute('src');tutorial.load()}catch{}}
 function reveal(on,auto=true){clearTimeout(hideTimer);screen.classList.toggle('fb-controls',on);for(const el of [q('.ac-capture-top'),q('.ac-capture-bottom')])el.inert=phase==='playing'&&!on;if(on&&auto&&phase==='playing')hideTimer=setTimeout(()=>reveal(false),3500)}
 stage.addEventListener('click',()=>{if(phase==='playing')reveal(!screen.classList.contains('fb-controls'))});
 function soundLabel(){q('#fbSound').textContent=audio.enabled?tr('🔊 Ton an','🔊 Sound on'):tr('🔇 Ton aus','🔇 Sound off');q('#fbSound').setAttribute('aria-pressed',String(audio.enabled))}
 function energyHud(){const v=energy.snapshot(),p=Math.round(v.value*100),sec=Math.ceil(v.remaining),stamp=[v.active,p,sec].join(':');if(stamp===energyStamp)return;energyStamp=stamp;const el=q('#fbEnergy');el.dataset.fire=String(v.active);q('#fbEnergyLabel').textContent=v.active?tr('🔥 FEUER AKTIV','🔥 FIRE ACTIVE'):tr('⚡ DRIBBEL-ENERGIE','⚡ DRIBBLE ENERGY');q('#fbEnergyValue').textContent=v.active?sec+' s':p+'%';el.querySelector('.fb-energy-fill').style.width=(v.value*100)+'%';el.querySelector('.fb-energy-track').setAttribute('aria-valuenow',String(p))}
 function hud(){energyHud();const sec=Math.max(0,Math.ceil(course.seconds-elapsed));q('#fbTime').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');q('#fbScore').textContent=String(score);q('#fbHits').textContent=hits+'/'+course.total;q('#fbLive').textContent=q('#fbTime').textContent+' · '+score+' P · '+hits+'/'+course.total+' · '+tr('Schnitt: ','Slice: ')+(beginnerFreeHand(activeHand)==='left'?tr('Links','Left'):tr('Rechts','Right'));}
 function clearMotion(keepAvatar=false){if(!keepAvatar)avatar.clear();initial.clear();calFullAt=null;dribble.reset();lastLockedAt=-Infinity;playerLock.clear();playerLost=false;ready.clearHands();prev=null;pose=null;calStart=0;calPrev=null;lastPoseTime=0;lastVideo=-1;lastRevision=-1;lastValid=-Infinity;comets=[[],[]];zone=null}
 function stopAnalysis(){epoch++;cancelAnimationFrame(raf);raf=0;clearTimeout(hideTimer);try{model?.close()}catch{}model=null;modelLoad=null;clearMotion();ready.mirror(false);ready.hide();ready.setRegion(false);center.hidden=true;q('#fbMessage').hidden=true;try{camera.present()}catch{}}
 function reset(){energy.reset();energyStamp="";dribble.reset();elapsed=0;activeHand=hand;activeWave=0;idx=0;hits=0;score=0;combo=0;fruits=[];pieces=[];sparks=[];recorded=false;bannerUntil=0;q('#fbResult').hidden=true;clearMotion();hud();draw()}
 function redraw(){const rect=canvas.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height);if(w!==W||h!==H){dribble.reset();calFullAt=null;W=w;H=h;dpr=Math.min(globalThis.devicePixelRatio||1,2);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);prev=null;pose=null;calStart=0;calPrev=null;zone=null;lastValid=-Infinity;lastRevision=-1;comets=[[],[]];if(['countdown','confirmed'].includes(phase)){state('calibrating');center.hidden=true}if(phase==='calibrating')showCalibration(0)}draw()}
 const observer=new ResizeObserver(redraw);observer.observe(canvas);
 const layoutSide=()=>beginnerSide(activeHand,camera.facing==='user');
 function geometry(f){return fruitPosition(zone,f,elapsed)}
 function draw(){
  if(!W||!H)return;avatar.draw(performance.now(),W,H);ctx.clearRect(0,0,W,H);
  if(['tutorial','demo','result'].includes(phase))return;
  if(phase==='playing'&&zone){
   for(const f of fruits){const p=geometry(f);if(p)fruitShape(ctx,p.x,p.y,p.r,f.kind,f.rot)}
   for(const p of pieces)halfShape(ctx,p);for(const p of sparks){ctx.globalAlpha=clamp(p.life/.45,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
  }
  if(pose&&['calibrating','confirmed','countdown','playing'].includes(phase)){
   for(let i=0;i<2;i++){const wrist=pose.palms[i];if(!wrist)continue;const isFree=i===(beginnerFreeHand(activeHand)==='left'?0:1),color=isFree?'#dbff9b':'#75d9ff',r=clamp(H*.027,7,18),points=comets[i].filter(p=>lastFrame-p.t<=COMET_MS);
    ctx.save();ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=10;ctx.lineCap='round';for(let j=1;j<points.length;j++){const a=points[j-1],b=points[j];ctx.globalAlpha=clamp(1-(lastFrame-b.t)/COMET_MS,0,1)*.82*j/points.length;ctx.lineWidth=Math.max(2,r*.76*j/points.length);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}ctx.globalAlpha=1;if(phase==='playing'&&isFree&&energy.snapshot().active)courseFlame(ctx,wrist.x,wrist.y,courseFlameRadius(H),lastFrame,15);ctx.beginPath();ctx.arc(wrist.x,wrist.y,r,0,Math.PI*2);ctx.lineWidth=3;ctx.stroke();ctx.fillStyle=color;ctx.beginPath();ctx.arc(wrist.x,wrist.y,r*.45,0,Math.PI*2);ctx.fill();ctx.restore()
   }
  }
 }
 function hit(swipe,point=null,oldPoint=null){const burning=energy.snapshot().active&&!!point;if((!swipe&&!burning)||!zone)return;const found=[];
  for(const f of fruits){const p=geometry(f);if(!p||(!(swipe&&distanceToSegment(p,swipe.a,swipe.b)<=p.r*1.16+4)&&!(burning&&fireTouches(p,point,courseFlameRadius(H),oldPoint,H*.28))))continue;found.push(f.id);hits++;score+=beginnerAward(combo);combo++;audio.slice();if(combo%5===0){audio.reward();showMessage(combo+'× Combo · +100',1.2)}
   for(const side of [-1,1])pieces.push({x:p.x,y:p.y,r:p.r,side,kind:f.kind,rot:0,vx:side*(80+Math.random()*65),vy:-65,spin:side*5,life:.46});
   for(let j=0;j<7;j++){const a=j*Math.PI*2/7;sparks.push({x:p.x,y:p.y,r:2+Math.random()*3,color:PALETTE[f.kind][0],vx:Math.cos(a)*110,vy:Math.sin(a)*110,life:.43})}
  }if(found.length){fruits=fruits.filter(f=>!found.includes(f.id));hud()}
 }
 function sample(now){
  if(!model||video.readyState<2||video.currentTime===lastVideo||now-lastPoseTime<70)return;
  const frame=camera.capture();if(!frame)return;const prevAt=lastPoseTime;lastPoseTime=now;lastVideo=video.currentTime;
  if(camera.revision!==lastRevision){lastRevision=camera.revision;dribble.reset();calFullAt=null;if(phase==='calibrating')initial.clear();if(playerLock.active())playerLock.geometry?.(W,H,camera.facing==='user');prev=null;calStart=0;calPrev=null;comets=[[],[]];zone=null;lastValid=-Infinity;if(['confirmed','countdown'].includes(phase)){state('calibrating');center.hidden=true}if(phase==='calibrating')showCalibration(0)}
  const result=model.detectForVideo(frame,now),detected=result.landmarks||[];camera.present();const composite=()=>{for(const mask of result.segmentationMasks||[])try{mask.close()}catch{}};const wasLost=playerLost,mirror=camera.facing==='user';
  if(phase==='preview'){avatar.update(previewHeadSlots(detected,W,H,mirror,1),W,H,mirror,now);composite();return}
  if(phase==='calibrating'){
   const pick=initial.update(detected,now,W,H,mirror,1),raw=pick.raw[0];avatar.update(pick.raw,W,H,mirror,now);composite(pick.raw);pose=raw?beginnerPose(raw,W,H,mirror):null;
   ready.setHands([raw?[palmPoint(raw,'left',W,H,mirror),palmPoint(raw,'right',W,H,mirror)]:null],W,H,mirror);
   showCalibration(pick.progress);
   if(!pick.ready)calFullAt=null;else if(calFullAt===null)calFullAt=now;
   if(pick.ready&&now-calFullAt>=220&&pose&&playerLock.begin([raw],now,W,H,mirror)){zone=beginnerZone(W,H,layoutSide());lastValid=lastLockedAt=now;confirmedAt=now;state('confirmed');center.innerHTML='<div class="fb-check">✓</div>';center.hidden=false;audio.reward();q('#fbMessage').hidden=true;msg(instructions())}
   return;
  }
  const replacement=raw=>!!recognitionCandidate(raw,W,H,mirror,1,0)?.valid;
  const match=playerLock.active()?playerLock.match(detected,now,replacement):null;playerLost=!!match?.expired;avatar.update(match?match.slots:[],W,H,mirror,now);composite(match?match.slots:[]);
  if(['confirmed','countdown'].includes(phase)){if(match?.complete)lastLockedAt=now;return}
  if(phase==='playing'&&wasLost!==playerLost)ready.setRegion(playerLost,false,.90,regionLabel);
  if(match?.relocked?.length){avatar.clear();avatar.update(match.slots,W,H,mirror,now);dribble.reset();prev=null;comets=[[],[]];zone=null;ready.hide();}const all=match?(match.complete?match.slots:[]):detected;pose=all.length===1?beginnerPose(all[0],W,H,camera.facing==='user'):null;
  ready.setHands([playerLost&&match?.previewSlots?.[0]?beginnerPose(match.previewSlots[0],W,H,mirror)?.palms:pose?.palms],W,H,mirror);
  for(let i=0;i<2;i++)comets[i]=appendComet(comets[i],pose?.palms[i],now,H);
  const freeWrist=pose?.palms[beginnerFreeHand(activeHand)==='left'?0:1];
  if(match&&!match.complete)lastValid=-Infinity;if(freeWrist){lastValid=now;if(!zone&&phase==='playing')zone=beginnerZone(W,H,layoutSide())}
  if(phase==='playing'){
   if(match?.complete&&dribble.observe(pose,activeHand,now)){if(energy.charge()){audio.fire();showMessage(tr('🔥 Feuer aktiv!','🔥 Fire active!'),1.4)}energyHud()}else if(!match?.complete)dribble.reset();
   if(freeWrist&&match?.complete){const i=beginnerFreeHand(activeHand)==='left'?0:1;hit(prev?beginnerSwipe(prev,pose,now-prevAt,activeHand):null,freeWrist,prev&&now-prevAt<=340?prev.palms[i]:null)}
  }
  prev=freeWrist?pose:null;
 }
 function result(){
  stopAnalysis();preview?.stop();state('result');elapsed=course.seconds;hud();audio.reward(true);
  const percent=Math.round(hits/course.total*100),rank=grade(hits,course.total);
  let info={};if(!recorded){recorded=true;try{info=onResult({level,mode:level,score,hits,total:course.total,percent,rank,duration:course.seconds})||{}}catch{}}
  const best=Number(info.best)||score,totalPoints=Number(info.totalPoints)||score,panel=q('#fbResult');panel.hidden=false;
  panel.innerHTML=`<div class="fb-card"><h3>${tr('Training geschafft!','Training complete!')}</h3><div class="fb-rank">${rank}</div><div class="fb-totals"><div><b>${score}</b><small>${tr('Punkte','Points')}</small></div><div><b>${hits}/${course.total}</b><small>${tr('Treffer','Hits')}</small></div><div><b>${percent}%</b><small>${tr('Trefferquote','Accuracy')}</small></div></div><p>${info.isRecord?tr('🏆 Neuer Rekord','🏆 New best'):tr('Rekord','Best')}: ${best}</p><p>${tr('Gesamtpunkte','Total points')}: ${totalPoints}</p><div class="fb-buttons"><button id="fbBack">${tr('Zurück','Back')}</button><button id="fbReplay">${tr('Noch einmal','Play again')}</button>${level!=='pro'?'<button id="fbNext">'+tr('Weiter ›','Continue ›')+'</button>':''}</div></div>`;
  q('#fbBack').onclick=exit;q('#fbReplay').onclick=()=>{audio.unlock();reset();state('preview');autostart=true;preview.request(camera.facing||'user')};if(q('#fbNext'))q('#fbNext').onclick=()=>{const next=level==='beginner'?'advanced':'pro';dispose();onNext(next)};(q('#fbNext')||q('#fbBack')).focus({preventScroll:true});draw()
 }
 function tick(now,token){if(closed||token!==epoch||document.hidden||!model)return;try{
  if(phase==='preview'){sample(now);draw();raf=requestAnimationFrame(t=>tick(t,token));return}
  if(phase==='loading')return;
  const dt=lastFrame?Math.max(0,Math.min(.25,(now-lastFrame)/1000)):0;lastFrame=now;sample(now);
  if(now-lastPoseTime>400){dribble.reset();ready.clearHands();pose=null;prev=null;comets=[[],[]];if(phase==='calibrating'&&now-lastPoseTime>950){initial.clear();calFullAt=null;showCalibration(0)}}
  if(['confirmed','countdown'].includes(phase)&&now-lastLockedAt>COUNTDOWN_GRACE_MS){zone=null;calStart=0;calPrev=null;state('calibrating');center.hidden=true;showCalibration(0)}
  if(phase==='confirmed'&&now-confirmedAt>=1100){q('#fbMessage').hidden=true;state('countdown');countdownAt=now;countdownDigit=0}
  if(phase==='countdown'){
   if(!zone){state('calibrating');center.hidden=true;showCalibration(0);calStart=0}
   else{const n=Math.max(0,3-Math.floor((now-countdownAt)/1000));if(n!==countdownDigit){countdownDigit=n;center.innerHTML=`<div class="fb-count">${n||tr('LOS!','GO!')}</div>`;audio.tick()}center.hidden=false;if(n===0&&now-lastLockedAt<=650){center.hidden=true;state('playing');shell.setPhase('training');reveal(false);prev=null;showMessage(instructions(),1.7);audio.reward()}}
  }
  if(phase==='playing'){
   const tracked=!!zone&&now-lastValid<=750;
   if(tracked){ready.hide();const activeDt=Math.min(dt,course.seconds-elapsed);energy.advance(activeDt);elapsed=Math.min(course.seconds,elapsed+activeDt);
    const wave=Math.min(course.waves-1,Math.floor(elapsed/course.waveSeconds));
    if(wave!==activeWave){activeWave=wave;activeHand=courseDribbleHand(hand,course,elapsed);dribble.reset();zone=beginnerZone(W,H,layoutSide());prev=null;comets=[[],[]];lastValid=-Infinity;audio.reward();showMessage(tr('Handwechsel! ','Switch hands! ')+instructions(),2.4);msg(instructions())}
    while(idx<course.fruits.length&&course.fruits[idx].t<=elapsed)fruits.push(course.fruits[idx++]);
    const expired=fruits.some(f=>elapsed>=f.t+f.fall);if(expired)combo=0;fruits=fruits.filter(f=>elapsed<f.t+f.fall);if(elapsed>=bannerUntil)q('#fbMessage').hidden=true;
   }else{prev=null;dribble.reset();if(playerLost)ready.show(tr('Zurück in den Rahmen · automatische Erkennung','Return to the frame · automatic recognition'));showMessage(playerLost?tr('Spieler verloren · zurück in den Rahmen · automatische Erkennung','Player lost · return to the frame · automatic recognition'):tr('Warte auf den bestätigten Spieler · Zeit pausiert','Waiting for confirmed player · time paused'),.1)}
   for(const p of pieces){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=380*dt;p.rot+=p.spin*dt;p.life-=dt}pieces=pieces.filter(p=>p.life>0);for(const p of sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=220*dt;p.life-=dt}sparks=sparks.filter(p=>p.life>0);hud();if(elapsed>=course.seconds){result();return}
  }
  draw();raf=requestAnimationFrame(t=>tick(t,token))
 }catch{if(phase==='preview'){stopAnalysis();state('preview');return}pause(true);msg(tr('Erkennung unterbrochen. Tippe erneut Starten.','Tracking interrupted. Tap Start again.'))}}

 async function preparePose(token){
  if(model)return model;
  if(!modelLoad){const pending=createFruitPose(visionRuntime,1).then(made=>{if(closed||token!==epoch){made.close();return null}model=made;return made}).finally(()=>{if(modelLoad===pending)modelLoad=null});modelLoad=pending}
  return modelLoad;
 }
 async function warmPreview(){
  const token=epoch;if(closed||phase!=='preview'||!preview?.live||document.hidden)return;
  try{const m=await preparePose(token);if(m&&!closed&&token===epoch&&phase==='preview'&&!raf){lastFrame=0;raf=requestAnimationFrame(t=>tick(t,token))}}catch{/* Start can retry; keep the native camera available. */}
 }
 function pause(keep=true){if(closed)return;autostart=false;stopAnalysis();state('preview');if(keep&&preview?.live){shell.setPhase('preview');syncCameraControls(screen,camera,tr);q('#acStart').textContent=elapsed>0?tr('Weiter','Resume'):tr('Starten','Start');msg(tr('Beide Hände sichtbar halten und starten.','Keep both hands visible and start.'));warmPreview()}else{preview?.stop();shell.setPhase('idle');msg(tr('Kamera pausiert · erneut öffnen.','Camera paused · open it again.'))}draw()}
 async function start(){if(closed||phase!=='preview'||!preview?.live)return;autostart=false;audio.unlock();preview.gestureRotation();
  if(W<=H&&!portraitAsked){portraitAsked=true;msg(tr('📱 Handy quer halten. Falls nicht möglich, erneut Starten tippen.','📱 Rotate your phone sideways. If not possible, tap Start again.'));warmPreview();return}
  const token=epoch;cancelAnimationFrame(raf);raf=0;state('loading');shell.setPhase('loading');msg(tr('KI wird lokal geladen…','Loading on-device AI…'));
  try{if(!await authorized()){if(token===epoch&&!closed)exit();return}if(closed||token!==epoch)return;const made=await preparePose(token);if(!made||closed||token!==epoch)return;clearMotion(true);lastFrame=0;state('calibrating');msg(tr('Mittig stehen. Beide Hände sichtbar halten.','Stand in the middle. Keep both hands visible.'));showCalibration(0);raf=requestAnimationFrame(t=>tick(t,token))}catch{if(!closed&&token===epoch){pause(true);msg(tr('KI konnte nicht gestartet werden. Erneut Starten.','AI could not start. Tap Start again.'))}}
 }
 function enterCamera(){if(closed)return;audio.unlock();layer.hidden=true;stopClip();state('preview');autostart=true;preview.request('user')}
 function showDemo(){if(closed)return;state('demo');q('#fbTutCopy').textContent=tr('Mittig im Erkennungsbereich stehen. Oberkörper vollständig im Bild, beide Hände sichtbar halten.','Stand in the centre of the recognition area. Keep your upper body fully in frame and keep both hands visible.');q('#fbSkip').textContent=tutorialOnly?tr('Fertig ✓','Done ✓'):tr('Weiter ›','Continue ›');q('#fbNever').checked=pref('calibration');tutorial.style.transform='none';replayClip('fruit-tutorial-v163-calibrate.mp4');q('#fbSkip').focus({preventScroll:true})}
 function beginDemo(){if(closed||phase!=='tutorial')return;if(pref('calibration'))enterCamera();else showDemo()}
 function closeDemo(){if(closed||phase!=='demo')return;if(tutorialOnly)exit();else enterCamera()}
 preview=createCameraPreview({shell,camera,tr,language,authorized,onReady:()=>{if(closed||phase==='demo')return;state('preview');if(autostart)start();else warmPreview()},onDenied:exit,onError:()=>{if(closed)return;autostart=false;stopAnalysis();if(phase!=='demo')state('preview')}});
 function visibility(e){if(document.hidden||e?.type==='pagehide'){if(phase==='tutorial'||phase==='demo'){tutorial.pause()}else if(phase!=='result')pause(false)}else if(phase==='tutorial'||phase==='demo')tryClip()}
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',visibility);
 function dispose(){if(closed)return;closed=true;stopClip();stopAnalysis();preview?.dispose();clearTimeout(hideTimer);observer.disconnect();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',visibility);audio.close();avatar.dispose();guide.dispose();ready.dispose();shell.destroy()}
 function exit(){dispose();back()}
 tutorial.onplaying=()=>{q('#fbPlay').hidden=true};tutorial.onerror=()=>{if(!closed&&!layer.hidden)q('#fbPlay').hidden=false};q('#fbPlay').onclick=tryClip;layer.addEventListener('click',e=>{if(!e.target.closest('button'))tryClip()});q('#fbTutBack').onclick=exit;q('#fbSkip').onclick=()=>phase==='tutorial'?beginDemo():closeDemo();q('#fbNever').onchange=e=>{if(tutorialOnly||!['tutorial','demo'].includes(phase))return;try{const key=courseTutorialKey(user,stagePref());if(e.target.checked)localStorage.setItem(key,'1');else localStorage.removeItem(key)}catch{}};
 q('#fbSound').onclick=()=>{audio.set(!audio.enabled);soundLabel()};q('#acStart').onclick=start;q('#acStop').onclick=()=>pause(true);q('#acRetryCamera').onclick=()=>{autostart=true;preview.request(camera.facing||'user')};q('#acZoom').oninput=e=>{if(phase!=='preview')pause(true);camera.setZoom(e.target.value);syncCameraControls(screen,camera,tr)};q('#acFlip').onclick=()=>{if(!preview.live)return;pause(true);autostart=true;preview.request(camera.facing==='user'?'environment':'user')};
 if(tutorialOnly){q('#fbNever').closest('label').style.display='none';q('#fbSkip').textContent=tr('Weiter ›','Continue ›');screen.querySelector('.fb-tut-head').textContent='Fruit Ninja · Tutorial'}
 soundLabel();hud();redraw();if(pref('play')){if(pref('calibration'))enterCamera();else showDemo()}else{state('tutorial');q('#fbNever').checked=false;q('#fbTutCopy').textContent=tutorialInstructions;tutorial.style.transform=hand==='left'?'scaleX(-1)':'none';replayClip('fruit-tutorial-v165-play.mp4');q('#fbSkip').focus({preventScroll:true})}return dispose
}
