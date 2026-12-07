'use strict';
const $=id=>document.getElementById(id), KEY='seiiki-save-v1';
let g, sel=null, scrapMode=false;
try{ const s=JSON.parse(localStorage.getItem(KEY)); if(s&&s.grid&&s.grid.length===SIZE*SIZE) g=s; }catch(e){}
const first=!g; if(!g) g=newGame();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(g));}catch(e){}};

/* ---------- 3D表示と操作 ---------- */
const cv=$('cv'), ok=R.init(cv);
let thumbs={};
if(ok){ R.size(160,160); thumbs=R.thumbs(); }
function resize(){const r=$('view').getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.6);if(ok&&r.width>1&&r.height>1)R.size(Math.round(r.width*d),Math.round(r.height*d));}
new ResizeObserver(resize).observe($('view'));
function frame(ms){ if(ok&&!document.hidden){resize();R.draw(g,ms/1000,scrapMode?'scrap':sel?'build':null);} requestAnimationFrame(frame); }
// 1本指ドラッグで回転、2本指で拡大、タップで建設
const pts=new Map(); let moved=0, pinch=0;
const clampZ=z=>Math.max(.7,Math.min(2.2,z));
const spread=()=>{const[a,b]=[...pts.values()];return Math.hypot(a[0]-b[0],a[1]-b[1]);};
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);if(!pts.size)moved=0;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){pinch=spread();moved=99;}});
cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pts.size===1&&moved>8){R.cam.yaw-=dx*.006;R.cam.pitch=Math.max(.35,Math.min(1.35,R.cam.pitch+dy*.005));}
  else if(pts.size===2){const s=spread();if(pinch)R.cam.zoom=clampZ(R.cam.zoom*s/pinch);pinch=s;}});
cv.addEventListener('pointercancel',e=>pts.delete(e.pointerId));
cv.addEventListener('wheel',e=>{e.preventDefault();R.cam.zoom=clampZ(R.cam.zoom*(e.deltaY<0?1.1:.9));},{passive:false});
cv.addEventListener('pointerup',e=>{const one=pts.size===1;pts.delete(e.pointerId);if(!one||moved>8)return;
  const r=cv.getBoundingClientRect(),h=R.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);if(h)tapCell(Math.round(h[0])+MID,Math.round(h[1])+MID);});
function tapCell(gx,gy){
  if(gx<0||gy<0||gx>=SIZE||gy>=SIZE) return;
  const i=gy*SIZE+gx, type=g.grid[i];
  if(scrapMode){ if(type) ask('解体しますか？','<p>'+MODS[type].n+'を解体します（鉱石が少し戻り、経験値が減ります）。</p>',[['解体する',()=>{scrap(g,i);update();}],['やめる']]); }
  else if(sel&&!type){ if(build(g,i,sel)) update(); }
  else if(type) toast(MODS[type].n+'：'+MODS[type].d+'／維持費'+MODS[type].up);
}
function toast(s){g.log.unshift('ℹ️ '+s);update();}

/* ---------- 画面表示 ---------- */
function ask(title,html,btns){
  $('box').innerHTML='<h2>'+title+'</h2>'+html;
  btns.forEach(([label,fn,off])=>{const b=document.createElement('button');b.textContent=label;b.disabled=!!off;b.onclick=()=>{$('modal').style.display='none';fn&&fn();};$('box').appendChild(b);});
  $('modal').style.display='flex';
}
function showState(){
  if(g.over) return ask(g.over.win?'🎉 開拓成功':'💀 開拓失敗','<p>'+g.over.msg+'</p><p>レベル'+g.lv+'／人口'+g.pop+'</p>',[['もう一度挑戦する',restart],['ステーションを眺める']]);
  if(g.pending){const e=EVENTS.find(e=>e.id===g.pending);
    ask(e.t,'<p>'+e.x+'</p>',e.o.map((o,k)=>[o[0],()=>{const m=choose(g,k);update();ask(e.t,'<p>'+m+'</p>',[['OK',()=>{if(g.over)showState();}]]);},!canChoose(g,k)]));}
}
function restart(){g=newGame();sel=null;scrapMode=false;update();}
function help(){ask('星域開拓 SECTOR 3',
 '<p><b>目標：</b>8年（96ヶ月）以内に<b>人口'+GOAL_POP+'人・研究300</b>。</p><ul><li>ドラッグで視点回転、2本指で拡大縮小</li><li>右の施設を選び、空きマスをタップして建設</li><li>「翌月へ」で1ヶ月進む。ランダムでイベント発生</li><li>電力が足りないと全施設の効率が低下</li><li>食料・酸素の不足は人命に直結</li><li>行動で経験値を獲得。レベルが上がると施設が解放</li><li>敗北：人口0／耐久0／士気0／3ヶ月連続の赤字</li><li>耐久は毎月減ります。整備工廠が必要です</li></ul>',
 [['閉じる',()=>{if(g.pending||g.over)showState();}],['最初からやり直す',()=>ask('本当にやり直しますか？','<p>今の記録は消えます。</p>',[['やり直す',restart],['やめる',showState]])]]);}
function update(){
  const f=forecast(g), d=v=>'<i class="'+(v<0?'neg':'')+'">'+(v>=0?'+':'')+v+'</i>';
  let make=6,use=0;g.grid.forEach(k=>{if(k){const p=MODS[k].pw;p>0?make+=p:use-=p;}});if(g.buff.flare>0)make=make/2|0;
  const s=(n,v,extra='',w)=>'<div class="s'+(w?' warn':'')+'"><small>'+n+'</small><b>'+v+'</b>'+extra+'</div>';
  $('hud').innerHTML=s('経過',(g.turn/12|0?'':'')+(Math.floor((g.turn-1)/12)+1)+'年'+((g.turn-1)%12+1)+'月')
   +s('💰資金',g.money,d(f.money),g.money<0)+s('⛏鉱石',g.ore,d(f.ore))+s('⚡使用/発電',use+'/'+make,'',use>make)
   +s('🌿食料',g.food,d(f.food),g.food+f.food<0)+s('🫧酸素',g.o2,d(f.o2),g.o2+f.o2<0)
   +s('👥人口',g.pop+'/'+capacity(g),'',g.pop>capacity(g))+s('😊士気',g.morale,'',g.morale<30)+s('🛡耐久',g.hull,'',g.hull<30)
   +s('🔬研究',g.rp,d(f.rp))+s('⭐Lv'+g.lv,g.lv<5?g.xp+'/'+g.lv*g.lv*60:'MAX');
  $('goal').textContent='目標：人口 '+g.pop+'/'+GOAL_POP+'　研究 '+g.rp+'/300　残り '+Math.max(0,97-g.turn)+'ヶ月';
  $('list').innerHTML='';
  Object.entries(MODS).forEach(([k,m])=>{
    const b=document.createElement('button'),lock=g.lv<m.lv;
    b.className='m'+(sel===k?' on':'');b.disabled=lock||g.money<m.cost||g.ore<m.ore;
    b.innerHTML='<img alt="" src="'+(thumbs[k]||'')+'" style="border-color:'+m.c+'"><span>'+m.n+(lock?' 🔒Lv'+m.lv:'')+'<small>💰'+m.cost+' ⛏'+m.ore+'　維持'+m.up+(m.pw<0?' ⚡'+-m.pw:'')+'<br>'+m.d+'</small></span>';
    b.onclick=()=>{sel=sel===k?null:k;scrapMode=false;update();};
    $('list').appendChild(b);
  });
  $('scrap').className='m'+(scrapMode?' on':'');
  $('log').innerHTML=g.log.map(l=>'<p>'+l+'</p>').join('');
  save();
}
$('next').onclick=()=>{if(g.over||g.pending)return showState();nextTurn(g);update();showState();};
$('scrap').onclick=()=>{scrapMode=!scrapMode;sel=null;update();};
$('help').onclick=help;
$('rot').onclick=()=>{R.cam.yaw=.785;R.cam.pitch=.68;R.cam.zoom=1;};
update(); requestAnimationFrame(frame);
if(!ok) $('view').insertAdjacentHTML('beforeend','<p style="position:absolute;top:40%;width:100%;text-align:center">3D表示にはWebGL2対応のSafari（iPadOS 15以降）が必要です</p>');
if(first) help(); else showState();
if('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('service-worker.js');
