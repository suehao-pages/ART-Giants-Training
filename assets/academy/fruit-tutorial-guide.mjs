/* V154: semantic annotations aligned to the original V152 tutorial footage. */
const W=960,H=540;
const poses=[{t: 0, cut: [0.402, 0.1251], ball: [0.5964, 0.3792]}, {t: 0.35, cut: [0.402, 0.1251], ball: [0.5964, 0.3792]}, {t: 1.05, cut: [0.3555, 0.3706], ball: [0.6028, 0.4505]}, {t: 1.35, cut: [0.3555, 0.3706], ball: [0.6028, 0.4505]}, {t: 2.05, cut: [0.3651, 0.1194], ball: [0.606, 0.4934]}, {t: 2.35, cut: [0.3651, 0.1194], ball: [0.606, 0.4934]}, {t: 3.2, cut: [0.402, 0.1251], ball: [0.5964, 0.3792]}];
export function tutorialPoints(t){
 const b=poses.findIndex(p=>p.t>=t);if(b<=0)return b===0?poses[0]:poses.at(-1);
 const a=poses[b-1],z=poses[b],u=(t-a.t)/(z.t-a.t),k=u*u*(3-2*u),lerp=(x,y)=>x.map((v,i)=>v+(y[i]-v)*k);
 return {cut:lerp(a.cut,z.cut),ball:lerp(a.ball,z.ball)};
}
export function createTutorialGuide(canvas,video,language='de'){
 const ctx=canvas.getContext('2d');let raf=0,mode='play',mirrored=false,closed=false;
 const tr=(de,en)=>language==='en'?en:de;
 const x=v=>(mirrored?1-v:v)*W,y=v=>v*H;
 function dot(p,color){ctx.save();ctx.translate(x(p[0]),y(p[1]));ctx.shadowColor=color;ctx.shadowBlur=15;ctx.strokeStyle=color;ctx.lineWidth=4;ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,0,13,0,2*Math.PI);ctx.stroke();ctx.beginPath();ctx.arc(0,0,5,0,2*Math.PI);ctx.fill();ctx.restore()}
 function arrowHead(a,b,color){const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);ctx.save();ctx.translate(b[0],b[1]);ctx.rotate(angle);ctx.strokeStyle=color;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-14,-9);ctx.lineTo(0,0);ctx.lineTo(-14,9);ctx.stroke();ctx.restore()}
 function label(s,cx,cy,color){ctx.font='800 24px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';const w=ctx.measureText(s).width+26;ctx.fillStyle='#10232aea';ctx.fillRect(cx-w/2,cy-19,w,38);ctx.fillStyle=color;ctx.fillText(s,cx,cy)}
 function render(){if(closed)return;ctx.clearRect(0,0,W,H);ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 if(mode==='play'){
  const {cut,ball}=tutorialPoints(video.currentTime||0),green='#d8ff99',blue='#6be4ff';
  // A diagonal swoop beside the cutting arm, away from the character.
  const a=[x(.27),y(.15)],c=[x(.17),y(.26)],b=[x(.21),y(.45)];
  ctx.strokeStyle=green;ctx.lineWidth=6;ctx.setLineDash([14,9]);ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(...c,...b);ctx.stroke();ctx.setLineDash([]);arrowHead(c,b,green);label(tr('Schneiden','Slice'),x(.20),y(.53),green);
  const u=[x(.70),y(.34)],d=[x(.70),y(.70)];ctx.strokeStyle=blue;ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(...u);ctx.lineTo(...d);ctx.stroke();arrowHead(d,u,blue);arrowHead(u,d,blue);label(tr('Dribbeln','Dribble'),x(.78),y(.52),blue);
  // V160 hand markers are rendered into the continuous 3D coach footage.
 }else{
  const c='#d8ff99',left=252,top=22,r=456,bottom=374;
  ctx.fillStyle='#06152155';ctx.fillRect(0,0,W,top);ctx.fillRect(0,bottom,W,H-bottom);ctx.fillRect(0,top,left,bottom-top);ctx.fillRect(left+r,top,W-left-r,bottom-top);
  ctx.strokeStyle=c;ctx.lineWidth=4;ctx.setLineDash([16,10]);ctx.strokeRect(left,top,r,bottom-top);ctx.setLineDash([]);
  dot([.342,.202],c);dot([.668,.202],c);label(tr('Erkennungsbereich','Recognition area'),350,42,c);
 }
 ctx.restore();raf=requestAnimationFrame(render)}
 function start(kind,mirror=false){stop();mode=kind;mirrored=mirror;render()}
 function stop(){cancelAnimationFrame(raf);raf=0;ctx.clearRect(0,0,W,H)}
 return {start,stop,dispose(){closed=true;stop()}};
}
