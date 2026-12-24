/* Shared pre-round hand guides: real recognition drives progress; animated guides never count as detections. */
export const READY_HOLD_MS=1800;
const PALM=`<svg viewBox="0 0 100 120" aria-hidden="true"><path d="M34 111 33 91 C24 83 19 74 13 61 Q8 50 14 46 Q19 42 25 51 L34 64 30 20 Q30 11 36 11 Q42 10 43 20 L47 49 48 10 Q49 3 55 4 Q61 4 61 12 L61 47 67 15 Q69 8 75 10 Q80 12 78 20 L73 51 84 32 Q89 26 94 30 Q98 34 94 41 L84 67 Q83 84 70 94 L70 111 Z" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 64 Q43 58 51 67 M42 80 Q55 69 70 76 M36 104 H67" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".55"/></svg>`;
const handPair=n=>`<div class="fruit-ready-pair"><div class="fruit-ready-hands">${PALM}${PALM}</div><b>${n?'P'+n:''}</b></div>`;
const CSS=`
.fruit-ready{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:5;pointer-events:none;max-width:90%;width:max-content;min-width:min(200px,80%);text-align:center}
.fruit-ready[hidden],.fruit-ready-progress[hidden],.fruit-ready-guides[hidden]{display:none!important}
.fruit-ready-copy{background:#10242ae8;border:1px solid #c5f888a0;box-shadow:0 6px 20px #0007;border-radius:13px;color:#efffda;font-size:clamp(14px,3.8vw,22px);font-weight:850;line-height:1.26;padding:9px 14px;overflow-wrap:anywhere}
.fruit-ready-progress{height:9px;border:1px solid #d6ffaaa0;border-radius:12px;background:#102e22e6;box-shadow:0 2px 14px #0007;overflow:hidden;margin:6px 8px}
.fruit-ready-progress i{height:100%;display:block;width:0%;border-radius:11px;background:linear-gradient(90deg,#79d88b,#d9ffab);transition:width 80ms linear}
.fruit-ready-guides{display:grid;grid-template-columns:1fr;gap:12px;justify-items:center;filter:drop-shadow(0 2px 5px #000);margin-bottom:3px}
.fruit-ready[data-players="2"]{width:min(82%,640px);min-width:0}.fruit-ready[data-players="2"] .fruit-ready-guides{grid-template-columns:repeat(2,minmax(0,1fr));gap:7vw}
.fruit-ready-pair{display:grid;justify-items:center;gap:3px;min-width:0;color:#e3ffa3}.fruit-ready-pair:nth-child(2){color:#9ce7ff}.fruit-ready-pair b{font-size:clamp(13px,3vh,20px);font-weight:900;color:inherit;line-height:1}.fruit-ready-pair b:empty{display:none}
.fruit-ready-hands{display:flex;align-items:center;justify-content:center;gap:clamp(8px,2.4vw,25px);animation:fruit-hands-waver 1.65s ease-in-out infinite alternate;transform-origin:center}.fruit-ready-hands svg{width:clamp(47px,12vh,94px);height:auto;max-width:33vw;filter:drop-shadow(0 0 5px currentColor)}.fruit-ready-hands svg:first-child{transform:scaleX(-1)}.fruit-ready[data-players="2"] .fruit-ready-hands svg{width:clamp(32px,9vh,76px);max-width:17vw}
.fruit-ready[data-detecting="true"] .fruit-ready-hands{animation:none;opacity:.72}.fruit-ready[data-detecting="true"] .fruit-ready-pair{color:#d5ff9f}
@keyframes fruit-hands-waver{0%{transform:translate(-7px,3px) rotate(-5deg)}100%{transform:translate(7px,-4px) rotate(5deg)}}
@media(prefers-reduced-motion:reduce){.fruit-ready-progress i{transition:none}.fruit-ready-hands{animation:none}}
`;
export function createFruitReady(stage,feedback){
 if(!document.getElementById('fruit-ready-style')){const style=document.createElement('style');style.id='fruit-ready-style';style.textContent=CSS;document.head.append(style)}
 const el=document.createElement('div');el.className='fruit-ready';el.hidden=true;el.innerHTML='<div class="fruit-ready-guides" aria-hidden="true" hidden></div><div class="fruit-ready-progress" role="progressbar" aria-label="Calibration" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i></div><div class="fruit-ready-copy" role="status" aria-live="polite"></div>';stage.append(el);
 const guides=el.firstElementChild,bar=guides.nextElementSibling,fill=bar.firstElementChild,copy=el.lastElementChild,stack=feedback?.closest('.ac-prompt-stack');if(stack)stack.style.setProperty('display','none','important');else if(feedback)feedback.hidden=true;
 let mirrored=false,closed=false,players=0;
 function setPlayers(n){n=n===2?2:1;if(players===n)return;players=n;el.dataset.players=String(n);guides.innerHTML=n===2?handPair(1)+handPair(2):handPair(0)}setPlayers(1);
 function show(text,progress=null){if(closed)return;if(!String(text||'').trim()){hide();return}if(copy.textContent!==text)copy.textContent=text;el.hidden=false;bar.hidden=progress===null||!Number.isFinite(progress);guides.hidden=bar.hidden;el.dataset.detecting=String(!bar.hidden&&progress>0);if(!bar.hidden){const p=Math.max(0,Math.min(100,progress*100));fill.style.width=p+'%';bar.setAttribute('aria-valuenow',String(Math.round(p)))}else{fill.style.width='0%';bar.setAttribute('aria-valuenow','0')}}
 function hide(){el.hidden=true;bar.hidden=true;guides.hidden=true;fill.style.width='0%';bar.setAttribute('aria-valuenow','0')}
 function mirror(enabled){mirrored=!!enabled;if(mirrored)show(feedback?.textContent||'')}
 const observer=new MutationObserver(()=>{if(mirrored)show(feedback?.textContent||'')});if(feedback)observer.observe(feedback,{subtree:true,childList:true,characterData:true});
 function dispose(){closed=true;observer.disconnect();el.remove()}
 return {show,hide,mirror,setPlayers,dispose,element:el};
}
