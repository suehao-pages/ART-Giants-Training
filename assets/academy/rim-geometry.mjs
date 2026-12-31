/* Independent local, conservative appearance cue for a dark metal rim with
   colored mesh. It does NOT rely on one pixel color or identify every hoop.
   Other baskets use the learned model. No screen overlays enter the camera frame. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function sumRect(ii,W,x,y,x2,y2){return ii[y2*W+x2]-ii[y*W+x2]-ii[y2*W+x]+ii[y*W+x]}
function morph(mask,w,h,r,erode){
 const W=w+1,ii=new Uint32Array(W*(h+1)),out=new Uint8Array(w*h);
 for(let y=0;y<h;y++){let n=0;for(let x=0;x<w;x++){n+=mask[y*w+x];ii[(y+1)*W+x+1]=ii[y*W+x+1]+n}}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const l=Math.max(0,x-r),t=Math.max(0,y-r),rr=Math.min(w,x+r+1),bb=Math.min(h,y+r+1),n=sumRect(ii,W,l,t,rr,bb);
  out[y*w+x]=erode?(n===(rr-l)*(bb-t)?1:0):(n>0?1:0)
 }
 return out;
}
export function geometryRims(data,w,h){
 if(!data||w<240||h<180||data.length!==w*h*4)return [];
 const mask=new Uint8Array(w*h),gray=new Uint8Array(w*h);
 for(let i=0,k=0;i<mask.length;i++,k+=4){
  const r=data[k],g=data[k+1],b=data[k+2];gray[i]=Math.round(.299*r+.587*g+.114*b);
  // Exclude bright UI-green and large field surfaces via component/texture tests.
  mask[i]=i/w<h*.70&&g-r>7&&g-b>3&&g>15&&g<185?1:0;
 }
 const r=Math.max(1,Math.round(w/480)),closed=morph(morph(mask,w,h,r,false),w,h,r,true),seen=new Uint8Array(w*h),queue=new Int32Array(w*h),out=[];
 const L=(x,y)=>gray[clamp(Math.round(y),0,h-1)*w+clamp(Math.round(x),0,w-1)];
 for(let i=0;i<closed.length;i++){
  if(!closed[i]||seen[i])continue;
  let head=0,tail=0,minX=w,minY=h,maxX=0,maxY=0;seen[i]=1;queue[tail++]=i;
  while(head<tail){
   const q=queue[head++],x=q%w,y=Math.floor(q/w);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
   for(const v of [x>0?q-1:-1,x<w-1?q+1:-1,y>0?q-w:-1,y<h-1?q+w:-1])if(v>=0&&closed[v]&&!seen[v]){seen[v]=1;queue[tail++]=v}
  }
  const nw=maxX-minX+1,nh=maxY-minY+1,cx=(minX+maxX)/2;
  if(nw<Math.max(14,w*.018)||nw>w*.20||nh<nw*.62||nh>nw*1.65||minY<nw*.20||minY>h*.59||cx<nw||cx>w-nw)continue;
  let green=0,light=0,dark=0,trans=0;
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const q=y*w+x;green+=mask[q];light+=gray[q]>145;dark+=gray[q]<100;if(x>minX&&Math.abs(gray[q]-gray[q-1])>32)trans++}
  const area=nw*nh,density=green/area;if(density<.13||density>.68||light/area<.13||dark/area<.12||trans/area<.075)continue;
  // Validate a real dark elliptical metal edge just above the mesh and a
  // brighter backboard-like neighborhood. Scan modest offsets/ellipse shapes,
  // not a hard-coded screen coordinate.
  let best=null;
  for(const offX of [-.10,0,.10])for(const offY of [-.27,-.18,-.09,0])for(const rw of [1.05,1.20,1.35])for(const rh of [.16,.23,.30]){
   const x=cx+offX*nw,y=minY+offY*nw,ww=nw*rw,hh=ww*rh;
   if(y-hh/2<1)continue;
   let votes=0,contrast=0,upper=0,lower=0,board=0;
   for(let j=0;j<20;j++){
    const t=j*Math.PI/10,cs=Math.cos(t),sn=Math.sin(t),xx=x+cs*ww/2,yy=y+sn*hh/2;
    const edge=Math.min(L(xx,yy),L(xx,yy+1),L(xx,yy-1)),outer=L(x+cs*(ww/2+2),y+sn*(hh/2+3)),inner=L(x+cs*(ww/2-2),y+sn*Math.max(1,hh/2-3));
    const diff=Math.max(outer,inner)-edge;
    if(edge<120&&diff>12){votes++;if(sn<0)upper++;else lower++;contrast+=Math.min(70,diff)}
    if(j<10)board+=L(x+(j-4.5)*nw*.12,y-nw*.5);
   }
   const q=votes/20*.63+contrast/(20*70)*.37;
   if(votes>=10&&upper>=4&&lower>=3&&board/10>105&&(!best||q>best.q))best={x,y,ww,hh,q};
  }
  if(best&&best.q>=.39)out.push({label:'hoop',x:best.x/w,y:best.y/h,width:best.ww/w,height:best.hh/h,score:.58+Math.min(.26,best.q*.32),geometry:true});
 }
 return out.sort((a,b)=>b.score-a.score).slice(0,4)
}
export function createGeometrySearch(){
 let canvas=null,ctx=null;
 return input=>{
  if(!canvas){canvas=document.createElement('canvas');ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})}
  const sw=input.videoWidth||input.width,sh=input.videoHeight||input.height;
  if(!sw||!sh)return [];
  const scale=Math.min(1,960/Math.max(sw,sh));canvas.width=Math.round(sw*scale);canvas.height=Math.round(sh*scale);ctx.drawImage(input,0,0,canvas.width,canvas.height);
  return geometryRims(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)
 };
}
