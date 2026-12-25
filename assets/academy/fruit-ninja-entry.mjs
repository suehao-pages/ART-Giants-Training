const asset=name=>new URL(name,import.meta.url).href;
export const NINJAS=Object.freeze([
 {id:'Hoppy',color:'#67dfff',de:'Eis',en:'Ice'},
 {id:'Foxy',color:'#ff9b48',de:'Feuer',en:'Fire'},
 {id:'Rocky',color:'#c6f359',de:'Blitz',en:'Lightning'}
].map(n=>({...n,image:asset('ninja-'+n.id.toLowerCase()+'-pose-0-v169.webp'),action:asset('ninja-'+n.id.toLowerCase()+'-pose-1-v169.webp')})));
const poster=asset('ninja-splash-v169.webp');
const CSS=`
.fn169{position:fixed;inset:0;z-index:2147482000;background:#090e17;color:#fff;isolation:isolate;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;overscroll-behavior:contain}
.fn169 *{box-sizing:border-box}.fn169 [hidden]{display:none!important}.fn169 button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}.fn169 button:focus-visible{outline:2px solid #fff;outline-offset:3px}
.fn169-film,.fn169-select{position:absolute;inset:0;overflow:hidden}.fn169-film{background:#000}.fn169-poster{position:absolute;inset:0;background:#111b2b center/cover no-repeat;opacity:0;transform:scale(1.055)}
.fn169-film.run .fn169-poster{animation:fn169-reveal 2.1s 1.8s both}
@keyframes fn169-reveal{0%{opacity:0;clip-path:polygon(0 53%,100% 46%,100% 46%,0 53%);transform:scale(1.055)}30%{opacity:1}100%{opacity:1;clip-path:polygon(0 0,100% 0,100% 100%,0 100%);transform:scale(1)}}
.fn169-fruit{position:absolute;width:clamp(115px,37vmin,230px);aspect-ratio:1;left:50%;top:48%;transform:translate(-50%,-180vh) rotate(-23deg);filter:drop-shadow(0 12px 26px #000b);z-index:2}
.fn169-film.run .fn169-fruit{animation:fn169-fall 1.82s cubic-bezier(.22,.74,.5,1) both,fn169-fruit-fade .65s 2.55s both}
@keyframes fn169-fall{0%{transform:translate(-50%,-180vh) rotate(-30deg)}42%{transform:translate(-50%,-49%) rotate(9deg)}55%{transform:translate(-50%,-55%) rotate(0)}100%{transform:translate(-50%,-50%) rotate(0)}}@keyframes fn169-fruit-fade{to{opacity:0}}
.fn169-half{position:absolute;inset:0;border-radius:49% 51% 47% 53%;background:repeating-linear-gradient(105deg,transparent 0 15%,#124c29a0 15% 23%,transparent 23% 36%),radial-gradient(ellipse at 29% 21%,#b5ef7a,#549e38 32%,#17542b 73%,#093c22);box-shadow:inset -12px -14px 28px #03240eaa,inset 4px 5px 8px #f4ffc840}
.fn169-half::after{content:'';position:absolute;left:6%;right:6%;height:15%;border-radius:50%;border:5px solid #90c759;background:radial-gradient(ellipse,#151724 0 7%,transparent 8%) 0 0/19px 13px,radial-gradient(ellipse,#ff7973,#d42f46);opacity:0}
.fn169-half.top{clip-path:inset(0 0 49% 0);transform-origin:50% 50%}.fn169-half.bottom{clip-path:inset(50% 0 0 0);transform-origin:50% 50%}.fn169-half.top:after{top:43%}.fn169-half.bottom:after{bottom:42%}
.fn169-film.run .top{animation:fn169-top .8s 1.8s both}.fn169-film.run .bottom{animation:fn169-bottom .8s 1.8s both}.fn169-film.run .fn169-half:after{animation:fn169-flesh .1s 1.8s both}
@keyframes fn169-top{to{transform:translate(-32%,-85%) rotate(-24deg)}}@keyframes fn169-bottom{to{transform:translate(34%,92%) rotate(20deg)}}@keyframes fn169-flesh{to{opacity:1}}
.fn169-sword{position:absolute;width:72vmin;height:clamp(11px,3vmin,22px);left:50%;top:48%;background:linear-gradient(180deg,#f9fdff 0 21%,#637b92 32%,#c9e6f4 83%,#fff 100%);clip-path:polygon(0 0,87% 0,100% 50%,87% 100%,0 100%);z-index:3;opacity:0;transform:translate(-180%,-50%) rotate(-7deg);filter:drop-shadow(0 0 9px #eef9ff)}
.fn169-film.run .fn169-sword{animation:fn169-slice .36s 1.66s both}@keyframes fn169-slice{0%{opacity:0;transform:translate(-180%,-50%) rotate(-7deg)}25%,72%{opacity:1}100%{opacity:0;transform:translate(110%,-50%) rotate(-7deg)}}
.fn169-slash{position:absolute;left:-15%;width:130%;height:3px;top:48%;background:#fff;transform:rotate(-5deg) scaleX(0);opacity:0;box-shadow:0 0 14px 4px #fdf2d4;z-index:4}.fn169-film.run .fn169-slash{animation:fn169-slash .62s 1.78s both}@keyframes fn169-slash{20%{opacity:1;transform:rotate(-5deg) scaleX(1)}100%{opacity:0;transform:rotate(-5deg) scaleX(1)}}
.fn169-logo{position:absolute;z-index:5;left:50%;top:max(5%,env(safe-area-inset-top));width:min(86vw,440px);transform:translate(-50%,-130%);opacity:0;text-align:center;filter:drop-shadow(0 3px 4px #000b);font-style:italic;line-height:.76;font-weight:1000;letter-spacing:-.08em}
.fn169-film.run .fn169-logo{animation:fn169-logo .95s 3.65s cubic-bezier(.18,.85,.22,1.14) both}
@keyframes fn169-logo{0%{opacity:0;transform:translate(-50%,-155%) rotate(-8deg) scale(.8)}70%{opacity:1;transform:translate(-50%,5%) rotate(-6deg) scale(1.03)}100%{opacity:1;transform:translate(-50%,0) rotate(-5deg)}}
.fn169-logo .fruit{display:block;color:#f8eaca;font-size:clamp(38px,12vw,80px);text-shadow:2px 3px 0 #151c2d,-2px -1px 0 #151c2d;letter-spacing:-.045em}
.fn169-logo .ninja{display:block;margin:auto;font-size:clamp(49px,16vw,105px);color:#eaf1f6;-webkit-text-stroke:1px #18202e;text-shadow:3px 4px 0 #a75625,5px 6px 0 #121b2b;transform:skewX(-7deg);background:linear-gradient(173deg,transparent 44%,#111d2bd6 45% 92%,transparent 93%)}
.fn169-logo-ball{position:absolute;right:2%;top:13%;width:clamp(29px,9vw,52px);aspect-ratio:1;border:2px solid #1e2430;border-radius:50%;background:linear-gradient(90deg,transparent 46%,#171c27 46% 52%,transparent 52%),linear-gradient(0deg,transparent 46%,#171c27 46% 52%,transparent 52%),radial-gradient(circle at 30% 25%,#ffd38e,#e78332 75%);box-shadow:inset -4px -4px 6px #96401582;transform:rotate(-24deg)}
.fn169-logo::after{content:'';display:block;width:85%;height:5px;margin:9px auto;background:#fca956;transform:rotate(-4deg);clip-path:polygon(0 60%,100% 0,92% 100%,10% 100%)}
.fn169-skip,.fn169-back,.fn169-replay{position:absolute;z-index:8;color:#f4f4f4;border:1px solid #ffffff44;background:#0a1322be;min-height:44px;padding:8px 14px;border-radius:8px;font-size:14px!important;font-weight:800!important;backdrop-filter:blur(8px)}
.fn169-skip{bottom:calc(16px + env(safe-area-inset-bottom));right:16px}.fn169-back{left:16px;top:calc(12px + env(safe-area-inset-top))}.fn169-replay{right:16px;top:calc(12px + env(safe-area-inset-top))}
.fn169-select{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:calc(65px + env(safe-area-inset-top)) 12px calc(17px + env(safe-area-inset-bottom));background:radial-gradient(ellipse at 50% 40%,#223951,#0b1524 69%,#060b12);gap:clamp(7px,2vh,17px)}
.fn169-select::before{content:'';position:absolute;inset:0;background:linear-gradient(150deg,#ffffff06 1%,transparent 22%,#0004 61%,transparent 62%),repeating-linear-gradient(165deg,transparent 0 69px,#ffffff03 70px 72px);pointer-events:none}
.fn169-select h2{position:relative;margin:0;font-size:clamp(22px,6.6vw,35px);font-style:italic;font-weight:950;letter-spacing:-.06em;text-transform:uppercase;text-align:center;color:#fff;text-shadow:3px 3px #0009}
.fn169-roster{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;width:min(100%,760px);flex:1;max-height:min(65vh,600px);min-height:0;gap:4px;position:relative}
.fn169-card{color:white;border:0;border-radius:14px;min-width:0;min-height:0;background:transparent;position:relative;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;isolation:isolate;padding:0 0 12px;overflow:visible}
.fn169-card::before{content:'';position:absolute;inset:9% 5% 0;z-index:-1;border:1px solid #ffffff1f;border-radius:9px 9px 18px 18px;transform:skewY(-7deg);background:linear-gradient(155deg,#ffffff0b,#0a1422 83%);transition:box-shadow .3s,border .3s,background .3s}
.fn169-card[aria-pressed=true]::before{border-color:var(--element);box-shadow:0 0 20px color-mix(in srgb,var(--element) 30%,transparent),inset 0 0 25px color-mix(in srgb,var(--element) 15%,transparent);background:linear-gradient(156deg,color-mix(in srgb,var(--element) 23%,#132438),#0a1422 83%)}
.fn169-figure{position:relative;width:100%;flex:1;min-height:0;display:grid;place-items:end center;transform-origin:center 85%;z-index:0;filter:drop-shadow(0 7px 5px #000a)}
.fn169-figure img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center bottom;pointer-events:none;transition:opacity .15s ease}.fn169-action{opacity:0}.fn169-card.step .fn169-figure{animation:fn169-step 1.3s cubic-bezier(.2,.8,.2,1) both}.fn169-card.step .fn169-action{animation:fn169-change 1.3s linear both}.fn169-card.step .fn169-idle{animation:fn169-idle 1.3s linear both}.fn169-card.step{z-index:2}
@keyframes fn169-step{0%{transform:translateY(0) scale(1)}25%,47%{transform:translateY(6%) scale(1.12)}100%{transform:translateY(0) scale(1)}}@keyframes fn169-change{0%,12%{opacity:0}30%,55%{opacity:1}84%,100%{opacity:0}}@keyframes fn169-idle{0%,12%{opacity:1}30%,55%{opacity:0}84%,100%{opacity:1}}
.fn169-card strong{position:relative;font-size:clamp(17px,5.1vw,30px);letter-spacing:-.07em;font-weight:950;font-style:italic;margin-top:3px}.fn169-card small{font-size:clamp(11px,3vw,16px);color:var(--element);font-weight:850;margin:2px 0}
.fn169-card .fn169-check{display:none;position:absolute;right:5px;bottom:7px;width:20px;aspect-ratio:1;place-items:center;background:var(--element);color:#0a1720;border-radius:50%;font-weight:1000;font-size:12px}.fn169-card[aria-pressed=true] .fn169-check{display:grid}
.fn169-confirm{position:relative;width:min(100%,420px);min-height:52px;padding:11px 20px;border:0;border-radius:10px;background:linear-gradient(110deg,#ffdc89,#f19c50);font-size:17px!important;color:#221c17;font-weight:950!important;box-shadow:0 6px 24px #0008;clip-path:polygon(2% 0,100% 0,98% 100%,0 100%);text-transform:uppercase;letter-spacing:.03em}.fn169-confirm:disabled{opacity:.42;cursor:default}
@media(min-aspect-ratio:1/1){.fn169-poster{background-size:contain;background-color:#121b2b}.fn169-logo{width:min(37vw,370px);top:3%;left:75%}.fn169-logo .fruit{font-size:min(6vw,65px)}.fn169-logo .ninja{font-size:min(8vw,85px)}.fn169-select{padding-top:48px;gap:4px}.fn169-roster{max-height:62vh}.fn169-confirm{min-height:39px;padding:5px 14px}}
@media(prefers-reduced-motion:reduce){.fn169-card.step .fn169-figure,.fn169-card.step img{animation:none!important}}
`;
export function mountNinjaEntry({root,language,initial,back,onSelect,showIntro=true}){
 const en=language==='en',t=(de,english)=>en?english:de;
 let selected=NINJAS.some(n=>n.id===initial)?initial:'',dead=false,timer=0,stepTimer=0,epoch=0,music=null;
 const host=document.createElement('section');host.className='fn169';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label','Fruit Ninja');
 host.innerHTML=`<style>${CSS}</style><div class="fn169-film" hidden><div class="fn169-poster" style="background-image:url('${poster}')"></div><div class="fn169-fruit"><i class="fn169-half top"></i><i class="fn169-half bottom"></i></div><i class="fn169-sword"></i><i class="fn169-slash"></i><div class="fn169-logo" aria-label="Fruit Ninja"><span class="fruit">FRUIT</span><span class="ninja">NINJA</span><i class="fn169-logo-ball" aria-hidden="true"></i></div><button class="fn169-back" type="button">‹ ${t('Zurück','Back')}</button><button class="fn169-skip" type="button">${t('Überspringen','Skip')} ›</button></div><div class="fn169-select" hidden><button class="fn169-back" type="button">‹ ${t('Zurück','Back')}</button><button class="fn169-replay" type="button">${t('Intro','Intro')} ↻</button><h2>${t('Wähle deinen Ninja','Choose your ninja')}</h2><div class="fn169-roster">${NINJAS.map(n=>`<button class="fn169-card" type="button" data-ninja="${n.id}" style="--element:${n.color}" aria-pressed="false"><span class="fn169-figure"><img class="fn169-idle" src="${n.image}" alt=""><img class="fn169-action" src="${n.action}" alt=""></span><strong>${n.id}</strong><small>${en?n.en:n.de}</small><span class="fn169-check">✓</span></button>`).join('')}</div><button class="fn169-confirm" type="button" disabled>${t('Bestätigen','Confirm')} →</button></div>`;
 const q=s=>host.querySelector(s),film=q('.fn169-film'),selection=q('.fn169-select'),next=q('.fn169-confirm'),cards=[...host.querySelectorAll('.fn169-card')];
 const previousOverflow=document.body.style.overflow,previousFocus=document.activeElement;document.body.style.overflow='hidden';document.body.append(host);
 const stopMusic=()=>{if(music){try{music.pause();music.currentTime=0}catch{}music=null}};
 function setChoice(id,animate=false){selected=id;clearTimeout(stepTimer);for(const b of cards){b.classList.remove('step');b.setAttribute('aria-pressed',String(b.dataset.ninja===id))}
  next.disabled=!selected;if(animate){const b=cards.find(x=>x.dataset.ninja===id);if(b){void b.offsetWidth;b.classList.add('step');stepTimer=setTimeout(()=>b.classList.remove('step'),1350)}}
 }
 function finish(){if(dead)return;epoch++;clearTimeout(timer);film.classList.remove('run');film.hidden=true;selection.hidden=false;setChoice(selected);cards.find(b=>b.dataset.ninja===selected)?.focus({preventScroll:true})}
 function start(){
  if(dead)return;const own=++epoch;clearTimeout(timer);stopMusic();selection.hidden=true;film.hidden=false;film.classList.remove('run');
  const begin=()=>{if(dead||own!==epoch||film.classList.contains('run'))return;void film.offsetWidth;film.classList.add('run');clearTimeout(timer);timer=setTimeout(finish,7450)};
  // Start original soundtrack from the user's tap; reveal actions timed at its existing transient peaks.
  try{if(localStorage.getItem('hoopslot:fruit-ninja:sound')!=='0'){music=new Audio(asset('fruit-intro-v152.mp3'));music.preload='auto';music.volume=.72;music.play()?.then(begin,begin);timer=setTimeout(begin,350);return}}catch{}
  begin();
 }
 function cleanup(){if(dead)return;dead=true;epoch++;clearTimeout(timer);clearTimeout(stepTimer);stopMusic();document.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',visibility);host.remove();document.body.style.overflow=previousOverflow;try{previousFocus?.focus({preventScroll:true})}catch{}}
 function exit(){cleanup();back()}
 const key=e=>{if(e.key==='Escape'){e.preventDefault();exit()}};
 const visibility=e=>{if(document.hidden||e?.type==='pagehide')stopMusic()};
 document.addEventListener('keydown',key);document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',visibility);
 for(const b of host.querySelectorAll('.fn169-back'))b.onclick=exit;
 q('.fn169-skip').onclick=finish;q('.fn169-replay').onclick=start;
 for(const b of cards)b.onclick=()=>setChoice(b.dataset.ninja,true);
 next.onclick=()=>{if(!selected||dead)return;const id=selected;cleanup();onSelect(id)};
 if(showIntro)start();else finish();
 return cleanup;
}
