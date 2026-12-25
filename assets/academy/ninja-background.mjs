/* V168: video stays on-device. Remove the selected player(s) using the existing
   pose segmentation masks and rebuild hidden pixels from a local clean plate.
   The unobstructed area is the current camera frame, not a virtual background. */
export function dilateMask(mask,w,h,r=2){
 const temp=new Uint8Array(mask.length),out=new Uint8Array(mask.length);
 for(let y=0;y<h;y++){let n=0;for(let x=0;x<w+r;x++){if(x<w&&mask[y*w+x])n++;if(x-2*r-1>=0&&mask[y*w+x-2*r-1])n--;if(x>=r)temp[y*w+x-r]=n>0?1:0}}
 for(let x=0;x<w;x++){let n=0;for(let y=0;y<h+r;y++){if(y<h&&temp[y*w+x])n++;if(y-2*r-1>=0&&temp[(y-2*r-1)*w+x])n--;if(y>=r)out[(y-r)*w+x]=n>0?1:0}}
 return out;
}
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.28&&(p.presence??1)>=.28;
function rectFallback(raw,w,h,m){
 const pp=(raw||[]).filter(finite);if(pp.length<4)return false;
 const a=raw[11],b=raw[12],span=finite(a)&&finite(b)?Math.hypot((a.x-b.x)*w,(a.y-b.y)*h):w*.12,pad=Math.max(5,span*.36);
 const x0=Math.max(0,Math.floor(Math.min(...pp.map(p=>p.x*w))-pad)),x1=Math.min(w-1,Math.ceil(Math.max(...pp.map(p=>p.x*w))+pad));
 const y0=Math.max(0,Math.floor(Math.min(...pp.map(p=>p.y*h))-pad*1.3)),y1=finite(raw[27])&&finite(raw[28])?Math.min(h-1,Math.ceil(Math.max(...pp.map(p=>p.y*h))+pad)):h-1;
 for(let y=y0;y<=y1;y++)m.fill(1,y*w+x0,y*w+x1+1);return true;
}
export function poseMask(mask,raw,w,h){
 const m=new Uint8Array(w*h);let valid=false;
 try{const mw=mask?.width,mh=mask?.height,a=mask?.getAsFloat32Array?.();if(mw>0&&mh>0&&a?.length>=mw*mh){let hit=0;for(let y=0;y<h;y++){const row=Math.min(mh-1,Math.floor((y+.5)*mh/h))*mw;for(let x=0;x<w;x++){if(a[row+Math.min(mw-1,Math.floor((x+.5)*mw/w))]>.20){m[y*w+x]=1;hit++}}}valid=hit>Math.max(4,w*h*.001)}}catch{}
 if(valid){
  const ls=raw?.[11],rs=raw?.[12],span=finite(ls)&&finite(rs)?Math.hypot((ls.x-rs.x)*w,(ls.y-rs.y)*h):h*.12;
  const disk=(x,y,r)=>{const lo=Math.max(0,Math.floor(y-r)),hi=Math.min(h-1,Math.ceil(y+r));for(let j=lo;j<=hi;j++){const d=Math.sqrt(Math.max(0,r*r-(j-y)**2)),a=Math.max(0,Math.floor(x-d)),b=Math.min(w-1,Math.ceil(x+d));if(a<=b)m.fill(1,j*w+a,j*w+b+1)}};
  for(const i of [0,15,16,17,18,19,20,21,22,27,28,29,30,31,32]){const p=raw?.[i];if(finite(p))disk(p.x*w,p.y*h,Math.max(2,span*(i===0?.34:.12)))}
  return {mask:dilateMask(m,w,h,Math.max(2,Math.round(h*.025))),segmented:true}
 }
 if(!rectFallback(raw,w,h,m))return null;
 return {mask:dilateMask(m,w,h,2),segmented:false};
}
export function fillOccluded(rgb,selected,all,plate,w,h){
 const n=w*h,known=plate.known,colors=plate.colors,output=new Uint8ClampedArray(n*4),queue=new Int32Array(n),visited=new Uint8Array(n);let head=0,tail=0;
 // Relearn only visible background. Never retain detected bystanders as clean plate.
 for(let i=0;i<n;i++){const j=i*4;if(!all[i]){
   if(known[i]){for(let c=0;c<3;c++)colors[j+c]=Math.round(colors[j+c]*.65+rgb[j+c]*.35)}else{for(let c=0;c<3;c++)colors[j+c]=rgb[j+c];known[i]=1}
  }
  if(!all[i]){for(let c=0;c<3;c++)output[j+c]=rgb[j+c];visited[i]=1;queue[tail++]=i}
  else if(known[i]){for(let c=0;c<3;c++)output[j+c]=colors[j+c];visited[i]=1;queue[tail++]=i}
 }
 // Spatial fill for regions never observed. No source pixels inside unknown player.
 const push=(i,from)=>{if(visited[i])return;visited[i]=1;const a=i*4,b=from*4;output[a]=output[b];output[a+1]=output[b+1];output[a+2]=output[b+2];queue[tail++]=i};
 while(head<tail){const i=queue[head++],x=i%w,y=(i/w)|0;if(x>0)push(i-1,i);if(x<w-1)push(i+1,i);if(y>0)push(i-w,i);if(y<h-1)push(i+w,i)}
 // Smooth synthetic areas only, leave previously photographed clean plate intact.
 for(let pass=0;pass<2;pass++){const tmp=output.slice();for(let i=0;i<n;i++){if(!selected[i]||known[i])continue;const x=i%w,y=(i/w)|0,ids=[i];if(x>0)ids.push(i-1);if(x<w-1)ids.push(i+1);if(y>0)ids.push(i-w);if(y<h-1)ids.push(i+w);for(let c=0;c<3;c++)output[i*4+c]=visited[i]?Math.round(ids.reduce((s,k)=>s+tmp[k*4+c],0)/ids.length):[30,43,56][c]}}
 for(let i=0;i<n;i++)output[i*4+3]=selected[i]?255:0;return output;
}
export function createNinjaBackground(stage,before){
 const canvas=document.createElement('canvas'),s=document.createElement('canvas'),patch=document.createElement('canvas');canvas.className='ninja-live-background';canvas.setAttribute('aria-hidden','true');
 canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;object-fit:fill!important';canvas.style.setProperty('background','#101b29','important');stage.insertBefore(canvas,before);
 const ctx=canvas.getContext('2d',{alpha:false}),small=s.getContext('2d',{willReadFrequently:true}),pc=patch.getContext('2d');let plate=null,rev=null,deleted=false;
 const clear=()=>{plate=null;rev=null;ctx.fillStyle='#101b29';ctx.fillRect(0,0,canvas.width,canvas.height)};
 function update(frame,result,selected,mirror,revision,now){
  if(deleted||!frame||!ctx||!small||!pc)return;
  // Freeze latest clean composite if a reliable person is temporarily lost.
  const detected=result?.landmarks||[],masks=result?.segmentationMasks||[];
  if(!detected.length)return;
  const fw=frame.width,fh=frame.height;if(!(fw>0&&fh>0))return;
  const ratio=Math.min(1,960/Math.max(fw,fh)),w=Math.max(2,Math.round(fw*ratio)),h=Math.max(2,Math.round(fh*ratio)),sr=Math.min(1,200/Math.max(fw,fh)),sw=Math.max(8,Math.round(fw*sr)),sh=Math.max(8,Math.round(fh*sr));
  if(!plate||rev!==revision||s.width!==sw||s.height!==sh){s.width=sw;s.height=sh;patch.width=sw;patch.height=sh;plate={known:new Uint8Array(sw*sh),colors:new Uint8ClampedArray(sw*sh*4)};rev=revision}
  const targets=(selected||[]).filter(Boolean),ids=new Set(targets.map(p=>detected.indexOf(p)).filter(i=>i>=0));
  // Unknown lock during calibration/reacquisition: suppress every detected candidate rather than expose the player.
  if(!ids.size||ids.size!==targets.length||(selected||[]).some(p=>!p))detected.forEach((_,i)=>ids.add(i));
  const all=new Uint8Array(sw*sh),chosen=new Uint8Array(sw*sh);let done=0;
  for(let i=0;i<detected.length;i++){const pm=poseMask(masks[i],detected[i],sw,sh);if(!pm){if(ids.has(i))return;continue}
    if(ids.has(i))done++;for(let j=0;j<all.length;j++){if(pm.mask[j]){all[j]=1;if(ids.has(i))chosen[j]=1}}
  }
  if(!done)return;
  small.drawImage(frame,0,0,sw,sh);const data=small.getImageData(0,0,sw,sh).data;
  // Large background changes (phone moved) invalidate the old clean plate.
  let seen=0,moved=0;for(let i=0;i<all.length;i+=7)if(!all[i]&&plate.known[i]){seen++;const j=i*4;if(Math.abs(data[j]-plate.colors[j])+Math.abs(data[j+1]-plate.colors[j+1])+Math.abs(data[j+2]-plate.colors[j+2])>115)moved++}
  if(seen>60&&moved/seen>.57){plate.known.fill(0)}
  const out=fillOccluded(data,chosen,all,plate,sw,sh),patchData=pc.createImageData(sw,sh);patchData.data.set(out);pc.putImageData(patchData,0,0);
  // Paint source and immediately cover player's full dilated silhouette in the same frame.
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.setTransform(mirror?-1:1,0,0,1,mirror?w:0,0);ctx.drawImage(frame,0,0,w,h);ctx.imageSmoothingEnabled=true;ctx.drawImage(patch,0,0,w,h);ctx.setTransform(1,0,0,1,0,0);

 }
 function safeUpdate(...a){try{update(...a)}catch{/* Keep the previous composite; never reveal native video. */}}
 function setPhase(phase){canvas.style.visibility=['tutorial','demo','result'].includes(phase)?'hidden':'visible';if(['tutorial','demo','result','preview','loading'].includes(phase))clear()}
 function dispose(){deleted=true;clear();canvas.remove()}
 clear();return {update:safeUpdate,clear,setPhase,dispose};
}
