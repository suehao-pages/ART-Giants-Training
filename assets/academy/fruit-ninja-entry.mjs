const asset=name=>new URL(name,import.meta.url).href;
export const NINJAS=Object.freeze([
 {id:'Hoppy',color:'#67dfff',de:'Eis',en:'Ice'},
 {id:'Foxy',color:'#ff9b48',de:'Feuer',en:'Fire'},
 {id:'Rocky',color:'#c6f359',de:'Blitz',en:'Lightning'}
].map(n=>({...n,image:asset('ninja-'+n.id.toLowerCase()+'-pose-0-v169.webp'),action:asset('ninja-'+n.id.toLowerCase()+'-pose-1-v169.webp')})));
const poster=asset('ninja-splash-v169.webp');
export const DIFFICULTIES=Object.freeze([{id:'student',density:28,de:'Schüler',en:'Apprentice',color:'#83d9ec',detail:['Locker starten','A gentle start']},{id:'shinobi',density:56,de:'Shinobi',en:'Shinobi',color:'#a9e370',detail:['Schnelle Reaktionen','Quick reactions']},{id:'master',density:84,de:'Meister',en:'Master',color:'#f9a25b',detail:['Volle Konzentration','Full focus']}]);
export const MODES=Object.freeze([{id:'solo',de:'Solo',en:'Solo',sub:['1 Spieler','1 player'],icon:'Ⅰ'},{id:'team',de:'Team',en:'Team',sub:['2 Spieler · gemeinsam','2 players · together'],icon:'Ⅱ'},{id:'duel',de:'Duell',en:'Duel',sub:['2 Spieler · gegeneinander','2 players · versus'],icon:'VS'}]);
// A common impact at 1800 ms. Each fruit is launched at a different time,
 // with linear horizontal motion and constant downward acceleration.
export const CUT_MS=1800;
export const DART_START_MS=1480;
export const TOSS_FRUITS=Object.freeze([
 {id:'apple',x:13,y:58.88,size:17,launch:160,dx:9,spin:100,color:'#ef5258'},
 {id:'melon',x:36,y:53.36,size:25,launch:380,dx:-7,spin:-92,color:'#ff5d70'},
 {id:'peach',x:64,y:46.64,size:18,launch:690,dx:8,spin:110,color:'#ffb2a1'},
 {id:'orange',x:86,y:41.36,size:20,launch:870,dx:-10,spin:-85,color:'#ffac43'}
]);
const fruits=TOSS_FRUITS;
export function tossAt(f,u){
 const T=(CUT_MS-f.launch)/1000,t=T*Math.min(1,Math.max(0,u)),g=100,y0=100-f.y;
 const vy=-(y0+.5*g*T*T)/T;
 return {x:f.dx*(1-t/T),y:y0+vy*t+.5*g*t*t,angle:f.spin*(1-t/T),vy:vy+g*t};
}
const tossCSS=fruits.map(f=>{
 const frames=Array.from({length:31},(_,i)=>{const u=i/30,v=tossAt(f,u);return `${(u*100).toFixed(4)}%{visibility:visible;transform:translate(calc(-50% + ${v.x.toFixed(5)}vw),calc(-50% + ${v.y.toFixed(5)}vh)) rotate(calc(var(--tilt) + ${v.angle.toFixed(5)}deg));}`}).join('');
 return `@keyframes fn173-toss-${f.id}{${frames}} .fn169-film.run .fn172-fruit[data-fruit="${f.id}"]{animation:fn173-toss-${f.id} ${CUT_MS-f.launch}ms ${f.launch}ms linear forwards,fn172-fruit-fade .75s 2.8s both}`
}).join('');
const logo=()=>`<div class="fn172-logo" aria-label="Fruit Ninja"><span class="fn172-logo-fruit">FRUIT</span><span class="fn172-logo-ninja">NINJA</span></div>`;
const CSS=`
.fn169{position:fixed;inset:0;z-index:2147482000;background:#0a1322;color:#fff;isolation:isolate;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;overscroll-behavior:contain}
.fn169 *{box-sizing:border-box}.fn169 [hidden]{display:none!important}.fn169 button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}.fn169 button:focus-visible{outline:2px solid #fff;outline-offset:3px}
.fn169-film,.fn169-select,.fn172-page{position:absolute;inset:0;overflow:hidden}.fn169-film{background:#000}.fn169-poster{position:absolute;inset:0;background:#111b2b center/cover no-repeat;opacity:0;transform:scale(1.055)}
.fn169-film.run .fn169-poster{animation:fn172-reveal 2.75s 1.8s forwards}
@keyframes fn172-reveal{0%{opacity:1;clip-path:polygon(0 62%,100% 38%,100% 38%,0 62%);transform:scale(1.045)}100%{opacity:1;clip-path:polygon(0 0,100% 0,100% 100%,0 100%);transform:scale(1)}}
 .fn172-fruit{position:absolute;left:var(--x);top:var(--y);width:calc(var(--size)*1vmin);aspect-ratio:1;visibility:hidden;transform:translate(-50%,95vh);z-index:2;pointer-events:none;--tilt:-27deg}
@keyframes fn172-fruit-fade{to{opacity:0}}
${tossCSS}
.fn172-fruit img{position:absolute;width:100%;object-fit:contain;left:0;pointer-events:none}.fn172-whole{height:100%;inset:0;visibility:visible}.fn172-upper,.fn172-lower{visibility:hidden;height:65%}.fn172-upper{bottom:50%;object-position:center bottom}.fn172-lower{top:50%;object-position:center top}
.fn169-film.run .fn172-whole{animation:fn172-whole 1.8s steps(1,end) forwards}.fn169-film.run .fn172-upper{animation:fn172-upper 1.25s 1.8s ease-out forwards}.fn169-film.run .fn172-lower{animation:fn172-lower 1.25s 1.8s ease-out forwards}
@keyframes fn172-whole{from{visibility:visible}to{visibility:hidden}}@keyframes fn172-upper{0%{visibility:visible;transform:translateY(8%)}100%{visibility:visible;transform:translate(-24%,-125%) rotate(-24deg)}}@keyframes fn172-lower{0%{visibility:visible;transform:translateY(-8%)}100%{visibility:visible;transform:translate(31%,110%) rotate(28deg)}}
 .fn172-dart{position:absolute;width:clamp(125px,39vmin,270px);height:auto;max-height:22vmin;object-fit:contain;left:-25%;top:68%;transform:translate(-50%,-50%) rotate(-27deg);opacity:0;z-index:5;pointer-events:none;filter:drop-shadow(0 0 4px #d9eaff) drop-shadow(0 3px 4px #101c34)}
.fn169-film.run .fn172-dart{animation:fn173-dart ${CUT_MS-DART_START_MS}ms ${DART_START_MS}ms linear forwards}
@keyframes fn173-dart{0%{left:-22%;top:67.28%;opacity:0}4%{opacity:1}95%{opacity:1}100%{left:122%;top:32.72%;opacity:0}}
/* The bright cut appears only AFTER the synchronized impact. Never before it. */
.fn172-slash{position:absolute;inset:0;z-index:4;clip-path:polygon(0 61.6%,100% 37.6%,100% 38.4%,0 62.4%);background:#fff;opacity:0}.fn169-film.run .fn172-slash{animation:fn173-flash .42s 1.8s forwards}@keyframes fn173-flash{0%{opacity:.9}100%{opacity:0}}
.fn172-juice{position:absolute;inset:0;pointer-events:none;z-index:3}.fn172-juice i{position:absolute;left:var(--x);top:var(--y);width:var(--r);height:var(--r);background:var(--color);border-radius:55% 40%;opacity:0;box-shadow:0 0 3px #ffd4b8}.fn169-film.run .fn172-juice i{animation:fn172-splatter .65s 1.8s ease-out both}@keyframes fn172-splatter{5%{opacity:.9}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.25)}}
.fn172-logo{position:relative;width:min(88vw,425px);margin:0 auto;text-align:center;isolation:isolate;font-weight:1000;font-family:Impact,'Arial Black',system-ui,sans-serif;line-height:.98;letter-spacing:.015em;transform:rotate(-5deg);filter:drop-shadow(0 5px 4px #0009);padding:0 12px 9px}
.fn172-logo span{display:block;white-space:nowrap;transform:skewX(-7deg);paint-order:stroke fill;line-height:1.04}.fn172-logo-fruit{font-size:clamp(42px,11vw,75px);color:#ffe7b0;-webkit-text-stroke:5px #132238;text-shadow:3px 4px #be6d32}.fn172-logo-ninja{font-size:clamp(55px,14vw,100px);color:#fff3dd;-webkit-text-stroke:6px #14243a;text-shadow:4px 5px #ca7839,7px 8px #132238;letter-spacing:.025em;overflow:visible}
.fn172-logo::after{content:'';position:absolute;left:11%;right:7%;bottom:3px;height:7px;transform:skewX(-22deg);background:#f4a052;clip-path:polygon(0 35%,100% 0,90% 100%,2% 72%)}
.fn169-film>.fn172-logo{position:absolute;left:50%;top:max(5%,env(safe-area-inset-top));opacity:0;transform:translate(-50%,-160%) rotate(-5deg);z-index:6}.fn169-film.run>.fn172-logo{animation:fn172-logo-drop .9s 4.15s cubic-bezier(.15,.83,.3,1.08) both}@keyframes fn172-logo-drop{0%{opacity:0;transform:translate(-50%,-155%) rotate(-8deg) scale(.8)}100%{opacity:1;transform:translate(-50%,0) rotate(-5deg)}}
.fn169-skip,.fn169-back,.fn169-replay{position:absolute;z-index:8;color:#faf3de;border:1px solid #ead7ac6b;background:#101b2cdd;min-height:44px;padding:8px 14px;border-radius:7px;font-size:13px!important;font-weight:850!important;box-shadow:0 3px 0 #070c15;backdrop-filter:blur(8px)}
.fn169-skip{bottom:calc(16px + env(safe-area-inset-bottom));right:16px}.fn169-back{left:16px;top:calc(12px + env(safe-area-inset-top))}.fn169-replay{right:16px;top:calc(12px + env(safe-area-inset-top))}
.fn169-select{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:calc(65px + env(safe-area-inset-top)) 12px calc(17px + env(safe-area-inset-bottom));background:radial-gradient(ellipse at 50% 40%,#223951,#0b1524 69%,#060b12);gap:clamp(7px,2vh,17px)}
.fn169-select::before{content:'';position:absolute;inset:0;background:linear-gradient(150deg,#ffffff06 1%,transparent 22%,#0004 61%,transparent 62%),repeating-linear-gradient(165deg,transparent 0 69px,#ffffff03 70px 72px);pointer-events:none}
.fn169-select h2{position:relative;margin:0;font-size:clamp(22px,6.6vw,35px);font-style:italic;font-weight:950;letter-spacing:-.06em;text-transform:uppercase;text-align:center;color:#fff;text-shadow:3px 3px #0009}
.fn169-roster{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;width:min(100%,760px);flex:1;max-height:min(65vh,600px);min-height:0;gap:4px;position:relative}
.fn169-card{color:white;border:0;border-radius:14px;min-width:0;min-height:0;background:transparent;position:relative;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;isolation:isolate;padding:0 0 12px;overflow:visible}
.fn169-card::before{content:'';position:absolute;inset:9% 5% 0;z-index:-1;border:1px solid #ffffff1f;border-radius:9px 9px 18px 18px;transform:skewY(-7deg);background:linear-gradient(155deg,#ffffff0b,#0a1422 83%);transition:box-shadow .3s,border .3s,background .3s}
.fn169-card[aria-pressed=true]::before{border-color:var(--element);box-shadow:0 0 20px color-mix(in srgb,var(--element) 30%,transparent),inset 0 0 25px color-mix(in srgb,var(--element) 15%,transparent);background:linear-gradient(156deg,color-mix(in srgb,var(--element) 23%,#132438),#0a1422 83%)}
 .fn169-figure{position:relative;width:100%;flex:1;min-height:0;display:grid;place-items:center;transform-origin:center 53%;transform:translateY(-7%);transition:transform .65s cubic-bezier(.2,.8,.2,1);z-index:0;filter:drop-shadow(0 7px 5px #000a)}
.fn169-figure img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center 42%;pointer-events:none;transition:opacity .28s ease}.fn169-action{opacity:0}.fn169-card[aria-pressed=true] .fn169-figure{transform:translateY(-7%) scale(1.12);transition-duration:.21s}.fn169-card[aria-pressed=true] .fn169-action{opacity:1;transition-duration:.13s}.fn169-card[aria-pressed=true] .fn169-idle{opacity:0;transition-duration:.13s}.fn169-card[aria-pressed=true]{z-index:2}
.fn169-card strong{position:relative;font-size:clamp(17px,5.1vw,30px);letter-spacing:-.07em;font-weight:950;font-style:italic;margin-top:3px}
.fn169-card .fn169-check{display:none;position:absolute;right:5px;bottom:7px;width:20px;aspect-ratio:1;place-items:center;background:var(--element);color:#0a1720;border-radius:50%;font-weight:1000;font-size:12px}.fn169-card[aria-pressed=true] .fn169-check{display:grid}
.fn169-confirm:disabled{opacity:.42;cursor:default}

.fn172-page{display:flex;flex-direction:column;align-items:center;padding:calc(64px + env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom));gap:16px;background:radial-gradient(ellipse at 68% 28%,#38505d,#142438 64%,#080f1d);overflow:auto}
.fn172-page::before,.fn169-select::before{content:'';position:absolute;inset:0;background:linear-gradient(155deg,#ffffff06 10%,transparent 11% 35%,#0002 36% 58%,transparent 59%),repeating-linear-gradient(165deg,transparent 0 69px,#ffffff03 70px 72px);pointer-events:none}
.fn172-menu{background:linear-gradient(0deg,#07111df5 0%,#091424a0 33%,transparent 66%),var(--poster) center/cover no-repeat;justify-content:space-between}
.fn172-menu .fn172-logo{margin-top:0}.fn172-menulinks{width:min(100%,480px);display:grid;gap:12px;margin:0 auto;z-index:1}
.fn172-title{position:relative;text-align:center;font-style:italic;font-weight:950;letter-spacing:-.03em;color:#ffebbe;font-size:clamp(26px,7vw,38px);margin:5px 0;text-shadow:0 3px #101824;text-transform:uppercase}
.fn172-tile,.fn172-choice,.fn172-player{position:relative;border:0;color:#eaf1f9;isolation:isolate;background:none;text-align:left;padding:13px 15px;min-height:62px;display:flex;align-items:center;gap:12px}
.fn172-tile::before,.fn172-choice::before,.fn172-player::before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(110deg,#344a60,#162739);border:1.5px solid #8299a7;border-radius:9px;transform:skewX(-6deg);box-shadow:0 5px 0 #081321,0 8px 18px #0006;transition:background .16s,transform .15s,border .15s}
.fn172-tile:active::before,.fn172-choice:active::before{transform:skewX(-6deg) translateY(3px);box-shadow:0 2px 0 #081321}
.fn172-choice .fn173-illustrated{width:clamp(43px,13vw,68px);min-width:0;height:clamp(43px,13vw,68px);border:0;background:transparent;filter:drop-shadow(0 3px 3px #0007);display:grid;place-items:center}.fn172-choice .fn173-illustrated img{width:100%;height:100%;object-fit:contain;pointer-events:none}
.fn172-tile strong,.fn172-choice strong{display:block;font:950 italic clamp(18px,5vw,25px)/1.07 system-ui;color:#fff5da;letter-spacing:-.02em}.fn172-tile i,.fn172-choice i{font-style:normal;font-weight:900;margin-left:auto;font-size:22px;color:#fff1b6}
.fn172-tile[data-go=free]::before{background:linear-gradient(110deg,#d18d43,#9a5134);border-color:#ffdf91}.fn172-tile[data-go=free] strong{color:#fff7e2}
.fn172-tile .fn172-icon,.fn172-choice .fn172-icon{width:44px;min-width:44px;aspect-ratio:1;display:grid;place-items:center;line-height:1;font-size:24px;color:var(--accent,#fbd796);background:#0b182c88;border-radius:50%;border:1.5px solid currentColor;font-weight:900}.fn172-tile img{width:52px;height:52px;object-fit:contain}
.fn172-section{width:min(100%,620px);position:relative;display:grid;gap:10px}.fn172-section h3{margin:0 0 2px;font:900 italic 15px/1.1 system-ui;text-transform:uppercase;letter-spacing:.09em;color:#c9dbe5}.fn172-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.fn172-choice{display:flex;flex-direction:column;justify-content:center;text-align:center;min-height:104px;padding:9px 5px;gap:7px}.fn172-choice strong{font-size:clamp(16px,4.6vw,23px)}.fn172-choice[aria-pressed=true]::before{background:linear-gradient(140deg,color-mix(in srgb,var(--accent,#f2bd70) 35%,#2f4152),#132738);border:2px solid var(--accent,#f2bd70);box-shadow:0 4px 0 #071321,0 0 18px color-mix(in srgb,var(--accent,#f2bd70) 25%,transparent)}
.fn172-choice[aria-pressed=true]::after{content:'✓';position:absolute;top:5px;right:9px;color:var(--accent,#f2bd70);font-weight:1000}
.fn172-next,.fn169-confirm{width:min(100%,430px);position:relative;min-height:53px;padding:12px 15px;color:#1a2530;background:linear-gradient(125deg,#ffe4a8,#f4a755);font-weight:1000!important;text-transform:uppercase;font-size:17px!important;border:0;clip-path:polygon(3% 0,100% 0,97% 100%,0 100%);box-shadow:0 4px 0 #d18742}
.fn172-config{justify-content:center}.fn172-course{justify-content:center}.fn172-course .fn172-section{max-width:480px}
.fn172-playerbar{width:min(100%,620px);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;position:relative}.fn172-playerbar[hidden]{display:none!important}.fn172-player{min-height:47px;padding:6px 10px;gap:7px;font-size:12px;font-weight:900;justify-content:center}.fn172-player img{width:32px;height:32px;object-fit:contain}.fn172-player[aria-pressed=true]::before{border:2px solid #ffdb91;background:linear-gradient(120deg,#5b4c37,#1a293b)}.fn172-player[aria-pressed=true]{color:#ffdc94}.fn169-select .fn172-title{margin:0}.fn169-select .fn169-roster{max-height:min(63vh,560px)}.fn169-card::before{background:linear-gradient(145deg,#2c4864c8,#101c2b 82%);border-color:#95b9c642}.fn169-card[aria-pressed=true]::before{border-width:2px}.fn169-card .fn169-check{right:10px;bottom:10px}.fn169-select{background:radial-gradient(ellipse at 50% 30%,#3b5565,#172b3d 57%,#09121e);padding-top:calc(55px + env(safe-area-inset-top))}
@media(min-aspect-ratio:1/1){.fn172-fruit{--tilt:-8deg}.fn172-dart{transform:translate(-50%,-50%) rotate(-8deg)}.fn169-poster{background-size:contain;background-color:#121b2b}.fn169-film>.fn172-logo{width:min(40vw,410px);left:75%;top:2%}.fn172-logo-fruit{font-size:min(6vw,65px)}.fn172-logo-ninja{font-size:min(8vw,83px)}.fn172-menu{background:linear-gradient(90deg,#09142420 0%,#07111d99 55%,#07111df5 100%),var(--poster) left 21% center/auto 140% no-repeat;background-color:#131f30;align-items:flex-end;justify-content:center;padding-right:max(25px,env(safe-area-inset-right))}.fn172-menu>.fn172-logo,.fn172-menulinks{width:min(45%,430px);margin:0 0 12px}.fn172-page{gap:9px;padding-top:48px}.fn172-config{display:grid;grid-template-columns:1fr 1fr;align-content:center;justify-items:center;column-gap:18px}.fn172-config .fn172-title,.fn172-config .fn172-next{grid-column:1/-1}.fn172-choice{min-height:80px}.fn172-choice .fn172-icon{width:32px;min-width:32px;font-size:20px}.fn169-select{padding-top:45px;gap:4px}.fn169-select .fn169-roster{max-height:55vh}.fn172-next,.fn169-confirm{min-height:44px;padding:8px 14px}.fn172-player{min-height:36px}.fn172-player img{width:25px;height:25px}.fn169-select .fn172-title{font-size:22px}}
@media(min-aspect-ratio:1/1){.fn172-choice .fn173-illustrated{width:43px;min-width:0;height:43px}}

/* One shared action-button treatment; same size and no accidental flex shrinking. */
.fn172-next,.fn169-confirm{flex:none;min-height:53px;padding:12px 15px;border-radius:0;letter-spacing:.03em;line-height:1.2;font-style:italic;box-sizing:border-box}
.fn172-menulinks{grid-auto-rows:74px}.fn172-menulinks .fn172-tile{width:100%;height:100%;min-height:0;padding:10px 15px;gap:12px}.fn172-menulinks .fn172-tile .fn172-icon,.fn172-menulinks .fn172-tile img{width:52px;height:52px;min-width:52px;flex:none}
.fn169-select{overflow:auto;justify-content:center;gap:clamp(7px,1.5dvh,15px)}
.fn169-select .fn172-title,.fn172-playerbar{flex:none}
.fn169-select .fn169-roster{flex:0 1 54dvh;height:54dvh;max-height:510px;min-height:0;margin:0 auto}
.fn169-card{padding:0 0 7px;overflow:visible}
.fn169-card::before{inset:8% 5% 0}
.fn169-figure{transform:translateY(-3%);z-index:2}
.fn169-card[aria-pressed=true] .fn169-figure{transform:translateY(-3%) scale(1.09)}
.fn169-card strong{z-index:1;flex:none;color:#fff4d8;font-family:Impact,'Arial Black',system-ui,sans-serif;font-style:italic;font-weight:1000;font-size:clamp(18px,5.6vw,34px);line-height:1.13;letter-spacing:-.03em;transform:skewX(-9deg) rotate(-5deg);text-shadow:2px 3px #101c2b;white-space:nowrap;margin:5px 0 1px}
.fn169-card .fn169-check{z-index:3;right:5px;bottom:7px}
@media(min-aspect-ratio:1/1){
 .fn172-next,.fn169-confirm{min-height:44px;padding:8px 14px}
 .fn172-menulinks{grid-auto-rows:66px}
 .fn169-select{padding-top:calc(44px + env(safe-area-inset-top));padding-bottom:calc(9px + env(safe-area-inset-bottom));gap:6px}
 .fn169-select .fn169-roster{flex:0 1 58dvh;height:58dvh;max-height:480px}
 .fn169-card strong{position:absolute;z-index:1;left:0;right:0;top:31%;margin:0;text-align:center;font-size:clamp(25px,4.7vw,65px);color:var(--element);opacity:.88;text-shadow:2px 3px #101c2b,0 0 12px #0007}
 .fn169-figure{z-index:2}
 .fn169-card{padding-bottom:4px}
}
@media(max-aspect-ratio:1/1) and (max-height:680px){
 .fn169-select{padding-top:calc(50px + env(safe-area-inset-top));padding-bottom:calc(10px + env(safe-area-inset-bottom));gap:7px}
 .fn169-select .fn169-roster{flex-basis:45dvh;height:45dvh}
 .fn172-player{min-height:40px}
}

@media(prefers-reduced-motion:reduce){.fn169-figure,.fn169-figure img{transition:none!important}}
`;
export function mountNinjaEntry({language='de',initial,back,onPlay,onCourse,showIntro=true,startPage='menu',config={}}){
 const en=language==='en',t=(de,english)=>en?english:de,valid=id=>NINJAS.some(n=>n.id===id);
 let mode=MODES.some(m=>m.id===config.mode)?config.mode:'solo',difficulty=DIFFICULTIES.find(d=>d.id===config.difficulty)?.id||'student',selected=[valid(config.characters?.[0])?config.characters[0]:valid(initial)?initial:'Foxy',valid(config.characters?.[1])?config.characters[1]:'Hoppy'],active=0,dead=false,timer=0,epoch=0,music=null,sfxContext=null,sfxSources=new Set(),sfxData=null,page='menu';
 const host=document.createElement('section');host.className='fn169';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label','Fruit Ninja');host.style.setProperty('--poster',`url("${poster}")`);
 const buttons=(rows,type)=>rows.map(m=>`<button class="fn172-choice" type="button" data-${type}="${m.id}" aria-pressed="false" style="--accent:${m.color||'#ffcb7c'}"><span class="fn172-icon fn173-illustrated"><img src="${asset('ninja-icon-'+m.id+'-v173.webp')}" alt="" aria-hidden="true"></span><span><strong>${en?m.en:m.de}</strong></span></button>`).join('');
 const fruitMarkup=fruits.map(f=>`<div class="fn172-fruit" data-fruit="${f.id}" style="--x:${f.x}%;--y:${f.y}%;--size:${f.size}"><img class="fn172-whole" src="${asset('ninja-'+f.id+'-whole-v172.webp')}" alt=""><img class="fn172-upper" src="${asset('ninja-'+f.id+'-top-v172.webp')}" alt=""><img class="fn172-lower" src="${asset('ninja-'+f.id+'-bottom-v172.webp')}" alt=""></div>`).join('');
 const juice=fruits.flatMap(f=>Array.from({length:7},(_,i)=>{const a=i*2.399,d=12+i*2;return `<i style="--x:${f.x}%;--y:${f.y}%;--dx:${Math.cos(a)*d}vmin;--dy:${Math.sin(a)*d}vmin;--r:${3+i%3}px;--color:${f.color}"></i>`})).join('');
 const bback=`<button class="fn169-back" type="button">‹ ${t('Zurück','Back')}</button>`;
 host.innerHTML=`<style>${CSS}</style><div class="fn169-film" data-page="intro" hidden><div class="fn169-poster" style="background-image:url('${poster}')"></div>${fruitMarkup}<img class="fn172-dart" src="${asset('ninja-dart-v173.webp')}" alt="" aria-hidden="true"><i class="fn172-slash"></i><div class="fn172-juice" aria-hidden="true">${juice}</div>${logo()}${bback}<button class="fn169-skip" type="button">${t('Überspringen','Skip')} ›</button></div>
 <div class="fn172-page fn172-menu" data-page="menu" hidden>${bback}<button class="fn169-replay" type="button">Intro ↻</button>${logo()}<div class="fn172-menulinks"><button class="fn172-tile" data-go="course"><span class="fn172-icon">🏀</span><span><strong>${t('Ninja-Training','Ninja training')}</strong></span><i>›</i></button><button class="fn172-tile" data-go="free"><img src="${asset('ninja-melon-whole-v172.webp')}" alt=""><span><strong>${t('Freies Spiel','Free play')}</strong></span><i>›</i></button></div></div>
 <div class="fn172-page fn172-config" data-page="setup" hidden>${bback}<h2 class="fn172-title">${t('Freies Spiel','Free play')}</h2><section class="fn172-section"><h3>${t('Spielmodus','Game mode')}</h3><div class="fn172-grid">${buttons(MODES,'mode')}</div></section><section class="fn172-section"><h3>${t('Schwierigkeit','Difficulty')}</h3><div class="fn172-grid">${buttons(DIFFICULTIES,'difficulty')}</div></section><button class="fn172-next" data-go="roster">${t('Ninja wählen','Choose ninja')} →</button></div>
 <div class="fn169-select" data-page="characters" hidden>${bback}<h2 class="fn172-title">${t('Wähle deinen Ninja','Choose your ninja')}</h2><div class="fn172-playerbar" hidden>${[0,1].map(i=>`<button class="fn172-player" type="button" data-player="${i}" aria-pressed="false"><img alt=""><span>P${i+1} · <b></b></span></button>`).join('')}</div><div class="fn169-roster">${NINJAS.map(n=>`<button class="fn169-card" type="button" data-ninja="${n.id}" style="--element:${n.color}" aria-pressed="false"><span class="fn169-figure"><img class="fn169-idle" src="${n.image}" alt=""><img class="fn169-action" src="${n.action}" alt=""></span><strong>${n.id}</strong><span class="fn169-check">✓</span></button>`).join('')}</div><button class="fn169-confirm fn172-next" type="button">${t('Spielen','Play')} →</button></div>
 <div class="fn172-page fn172-course" data-page="courses" hidden>${bback}<h2 class="fn172-title">${t('Ninja-Training','Ninja training')}</h2><div class="fn172-section">${['beginner','advanced','pro','tutorial'].map((id,i)=>`<button class="fn172-tile" type="button" data-course="${id}"><span class="fn172-icon">${i===3?'▶':i+1}</span><span><strong>${i===3?'Tutorial':id[0].toUpperCase()+id.slice(1)}</strong></span><i>›</i></button>`).join('')}</div></div>`;
 const q=s=>host.querySelector(s),film=q('.fn169-film'),cards=[...host.querySelectorAll('.fn169-card')],next=q('.fn169-confirm');
 const previousOverflow=document.body.style.overflow,previousFocus=document.activeElement;document.body.style.overflow='hidden';document.body.append(host);
 const stopMusic=()=>{if(music){try{music.pause();music.currentTime=0}catch{}music=null}};
 function stopSfx(){for(const source of sfxSources){try{source.stop()}catch{}}sfxSources.clear()}
 function refresh(){for(const b of host.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));for(const b of host.querySelectorAll('[data-difficulty]'))b.setAttribute('aria-pressed',String(b.dataset.difficulty===difficulty));q('.fn172-playerbar').hidden=mode==='solo';for(const b of host.querySelectorAll('[data-player]')){const i=Number(b.dataset.player),n=NINJAS.find(n=>n.id===selected[i]);b.setAttribute('aria-pressed',String(active===i));b.querySelector('img').src=asset('ninja-'+n.id.toLowerCase()+'-head-v169.webp');b.querySelector('b').textContent=n.id}for(const b of cards)b.setAttribute('aria-pressed',String(b.dataset.ninja===selected[active]));next.textContent=mode!=='solo'&&active===0?t('Weiter · P2','Next · P2')+' →':t('Spielen','Play')+' →'}
 function show(name){if(dead)return;page=name;for(const p of host.querySelectorAll('[data-page]'))p.hidden=p.dataset.page!==name;refresh()}
 function finish(){if(dead)return;stopSfx();epoch++;clearTimeout(timer);film.classList.remove('run');show('menu')}
 function start(){if(dead)return;const own=++epoch;clearTimeout(timer);stopMusic();stopSfx();show('intro');film.classList.remove('run');let sound=true;try{sound=localStorage.getItem('hoopslot:fruit-ninja:sound')!=='0'}catch{};if(sound){try{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(AC){sfxContext ||= new AC();sfxContext.resume().catch(()=>{});sfxData ||= Promise.all(['ninja-fruit-toss-v175.mp3','ninja-dart-whoosh-v175.mp3','ninja-dart-cut-v171.mp3'].map(name=>fetch(asset(name)).then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer()}).then(b=>sfxContext.decodeAudioData(b)).catch(()=>null)))}}catch{}}
 const begin=()=>{if(dead||own!==epoch||film.classList.contains('run'))return;void film.offsetWidth;film.classList.add('run');const started=performance.now();if(sound&&sfxData)sfxData.then(buffers=>{if(dead||own!==epoch||!sfxContext)return;
 const elapsed=(performance.now()-started)/1000;
 // One rising sweep for the staggered fruit group, then the dart, then the existing cut/splash.
 const cues=[{at:0.02,offset:0,gain:.72,until:1.75},{at:DART_START_MS/1000-.06,offset:0,gain:.85},{at:CUT_MS/1000,offset:.49,gain:.85}];
 cues.forEach((cue,i)=>{const buffer=buffers[i];if(!buffer)return;const late=Math.max(0,elapsed-cue.at),offset=cue.offset+late;if(offset>=buffer.duration||late>.24)return;
 try{const source=sfxContext.createBufferSource(),gain=sfxContext.createGain(),when=sfxContext.currentTime+Math.max(0,cue.at-elapsed);source.buffer=buffer;gain.gain.value=cue.gain;source.connect(gain);gain.connect(sfxContext.destination);sfxSources.add(source);source.onended=()=>{sfxSources.delete(source);source.disconnect();gain.disconnect()};source.start(when,offset);
 if(cue.until){const end=when+Math.max(.06,cue.until-Math.max(elapsed,cue.at));gain.gain.setValueAtTime(cue.gain,Math.max(when,end-.13));gain.gain.linearRampToValueAtTime(0,end);source.stop(end)}
 }catch{}})});clearTimeout(timer);timer=setTimeout(finish,7450)};
 try{if(sound){music=new Audio(asset('fruit-intro-v152.mp3'));music.preload='auto';music.volume=.72;music.play()?.then(begin,begin);if(!film.classList.contains('run'))timer=setTimeout(begin,350);return}}catch{}begin()}
 function cleanup(){if(dead)return;dead=true;epoch++;clearTimeout(timer);stopMusic();stopSfx();try{sfxContext?.close()}catch{}document.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',visibility);host.remove();document.body.style.overflow=previousOverflow;try{previousFocus?.focus({preventScroll:true})}catch{}}
 function exit(){cleanup();back()}
 function goBack(){if(page==='characters')show('setup');else if(page==='setup'||page==='courses')show('menu');else exit()}
 const key=e=>{if(e.key==='Escape'){e.preventDefault();goBack()}},visibility=e=>{if(document.hidden||e?.type==='pagehide'){stopMusic();stopSfx()}};
 document.addEventListener('keydown',key);document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',visibility);
 for(const b of host.querySelectorAll('.fn169-back'))b.onclick=goBack;q('.fn169-skip').onclick=finish;q('.fn169-replay').onclick=start;
 q('[data-go=free]').onclick=()=>show('setup');q('[data-go=course]').onclick=()=>show('courses');q('[data-go=roster]').onclick=()=>{active=0;show('characters')};
 for(const b of host.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;active=0;refresh()};
 for(const b of host.querySelectorAll('[data-difficulty]'))b.onclick=()=>{difficulty=b.dataset.difficulty;refresh()};
 for(const b of host.querySelectorAll('[data-player]'))b.onclick=()=>{active=Number(b.dataset.player);refresh()};
 for(const b of cards)b.onclick=()=>{selected[active]=b.dataset.ninja;refresh()};
 for(const b of host.querySelectorAll('[data-course]'))b.onclick=()=>{const id=b.dataset.course;cleanup();onCourse(id,selected[0])};
 next.onclick=()=>{if(dead)return;if(mode!=='solo'&&active===0){active=1;refresh();return}const value={mode,difficulty,density:DIFFICULTIES.find(d=>d.id===difficulty).density,characters:[...selected]};cleanup();onPlay(value)};
 if(showIntro)start();else show(startPage);
 return cleanup;
}
