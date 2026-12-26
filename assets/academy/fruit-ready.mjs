/* Shared pre-round hand guides: real recognition drives progress; animated guides never count as detections. */
export const READY_HOLD_MS=1800;
// Original relaxed ready stance. Targets are illustrative, never a fixed wrist pose.
const figure=()=>`<svg class="fruit-position-figure" viewBox="0 0 300 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <g stroke="currentColor" stroke-width="1.5" opacity=".58" stroke-linecap="round">
 <path d="M56 32H35v25 M244 32h21v25 M35 244v24h21 M265 244v24h-21"/>
 <path d="M150 22v8 M146 26h8 M150 276v8 M146 280h8" opacity=".65"/>
 </g>
 <g class="fruit-figure-body" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none">
 <path d="M150 31c-17 0-28 13-28 29 0 14 8 24 17 29l-1 6-24 6c-9 2-15 7-20 15l-19 31-23-15-9 15 31 25c7 5 13 3 17-3l19-24 5 37-6 28-14 40-15 8c-5 3-4 9 2 9h28c5 0 7-3 9-9l16-40 14-30 14 30 16 40c2 6 4 9 9 9h28c6 0 7-6 2-9l-15-8-14-40-6-28 5-37 19 24c4 6 10 8 17 3l31-25-9-15-23 15-19-31c-5-8-11-13-20-15l-24-6-1-6c9-5 17-15 17-29 0-16-11-29-28-29Z"/>
 </g>
 <g stroke="currentColor" stroke-width="1" stroke-dasharray="3 5" opacity=".37"><path d="M150 102v77 M119 125h62 M118 183h64"/></g>
 <g class="fruit-hand-target" data-side="left" transform="translate(46 140)"><circle r="12"/><circle class="fruit-hand-core" r="4.3"/><path class="fruit-hand-check" d="m-5 0 3 4 7-8"/></g>
 <g class="fruit-hand-target" data-side="right" transform="translate(254 140)"><circle r="12"/><circle class="fruit-hand-core" r="4.3"/><path class="fruit-hand-check" d="m-5 0 3 4 7-8"/></g>
 </svg>`;
export function recognitionRegions(players=1,width=.90){
 const n=players===2?2:1,margin=n===2?.025:(1-width)/2;
 return Array.from({length:n},(_,i)=>({left:i/n+margin,right:(i+1)/n-margin,top:.06,bottom:.88}));
}
export function insideRecognition(point,region,w,h){
 return !!point&&point.x>=region.left*w&&point.x<=region.right*w&&point.y>=region.top*h&&point.y<=region.bottom*h;
}
// Camera points are anatomical left/right; mirror maps their positions to the guide's screen sides.
export function recognitionHandFlags(hands,region,w,h,mirror){
 const expanded={left:Math.max(.005,region.left-.065),right:Math.min(.995,region.right+.065),top:.01,bottom:.96};
 const a=insideRecognition(hands?.[0],expanded,w,h),b=insideRecognition(hands?.[1],expanded,w,h);
 return mirror?[a,b]:[b,a];
}
const CSS=`
.fruit-recognition{position:absolute;inset:0;z-index:3;pointer-events:none}
.fruit-recognition[hidden]{display:none!important}
.fruit-recognition-box{position:absolute;border:1px solid #98d7e83b;border-radius:12px;box-shadow:inset 0 0 24px #8cd99b0a;color:#efffd9;transition:border-color .15s,background .15s}
.fruit-position-figure{position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);width:78%;height:78%;overflow:visible;color:#b5edff;filter:drop-shadow(0 1px 2px #071820);opacity:.93}
.fruit-figure-body{stroke-opacity:1}.fruit-figure-legs{opacity:.62}.fruit-figure-detail{opacity:.38}.fruit-recognition-box:nth-child(2) .fruit-position-figure{color:#8fddff}
.fruit-hand-target{color:#d9ffad;stroke:currentColor;fill:#0b1a25b3;stroke-width:2.5;transition:opacity .15s}.fruit-hand-target .fruit-hand-core{fill:currentColor;opacity:.72}.fruit-hand-check{opacity:0;stroke:#0c3120;stroke-width:2.8}
.fruit-hand-target[data-locked="true"]{color:#9cff9d;fill:#9cff9d;filter:drop-shadow(0 0 6px #9cff9d)}.fruit-hand-target[data-locked="true"] .fruit-hand-core{opacity:0}.fruit-hand-target[data-locked="true"] .fruit-hand-check{opacity:1}
.fruit-recognition-box:not([data-hands="2"]) .fruit-hand-target:not([data-locked="true"]){animation:fruit-hand-search 1.25s ease-in-out infinite alternate}
@keyframes fruit-hand-search{from{opacity:.48}to{opacity:1}}
.fruit-recognition-box .fruit-hand-count{position:absolute;top:auto;bottom:8px;font-variant-numeric:tabular-nums;color:#e8ffca}
.fruit-recognition-box[data-hands="2"] .fruit-hand-count{color:#a1ff9d}
.fruit-ready[data-region="true"]{top:auto;bottom:2.5%;transform:translateX(-50%);width:min(86%,680px);min-width:0}
.fruit-ready[data-region="true"] .fruit-ready-copy{font-size:clamp(12px,2.4vw,16px);padding:6px 10px;background:#10242ae8}
.fruit-ready[data-region="true"] .fruit-ready-guides{display:none!important}
@media(prefers-reduced-motion:reduce){.fruit-hand-target{animation:none!important}}
.fruit-recognition-box span{position:absolute;top:7px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:clamp(10px,2.4vw,16px);font-weight:850;background:#10242ae6;color:inherit;border-radius:8px;padding:4px 8px}
.fruit-recognition[data-ready="true"] .fruit-recognition-box{border-style:solid;border-color:#a1ff9d;background:#9bff8a08}
.fruit-recognition[data-ready="true"] .fruit-recognition-box span{color:#b4ff9a}
.fruit-ready{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:5;pointer-events:none;max-width:90%;width:max-content;min-width:min(200px,80%);text-align:center}
.fruit-ready[hidden],.fruit-ready-progress[hidden],.fruit-ready-guides[hidden]{display:none!important}
.fruit-ready-copy{background:#10242ae8;border:1px solid #c5f888a0;box-shadow:0 6px 20px #0007;border-radius:13px;color:#efffda;font-size:clamp(14px,3.8vw,22px);font-weight:850;line-height:1.26;padding:9px 14px;overflow-wrap:anywhere}
.fruit-ready-progress{height:9px;border:1px solid #d6ffaaa0;border-radius:12px;background:#102e22e6;box-shadow:0 2px 14px #0007;overflow:hidden;margin:6px 8px}
.fruit-ready-progress i{height:100%;display:block;width:0%;border-radius:11px;background:linear-gradient(90deg,#79d88b,#d9ffab);transition:width 80ms linear}
.fruit-ready-guides{display:grid;grid-template-columns:1fr;gap:12px;justify-items:center;filter:drop-shadow(0 2px 5px #000);margin-bottom:3px}
.fruit-ready[data-players="2"]{width:min(82%,640px);min-width:0}.fruit-ready[data-players="2"] .fruit-ready-guides{grid-template-columns:repeat(2,minmax(0,1fr));gap:7vw}
@media(prefers-reduced-motion:reduce){.fruit-ready-progress i{transition:none}}
`;
export function createFruitReady(stage,feedback){
 if(!document.getElementById('fruit-ready-style')){const style=document.createElement('style');style.id='fruit-ready-style';style.textContent=CSS;document.head.append(style)}
 const el=document.createElement('div');el.className='fruit-ready';el.hidden=true;el.innerHTML='<div class="fruit-ready-guides" aria-hidden="true" hidden></div><div class="fruit-ready-progress" role="progressbar" aria-label="Calibration" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i></div><div class="fruit-ready-copy" role="status" aria-live="polite"></div>';stage.append(el);
 const guides=el.firstElementChild,bar=guides.nextElementSibling,fill=bar.firstElementChild,copy=el.lastElementChild,stack=feedback?.closest('.ac-prompt-stack');if(stack)stack.style.setProperty('display','none','important');else if(feedback)feedback.hidden=true;
 const region=document.createElement('div');region.className='fruit-recognition';region.hidden=true;region.setAttribute('aria-hidden','true');stage.append(region);
 let mirrored=false,closed=false,players=0,regionStamp='',regionWidth=.90;
 function setRegion(visible, satisfied=false,width=.90,label='Erkennungsbereich'){
  if(closed)return;region.hidden=!visible;el.dataset.region=String(!!visible);if(!visible){clearHands();return}regionWidth=width;
  region.dataset.ready=String(!!satisfied);const stamp=[players,width,label].join(':');if(stamp===regionStamp)return;regionStamp=stamp;
  region.innerHTML=recognitionRegions(players,width).map((r,i)=>'<div class="fruit-recognition-box" style="left:'+r.left*100+'%;top:'+r.top*100+'%;width:'+(r.right-r.left)*100+'%;height:'+(r.bottom-r.top)*100+'%"><span>'+(players===2?'P'+(i+1)+' · ':'')+label+'</span>'+figure()+'<span class="fruit-hand-count">0 / 2</span></div>').join('');
 }
 
 function setHands(perPlayer,w,h,mirror=false){
  if(closed||region.hidden)return;const boxes=region.querySelectorAll('.fruit-recognition-box'),bounds=recognitionRegions(players,regionWidth);
  boxes.forEach((box,i)=>{const flags=recognitionHandFlags(perPlayer?.[i],bounds[i],w,h,mirror),count=Number(flags[0])+Number(flags[1]);box.dataset.hands=String(count);box.querySelectorAll('.fruit-hand-target').forEach((target,j)=>target.dataset.locked=String(flags[j]));box.querySelector('.fruit-hand-count').textContent=count+' / 2';});
 }
 function clearHands(){region.querySelectorAll('.fruit-recognition-box').forEach(box=>{box.dataset.hands='0';box.querySelectorAll('.fruit-hand-target').forEach(target=>target.dataset.locked='false');box.querySelector('.fruit-hand-count').textContent='0 / 2';})}
 function setPlayers(n){n=n===2?2:1;if(players===n)return;players=n;el.dataset.players=String(n);guides.innerHTML='';clearHands()}setPlayers(1);
 function show(text,progress=null){if(closed)return;if(!String(text||'').trim()){hide();return}if(copy.textContent!==text)copy.textContent=text;el.hidden=false;bar.hidden=progress===null||!Number.isFinite(progress);guides.hidden=bar.hidden;el.dataset.detecting=String(!bar.hidden&&progress>0);if(!bar.hidden){const p=Math.max(0,Math.min(100,progress*100));fill.style.width=p+'%';bar.setAttribute('aria-valuenow',String(Math.round(p)))}else{fill.style.width='0%';bar.setAttribute('aria-valuenow','0')}}
 function hide(){el.hidden=true;bar.hidden=true;guides.hidden=true;fill.style.width='0%';bar.setAttribute('aria-valuenow','0')}
 function mirror(enabled){mirrored=!!enabled;if(mirrored)show(feedback?.textContent||'')}
 const observer=new MutationObserver(()=>{if(mirrored)show(feedback?.textContent||'')});if(feedback)observer.observe(feedback,{subtree:true,childList:true,characterData:true});
 function dispose(){closed=true;observer.disconnect();el.remove();region.remove()}
 return {show,hide,mirror,setPlayers,setRegion,setHands,clearHands,dispose,element:el};
}
