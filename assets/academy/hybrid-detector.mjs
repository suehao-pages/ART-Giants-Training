/* Shooting Lab: use expensive specialized detector only to locate a stationary rim.
   Continuous ball tracking uses existing lightweight MediaPipe. No video is sent anywhere. */
export function hybridDetector(fast,autoFactory){
 let auto=null,loading=null,locked=null,candidate=null,count=0,tries=0,closed=false,manualOnly=false,failed=false,manual=false,epoch=0;
 const closeAuto=()=>{try{Promise.resolve(auto?.close()).catch(()=>{})}catch{}auto=null};
 const getAuto=async()=>{if(auto)return auto;if(!loading){const version=epoch;loading=Promise.resolve().then(autoFactory).then(model=>{if(closed||version!==epoch){Promise.resolve(model.close?.()).catch(()=>{});return null}auto=model;return model}).catch(()=>{if(version===epoch)manualOnly=true;return null}).finally(()=>{loading=null})}return loading};
 const resetHoop=()=>{epoch++;closeAuto();locked=null;candidate=null;count=0;tries=0;manual=false;failed=false};
 const stopHoopSearch=()=>{epoch++;closeAuto();manual=true;locked=null};
 return {
  get manualHoop(){return manualOnly},get calibrationFailed(){return failed},
  resetHoop,stopHoopSearch,
  async detect(input){
   if(closed)return [];
   if(!locked&&!failed&&!manual&&!manualOnly){
    const version=epoch,model=await getAuto();if(closed)return [];if(version!==epoch||manual)return fast.detect(input);
    if(model){
     let hoops=[];try{const boxes=await model.detect(input);if(closed||version!==epoch)return [];hoops=boxes.filter(b=>/^(hoop|rim|basketball[ _-]?(rim|hoop))$/i.test(b.label)&&b.score>=.35&&b.width>.01&&b.height>0)}catch{manualOnly=true;closeAuto()}
     tries++;
     if(hoops.length===1){const h=hoops[0];if(candidate&&Math.hypot(candidate.x-h.x,candidate.y-h.y)<Math.max(.018,h.width*.30)){count++;candidate={...h,x:.65*candidate.x+.35*h.x,y:.65*candidate.y+.35*h.y,width:.65*candidate.width+.35*h.width,height:.65*candidate.height+.35*h.height}}else{count=1;candidate=h}
      if(count>=3){locked={...candidate,label:'hoop'};closeAuto()}else if(tries<6)return [{...h,label:'hoop'}];
     }else{count=0;candidate=null}
     if(!locked&&tries>=6){failed=true;closeAuto()}
    }
    if(!locked)return [];
   }
   const balls=await fast.detect(input);if(closed)return [];return locked?[...balls,locked]:balls;
  },
  close(){closed=true;epoch++;closeAuto();fast.close()}
 };
}
export async function createDetector({manual=false}={}){
 const fastModule=await import('./ball-fallback.mjs?v=134'),fast=await fastModule.createDetector();
 if(manual)return fast;
 return hybridDetector(fast,async()=>{const m=await import('./shot-model/detector.mjs?v=134');return m.createDetector()});
}
