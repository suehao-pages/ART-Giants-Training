/* Automatic search uses full frame then overlapping enlarged crops. It locks
   only a stable, distinct rim over repeated frames; ball inference stays local. */
import {createGeometrySearch} from './rim-geometry.mjs?v=180';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const isHoop=b=>/^(hoop|rim|basket|basketball[ _-]?(rim|hoop))$/i.test(b.label||'');
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function hybridDetector(fast,autoFactory){
 let auto=null,loading=null,locked=null,tracks=[],tries=0,closed=false,manualOnly=false,failed=false,manual=false,epoch=0;
 const crops=[[0,0,1,1],[0,0,.62,.73],[.38,0,.62,.73],[.19,0,.62,.73],[0,.27,.62,.73],[.38,.27,.62,.73]];
 let canvas=null,ctx=null,geometry=createGeometrySearch(),geoCandidate=null,geoVotes=0,geoScans=0;
 const closeAuto=()=>{try{Promise.resolve(auto?.close()).catch(()=>{})}catch{}auto=null};
 const getAuto=async()=>{if(auto)return auto;if(!loading){const version=epoch;loading=Promise.resolve().then(autoFactory).then(model=>{if(closed||version!==epoch){Promise.resolve(model.close?.()).catch(()=>{});return null}auto=model;return model}).catch(()=>{if(version===epoch)manualOnly=true;return null}).finally(()=>{loading=null})}return loading};
 const resetHoop=()=>{epoch++;closeAuto();locked=null;tracks=[];tries=0;manual=false;failed=false;manualOnly=false;geoCandidate=null;geoVotes=geoScans=0;fast.reset?.()};
 const stopHoopSearch=()=>{epoch++;closeAuto();manual=true;locked=null;fast.reset?.()};
 return {
  get manualHoop(){return manualOnly},get calibrationFailed(){return failed},resetHoop,stopHoopSearch,
  async detect(input,hints={}){
   if(closed)return [];
   if(!locked&&!manual&&geoScans<5){
    geoScans++;
    let g=[];try{g=geometry(input)}catch{}
    if(g.length===1){
     const h=g[0];if(geoCandidate&&dist(geoCandidate,h)<Math.max(.014,h.width*.30)){geoVotes++;geoCandidate={...h,x:.5*geoCandidate.x+.5*h.x,y:.5*geoCandidate.y+.5*h.y,width:.5*geoCandidate.width+.5*h.width,height:.5*geoCandidate.height+.5*h.height}}
     else{geoCandidate=h;geoVotes=1}
     if(geoVotes>=3){locked={...geoCandidate,locked:true}}
     else if(geoScans<5)return [{...geoCandidate,locked:false}];
    }else{geoCandidate=null;geoVotes=0}
    if(!locked&&geoScans<3)return [];
   }
   if(!locked&&!failed&&!manual&&!manualOnly){
    const version=epoch,model=await getAuto();if(closed)return [];if(version!==epoch||manual)return fast.detect(input,hints);
    if(model){
     let hoops=[];const w=input.videoWidth||input.width,h=input.videoHeight||input.height;
     // Once one plausible target exists, aim the next crop at it; otherwise sweep all six windows.
     const best=tracks.slice().sort((a,b)=>b.votes-a.votes||b.box.score-a.box.score)[0];
     let r=crops[tries%crops.length];
     if(best&&tries%3!==0){const bw=clamp(best.box.width*6,.38,.72),bh=clamp(best.box.height*9,.50,.84);r=[clamp(best.box.x-bw/2,0,1-bw),clamp(best.box.y-bh/2,0,1-bh),bw,bh]}
     try{
      let inp=input;
      if(r[2]<1||r[3]<1){if(!canvas){canvas=document.createElement('canvas');ctx=canvas.getContext('2d',{alpha:false})}canvas.width=Math.max(2,Math.round(w*r[2]));canvas.height=Math.max(2,Math.round(h*r[3]));ctx.drawImage(input,r[0]*w,r[1]*h,r[2]*w,r[3]*h,0,0,canvas.width,canvas.height);inp=canvas}
      const boxes=await model.detect(inp);if(closed||version!==epoch)return [];
      hoops=boxes.filter(b=>isHoop(b)&&b.score>=.25&&b.width>.01&&b.height>0).map(b=>({...b,label:'hoop',x:r[0]+b.x*r[2],y:r[1]+b.y*r[3],width:b.width*r[2],height:b.height*r[3]}))
        .filter(b=>b.x>b.width/2&&b.x<1-b.width/2&&b.y>b.height/2&&b.y<1-b.height/2&&b.width<.5);
     }catch{manualOnly=true;closeAuto()}
     tries++;
     const updated=new Set();
     for(const h of hoops.sort((a,b)=>b.score-a.score)){
      let match=tracks.filter(q=>!updated.has(q)&&dist(q.box,h)<Math.max(.022,h.width*.45)&&h.width/q.box.width>.5&&h.width/q.box.width<2).sort((a,b)=>dist(a.box,h)-dist(b.box,h))[0];
      if(!match){match={box:{...h},votes:0,last:tries};tracks.push(match)}
      match.votes++;match.last=tries;match.box={...h,x:.55*match.box.x+.45*h.x,y:.55*match.box.y+.45*h.y,width:.55*match.box.width+.45*h.width,height:.55*match.box.height+.45*h.height,score:Math.max(match.box.score,h.score)};
      updated.add(match);
     }
     tracks=tracks.filter(q=>tries-q.last<=10).sort((a,b)=>b.votes-a.votes||b.box.width*b.box.score-a.box.width*a.box.score).slice(0,8);
     const a=tracks[0],b=tracks[1];
     if(a&&a.votes>=3&&a.last===tries&&(!b||a.votes>=b.votes+2||a.box.width>1.55*b.box.width)){
      locked={...a.box,score:Math.max(.31,a.box.score),locked:true};closeAuto()
     }else if(tries>=30){failed=true;closeAuto()}
     else if(a&&a.last===tries)return [{...a.box,score:Math.max(.31,a.box.score),locked:false}];
    }
    if(!locked&&!failed&&!manualOnly)return [];
   }
   const balls=await fast.detect(input,{...hints,rim:locked||hints.rim});if(closed)return [];return locked?[...balls,locked]:balls;
  },
  close(){closed=true;epoch++;closeAuto();fast.close();if(canvas)canvas.width=canvas.height=1}
 };
}
export async function createDetector({manual=false}={}){
 const fastModule=await import('./ball-fallback.mjs?v=180'),fast=await fastModule.createDetector();
 // Even when the user chooses manual, keep the same detector, but avoid the
 // expensive automatic search until explicitly requested again.
 const hybrid=hybridDetector(fast,async()=>{const m=await import('./shot-model/detector.mjs?v=134');return m.createDetector({scoreThreshold:.20})});
 if(manual)hybrid.stopHoopSearch();return hybrid;
}
