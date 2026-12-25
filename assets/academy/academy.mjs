import {mountNinjaEntry,NINJAS} from './fruit-ninja-entry.mjs?v=171';
import {mountFruitNinja} from './fruit-ninja.mjs?v=171';
import {mountFruitBeginner} from './fruit-beginner.mjs?v=169';
import {createFruitHistory} from './fruit-history.mjs?v=149';
import {createCameraView} from './camera-view.mjs?v=139';
import {createCameraPreview} from './camera-preview.mjs?v=139';
import {mountShotTracker} from './shot-tracker.mjs?v=144';
import {createTrainingAudio,createTrainingCoach} from './training-coach.mjs?v=139';
import {createTrainingScreen,visionRuntime,createPose,readPose,drawSkeleton,syncCameraControls} from './training-screen.mjs?v=147';
import {LESSONS,DAY_BONUS,dailyDay,dayState,dayXP,record,fresh,features,update,clamp} from './logic.mjs?v=139';
import {chooseDribbleBall,dribbleROI} from './dribble-assist.mjs?v=139';
import {createBounceAudio} from './bounce-audio.mjs?v=139';
let stopCurrent=()=>{};
export function closeAcademy(){stopCurrent()}
const mediaBase=new URL('.',import.meta.url);
const asset=name=>new URL(name,mediaBase).href;
// CSS object-fit:cover and centered object-position crop the same normalized source rectangle
// in both camera and skeleton. Keep original pixel coordinates for the existing motion rules.
export function coverBounds(sourceW,sourceH,viewW,viewH){
 if(!(sourceW>0&&sourceH>0&&viewW>0&&viewH>0))return null;
 const scale=Math.max(viewW/sourceW,viewH/sourceH),w=viewW/(sourceW*scale),h=viewH/(sourceH*scale);
 return {left:(1-w)/2,right:(1+w)/2,top:(1-h)/2,bottom:(1+h)/2};
}
const inside=(p,b,margin=0)=>!!p&&!!b&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=b.left+(b.right-b.left)*margin&&p.x<=b.right-(b.right-b.left)*margin&&p.y>=b.top+(b.bottom-b.top)*margin&&p.y<=b.bottom-(b.bottom-b.top)*margin;
export function frameForCover(landmarks,ball,bounds,sourceW,sourceH,lessonId,hand='right'){
 const required=[11,12,23,24,25,26,27,28];
 if(lessonId==='bounceL')required.push(15);
 if(lessonId==='bounceR')required.push(16);
 if(lessonId==='cross')required.push(15,16);
 if(lessonId==='shot'||lessonId==='layup')required.push(hand==='left'?13:14,hand==='left'?15:16);
 const croppedPose=!!landmarks&&(!bounds||required.some(i=>{
  const p=landmarks[i];return !!p&&(p.visibility??1)>=.6&&(p.presence??1)>=.55&&!inside(p,bounds,.015);
 }));
 const clipped=landmarks?.map(p=>inside(p,bounds,.015)?p:{...p,visibility:0,presence:0})||null;
 let visibleBall=ball,croppedBall=false;
 if(ball){
  const box=ball.box,tl={x:box.originX/sourceW,y:box.originY/sourceH},br={x:(box.originX+box.width)/sourceW,y:(box.originY+box.height)/sourceH};
  if(!inside(tl,bounds)||!inside(br,bounds)){visibleBall=null;croppedBall=true}
 }
 return {landmarks:clipped,ball:visibleBall,cropped:croppedPose||croppedBall};
}
async function models(ballNeeded){
 const {runtime,files}=await visionRuntime();
 const pose=await createPose();
 let detector=null;
 try{if(ballNeeded)detector=await runtime.ObjectDetector.createFromOptions(files,{baseOptions:{modelAssetPath:asset('efficientdet_lite0.tflite'),delegate:'CPU'},runningMode:'VIDEO',scoreThreshold:.22,categoryAllowlist:['sports ball'],maxResults:6})}
 catch(e){pose.close();throw e}
 return {pose,detector};
}
const safeJSON=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{return {}}};
export function mountAcademy({root,user,language,hand,back,authorized}){
 closeAcademy();
 const en=language==='en',tr=(de,english)=>en?english:de,lang=en?'en':'de',key='hoopslot:academy-beta:v132:'+user;
 const audio=createTrainingAudio(lang);let coach=null;
 const fruitHistory=createFruitHistory(user);const fruitHand=['Links','left'].includes(hand)?'left':'right';let fruitHistoryLimit=20,intro=null,introPlayed=false,entryCleanup=null,chosenNinja='';
 const ninjaKey='hoopslot:fruit-ninja:character:'+user;try{chosenNinja=localStorage.getItem(ninjaKey)||''}catch{}
 function leaveEntry(){const cleanup=entryCleanup;entryCleanup=null;if(cleanup)try{cleanup()}catch{}}
 function stopIntro(){if(intro){try{intro.pause();intro.currentTime=0}catch{}intro=null}}
 function playIntro(){if(introPlayed)return;introPlayed=true;try{if(localStorage.getItem('hoopslot:fruit-ninja:sound')==='0')return;intro=new Audio(asset('fruit-intro-v152.mp3'));intro.preload='auto';intro.volume=.85;intro.loop=false;const own=intro;own.addEventListener('ended',()=>{if(intro===own)intro=null},{once:true});own.play()?.catch(()=>{if(intro===own)intro=null})}catch{}}
 let data=safeJSON(key),run=0,view=null,pose=null,detector=null,raf=0,disposed=false,current=null,session=null,activeDay=dailyDay(),selectedHand='right',freePractice=false;
 let capture=null,trainingScreen=null,shotCleanup=null,shotOpening=false,fruitCleanup=null,preview=null,analyzing=false,bounceAudio=null;
 const isBounce=id=>id==='bounceR'||id==='bounceL';
 function leaveFruit(){const cleanup=fruitCleanup;fruitCleanup=null;if(cleanup)try{cleanup()}catch{}}
 function leaveShot(){const cleanup=shotCleanup;shotCleanup=null;if(cleanup)try{cleanup()}catch{}}
 const q=s=>(capture||root).querySelector(s),on=(s,fn)=>{const el=q(s);if(el)el.onclick=fn};
 function releaseCapture(){bounceAudio?.stop();bounceAudio=null;coach?.cancel();coach=null;trainingScreen?.destroy();trainingScreen=null;capture=null}
 function syncControls(){if(view&&capture)syncCameraControls(capture,view,tr)}
 function stopAnalysis(keepPreview=true){
  analyzing=false;run++;cancelAnimationFrame(raf);raf=0;bounceAudio?.stop();if(capture?.querySelector('#acBounceAudio'))capture.querySelector('#acBounceAudio').hidden=true;coach?.cancel();audio.stop();
  try{pose?.close()}catch{}try{detector?.close()}catch{}pose=detector=null;
  try{view?.present()}catch{}
  if(keepPreview&&preview?.live&&capture){trainingScreen.setPhase('preview');syncControls();coach?.setGuide(view.facing,selectedHand);q('#acFeedback').textContent=tr('Richte die Kamera aus und tippe Starten.','Frame yourself and tap Start.')}
 }
 function stopCamera(){stopAnalysis(false);preview?.dispose();preview=null;view=null;}
 const hidden=e=>{if(document.hidden||e?.type==='pagehide'){stopIntro();stopCamera();if(current)detail(current,true)}};
 document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',hidden);
 stopCurrent=()=>{disposed=true;leaveEntry();stopIntro();leaveFruit();leaveShot();stopCamera();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',hidden);releaseCapture();root.replaceChildren()};
 function persist(){try{const dates=Object.keys(data).sort();for(const d of dates.slice(0,Math.max(0,dates.length-365)))delete data[d];localStorage.setItem(key,JSON.stringify(data))}catch{}}
 // The owning Academy session already verified entitlement once. Further checks are purely local.
 async function check(){if(disposed)return false;try{const permitted=await authorized();if(!permitted&&!disposed){stopCamera();back();return false}return permitted&&!disposed}catch{if(!disposed){stopCamera();back()}return false}}
 const reasonText={
 frame:tr('Halte den ganzen Körper im Bild.','Keep your entire body in frame.'),
 crop:tr('Gehe etwas zurück. Körper und benötigter Ball müssen im sichtbaren Bild bleiben.','Step back a little. Keep your body and any required ball inside the visible frame.'),
 multi:tr('Bitte nur eine Person im Bild.','Only one person in frame, please.'),
 ball:tr('Ball nicht sicher erkannt – bleib gut sichtbar.','Ball not detected confidently – stay visible.'),
 stance:tr('Füße bequem auseinander, Knie locker beugen.','Feet comfortably apart, knees gently bent.'),
 bounce:tr('Kontrolliert hoch und tief prellen.','Bounce the ball up and down under control.'),
 cross:tr('Tiefer Wechsel – der Ball muss sichtbar bleiben.','Switch low – keep the ball visible.'),
 shot:tr('Beugen, strecken, Arm nach oben.','Bend, extend, arm up.'),
 layup:tr('Zwei ruhige Schritte, dann Knie und Arm hoch.','Two easy steps, then knee and arm up.'),
 good:tr('Gut gemacht! Weiter so!','Nice work! Keep going!')
 };
 function titlebar(sub){return '<div class="ac-top"><button class="ac-back" type="button" aria-label="'+tr('Zurück','Back')+'">‹</button><div><h2>'+sub+'</h2></div><div class="ac-xp">⚡ '+dayXP(data)+' XP</div></div>'}
 function map(){if(disposed)return;leaveEntry();stopIntro();leaveFruit();leaveShot();stopCamera();releaseCapture();current=null;activeDay=dailyDay();const d=dayState(data,activeDay),complete=LESSONS.filter(l=>d[l.id]>=l.goal).length;const total=LESSONS.reduce((s,l)=>s+l.xp,0)+DAY_BONUS;
  root.innerHTML='<div class="ac-top ac-home-heading"><div class="ac-heading"><h2>Academy</h2></div><div class="ac-xp">⚡ '+dayXP(data)+' XP</div></div>'+'<section class="ac-hero"><strong>'+complete+' / '+LESSONS.length+' '+tr('Challenges','challenges')+'</strong><div class="ac-progress"><i style="width:'+Math.round(complete/LESSONS.length*100)+'%"></i></div><div class="ac-bonus">🏆 '+tr('Tagesbonus','Daily bonus')+' +'+DAY_BONUS+' XP · '+dayXP(data)+'/'+total+' XP</div></section><button type="button" class="ac-shot-launch" id="acShotTracker"><span class="ac-medal">🏀</span><span><b>'+tr('Wurf-Tracker','Shot tracker')+'</b></span><i>›</i></button><button type="button" class="ac-shot-launch" id="acFruitNinja"><span class="ac-medal">🍉</span><span><b>Fruit Ninja</b></span><i>›</i></button><button class="ac-secondary ac-free" id="acFree" type="button">'+(freePractice?tr('✓ Alle Kurse testbar','✓ All lessons testable'):tr('Alle Kurse frei testen','Test any lesson'))+'</button><div class="ac-path">'+LESSONS.map((l,i)=>{const done=d[l.id]>=l.goal,unlocked=freePractice||i===0||d[LESSONS[i-1].id]>=LESSONS[i-1].goal||done;return '<button class="ac-node '+(done?'done':unlocked?'ready':'locked')+'" data-course="'+l.id+'" '+(unlocked?'':'disabled')+'><span class="ac-medal">'+(done?'✓':unlocked?l.icon:'🔒')+'</span><span class="ac-node-copy">'+(l.id==='cross'||l.id==='layup'?'<small>EXPERIMENTAL</small>':'')+'<b>'+l[lang][0]+'</b><span>'+d[l.id]+'/'+l.goal+' '+(l.unit==='seconds'?tr('Sek.','sec.'):tr('Bewegungen','moves'))+' · +'+l.xp+' XP</span></span><i>›</i></button>'}).join('')+'</div><p class="ac-note">'+tr('Lokales Testtraining · Kamera nur bei aktiver Übung · Keine Videos gespeichert.','Local test training · Camera only while practising · No videos saved.')+'</p>';
  on('.ac-back',back);on('#acShotTracker',openShot);on('#acFruitNinja',openFruit);on('#acFree',()=>{freePractice=!freePractice;map()});for(const b of root.querySelectorAll('[data-course]:not(:disabled)'))b.onclick=()=>detail(LESSONS.find(l=>l.id===b.dataset.course));
 }
 function openFruit(){fruitHistoryLimit=20;chooseNinja(true)}
 function chooseNinja(showIntro=false){if(disposed)return;leaveEntry();stopIntro();leaveFruit();leaveShot();stopCamera();releaseCapture();current=null;entryCleanup=mountNinjaEntry({root,language:lang,initial:chosenNinja,showIntro,back:showIntro?map:fruitHub,onSelect:id=>{chosenNinja=id;try{localStorage.setItem(ninjaKey,id)}catch{}fruitHub()}})}
 function fruitHub(){
  if(disposed)return;leaveEntry();leaveFruit();leaveShot();stopCamera();releaseCapture();current=null;
  const stats=fruitHistory.summary(),number=n=>new Intl.NumberFormat(en?'en-GB':'de-DE').format(n),levelLabel={beginner:'Beginner',advanced:'Advanced',pro:'Pro',solo:tr('Einzel','Solo'),team:'Team',duel:tr('Duell','Duel')};
  const date=value=>{try{return new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Berlin'}).format(new Date(value))}catch{return '–'}};
  const title='<div class="ac-top ac-fruit-heading"><button class="ac-back" type="button" aria-label="'+tr('Zurück','Back')+'"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div><h2>Fruit Ninja</h2></div><div class="ac-xp">⚡ '+number(stats.totalPoints)+'</div></div>';
  const history=stats.history.slice(0,fruitHistoryLimit).map(r=>'<div class="ac-fh-row"><div><b>'+levelLabel[r.mode]+([148,149].includes(r.scoringVersion)?' · '+r.density+' '+tr('Früchte','fruit')+(r.mode==='solo'?'':' / P'):'')+'</b><span>'+date(r.when)+([148,149].includes(r.scoringVersion)?' · V'+r.scoringVersion:'')+' · '+number(r.hits)+'/'+number(r.total)+' · '+number(r.percent)+'%'+([148,149].includes(r.scoringVersion)?' · Combo '+number(r.maxCombo)+'×':'')+'</span></div><div><b>'+number(r.score)+'</b><span>'+r.rank+'</span></div></div>').join('');
  root.innerHTML=title+'<style>.ac-fh-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}.ac-fh-stats>div{border:1px solid var(--line);border-radius:16px;background:var(--card);padding:12px;text-align:center}.ac-fh-stats b{display:block;color:var(--brand);font:italic 800 24px/1 Barlow,system-ui}.ac-fh-stats span{font-size:11px;font-weight:700;color:var(--muted)}.ac-fh-card{margin:12px 0;padding:13px;border-radius:20px;border:1px solid var(--line);background:var(--card)}.ac-fh-card h3{margin:0 0 10px;font:italic 800 19px/1 Barlow,system-ui}.ac-fh-level{display:flex;align-items:center;gap:12px;width:100%;margin:7px 0;padding:12px;border:1px solid var(--line);border-radius:15px;background:var(--card);color:var(--ink);text-align:left;min-height:60px;font-weight:800}.ac-fh-level:not(:disabled){border:2px solid var(--brand);box-shadow:0 3px 0 var(--brand)}.ac-fh-level:disabled{opacity:.52}.ac-fh-level i{margin-left:auto;font-style:normal;color:var(--muted);font-size:12px}.ac-fh-level .ac-medal{width:38px;height:38px;flex-shrink:0}.ac-fh-row{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--line);padding:10px 0;font-size:13px}.ac-fh-row>div:last-child{text-align:right}.ac-fh-row span{display:block;color:var(--muted);font-size:11px}.ac-fh-row b{font-variant-numeric:tabular-nums}.ac-fh-empty{color:var(--muted);font-size:13px}.ac-fh-hand{display:flex;justify-content:space-between;align-items:center;margin:8px 0;font-size:13px;font-weight:750}.ac-fh-hand select{padding:7px;background:var(--card);border:1px solid var(--line);color:var(--ink);border-radius:10px;font-size:14px}.ac-fh-best{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.ac-fh-best span{flex:1;min-width:80px;text-align:center;background:var(--soft);border-radius:10px;padding:8px 3px;font-size:11px;font-weight:750}.ac-fh-best b{display:block;font-size:16px;color:var(--ink)}</style>'+
  '<div class="ac-fh-stats"><div><b>'+number(stats.totalPoints)+'</b><span>'+tr('Gesamtpunkte','Total points')+'</span></div><div><b>'+number(stats.rounds)+'</b><span>'+tr('Runden','Rounds')+'</span></div></div>'+
  '<button type="button" class="ac-secondary" id="fnTutorial" style="width:100%;margin:4px 0 8px;min-height:44px">▶ Tutorial · '+tr('Anleitung ansehen','Watch how to play')+'</button>'+
  '<section class="ac-fh-card" aria-label="'+tr('Kurse','Courses')+'">'+
  '<button type="button" class="ac-fh-level" id="fnBeginner"><span class="ac-medal">1</span>Beginner <i>30 s · ›</i></button><button type="button" class="ac-fh-level" id="fnAdvanced"><span class="ac-medal">2</span>Advanced <i>45 s · ›</i></button><button type="button" class="ac-fh-level" id="fnPro"><span class="ac-medal">3</span>Pro <i>60 s · ›</i></button></section>'+
  '<button type="button" class="ac-shot-launch" id="fnFreePlay"><span class="ac-medal">🍉</span><span><b>'+tr('Freies Spiel','Free play')+'</b></span><i>›</i></button>'+
  '<section class="ac-fh-card"><h3>'+tr('Kurs- & bisherige Rekorde','Course & previous bests')+'</h3><div class="ac-fh-best">'+Object.entries(levelLabel).map(([m,label])=>'<span>'+label+'<b>'+number(stats.best[m])+'</b></span>').join('')+'</div></section>'+
  '<section class="ac-fh-card"><h3>'+tr('Freies Spiel · Rekorde ab V149','Free play · bests since V149')+'</h3>'+['solo','team','duel'].map(m=>'<div class="ac-fh-row"><b>'+levelLabel[m]+'</b><div class="ac-fh-best">'+[28,42,56,84].map(n=>'<span>'+n+' / P<b>'+number(stats.freeBest149?.[m+':'+n]||0)+'</b></span>').join('')+'</div></div>').join('')+'</section>'+
  '<details class="ac-fh-card"><summary>'+tr('Freies Spiel · Rekorde V148','Free play · V148 bests')+'</summary>'+['solo','team','duel'].map(m=>'<div class="ac-fh-row"><b>'+levelLabel[m]+'</b><div class="ac-fh-best">'+[28,42,56,84].map(n=>'<span>'+n+' / P<b>'+number(stats.freeBest?.[m+':'+n]||0)+'</b></span>').join('')+'</div></div>').join('')+'</details>'+
  '<section class="ac-fh-card"><h3>'+tr('Verlauf','History')+'</h3>'+(history||'<div class="ac-fh-empty">'+tr('Noch keine abgeschlossene Runde.','No completed rounds yet.')+'</div>')+(stats.history.length>fruitHistoryLimit?'<button class="ac-secondary" type="button" id="fnMore">'+tr('Mehr anzeigen','Show more')+'</button>':'')+(!stats.saved?'<div class="ac-fh-empty">'+tr('Speicher nicht verfügbar, Ergebnisse nur für diese Sitzung.','Storage unavailable; results are session-only.')+'</div>':'')+'</section>';
  const ninja=NINJAS.find(n=>n.id===chosenNinja)||NINJAS[1];const btn=document.createElement('div');btn.id='fnChooseNinja';btn.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:6px 0';btn.innerHTML=NINJAS.map(n=>`<button type="button" data-ninja="${n.id}" aria-pressed="${n.id===ninja.id}" style="min-height:52px;display:flex;align-items:center;justify-content:center;gap:3px;border:1px solid ${n.id===ninja.id?n.color:'#ffffff30'};background:${n.id===ninja.id?n.color+'30':'#ffffff09'};color:var(--text);border-radius:10px;font-weight:850;font-size:12px;padding:3px"><img alt="" src="${n.image}" style="width:29px;height:40px;object-fit:contain">${n.id}</button>`).join('');root.querySelector('.ac-fruit-heading')?.after(btn);for(const b of btn.querySelectorAll('button'))b.onclick=()=>{chosenNinja=b.dataset.ninja;try{localStorage.setItem(ninjaKey,chosenNinja)}catch{}fruitHub()};
  on('.ac-back',map);on('#fnTutorial',()=>launchFruit('beginner',true));on('#fnBeginner',()=>launchFruit('beginner'));on('#fnAdvanced',()=>launchFruit('advanced'));on('#fnPro',()=>launchFruit('pro'));on('#fnFreePlay',()=>launchFruit('free'));on('#fnMore',()=>{fruitHistoryLimit+=20;fruitHub()});
 }
 function launchFruit(kind,tutorialOnly=false){if(disposed||fruitCleanup||shotCleanup||shotOpening)return;stopIntro();try{const mount=kind==='free'?mountFruitNinja:mountFruitBeginner;fruitCleanup=mount({level:kind,tutorialOnly,language:lang,user,hand:fruitHand,character:chosenNinja||'Foxy',onCharacterChange:id=>{chosenNinja=id;try{localStorage.setItem(ninjaKey,id)}catch{}},back:fruitHub,authorized:check,onResult:value=>fruitHistory.recordRound(value),onNext:next=>{leaveFruit();if(!disposed)launchFruit(next)}})}catch{if(!disposed)fruitHub()}}
 function openShot(){
  if(disposed||shotOpening||shotCleanup||fruitCleanup)return;shotOpening=true;const button=q('#acShotTracker');if(button)button.disabled=true;
  try{
   const createDetector=async(options)=>{const m=await import('./hybrid-detector.mjs?v=134');return m.createDetector(options)};
   // Tracker is statically available; open directly in the card click gesture.
   shotCleanup=mountShotTracker({language,back:map,authorized:check,detectorFactory:createDetector});
  }catch(e){if(!disposed&&button?.isConnected){button.disabled=false;const label=button.querySelector('b');if(label)label.textContent=tr('MODELL NICHT VERFÜGBAR · ERNEUT VERSUCHEN','MODEL UNAVAILABLE · RETRY')}}
  finally{shotOpening=false}
 }
 function detail(l,resume=false){if(disposed)return;stopCamera();current=l;activeDay=dailyDay();session=fresh();session.count=dayState(data,activeDay)[l.id];if(session.count>=l.goal)session.count=0;if(l.id==='stance')session.held=session.count*1000;
  releaseCapture();
  trainingScreen=createTrainingScreen({tr,title:l[lang][0],back:map,
   badge:'<div class="ac-xp">⚡ '+dayXP(data)+' XP</div>',
   metrics:'<div class="ac-capture-meter"><div class="ac-target"><b id="acPercent">'+Math.round(session.count/l.goal*100)+'%</b><span id="acCount">'+Math.min(session.count,l.goal)+' / '+l.goal+'</span></div><div class="ac-progress"><i id="acBar" style="width:'+clamp(session.count/l.goal*100,0,100)+'%"></i></div></div>',
   help:'<p class="ac-instruction">'+l[lang][1]+'</p><div class="ac-angle">📷 '+l[lang][2]+'</div>'+((l.id==='shot'||l.id==='layup')?'<div class="ac-hand"><label>'+tr('Wurfhand','Shooting hand')+' <select id="acHand"><option value="right">'+tr('Rechts','Right')+'</option><option value="left">'+tr('Links','Left')+'</option></select></label></div>':'')+'<p class="ac-note">'+tr('Testregeln, keine Trainerbewertung. Es zählen nur deutlich beobachtete Bewegungen. Keine Aussage über Korberfolg.','Experimental rules, not a coach assessment. Only clearly observed movements count. No claim about made baskets.')+'</p>',
   feedback:resume?tr('Kamera pausiert. Tippe auf Kamera öffnen.','Camera paused. Tap Open camera.'):tr('Kamera wird geöffnet…','Opening camera…'),
   extraActions:isBounce(l.id)?'<button type="button" class="ac-sound-toggle ac-bounce-audio" id="acBounceAudio" aria-pressed="false" hidden>'+tr('🎙 Ballton aus','🎙 Bounce audio off')+'</button>':''});
  capture=trainingScreen.screen;coach=createTrainingCoach({screen:capture,tr,language:lang,id:l.id,audio});
  const mic=capture.querySelector('#acBounceAudio');
  if(mic){
   const label=state=>{
    mic.setAttribute('aria-pressed',String(state==='on'));mic.disabled=state==='requesting';
    mic.textContent=state==='on'?tr('🎙 Ballton an','🎙 Bounce audio on'):state==='requesting'?tr('🎙 Erlaube Mikrofon','🎙 Allow microphone'):state==='unavailable'?tr('🎙 Erneut versuchen','🎙 Retry audio'):tr('🎙 Ballton aus','🎙 Bounce audio off');
    mic.title=tr('Optionale lokale Ballton-Erkennung. Nur bei aktiver Übung; keine Aufnahme oder Übertragung.','Optional local bounce sound detection. Only during active practice; no recording or transmission.');
   };
   bounceAudio=createBounceAudio({onState:label});label('off');
   mic.onclick=()=>{if(!analyzing||capture?.dataset.cameraPhase!=='training')return;if(bounceAudio?.status==='on')bounceAudio.stop();else bounceAudio?.start()};
  }

  if(q('#acHand')){q('#acHand').value=selectedHand;q('#acHand').onchange=e=>{selectedHand=e.target.value;if(view)coach?.setGuide(view.facing,selectedHand);session=fresh();session.count=dayState(data,activeDay)[l.id]}}
  view=createCameraView({video:q('video'),canvas:q('canvas'),stage:q('.ac-stage')});
  preview=createCameraPreview({shell:trainingScreen,camera:view,tr,language:lang,authorized:check,onReady:()=>{
   if(disposed||current!==l)return;coach?.setGuide(view.facing,selectedHand);
  },onError:()=>{stopAnalysis(false);}});
  q('#acZoom').oninput=e=>{if(preview?.live&&view){view.setZoom(e.target.value);syncControls()}};
  on('#acFlip',()=>{if(!preview?.live)return;preview.gestureRotation();stopAnalysis(false);preview.request(view.facing==='user'?'environment':'user')});
  on('#acRetryCamera',()=>preview?.request());
  on('.ac-back',map);on('#acStart',()=>start(l));on('#acStop',()=>stopAnalysis(true));q('.ac-back').focus({preventScroll:true});
  // No await before the first getUserMedia call. Only this user-selected card opens the camera.
  if(!resume)preview.request('environment');

 }
 function draw(camera,landmarks,ball){
  camera.present((ctx,w,h)=>{
   drawSkeleton(ctx,w,h,landmarks);
   if(ball){ctx.strokeStyle='#ffb547';ctx.strokeRect(ball.box.originX,ball.box.originY,ball.box.width,ball.box.height)}
  });
 }
 async function start(l){
  if(disposed||current!==l||!preview?.live||analyzing)return;
  audio.unlock(l.id);preview.gestureRotation();
  const camera=view,qvideo=q('video'),feedback=q('#acFeedback');analyzing=true;const token=++run;
  trainingScreen.setPhase('loading');feedback.textContent=tr('KI wird lokal geladen…','Loading on-device AI…');
  try{
   if(!await check()||disposed||token!==run||!preview?.live)return;
   let m=await models(l.ball);
   if(disposed||token!==run){m.pose.close();m.detector?.close();return}
   pose=m.pose;detector=m.detector;
   feedback.textContent=tr('Stell dich in die Silhouette.','Stand inside the outline.');
   if(!await coach.countdown({facing:camera.facing,hand:selectedHand})||disposed||token!==run)return;
   trainingScreen.setPhase('training');
   session=fresh();session.count=dayState(data,activeDay)[l.id];if(session.count>=l.goal)session.count=0;if(l.id==='stance')session.held=session.count*1000;
   const dribble=isBounce(l.id),trackingBall=dribble||l.id==='cross';const mic=capture.querySelector('#acBounceAudio');if(mic)mic.hidden=false;const roiCanvas=document.createElement('canvas'),roiContext=roiCanvas.getContext('2d',{alpha:false});
   let last=0,lastVideo=-1,lastCount=session.count,interval=65,frameRevision=-1,frameGap=0,lastBallSeen=0,lastFeedback='',lastFullSearch=-Infinity;
   const tick=now=>{
    if(disposed||token!==run||current!==l||document.hidden)return;
    if(activeDay!==dailyDay()){map();return}
    if(now-last<interval||qvideo.readyState<2||qvideo.currentTime===lastVideo){raf=requestAnimationFrame(tick);return}
    frameGap=last?(frameGap*.7+(now-last)*.3):0;last=now;lastVideo=qvideo.currentTime;
    try{
     const started=performance.now(),frame=camera.capture();if(!frame){raf=requestAnimationFrame(tick);return}
     if(camera.revision!==frameRevision){frameRevision=camera.revision;session={...fresh(),count:session.count,held:session.held,lastRep:session.lastRep,last:now}}
     const {landmarks,count:poseCount}=readPose(pose,frame,now);coach?.bodyFound(!!landmarks);
     let ball=null;
     if(detector&&landmarks){
      const f=features(landmarks,frame.width/frame.height);
      const fullSearch=trackingBall&&(!lastBallSeen||now-lastBallSeen>500)&&now-lastFullSearch>650;
      if(fullSearch)lastFullSearch=now;
      const roi=trackingBall&&f&&!fullSearch?dribbleROI(landmarks,frame.width,frame.height):null;
      let input=frame,offsetX=0,offsetY=0;
      // Give a small distant ball more pixels in the detector's 320px input.
      // Keep pose and ball on the exact same camera snapshot.
      if(roi&&roiContext){
       if(roiCanvas.width!==roi.width||roiCanvas.height!==roi.height){roiCanvas.width=roi.width;roiCanvas.height=roi.height}
       roiContext.drawImage(frame,roi.x,roi.y,roi.width,roi.height,0,0,roi.width,roi.height);input=roiCanvas;offsetX=roi.x;offsetY=roi.y
      }
      const results=detector.detectForVideo(input,now).detections||[];
      const candidates=results.flatMap(d=>{
       const c=d.categories?.find(c=>c.categoryName==='sports ball'&&c.score>=.22),b=d.boundingBox;if(!c||!b)return [];
       if(roi&&(b.originX<2||b.originY<2||b.originX+b.width>input.width-2||b.originY+b.height>input.height-2))return [];
       const box={originX:b.originX+offsetX,originY:b.originY+offsetY,width:b.width,height:b.height};
       return [{box,x:(box.originX+box.width/2)/frame.width,y:(box.originY+box.height/2)/frame.height,score:c.score}]
      });
      if(trackingBall)ball=chooseDribbleBall(candidates,f,l.id,session,now);
      else{const hip=(landmarks[23].x+landmarks[24].x)/2;ball=candidates.filter(b=>Math.abs(b.x-hip)<.42).sort((a,b)=>Math.abs(a.x-hip)-Math.abs(b.x-hip)||b.score-a.score)[0]||null}
     }
     // The model sees only the displayed crop; still reject required points against its edges.
     const framed=frameForCover(landmarks,ball,{left:0,right:1,top:0,bottom:1},frame.width,frame.height,l.id,selectedHand);
     if(framed.cropped){session={...fresh(),count:session.count,held:session.held,lastRep:session.lastRep,last:now}}
     draw(camera,landmarks,framed.ball);
     const f=framed.cropped?null:features(framed.landmarks,frame.width/frame.height);
     const result=update(session,l.id,f,framed.ball,now,selectedHand,{bounceAudioAt:dribble?bounceAudio?.latest(now):null}),n=clamp(result.count,0,l.goal),pct=Math.round(n/l.goal*100);
     // Only observed counts set the progress, and no DOM updates if the value hasn't changed.
     if(q('#acCount').textContent!==n+' / '+l.goal){q('#acPercent').textContent=pct+'%';q('#acCount').textContent=n+' / '+l.goal;q('#acBar').style.width=(n/l.goal*100)+'%'}
     if(framed.ball)lastBallSeen=now;
     // Brief detector gaps during fast low dribbles are normal; don't flash a warning every frame.
     let reason=poseCount>1?'multi':framed.cropped?'crop':result.reason;
     if(trackingBall&&reason==='ball'&&lastBallSeen&&now-lastBallSeen<650)reason=dribble?'bounce':'cross';
     const msg=reasonText[reason]||reasonText.frame;
     const display=trackingBall&&frameGap>320&&(reason==='bounce'||reason==='cross')?tr('Langsamer · Erkennung ','Slower · detection ')+Math.max(1,Math.round(1000/frameGap))+' FPS':msg;
     if(display!==lastFeedback){feedback.textContent=display;lastFeedback=display}
     if(n>lastCount){data=record(data,l.id,n,activeDay);persist();lastCount=n;q('.ac-xp').textContent='⚡ '+dayXP(data)+' XP';if(n<l.goal){if(l.id==='stance')audio.beep(1);else if(!dribble||n%10===0){bounceAudio?.suppress(950);coach.bingo()}}}
     if(n>=l.goal){
      stopCamera();releaseCapture();current=null;data=record(data,l.id,n,activeDay);persist();audio.wow();
      root.innerHTML=titlebar(tr('Geschafft!','Challenge complete!'))+'<div class="ac-win"><span>🏆</span><h2>'+tr('100% geschafft!','100% complete!')+'</h2><p>'+tr('Deine Übung ist abgeschlossen. Tagespunkte werden nur einmal vergeben.','Your drill is complete. Daily points are awarded only once.')+'</p><div class="ac-xp">⚡ '+dayXP(data)+' XP</div><button class="ac-primary" id="acNext">'+tr('Weiter zur Academy','Back to Academy')+'</button></div>';
      on('#acNext',map);on('.ac-back',map);return
     }
     const spent=performance.now()-started;interval=trackingBall?clamp(Math.max(50,spent*.90),50,250):clamp(Math.max(82,spent*1.25),82,250);
    }catch(error){stopAnalysis(true);feedback.textContent=tr('Analyse unterbrochen. Tippe erneut Starten.','Analysis interrupted. Tap Start again.');return}
    raf=requestAnimationFrame(tick);
   };
   feedback.textContent=reasonText.frame;raf=requestAnimationFrame(tick);
  }catch(error){if(disposed||token!==run)return;stopAnalysis(true);feedback.textContent=tr('KI konnte nicht gestartet werden. Tippe erneut Starten.','AI could not start. Tap Start again.')}
 }
 map();
}
