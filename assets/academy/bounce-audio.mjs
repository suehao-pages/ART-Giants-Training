/* Optional microphone; no uploads, recordings, or raw audio retention. Worklet runs
 * independently of synchronous vision inference; camera-only remains the default. */
const workletURL=new URL('./bounce-audio-worklet.js?v=139',import.meta.url).href;
export function createBounceAudio({onState=()=>{},now=()=>performance.now()}={}){
 let generation=0,ctx=null,stream=null,source=null,processor=null,mute=null,status='off',last=null,ignoreUntil=0;
 const stopTracks=s=>s?.getTracks?.().forEach(t=>{try{t.stop()}catch{}});
 function state(value){status=value;onState(value)}
 function cleanup(){generation++;last=null;ignoreUntil=0;const old=ctx;for(const node of [source,processor,mute])try{node?.disconnect()}catch{}if(processor)processor.port.onmessage=null;stopTracks(stream);ctx=stream=source=processor=mute=null;if(old&&old.state!=='closed')try{old.close().catch(()=>{})}catch{}}
 function stop(){cleanup();state('off')}
 async function start(){if(status==='requesting'||status==='on')return status==='on';cleanup();const token=generation;state('requesting');let late=null,timer;
  try{
   const C=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!C||!globalThis.AudioWorkletNode||!navigator.mediaDevices?.getUserMedia)throw Error('unsupported');
   ctx=new C();if(!ctx.audioWorklet)throw Error('unsupported');const localCtx=ctx;
   // Call permission synchronously in the explicit Sound assist click, before awaits.
   const incoming=navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:true,noiseSuppression:false,autoGainControl:false,channelCount:1}}).then(s=>{if(token!==generation){stopTracks(s);throw Error('cancelled')}late=s;stream=s;return s});
   const resumed=localCtx.resume().catch(()=>{});
   const guard=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),25000)});
   await Promise.race([Promise.all([incoming,localCtx.audioWorklet.addModule(workletURL),resumed]),guard]);
   if(token!==generation){stopTracks(late);return false}
   if(localCtx.state!=='running')throw Error('suspended');
   source=localCtx.createMediaStreamSource(stream);processor=new AudioWorkletNode(localCtx,'hoopslot-bounce-impact',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});mute=localCtx.createGain();mute.gain.value=0;
   processor.port.onmessage=e=>{if(token!==generation||status!=='on')return;const t=Number(e.data?.time),clock=now();if(!Number.isFinite(t))return;const eventAt=clock-Math.max(0,(localCtx.currentTime-t)*1000);if(eventAt>=ignoreUntil&&clock-eventAt<1000)last=eventAt};
   source.connect(processor);processor.connect(mute);mute.connect(localCtx.destination);
   for(const track of stream.getAudioTracks())track.addEventListener('ended',()=>{if(token===generation){cleanup();state('unavailable')}},{once:true});
   state('on');return true;
  }catch{if(token===generation){cleanup();state('unavailable')}else stopTracks(late);return false}finally{clearTimeout(timer)}
 }
 function suppress(ms=650){last=null;ignoreUntil=now()+ms}
 function latest(at=now()){return status==='on'&&last!==null&&last<=at&&at-last<=1000?last:null}
 return {start,stop,suppress,latest,get status(){return status}};
}
