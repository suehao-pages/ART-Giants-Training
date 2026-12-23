/* Experimental local acoustic transient detection. Never emits audio samples:
 * only the audio-clock timestamp of a candidate low-frequency impact. */
class BounceImpactProcessor extends AudioWorkletProcessor {
 constructor(){super();this.window=Math.max(128,Math.round(sampleRate*.025));this.n=0;this.ss=0;this.loSS=0;this.peak=0;this.lp=0;this.dc=0;this.floor=.004;this.warm=0;this.prev=.004;this.last=-10;this.alpha=1-Math.exp(-2*Math.PI*320/sampleRate);this.dcAlpha=1-Math.exp(-2*Math.PI*45/sampleRate);}
 process(inputs){const channel=inputs[0]?.[0];if(!channel)return true;for(let i=0;i<channel.length;i++){
  const sample=channel[i];this.dc+=this.dcAlpha*(sample-this.dc);const x=sample-this.dc;this.lp+=this.alpha*(x-this.lp);this.ss+=x*x;this.loSS+=this.lp*this.lp;this.peak=Math.max(this.peak,Math.abs(x));
  if(++this.n<this.window)continue;
  const rms=Math.sqrt(this.ss/this.n),low=Math.sqrt(this.loSS/this.n),ratio=low/(rms+1e-8),t=(currentFrame+i)/sampleRate;
  if(this.warm<24){this.warm++;this.floor+=.08*(Math.min(rms,.09)-this.floor)}
  else{
   // Short rising, low-frequency-rich thud; not a basketball classifier. Reject sustained sound.
   const impact=rms>Math.max(.009,this.floor*3.1)&&rms>Math.max(.007,this.prev*1.65)&&ratio>.38&&this.peak>rms*1.6;
   if(impact&&t-this.last>.16){this.last=t;this.port.postMessage({time:t})}
   if(!impact)this.floor+= (rms<this.floor?.10:.012)*(Math.min(rms,.06)-this.floor);
  }
  this.prev=rms;this.n=0;this.ss=0;this.loSS=0;this.peak=0;
 }return true}
}
registerProcessor('hoopslot-bounce-impact',BounceImpactProcessor);
