// Manual rim calibration fallback using the already shipped on-device EfficientDet-Lite0.
const base=new URL('.',import.meta.url);
export async function createDetector(){
 const m=await import('./vision_bundle.mjs'),files=await m.FilesetResolver.forVisionTasks(new URL('wasm',base).href);
 const detector=await m.ObjectDetector.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('efficientdet_lite0.tflite',base).href,delegate:'CPU'},runningMode:'VIDEO',scoreThreshold:.30,categoryAllowlist:['sports ball'],maxResults:4});
 let last=0;
 return {manualHoop:true,async detect(input){
  const w=input.videoWidth||input.width,h=input.videoHeight||input.height;if(!w||!h)return[];
  last=Math.max(last+.01,performance.now());
  return (detector.detectForVideo(input,last).detections||[]).flatMap(d=>{
   const b=d.boundingBox,c=d.categories.find(c=>c.categoryName==='sports ball'&&c.score>=.3);
   return c?[{label:'ball',x:(b.originX+b.width/2)/w,y:(b.originY+b.height/2)/h,width:b.width/w,height:b.height/h,score:c.score}]:[];
  });
 },close(){detector.close()}};
}
