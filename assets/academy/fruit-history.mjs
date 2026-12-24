/* Local, account-scoped Fruit Ninja records. No backend requests, camera data,
 * shared-device identity inference, or change to Academy daily XP. */
const MODES=['beginner','advanced','pro','solo','team','duel'];
const integer=n=>Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Math.floor(Number(n)||0)));
const grade=(hits,total)=>{const p=total?hits/total:0;return p===1?'SSS':p>=.95?'SS':p>=.85?'S':p>=.7?'A':p>=.5?'B':'C'};
const empty=()=>({version:1,totalPoints:0,rounds:0,best:{beginner:0,advanced:0,pro:0,solo:0,team:0,duel:0},freeBest:{},freeBest149:{},history:[]});
function legacy(storage,user,mode){try{return integer(storage.getItem(mode==='solo'?'hoopslot:fruit-ninja-motion:v141:'+user:'hoopslot:fruit-ninja-motion:v142:'+user+':'+mode))}catch{return 0}}
export function createFruitHistory(user,storage=globalThis.localStorage,now=()=>new Date()){
 const key='hoopslot:fruit-history:v145:'+String(user||'demo');
 let state=empty(),saved=true;
 try{const parsed=JSON.parse(storage.getItem(key)||'null');
 if(parsed?.version===1&&Array.isArray(parsed.history)){state={...empty(),totalPoints:integer(parsed.totalPoints),rounds:integer(parsed.rounds),best:Object.fromEntries(MODES.map(m=>[m,integer(parsed.best?.[m])])),freeBest:Object.fromEntries(Object.entries(parsed.freeBest||{}).filter(([k])=>/^(solo|team|duel):(28|42|56|84)$/.test(k)).map(([k,v])=>[k,integer(v)])),freeBest149:Object.fromEntries(Object.entries(parsed.freeBest149||{}).filter(([k])=>/^(solo|team|duel):(28|42|56|84)$/.test(k)).map(([k,v])=>[k,integer(v)])),history:parsed.history.filter(r=>MODES.includes(r?.mode)&&typeof r.when==='string'&&integer(r.total)>0).slice(0,1000).map(r=>({...r,score:integer(r.score),bestScore:integer(r.bestScore),hits:Math.min(integer(r.hits),integer(r.total)),total:integer(r.total),percent:Math.round(Math.min(integer(r.hits),integer(r.total))/integer(r.total)*100),rank:grade(Math.min(integer(r.hits),integer(r.total)),integer(r.total))}))}}
 }catch{saved=false}
 function best(mode){return Math.max(state.best[mode]||0,['beginner','advanced','pro'].includes(mode)?0:legacy(storage,user,mode))}
 function summary(){return {totalPoints:state.totalPoints,rounds:state.rounds,best:Object.fromEntries(MODES.map(m=>[m,best(m)])),freeBest:{...state.freeBest},freeBest149:{...state.freeBest149},history:state.history.slice(),saved}}
 function recordRound(value){
  const mode=value.mode||value.level;if(!MODES.includes(mode))return {best:0,isRecord:false,totalPoints:state.totalPoints,saved};
  const total=integer(value.total),hits=Math.min(total,integer(value.hits)),score=integer(value.score),bestScore=mode==='duel'?integer(value.bestScore??Math.max(...(value.individual||[]).map(p=>integer(p.points)),0)):score;
  if(!total)return {best:best(mode),isRecord:false,totalPoints:state.totalPoints,saved};
  const isFree=['solo','team','duel'].includes(mode)&&[148,149].includes(value.scoringVersion)&&[28,42,56,84].includes(value.density),freeKey=mode+':'+value.density,freeRecords=value.scoringVersion===149?state.freeBest149:state.freeBest;
  const previous=isFree?freeRecords[freeKey]||0:best(mode),id=typeof value.id==='string'&&value.id?value.id:globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);
  if(state.history.some(r=>r.id===id))return {best:previous,isRecord:false,totalPoints:state.totalPoints,saved};
  const result={id,when:now().toISOString(),mode,score,bestScore,hits,total,percent:Math.round(hits/total*100),rank:grade(hits,total),duration:integer(value.duration),...(isFree?{scoringVersion:value.scoringVersion,density:value.density,maxCombo:integer(value.maxCombo),comboBonus:integer(value.comboBonus)}:{}),...(mode==='team'||mode==='duel'?{individual:(value.individual||[]).slice(0,2).map(p=>({points:integer(p.points),hits:integer(p.hits),...(isFree?{maxCombo:integer(p.maxCombo),bonus:integer(p.bonus)}:{})}))}:{})};
  // Legacy highs remain visible but not invented as completed historical rounds.
  if(isFree)freeRecords[freeKey]=Math.max(previous,bestScore);else state.best[mode]=Math.max(previous,bestScore);state.totalPoints=Math.min(Number.MAX_SAFE_INTEGER,state.totalPoints+bestScore);state.rounds=Math.min(Number.MAX_SAFE_INTEGER,state.rounds+1);state.history=[result,...state.history].slice(0,1000);
  try{storage.setItem(key,JSON.stringify(state));saved=true}catch{saved=false}
  return {best:isFree?freeRecords[freeKey]:state.best[mode],isRecord:bestScore>previous,totalPoints:state.totalPoints,saved};
 }
 return {summary,recordRound};
}
