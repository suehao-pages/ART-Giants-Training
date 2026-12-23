/*
 * Experimental browser local basketball detector.
 * YOLOX-S 800 (ortizeg, Apache-2.0) via ONNX Runtime Web 1.22.0 (MIT).
 * Model card, license and immutable weights hash in SOURCES.txt.
 * No frame, video, audio or inference result is sent anywhere.
 */
import * as ort from './runtime/ort.wasm.min.mjs';

const SIZE=800, PIXELS=SIZE*SIZE, ROWS=13125, STRIDE=15;
const MODEL_URL='https://huggingface.co/ortizeg/basketball-yolox-s-800/resolve/0f420424e1f7574a471d8d7ff0ef20c83f2c1f24/yolox_s_basketball_800.onnx';
const MODEL_SHA256='dc5a5afe11ac75ba9c80f1975cb1f7dc8bc738a6a37a8a4ecfb78fa196b3b425';
const MODEL_BYTES=35902341;
const CACHE='hoopslot-shot-model-yolox-s-800-v1';
ort.env.wasm.numThreads=1; // Works on GitHub Pages without cross-origin isolation.
ort.env.wasm.proxy=false;
ort.env.wasm.wasmPaths=new URL('./runtime/',import.meta.url).href;

async function verified(buf){
 if(buf.byteLength!==MODEL_BYTES||!globalThis.crypto?.subtle)return false;
 const digest=await crypto.subtle.digest('SHA-256',buf);
 return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')===MODEL_SHA256;
}
async function loadWeights(url,progress){
 let cache=null;
 try{if(globalThis.caches)cache=await caches.open(CACHE)}catch{}
 const req=new Request(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});
 if(cache){
   try{
     const cached=await cache.match(req);
     if(cached){const b=await cached.arrayBuffer();if(await verified(b)){progress?.('cached');return b}await cache.delete(req)}
   }catch{}
 }
 progress?.('downloading');
 const response=await fetch(req);
 if(!response.ok)throw Error('Basketball model download failed ('+response.status+')');
 const bytes=await response.arrayBuffer();
 if(!await verified(bytes))throw Error('Basketball model checksum or size did not match');
 if(cache)try{await cache.put(req,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}}))}catch{}
 progress?.('verified');
 return bytes;
}
function boxIoU(a,b){
 const iw=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left)),ih=Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
 const intersect=iw*ih,areaA=(a.right-a.left)*(a.bottom-a.top),areaB=(b.right-b.left)*(b.bottom-b.top);
 return intersect/Math.max(1e-12,areaA+areaB-intersect)
}
function nms(candidates,threshold=.45,max=8){
 const result=[];
 candidates.sort((a,b)=>b.score-a.score);
 for(const c of candidates){if(result.some(v=>boxIoU(v,c)>threshold))continue; result.push(c); if(result.length>=max)break}
 return result;
}
function shapeOf(source){
 return {w:source.videoWidth||source.naturalWidth||source.width,h:source.videoHeight||source.naturalHeight||source.height};
}
/**
 * createDetector({modelURL?,scoreThreshold?,onProgress?}): Promise<Detector>
 * The optional modelURL is a same-hash mirror for self-hosting or testing.
 * detect(video, canvas or image) returns [{label:'ball'|'hoop', x,y,width,height,score,inBasket?}]
 * All coordinates are normalized to the ORIGINAL frame; x/y measure the center.
 * Optional inBasket is a model classification cue, NOT a made-shot determination.
 * Use sequential calls (await result) and await close() when leaving the session.
 */
export async function createDetector({modelURL=MODEL_URL,scoreThreshold=.25,onProgress}={}){
 const threshold=Number.isFinite(scoreThreshold)?Math.max(.05,Math.min(.95,scoreThreshold)):.25;
 const b=await loadWeights(modelURL,onProgress);onProgress?.('loading');
 const session=await ort.InferenceSession.create(b,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
 if(session.inputNames.length!==1||session.inputNames[0]!=='images'||session.outputNames[0]!=='output'){await session.release();throw Error('Unrecognized basketball model IO')}
 const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx){await session.release();throw Error('Canvas not available')}
 const input=new Float32Array(PIXELS*3);let closed=false,busy=null;
 function infer(source){
   const {w,h}=shapeOf(source);if(!(w>0&&h>0))return Promise.resolve([]);
   if(source.tagName==='VIDEO'&&source.readyState<2)return Promise.resolve([]);
   const r=Math.min(SIZE/w,SIZE/h),rw=Math.max(1,Math.floor(w*r)),rh=Math.max(1,Math.floor(h*r));
   ctx.fillStyle='rgb(114,114,114)';ctx.fillRect(0,0,SIZE,SIZE);
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';ctx.drawImage(source,0,0,rw,rh);
   const pixels=ctx.getImageData(0,0,SIZE,SIZE).data;
   for(let p=0,j=0;p<PIXELS;p++,j+=4){input[p]=pixels[j+2];input[p+PIXELS]=pixels[j+1];input[p+PIXELS*2]=pixels[j]}
   return (async()=>{
    const tensor=new ort.Tensor('float32',input,[1,3,SIZE,SIZE]);let result;
    try{
      result=await session.run({images:tensor});
      if(closed)return [];
      const y=result.output;
      if(y.dims.length!==3||y.dims[1]!==ROWS||y.dims[2]!==STRIDE)throw Error('Unexpected basketball model output shape');
      const d=y.data,balls=[],hoops=[];
      for(let j=0;j<d.length;j+=STRIDE){
        const objectness=d[j+4];if(!(objectness>=threshold))continue;
        // Exact published class indices: ball=0, ball-in-basket=1, rim=9.
        const ordinary=d[j+5]*objectness,inBasket=d[j+6]*objectness,hoop=d[j+14]*objectness,ball=Math.max(ordinary,inBasket);
        if(ball<threshold&&hoop<threshold)continue;
        const cx=d[j],cy=d[j+1],bw=d[j+2],bh=d[j+3];
        if(![cx,cy,bw,bh].every(Number.isFinite)||bw<=0||bh<=0||cx<0||cy<0||cx>rw||cy>rh)continue;
        const left=Math.max(0,(cx-bw/2)/rw),right=Math.min(1,(cx+bw/2)/rw),top=Math.max(0,(cy-bh/2)/rh),bottom=Math.min(1,(cy+bh/2)/rh);
        if(right<=left||bottom<=top)continue;
        const coords={x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top,left,right,top,bottom};
        if(ball>=threshold)balls.push({...coords,label:'ball',score:ball,...(inBasket>ordinary?{inBasket:true}:{})});
        if(hoop>=threshold)hoops.push({...coords,label:'hoop',score:hoop});
      }
      return [...nms(balls),...nms(hoops)].map(({left,right,top,bottom,...v})=>v);
    }finally{tensor.dispose?.();for(const t of Object.values(result||{}))t.dispose?.()}
   })();
 }
 return {
  async detect(source){if(closed)return [];if(busy)return [];busy=infer(source);try{return await busy}finally{busy=null}},
  async close(){if(closed)return;closed=true;try{await busy}catch{}await session.release();canvas.width=canvas.height=1}
 };
}
