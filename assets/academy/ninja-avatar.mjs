import {createNinjaBackground} from './ninja-background.mjs?v=168';
/* V167: low-poly, textured, GPU-skinned Meshy avatars. Tracking stays local.
   Input is the already selected/locked MediaPipe pose; no second detector. */
const names=['Hoppy','Foxy','Rocky'],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,n)=>a.map(x=>x*n),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=(a,f=V(1))=>len(a)>1e-5?mul(a,1/len(a)):f,mid=(a,b)=>mul(add(a,b),.5),mix=(a,b,t)=>add(a,mul(sub(b,a),t));
function basis(d,ref=V(0,0,1)){const x=unit(d),z=unit(sub(ref,mul(x,dot(ref,x))),Math.abs(x[1])<.9?unit(cross(x,V(0,1,0))):unit(cross(x,V(1))));return [x,unit(cross(z,x)),z]}
function matrix(a,p,source,target,scales){const c=[0,1,2].map(k=>target.reduce((s,v,i)=>add(s,mul(v,source[i][k]*scales[i])),V()));const shift=sub(p,add(add(mul(c[0],a[0]),mul(c[1],a[1])),mul(c[2],a[2])));return new Float32Array([...c[0],0,...c[1],0,...c[2],0,...shift,1])}
function segment(a,b,p,q,scale,forward=V(0,0,1),stretch=true){const d=sub(b,a),e=sub(q,p),l=Math.max(.001,len(d));return matrix(a,p,basis(d),basis(e,forward),[stretch?clamp(len(e)/l,scale*.32,scale*2.9):scale,scale,scale])}
const point=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
const translated=(m,a,p)=>{const copy=new Float32Array(m),d=sub(p,point(m,a));for(let i=0;i<3;i++)copy[12+i]+=d[i];return copy};
const good=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.38&&(p.presence??1)>=.38&&p.x>-.28&&p.x<1.28&&p.y>-.35&&p.y<1.65;
export function trackedPoints(raw,w,h,mirror){
 if(!raw?.length||!(w>0&&h>0))return null;
 const at=i=>good(raw[i])?V((mirror?1-raw[i].x:raw[i].x)*w,(1-raw[i].y)*h,clamp(-(raw[i].z||0)*w*.36,-h*.25,h*.25)):null;
 // In selfie mode the visible avatar is reflected anatomically, not its texture.
 const a=mirror?12:11,b=mirror?11:12;
 const ls=at(a),rs=at(b);if(!ls||!rs||Math.hypot(ls[0]-rs[0],ls[1]-rs[1])<h*.025)return null;
 const shoulder=mid(ls,rs),span=Math.max(h*.07,len(sub(ls,rs))),side=unit(sub(ls,rs)),down=unit(V(side[1],-side[0],0),V(0,-1,0));
 const p={ls,rs,nose:at(0)},get=(left,i)=>at(i+(mirror?(left?1:0):(left?0:1)));
 for(const [k,left,s] of [['l',true,1],['r',false,-1]]){
  const sh=left?ls:rs;
  p[k+'h']=get(left,23)||add(add(shoulder,mul(down,span*1.25)),mul(side,s*span*.3));
  p[k+'e']=get(left,13)||add(sh,mul(down,span*.7));
  p[k+'w']=get(left,15)||add(p[k+'e'],mul(down,span*.66));
  p[k+'p']=get(left,19)||add(p[k+'w'],mul(unit(sub(p[k+'w'],p[k+'e']),down),span*.19));
  p[k+'k']=get(left,25)||add(p[k+'h'],add(mul(down,span*1.05),mul(side,s*span*.16)));
  p[k+'a']=get(left,27)||add(p[k+'k'],mul(down,span*1.1));
  p[k+'f']=get(left,31)||add(p[k+'a'],V(0,-span*.15,span*.18));
 }
 return p;
}
/* Hysteresis/deadband: keep the previous stable target until movement exceeds
   a size-relative threshold. Fast intentional sweeps get a much quicker response. */
export function filterPose(previous,measured,h,dt=70){
 if(!previous)return measured;const q={};
 for(const k of Object.keys(measured)){const a=previous[k],b=measured[k];if(!b){q[k]=a||null;continue}if(!a){q[k]=b;continue}
  const hand=k.endsWith('w')||k.endsWith('p'),arm=k.endsWith('e'),legs=/^[lr][kaf]$/.test(k);
  const dead=h*(hand?.006:arm?.008:legs?.012:.011);const d=sub(b,a),distance=Math.hypot(d[0],d[1],d[2]*.55);
  if(distance<=dead){q[k]=a;continue}
  const speed=(distance-dead)/Math.max(20,dt)*1000/h,fast=clamp(speed/1.35,0,1);
  const base=hand?.45:arm?.35:legs?.22:.20,alpha=base+(1-base)*fast*.91;
  const effective=(distance-dead*.45)/distance;q[k]=mix(a,b,clamp(alpha*effective,0,1));
 }
 return q;
}
export function skinMatrices(bones,p,w,h){
 const index=new Map(bones.map((b,i)=>[b.name,i])),rest=n=>bones[index.get(n)]?.pivot,output=new Array(bones.length);
 const put=(n,m)=>{const i=index.get(n);if(i!==undefined)output[i]=m};
 const shp=mid(p.ls,p.rs),hip=mid(p.lh,p.rh),s0=mid(rest('LeftArm'),rest('RightArm')),h0=mid(rest('LeftUpLeg'),rest('RightUpLeg'));
 const x=unit(sub(p.ls,p.rs)),up=sub(shp,hip),y=unit(sub(up,mul(x,dot(up,x))),V(0,1,0)),z=unit(cross(x,y),V(0,0,1));
 const sx=clamp(len(sub(p.ls,p.rs))/len(sub(rest('LeftArm'),rest('RightArm'))),h*.35,h*3.8),sy=clamp(len(up)/Math.max(.05,len(sub(s0,h0))),h*.35,h*3.8),scale=clamp(Math.sqrt(sx*sy),h*.45,h*2.4);
 const torso=matrix(h0,hip,[V(1),V(0,1),V(0,0,1)],[x,y,z],[sx,sy,scale]);
 for(const n of ['Hips','Spine','Spine1','Spine2','Neck','Head','LeftShoulder','RightShoulder'])put(n,torso);
 if(p.nose){
  const a=rest('Neck'),b=rest('Head'),q=point(torso,a),delta=sub(p.nose,q),headDir=unit(add(mul(y,Math.max(scale*.04,dot(delta,y))),add(mul(x,clamp(dot(delta,x),-scale*.065,scale*.065)),mul(z,clamp(dot(delta,z),-scale*.025,scale*.025)))),y),target=add(q,mul(headDir,Math.max(scale*.025,len(sub(point(torso,b),q)))));
  put('Head',segment(a,b,q,target,scale*.76,z,false));
 }
 for(const [side,k] of [['Left','l'],['Right','r']]){
  const n=s=>side+s,sh=p[k==='l'?'ls':'rs'],el=p[k+'e'],wr=p[k+'w'],pa=p[k+'p'],hp=p[k+'h'],kn=p[k+'k'],an=p[k+'a'],ft=p[k+'f'];
  const arm=rest(n('Arm')),fore=rest(n('ForeArm')),hand=rest(n('Hand'));
  put(n('Arm'),segment(arm,fore,sh,el,scale*.83,z));put(n('ForeArm'),segment(fore,hand,el,wr,scale*.79,z));
  const child=bones.find(b=>b.name===n('HandMiddle1'))?.pivot||add(hand,mul(unit(sub(hand,fore)),.04));
  put(n('Hand'),segment(hand,child,wr,pa,scale*.84,z,false));
  const thigh=rest(n('UpLeg')),shin=rest(n('Leg')),foot=rest(n('Foot')),toe=rest(n('ToeBase'));
  put(n('UpLeg'),segment(thigh,shin,hp,kn,scale*.85,z));put(n('Leg'),segment(shin,foot,kn,an,scale*.82,z));
  const footDir=add(mul(z,scale*.05),add(mul(y,-scale*.012),mul(x,clamp(dot(sub(ft,an),x),-scale*.025,scale*.025))));const fm=segment(foot,toe||add(foot,V(0,0,.03)),an,add(an,footDir),scale*.88,y,false);put(n('Foot'),fm);if(toe)put(n('ToeBase'),fm);
 }
 // Accessory bones, ears, fingers and tail inherit their nearest driven bone.
 const resolve=i=>output[i]||(output[i]=bones[i].parent>=0?resolve(bones[i].parent):torso);
 const data=new Float32Array(bones.length*16);for(let i=0;i<bones.length;i++)data.set(resolve(i),i*16);return data;
}
const vertex=`#version 300 es
precision highp float;precision highp int;
in vec3 aPos;in vec3 aNormal;in vec2 aUV;in uvec4 aJoint;in vec4 aWeight;
uniform highp sampler2D uBones;uniform vec2 uSize;
out vec2 vUV;out vec3 vNormal;
mat4 bone(uint j){int i=int(j);return mat4(texelFetch(uBones,ivec2(0,i),0),texelFetch(uBones,ivec2(1,i),0),texelFetch(uBones,ivec2(2,i),0),texelFetch(uBones,ivec2(3,i),0));}
void main(){mat4 m=bone(aJoint.x)*aWeight.x+bone(aJoint.y)*aWeight.y+bone(aJoint.z)*aWeight.z+bone(aJoint.w)*aWeight.w;vec4 p=m*vec4(aPos,1.);gl_Position=vec4(p.x/uSize.x*2.-1.,p.y/uSize.y*2.-1.,clamp(-p.z/(2.*uSize.y),-.95,.95),1.);vUV=aUV;vNormal=normalize(mat3(m)*aNormal);}`;
const fragment=`#version 300 es
precision mediump float;in vec2 vUV;in vec3 vNormal;uniform sampler2D uTexture;out vec4 outColor;
void main(){vec3 n=normalize(vNormal);float light=.72+.28*max(0.,dot(n,normalize(vec3(-.25,.65,1.))));float rim=pow(1.-abs(n.z),2.)*.10;outColor=vec4(texture(uTexture,vUV).rgb*light+rim,1.);}`;
function program(gl){const make=(t,s)=>{const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};const v=make(gl.VERTEX_SHADER,vertex),f=make(gl.FRAGMENT_SHADER,fragment),p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
async function loadAsset(id,signal){
 const r=await fetch(new URL('ninja-avatar-'+id.toLowerCase()+'-v167.bin',import.meta.url),{signal});if(!r.ok)throw Error('Avatar unavailable');const b=await r.arrayBuffer(),n=new DataView(b).getUint32(0,true),m=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),base=4+n;
 const get=(k,T)=>{const [off,l]=m.parts[k];return new T(b,base+off,l/T.BYTES_PER_ELEMENT)};
 const img=new Blob([get('texture',Uint8Array)],{type:'image/jpeg'});let bitmap;
 if(typeof createImageBitmap==='function'){try{bitmap=await createImageBitmap(img)}catch{}}
 if(!bitmap){const url=URL.createObjectURL(img);try{bitmap=await new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=url})}finally{URL.revokeObjectURL(url)}}
 return {...m,position:get('position',Float32Array),normal:get('normal',Float32Array),uv:get('uv',Float32Array),joint:get('joint',Uint8Array),weight:get('weight',Float32Array),index:get('index',Uint16Array),bitmap};
}
function gpuAsset(gl,p,a){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const buffers=[];for(const [attr,key,size,integer] of [['aPos','position',3,false],['aNormal','normal',3,false],['aUV','uv',2,false],['aJoint','joint',4,true],['aWeight','weight',4,false]]){const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a[key],gl.STATIC_DRAW);const loc=gl.getAttribLocation(p,attr);gl.enableVertexAttribArray(loc);if(integer)gl.vertexAttribIPointer(loc,size,gl.UNSIGNED_BYTE,0,0);else gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0)}
 const ib=gl.createBuffer();buffers.push(ib);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,a.index,gl.STATIC_DRAW);const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,a.bitmap);a.bitmap.close?.();gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.generateMipmap(gl.TEXTURE_2D);
 const bt=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,bt);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,4,a.bones.length,0,gl.RGBA,gl.FLOAT,null);return {vao,buffers,tex,bt,bones:a.bones,count:a.index.length};
}
export function createNinjaAvatar({stage,video,cameraCanvas,character='Foxy',language='de'}){
 const id=names.includes(character)?character:'Foxy',ac=new AbortController(),en=language==='en',canvas=document.createElement('canvas'),status=document.createElement('div'),slots=[];let gl=null,p=null,gpu=null,dead=false,lastDraw=0,w=0,h=0,display=true,failed=false;
 canvas.className='ninja-live-avatar';canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,#263d55 0%,#142436 56%,#0b1421 100%);object-fit:fill';
 canvas.style.setProperty('background','transparent','important');status.setAttribute('role','status');status.style.cssText='position:absolute;top:8%;left:50%;transform:translateX(-50%);z-index:2;max-width:85%;color:#eaf3ff;background:#172b3de8;border:1px solid #7691a9;border-radius:12px;padding:7px 12px;font-size:12px;text-align:center;pointer-events:none';status.hidden=true;
 // Visibility, not display:none: the camera element still decodes frames for pose inference.
 video.style.setProperty('opacity','0','important');cameraCanvas?.style.setProperty('opacity','0','important');stage.insertBefore(canvas,cameraCanvas?.nextSibling||null);stage.append(status);const background=createNinjaBackground(stage,canvas);const placeholder=stage.querySelector('.ac-camera-placeholder');if(placeholder)placeholder.style.zIndex='2';
 const say=s=>{status.textContent=s;status.hidden=!s||!display};
 function fail(){failed=true;say(en?'3D unavailable · hand tracking remains active':'3D nicht verfügbar · Handerkennung bleibt aktiv')}
 try{gl=canvas.getContext('webgl2',{alpha:true,antialias:false,preserveDrawingBuffer:false,powerPreference:'low-power'});if(!gl)throw Error('WebGL2');p=program(gl);gl.useProgram(p);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.uniform1i(gl.getUniformLocation(p,'uTexture'),0);gl.uniform1i(gl.getUniformLocation(p,'uBones'),1);
 say(en?'Loading ninja…':'Ninja wird geladen…');
 loadAsset(id,ac.signal).then(a=>{if(dead){a.bitmap.close?.();return}gpu=gpuAsset(gl,p,a);say('');draw(performance.now(),w,h,true)}).catch(()=>{if(!dead)fail()});
 }catch{fail()}
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!dead){gpu=null;fail()}});
 function update(raw,w0,h0,mirror,now){if(dead)return;w=w0;h=h0;for(let i=0;i<Math.max(raw?.length||0,slots.length);i++){const pt=trackedPoints(raw?.[i],w,h,mirror);if(pt){const old=slots[i];const fresh=old&&now-old.at<400&&old.target;const target=filterPose(fresh?old.target:null,pt,h,fresh?now-old.at:70);slots[i]={target,current:fresh?old.current:target,at:now}}else if(slots[i]&&now-slots[i].at>240)slots[i].target=null}}
 function clear(){slots.length=0;lastDraw=0;if(gl&&!gl.isContextLost()){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}}
 function render(now,w0=w,h0=h,force=false){if(dead||!gl||!gpu||!display||!w0||!h0||(!force&&now-lastDraw<30))return;const dt=Math.min(100,Math.max(1,now-(lastDraw||now-33)));lastDraw=now;w=w0;h=h0;const ratio=Math.min(1.35,globalThis.devicePixelRatio||1,900/Math.max(w,h)),ww=Math.max(1,Math.round(w*ratio)),hh=Math.max(1,Math.round(h*ratio));if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh}gl.viewport(0,0,ww,hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p);gl.uniform2f(gl.getUniformLocation(p,'uSize'),w,h);gl.bindVertexArray(gpu.vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,gpu.tex);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,gpu.bt);
 for(const s of slots){if(!s||!s.target||now-s.at>350)continue;const q={};for(const k in s.target){const t=s.target[k],c=s.current[k];q[k]=t&&c?mix(c,t,1-Math.exp(-dt/(k.endsWith('w')||k.endsWith('p')?27:k.endsWith('e')?45:85))):t}s.current=q;const mats=skinMatrices(gpu.bones,q,w,h);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,4,gpu.bones.length,gl.RGBA,gl.FLOAT,mats);gl.drawElements(gl.TRIANGLES,gpu.count,gl.UNSIGNED_SHORT,0)}
 }
 function draw(...args){if(failed)return;try{render(...args)}catch{fail()}}
 function setPhase(phase){background.setPhase(phase);display=!['tutorial','demo','result'].includes(phase);canvas.style.visibility=display?'visible':'hidden';status.hidden=!display||(!failed&&!!gpu);if(!display)clear()}
 function dispose(){if(dead)return;dead=true;background.dispose();ac.abort();clear();if(gl&&gpu){gl.deleteVertexArray(gpu.vao);gpu.buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteTexture(gpu.tex);gl.deleteTexture(gpu.bt)}if(gl&&p)gl.deleteProgram(p);canvas.remove();status.remove()}
 return {update,draw,clear,setPhase,dispose,composite:(frame,result,selected,mirror,revision,now)=>background.update(frame,result,selected,mirror,revision,now)};
}
