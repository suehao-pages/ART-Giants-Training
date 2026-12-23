/* One pre-round prompt for every Fruit Ninja course and free-play mode.
 * Keep controls, actual camera errors and live recognition independent. */
export const READY_HOLD_MS=1800;
const CSS=`
.fruit-ready{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:5;pointer-events:none;max-width:84%;width:max-content;min-width:min(200px,80%);text-align:center}
.fruit-ready[hidden],.fruit-ready-progress[hidden]{display:none!important}
.fruit-ready-copy{background:#173f27ed;border:2px solid #c5f888;box-shadow:0 6px 20px #0007;border-radius:13px;color:#e5ffbd;font-size:clamp(16px,3.8vw,25px);font-weight:900;line-height:1.28;padding:9px 14px;overflow-wrap:anywhere}
.fruit-ready-progress{position:absolute;bottom:calc(100% + 9px);left:0;right:0;height:10px;border:1px solid #d6ffaaa0;border-radius:12px;background:#102e22e6;box-shadow:0 2px 14px #0007;overflow:hidden}
.fruit-ready-progress i{height:100%;display:block;width:0%;border-radius:11px;background:linear-gradient(90deg,#79d88b,#d9ffab);transition:width 80ms linear}
@media(prefers-reduced-motion:reduce){.fruit-ready-progress i{transition:none}}
`;
export function createFruitReady(stage,feedback){
 if(!document.getElementById('fruit-ready-style')){const style=document.createElement('style');style.id='fruit-ready-style';style.textContent=CSS;document.head.append(style)}
 const el=document.createElement('div');el.className='fruit-ready';el.hidden=true;el.innerHTML='<div class="fruit-ready-progress" role="progressbar" aria-label="Calibration" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i></div><div class="fruit-ready-copy" role="status" aria-live="polite"></div>';stage.append(el);
 const bar=el.firstElementChild,fill=bar.firstElementChild,copy=el.lastElementChild,stack=feedback?.closest('.ac-prompt-stack');if(stack)stack.style.setProperty('display','none','important');else if(feedback)feedback.hidden=true;
 let mirrored=false,closed=false;
 function show(text,progress=null){if(closed)return;if(!String(text||'').trim()){hide();return}if(copy.textContent!==text)copy.textContent=text;el.hidden=false;bar.hidden=progress===null||!Number.isFinite(progress);if(!bar.hidden){const p=Math.max(0,Math.min(100,progress*100));fill.style.width=p+'%';bar.setAttribute('aria-valuenow',String(Math.round(p)))}else{fill.style.width='0%';bar.setAttribute('aria-valuenow','0')}}
 function hide(){el.hidden=true;bar.hidden=true;fill.style.width='0%';bar.setAttribute('aria-valuenow','0')}
 function mirror(enabled){mirrored=!!enabled;if(mirrored)show(feedback?.textContent||'')}
 const observer=new MutationObserver(()=>{if(mirrored)show(feedback?.textContent||'')});if(feedback)observer.observe(feedback,{subtree:true,childList:true,characterData:true});
 function dispose(){closed=true;observer.disconnect();el.remove()}
 return {show,hide,mirror,dispose,element:el};
}
