/* V169 — lightweight head-only overlay. The native camera stays visible.
 * Landmark positions are in the same cropped, mirrored space as the fruit field. */
const names=['Hoppy','Foxy','Rocky'],clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const good=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.38&&(p.presence??1)>=.38;
export function shoulderHead(raw,w,h,mirror=false){
 if(!raw?.length||!(w>0&&h>0)||!good(raw[11])||!good(raw[12]))return null;
 const pos=p=>({x:(mirror?1-p.x:p.x)*w,y:p.y*h});
 let a=pos(raw[11]),b=pos(raw[12]);if(a.x>b.x)[a,b]=[b,a];
 const dx=b.x-a.x,dy=b.y-a.y,span=Math.hypot(dx,dy);
 if(span<Math.max(14,h*.045)||span>w*.93)return null;
 const angle=clamp(Math.atan2(dy,dx),-.13,.13);
 // Normal to the shoulder line, upward, with restrained tilt.
 const shoulderX=(a.x+b.x)/2,shoulderY=(a.y+b.y)/2;
 const x=shoulderX+Math.sin(angle)*span*.46;
 const chin=shoulderY-Math.cos(angle)*span*.11;
 return {x,chin,width:span*.80,angle};
}
export function steadyHead(old,next,dt=70){
 if(!old)return next;
 const size=old.width,move=Math.hypot(next.x-old.x,next.chin-old.chin),dead=Math.max(1.5,size*.025);
 const fast=clamp((move-dead)/Math.max(size*.24,1),0,1);
 const alpha=clamp((1-Math.exp(-dt/120))+.42*fast,.15,.84);
 return {x:move>dead?old.x+(next.x-old.x)*alpha:old.x,chin:move>dead?old.chin+(next.chin-old.chin)*alpha:old.chin,
 width:Math.abs(next.width-old.width)>size*.045?old.width+(next.width-old.width)*.22:old.width,
 angle:Math.abs(next.angle-old.angle)>.025?old.angle+(next.angle-old.angle)*.22:old.angle};
}
export function createNinjaAvatar({stage,video,cameraCanvas,character='Foxy'}){
 const id=names.includes(character)?character:'Foxy',canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),images=new Map(),slots=[];let characters=[id,id];
 let dead=false,display=true,w=0,h=0,lastDraw=0;
 canvas.className='ninja-live-avatar';canvas.setAttribute('aria-hidden','true');
 canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;background:transparent;object-fit:fill';
 // Remove any inline hide from earlier avatar implementations; preserve normal native camera zoom/mirror.
 video.style.removeProperty('opacity');cameraCanvas?.style.removeProperty('opacity');
 stage.insertBefore(canvas,cameraCanvas?.nextSibling||null);
 function getImage(id){if(!images.has(id)){const image=new Image();image.src=new URL('ninja-'+id.toLowerCase()+'-head-v169.webp',import.meta.url).href;images.set(id,image)}return images.get(id)}
 function setCharacters(next){characters=[0,1].map(i=>names.includes(next?.[i])?next[i]:id);for(const ch of characters)getImage(ch)}
 setCharacters(characters);
 function update(raw,w0,h0,mirror,now){
  if(dead)return;if(w!==w0||h!==h0){slots.length=0;w=w0;h=h0}
  for(let i=0;i<Math.max(raw?.length||0,slots.length);i++){
   const next=shoulderHead(raw?.[i],w,h,mirror),old=slots[i];
   if(next){const fresh=old&&now-old.at<320;const target=steadyHead(fresh?old.target:null,next,fresh?Math.max(10,now-old.at):70);
    slots[i]={target,current:fresh?old.current:target,at:now}}
   else if(old&&now-old.at>320)slots[i]=null;
  }
 }
 function clear(){slots.length=0;lastDraw=0;ctx?.clearRect(0,0,canvas.width,canvas.height)}
 function draw(now,w0=w,h0=h){
  if(dead||!ctx||!display||!w0||!h0)return;
  if(w!==w0||h!==h0){slots.length=0;w=w0;h=h0}
  if(now-lastDraw<27)return;
  const dt=clamp(now-(lastDraw||now-33),1,100);lastDraw=now;
  const dpr=Math.min(globalThis.devicePixelRatio||1,1.5,1100/Math.max(w,h)),ww=Math.max(1,Math.round(w*dpr)),hh=Math.max(1,Math.round(h*dpr));
  if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh}
  ctx.setTransform(ww/w,0,0,hh/h,0,0);ctx.clearRect(0,0,w,h);
  const a=1-Math.exp(-dt/58);
  for(let i=0;i<slots.length;i++){const s=slots[i],image=getImage(characters[i]||characters[0]);if(!s||now-s.at>350||!image.complete||!image.naturalWidth)continue;
   const c=s.current,t=s.target;for(const k of ['x','chin','width','angle'])c[k]+=(t[k]-c[k])*a;
   const width=c.width,height=width*image.naturalHeight/image.naturalWidth;
   ctx.save();ctx.translate(c.x,c.chin);ctx.rotate(c.angle*.6);ctx.drawImage(image,-width/2,-height,width,height);ctx.restore();
  }
 }
 function setPhase(phase){display=['calibrating','confirmed','countdown','playing'].includes(phase);canvas.style.visibility=display?'visible':'hidden';if(!display)clear()}
 function dispose(){if(dead)return;dead=true;clear();canvas.remove()}
 return {update,draw,clear,setPhase,setCharacters,dispose,composite(){}};
}
