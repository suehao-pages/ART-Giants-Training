/* Estimate palm centre using the Pose Landmarker's anatomical wrist and
 * reliable index/pinky/thumb landmarks. Never substitute elbow positions.
 * Falls back to the real wrist if finger landmarks are not reliable. */
const ok=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.48&&(p.presence??1)>=.48&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function palmPoint(raw,side,w,h,mirror=false){
 if(!Array.isArray(raw)||!(w>0&&h>0))return null;
 const i=side==='right'?1:0,pt=n=>ok(raw[n])?{x:(mirror?1-raw[n].x:raw[n].x)*w,y:raw[n].y*h}:null;
 const wrist=pt(15+i);if(!wrist)return null;
 const elbow=pt(13+i),shoulders=[pt(11),pt(12)],span=shoulders.every(Boolean)?dist(...shoulders):0;
 const limit=Math.max(h*.13,span*.7,elbow?dist(elbow,wrist)*.95:0);
 let fingers=[pt(17+i),pt(19+i),pt(21+i)].filter(p=>p&&dist(p,wrist)>=1.5&&dist(p,wrist)<=limit);
 if(fingers.length<2)return wrist;
 // Discard implausible spread between the fingers or collapsed point estimates.
 const a=fingers.reduce((s,p)=>({x:s.x+p.x/fingers.length,y:s.y+p.y/fingers.length}),{x:0,y:0});
 if(fingers.some(p=>dist(p,a)>Math.max(h*.07,span*.35)))return wrist;
 const point={x:wrist.x+(a.x-wrist.x)*.58,y:wrist.y+(a.y-wrist.y)*.58};
 return point;
}
