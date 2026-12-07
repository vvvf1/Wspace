'use strict';
// ルール部分（画面に依存しない）
const GOAL_POP = 120, LIMIT = 96;
const MODS = {
 solar:  {n:'ソーラー',   cost:260, ore:10, up:6,  pw:12, lv:1, c:'#3b82f6', h:.25, d:'電力+12'},
 hab:    {n:'居住区',     cost:340, ore:20, up:10, pw:-3, lv:1, c:'#cbd5e1', h:.7,  d:'定員+12'},
 farm:   {n:'水耕農場',   cost:300, ore:15, up:10, pw:-4, lv:1, c:'#4ade80', h:.35, d:'食料+30/月'},
 o2:     {n:'酸素プラント',cost:300, ore:20, up:10, pw:-4, lv:1, c:'#67e8f9', h:.8,  d:'酸素+36/月'},
 mine:   {n:'採掘ドック', cost:420, ore:10, up:16, pw:-5, lv:1, c:'#f59e0b', h:.55, d:'鉱石+18/月'},
 trade:  {n:'交易港',     cost:600, ore:40, up:20, pw:-5, lv:2, c:'#a78bfa', h:.5,  d:'鉱石を最大20売却＋資金+60'},
 lab:    {n:'研究所',     cost:650, ore:40, up:24, pw:-6, lv:2, c:'#e879f9', h:.9,  d:'研究+6/月'},
 turret: {n:'防衛砲台',   cost:550, ore:60, up:18, pw:-4, lv:2, c:'#f87171', h:.6,  d:'襲撃・隕石に強くなる'},
 repair: {n:'整備工廠',   cost:600, ore:50, up:22, pw:-5, lv:3, c:'#fbbf24', h:.55, d:'耐久+3/月(鉱石4消費)'},
 med:    {n:'医療棟',     cost:600, ore:35, up:22, pw:-4, lv:3, c:'#fda4af', h:.65, d:'疫病に強い・士気+1'},
 park:   {n:'緑地ドーム', cost:500, ore:30, up:14, pw:-3, lv:3, c:'#86efac', h:.6,  d:'士気+3/月'},
 shield: {n:'シールド塔', cost:900, ore:90, up:30, pw:-10,lv:4, c:'#38bdf8', h:1.3, d:'災害の耐久被害を軽減'},
 reactor:{n:'核融合炉',   cost:1400,ore:140,up:45, pw:45, lv:4, c:'#fb923c', h:1.1, d:'電力+45'}
};
const SIZE = 7, MID = 3;
function newGame(){
  const g = {turn:1, money:2600, ore:140, food:90, o2:100, pop:18, morale:65, hull:100, rp:0, xp:0, lv:1,
    grid:Array(SIZE*SIZE).fill(null), debt:0, over:null, log:['開拓団が着任した。本国の支援は少ない。'], buff:{}, pending:null};
  [[2,3,'solar'],[4,3,'hab'],[3,2,'farm'],[3,4,'o2'],[2,2,'hab']].forEach(([x,y,t])=>g.grid[y*SIZE+x]=t);
  return g;
}
const count = (g,t)=>g.grid.filter(m=>m===t).length;
const capacity = g=>6+count(g,'hab')*12;
const need = l=>l*l*60;
function addXp(g,v){ g.xp+=v; while(g.lv<5 && g.xp>=need(g.lv)){g.xp-=need(g.lv); g.lv++; g.log.unshift('★レベル'+g.lv+'に昇格！');} }
function powerInfo(g){
  let make=6, use=0;
  g.grid.forEach(t=>{ if(!t) return; const p=MODS[t].pw; if(p>0) make+=p; else use-=p; });
  if(g.buff.flare>0) make=Math.floor(make*.5);
  return {make,use,eff:use?Math.min(1,make/use):1};
}
function forecast(g){
  const e=powerInfo(g).eff, c=t=>count(g,t);
  const food=Math.floor(c('farm')*30*e*(g.buff.blight>0?.4:1))-g.pop;
  const o2=Math.floor(c('o2')*36*e)-g.pop;
  const mined=Math.floor(c('mine')*18*e);
  const sold=Math.min(g.ore+mined, Math.floor(c('trade')*20*e));
  const price=g.buff.boom>0?17:g.buff.slump>0?6:11;
  const upkeep=g.grid.reduce((s,t)=>s+(t?MODS[t].up:0),0);
  const income=Math.floor(g.pop*5*(g.morale/70)) + sold*price + Math.floor(c('trade')*60*e);
  return {food,o2,ore:mined-sold,money:income-upkeep,income,upkeep,rp:Math.floor(c('lab')*6*e),e};
}
function build(g,i,t){
  const m=MODS[t];
  if(g.over||g.pending||g.grid[i]||i===MID*SIZE+MID||g.lv<m.lv||g.money<m.cost||g.ore<m.ore) return false;
  g.money-=m.cost; g.ore-=m.ore; g.grid[i]=t; addXp(g,12); g.log.unshift(m.n+'を建設'); return true;
}
// 解体では経験値の稼ぎ直しを防ぐため減点する
function scrap(g,i){ const t=g.grid[i]; if(!t||g.over||g.pending) return false; g.grid[i]=null; g.ore+=Math.floor(MODS[t].ore/3); g.xp=Math.max(0,g.xp-12); g.log.unshift(MODS[t].n+'を解体'); return true; }

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function damage(g,v){ const d=Math.round(v*Math.pow(.7,count(g,'shield'))); g.hull-=d; return d; }
function wreck(g,rnd){ const a=g.grid.map((t,i)=>t?i:-1).filter(i=>i>=0); if(a.length<4) return ''; const i=a[Math.floor(rnd()*a.length)], n=MODS[g.grid[i]].n; g.grid[i]=null; return n+'が大破した。'; }

// o: [ボタン名, 支払[資金,鉱石], 実行(g,rnd,倍率)→結果文]
const EVENTS = [
 {id:'meteor', t:'☄️ 隕石群接近', x:'軌道上に隕石群。このままでは直撃する。', w:12, o:[
   ['回避噴射（資金300）',[300,0],g=>'回避成功。かすり傷で耐久-'+damage(g,4)+'。'],
   ['耐える',[0,0],(g,r,k)=>{const d=damage(g,Math.max(6,28*k-count(g,'turret')*7)); return '耐久-'+d+'。'+(r()<.35-count(g,'turret')*.1?wreck(g,r):'');}]]},
 {id:'pirate', t:'🏴‍☠️ 宇宙海賊', x:'武装船団が通行料を要求している。', w:10, o:[
   ['支払う（資金450）',[450,0],g=>'海賊は去った。'],
   ['迎撃する（砲台が多いほど有利）',[0,0],(g,r,k)=>{ if(r()<.15+count(g,'turret')*.3){g.money+=500;g.morale+=8;addXp(g,40);return '撃退！戦利品で資金+500。';} const d=damage(g,20*k), loss=Math.min(Math.max(0,g.money),Math.round(500*k)); g.money-=loss; g.morale-=8; return '敗北。耐久-'+d+'、資金-'+loss+'。';}]]},
 {id:'flare', t:'🌞 太陽フレア', x:'大規模フレアを観測。発電設備が危ない。', w:9, o:[
   ['防護処置（鉱石50）',[0,50],g=>'設備を守りきった。'],
   ['やり過ごす',[0,0],g=>{g.buff.flare=2; return '2ヶ月間、発電量が半減する。';}]]},
 {id:'plague', t:'🦠 船内感染症', x:'居住区で原因不明の熱病が広がっている。', w:8, o:[
   ['緊急輸送で治療（資金500）',[500,0],g=>'流行は抑えられた。'],
   ['隔離して様子を見る',[0,0],(g,r,k)=>{const d=Math.max(0,Math.round(g.pop*.18*k)-count(g,'med')*5); g.pop-=d; g.morale-=count(g,'med')?3:12; return '人口-'+d+'。';}]]},
 {id:'blight', t:'🥀 作物の病害', x:'水耕農場にカビが発生した。', w:8, o:[
   ['全面消毒（資金350）',[350,0],g=>'収穫は守られた。'],
   ['自然回復を待つ',[0,0],g=>{g.buff.blight=2; return '2ヶ月間、食料生産が大きく低下。';}]]},
 {id:'refugee', t:'🛸 難民船の救難信号', x:'10人を乗せた船が受け入れを求めている。', w:7, o:[
   ['受け入れる',[0,0],g=>{const n=Math.max(0,Math.min(10,capacity(g)-g.pop)); g.pop+=n; g.morale+=n?4:-4; addXp(g,25); return n?n+'人が仲間になった。':'空き部屋がなく断念した。';}],
   ['断る',[0,0],g=>{g.morale-=6; return '住民の間に不満が広がった。';}]]},
 {id:'strike', t:'✊ 労働者の不満', x:'過酷な環境に住民が待遇改善を訴えている。', w:6, o:[
   ['手当を出す（資金400）',[400,0],g=>{g.morale+=10; return '士気が回復した。';}],
   ['要求を退ける',[0,0],g=>{g.morale-=14; return '士気が大きく下がった。';}]]},
 {id:'boom', t:'📈 鉱石相場の高騰', x:'本国で鉱石需要が急増している。', w:7, o:[['了解',[0,0],g=>{g.buff.boom=3; return '3ヶ月間、鉱石が高値で売れる。';}]]},
 {id:'slump', t:'📉 鉱石相場の暴落', x:'市場に鉱石があふれている。', w:6, o:[['了解',[0,0],g=>{g.buff.slump=3; return '3ヶ月間、鉱石の売値が下がる。';}]]},
 {id:'wreckage', t:'🔭 漂流する遺棄船', x:'古い調査船を発見した。回収するか？', w:7, o:[
   ['回収班を出す（資金150）',[150,0],(g,r)=>{if(r()<.65){g.ore+=90;g.rp+=15;addXp(g,30);return '鉱石+90、研究+15。';} const d=damage(g,12); g.pop-=2; return '爆発事故！耐久-'+d+'、人口-2。';}],
   ['見送る',[0,0],g=>'何も起きなかった。']]},
 {id:'inspect', t:'🏛️ 本国の監査', x:'開拓の進み具合を調べに監査官が来た。', w:5, o:[['受ける',[0,0],g=>{if(g.pop>=18+g.turn*.7){g.money+=700;return '高評価！補助金+700。';} const f=Math.min(Math.max(0,g.money),300); g.money-=f; return '開拓の遅れを指摘され、資金-'+f+'。';}]]}
];
function nextTurn(g,rnd=Math.random){
  if(g.over||g.pending) return;
  const f=forecast(g), notes=[];
  g.money+=f.money; g.ore+=f.ore; g.food+=f.food; g.o2+=f.o2; g.rp+=f.rp;
  if(f.e<1){g.morale-=5; notes.push('電力不足');}
  if(g.o2<0){const d=Math.ceil(-g.o2/3); g.pop-=d; g.morale-=12; g.o2=0; notes.push('酸素欠乏で'+d+'人を失った');}
  if(g.food<0){const d=Math.ceil(-g.food/4); g.pop-=d; g.morale-=10; g.food=0; notes.push('飢餓で'+d+'人が去った');}
  g.food=Math.min(g.food,400); g.o2=Math.min(g.o2,400);
  g.hull-=1+Math.floor(g.turn/60);
  for(let i=0;i<count(g,'repair');i++) if(g.ore>=4&&g.hull<100){g.ore-=4; g.hull+=3*f.e;}
  g.morale+=count(g,'park')*3+count(g,'med');
  if(g.pop>capacity(g)){g.morale-=6; notes.push('居住区が過密');}
  g.morale+=g.morale>60?-2:g.morale<45?1:0;
  if(g.pop<capacity(g)&&g.morale>=50&&g.food>0&&g.o2>0) g.pop+=Math.min(capacity(g)-g.pop, 1+Math.floor(g.morale/40));
  if(g.money<0){g.debt++; g.morale-=6; notes.push('資金赤字（'+g.debt+'/3ヶ月）');} else g.debt=0;
  for(const k in g.buff) if(g.buff[k]>0) g.buff[k]--;
  g.hull=clamp(Math.round(g.hull),0,100); g.morale=clamp(Math.round(g.morale),0,100); g.pop=Math.max(0,g.pop);
  addXp(g,10+Math.floor(g.pop/10));
  g.log.unshift(g.turn+'ヶ月目終了：収支'+(f.money>=0?'+':'')+f.money+(notes.length?' ／ '+notes.join('、'):''));
  g.turn++; g.log.length=Math.min(g.log.length,40);
  checkOver(g);
  if(!g.over && g.turn>3 && rnd()<.55){
    let r=rnd()*EVENTS.reduce((s,e)=>s+e.w,0);
    g.pending=(EVENTS.find(e=>(r-=e.w)<0)||EVENTS[0]).id;
  }
}
const scale=g=>.8+g.turn/100;
function canChoose(g,k){const o=EVENTS.find(e=>e.id===g.pending).o[k]; return (!o[1][0]||g.money>=o[1][0])&&(!o[1][1]||g.ore>=o[1][1]);}
function choose(g,k,rnd=Math.random){
  const ev=EVENTS.find(e=>e.id===g.pending); if(!ev||!canChoose(g,k)) return null;
  const o=ev.o[k]; g.money-=o[1][0]; g.ore-=o[1][1];
  const msg=o[2](g,rnd,scale(g)); g.pending=null; addXp(g,8);
  g.hull=clamp(g.hull,0,100); g.morale=clamp(g.morale,0,100); g.pop=Math.max(0,g.pop);
  g.log.unshift(ev.t+'：'+msg); checkOver(g); return msg;
}
function checkOver(g){
  const lose = g.pop<=0?'住民がいなくなった':g.hull<=0?'ステーションが崩壊した':g.morale<=0?'反乱が起きた':g.debt>=3?'3ヶ月連続の赤字で破産した':null;
  if(lose) g.over={win:false,msg:lose};
  else if(g.pop>=GOAL_POP&&g.rp>=300) g.over={win:true,msg:(g.turn-1)+'ヶ月で宇宙都市に認定された！'};
  else if(g.turn>LIMIT) g.over={win:false,msg:'8年の期限内に目標へ届かなかった'};
  if(g.over) g.pending=null;
}
if(typeof module!=='undefined') module.exports={MODS,EVENTS,SIZE,MID,GOAL_POP,newGame,build,scrap,nextTurn,choose,canChoose,forecast,count,capacity};
