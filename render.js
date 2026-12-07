'use strict';
/* 自作の軽量3Dエンジン（WebGL2）：影・金属反射・発光ブルーム・惑星背景 */
const R=(()=>{
const V={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
 dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm:a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l];}};
const mm=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;};
const look=(e,t)=>{const f=V.norm(V.sub(t,e)),s=V.norm(V.cross(f,[0,1,0])),u=V.cross(s,f);return new Float32Array([s[0],u[0],-f[0],0,s[1],u[1],-f[1],0,s[2],u[2],-f[2],0,-V.dot(s,e),-V.dot(u,e),V.dot(f,e),1]);};
const persp=(fy,a,n,f)=>{const t=1/Math.tan(fy/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);};
const ortho=(s,n,f)=>new Float32Array([1/s,0,0,0,0,1/s,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]);

/* ---- 形状 ---- 頂点: 位置3 法線3 色3 材質(発光,金属,パネル)3 */
const rgb=h=>{const n=parseInt(h.slice(1),16);return[(n>>16)/255,(n>>8&255)/255,(n&255)/255];};
class Mesh{
 constructor(){this.a=[];}
 tri(p,n,c,m){for(let i=0;i<3;i++)this.a.push(...p[i],...n[i],...c,...m);}
 quad(a,b,c,d,col,m){const n=V.norm(V.cross(V.sub(b,a),V.sub(d,a)));this.tri([a,b,c],[n,n,n],col,m);this.tri([a,c,d],[n,n,n],col,m);}
 // 面取りした箱
 box(x,y,z,w,h,d,hex,o={}){const c=rgb(hex),m=[o.e||0,o.m??.4,o.p??1],b=Math.min(o.b??.025,w/3,h/3,d/3),X=w/2,Z=d/2,Y=y+h;
  const ring=(yy,i)=>[[-X+b+i,-Z+i],[-X+i,-Z+b+i],[-X+i,Z-b-i],[-X+b+i,Z-i],[X-b-i,Z-i],[X-i,Z-b-i],[X-i,-Z+b+i],[X-b-i,-Z+i]].map(q=>[x+q[0],yy,z+q[1]]);
  const L=[ring(y,0),ring(Y-b,0),ring(Y,b)];
  for(let k=0;k<2;k++)for(let i=0;i<8;i++){const j=(i+1)%8;this.quad(L[k][i],L[k][j],L[k+1][j],L[k+1][i],c,m);}
  for(let i=1;i<7;i++)this.tri([L[2][0],L[2][i],L[2][i+1]],[[0,1,0],[0,1,0],[0,1,0]],c,m);}
 // 回転体（prof=[[半径,高さ],...]）
 lathe(x,z,prof,n,hex,o={}){const c=rgb(hex),m=[o.e||0,o.m??.5,o.p??1],smooth=n>=12;
  const P=(r,y,a)=>[x+Math.cos(a)*r,y,z-Math.sin(a)*r];
  for(let k=0;k<prof.length-1;k++){const[r0,y0]=prof[k],[r1,y1]=prof[k+1];const dr=r1-r0,dy=y1-y0,l=Math.hypot(dr,dy)||1;
   for(let i=0;i<n;i++){const a=i/n*6.28318+(o.rot||0),b=(i+1)/n*6.28318+(o.rot||0);
    const N=t=>V.norm([Math.cos(t)*dy/l,-dr/l,-Math.sin(t)*dy/l]);
    const na=smooth?N(a):N((a+b)/2),nb=smooth?N(b):na;
    const p=[P(r0,y0,a),P(r0,y0,b),P(r1,y1,b),P(r1,y1,a)];
    this.tri([p[0],p[1],p[2]],[na,nb,nb],c,m);this.tri([p[0],p[2],p[3]],[na,nb,na],c,m);}}}
 cyl(x,y,z,r,h,hex,o={},n=20){const b=Math.min(.02,r/3,h/3);this.lathe(x,z,[[0,y],[r,y],[r,y+h-b],[r-b,y+h],[0,y+h]],n,hex,o);}
 dome(x,y,z,r,hex,o={}){const p=[];for(let i=0;i<=7;i++){const a=i/7*1.5708;p.push([Math.cos(a)*r,y+Math.sin(a)*r*(o.s||1)]);}this.lathe(x,z,p,24,hex,{p:0,m:.9,...o});}
 beam(a,b,r,hex,o={}){const c=rgb(hex),m=[o.e||0,o.m??.6,0],f=V.norm(V.sub(b,a)),s=V.mul(V.norm(V.cross(f,Math.abs(f[1])>.9?[1,0,0]:[0,1,0])),r),u=V.mul(V.norm(V.cross(s,f)),r);
  const q=p=>[V.add(p,s),V.add(p,u),V.sub(p,s),V.sub(p,u)],A=q(a),B=q(b);for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(A[i],A[j],B[j],B[i],c,m);}
  this.quad(B[0],B[1],B[2],B[3],c,m);}
 lamp(x,y,z,s,hex,e=1.6){this.box(x,y,z,s,s,s,hex,{e,p:0,b:0});}
}

/* ---- 施設モデル ---- */
const HULL='#8d99a8',DARK='#3a424f',WHITE='#d5dbe3',WARM='#ffc872',CYAN='#5fe3ff';
function windows(M,x,y,z,w,d,col=WARM){for(let i=0;i<5;i++){const u=(i-2)*w*.18;if(i!==1){M.box(x+u,y,z+d/2,w*.09,.05,.012,col,{e:1.1,p:0,b:0});}
 M.box(x+w/2,y,z+u*d/w,.012,.05,d*.09,col,{e:1.1,p:0,b:0});M.box(x-w/2,y,z-u*d/w,.012,.05,d*.09,col,{e:.9,p:0,b:0});M.box(x-u,y,z-d/2,w*.09,.05,.012,col,{e:.9,p:0,b:0});}}
function pad(M,x,z,col){M.box(x,0,z,.86,.07,.86,DARK,{b:.03});for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])M.lamp(x+a*.37,.07,z+b*.37,.028,col,1.4);}
const BUILD={
 solar(M,x,z){pad(M,x,z,'#5aa2ff');M.cyl(x,.07,z,.07,.22,HULL);M.beam([x,.3,z-.3],[x,.3,z+.3],.018,HULL);
  for(const o of[-.21,.21]){const q=(u,v,e)=>[x+u,.31+v*.9+e,z+o+v*-1.1*0+v*1.6];
   const A=[x-.38,.25,z+o+.16],B=[x+.38,.25,z+o+.16],C=[x+.38,.43,z+o-.14],D=[x-.38,.43,z+o-.14];
   M.quad(A,B,C,D,rgb('#12346e'),[0,.95,0]);M.quad(D,C,B,A,rgb('#59606b'),[0,.5,0]);
   for(let i=0;i<=4;i++){const u=i/4*.76-.38;M.beam([x+u,.254,z+o+.16],[x+u,.434,z+o-.14],.005,WHITE);}
   for(const k of[0,.5,1])M.beam([x-.38,.254+.18*k,z+o+.16-.3*k],[x+.38,.254+.18*k,z+o+.16-.3*k],.005,WHITE);}},
 hab(M,x,z){pad(M,x,z,WARM);M.box(x,.07,z,.7,.2,.7,WHITE);windows(M,x,.14,z,.7,.7);M.box(x-.05,.27,z-.05,.5,.18,.5,HULL);windows(M,x-.05,.33,z-.05,.5,.5);
  M.box(x-.1,.45,z-.1,.3,.14,.3,WHITE);windows(M,x-.1,.49,z-.1,.3,.3,CYAN);M.cyl(x+.22,.27,z+.22,.07,.05,DARK);M.beam([x-.18,.59,z-.18],[x-.18,.8,z-.18],.007,HULL);M.lamp(x-.18,.8,z-.18,.025,'#ff4d4d');},
 farm(M,x,z){pad(M,x,z,'#6dff9a');for(const o of[-.24,0,.24]){M.box(x,.07,z+o,.74,.07,.19,HULL);M.box(x,.14,z+o,.68,.012,.13,'#1d3a22',{p:0});
   for(let i=0;i<9;i++)M.dome(x-.3+i*.075,.14,z+o+(i%2?.025:-.025),.036,i%3?'#3fae4a':'#79c84a',{m:.05});
   for(const e of[-.35,.35])M.beam([x+e,.14,z+o],[x+e,.27,z+o],.008,HULL);M.beam([x-.35,.27,z+o],[x+.35,.27,z+o],.01,'#d9a6ff',{e:1});}},
 o2(M,x,z){pad(M,x,z,CYAN);for(const[a,b]of[[-.17,.15],[.17,-.15]]){M.cyl(x+a,.07,z+b,.17,.07,DARK);M.cyl(x+a,.14,z+b,.135,.46,WHITE);
   for(const y of[.2,.38,.55])M.cyl(x+a,y,z+b,.148,.025,HULL);M.cyl(x+a,.44,z+b,.139,.03,CYAN,{e:1,p:0});M.dome(x+a,.6,z+b,.135,WHITE,{s:.7,m:.6});}
  M.beam([x-.17,.5,z+.15],[x+.17,.5,z-.15],.03,HULL);M.cyl(x+.2,.07,z+.22,.09,.16,HULL);},
 mine(M,x,z){pad(M,x,z,'#ffb020');M.box(x-.14,.07,z-.14,.4,.26,.4,'#a8701f');M.box(x-.14,.33,z-.14,.3,.1,.3,DARK);windows(M,x-.14,.22,z-.14,.4,.4);
  M.beam([x-.14,.43,z-.14],[x-.14,.72,z-.14],.035,'#d99a2b');M.beam([x-.14,.72,z-.14],[x+.33,.62,z+.3],.028,'#d99a2b');M.beam([x+.33,.62,z+.3],[x+.33,.3,z+.3],.007,HULL);M.cyl(x+.33,.22,z+.3,.045,.09,HULL);
  for(let i=0;i<7;i++)M.lathe(x+.22+(i%3)*.08,z+.16+(i%2)*.1+(i>4?.08:0),[[0,.07],[.065,.1],[.045,.15+(i%3)*.02],[0,.18+(i%2)*.03]],5,i%3?'#6b5444':'#8a6a4a',{m:.2,p:0,rot:i});},
 trade(M,x,z){pad(M,x,z,'#c49bff');M.box(x-.2,.07,z,.3,.34,.6,'#6a5a9a');windows(M,x-.2,.28,z,.3,.6,'#d9c2ff');M.cyl(x-.2,.41,z-.15,.09,.2,WHITE);M.dome(x-.2,.61,z-.15,.09,'#c49bff',{e:.5});
  [['#b03a35',.12,-.26,.07],['#c78a22',.29,-.26,.07],['#2f6f8f',.12,.02,.07],['#8b939e',.29,.02,.07],['#c78a22',.2,-.12,.19],['#2f6f8f',.2,.28,.07]].forEach(([c,a,b,y])=>M.box(x+a,y,z+b,.14,.12,.24,c,{m:.5}));},
 lab(M,x,z){pad(M,x,z,'#ff7bf2');M.cyl(x,.07,z,.38,.14,WHITE,{},8);M.cyl(x,.21,z,.3,.035,'#e879f9',{e:.9,p:0});M.dome(x,.245,z,.27,'#7c3f9c',{e:.18,m:1});
  for(let i=0;i<4;i++){const a=i*1.5708+.78;M.beam([x+Math.cos(a)*.35,.21,z+Math.sin(a)*.35],[x+Math.cos(a)*.14,.55,z+Math.sin(a)*.14],.014,WHITE);}
  M.beam([x,.5,z],[x,.82,z],.01,HULL);M.lamp(x,.82,z,.035,'#ff9cf5',2);},
 turret(M,x,z){pad(M,x,z,'#ff5d5d');M.cyl(x,.07,z,.33,.12,HULL,{},8);M.cyl(x,.19,z,.22,.1,DARK);},
 repair(M,x,z){pad(M,x,z,'#ffd23f');M.box(x,.07,z-.2,.72,.3,.32,'#777b80');M.lathe(x,z-.2,[[.16,.37],[.1,.46],[0,.47]],4,DARK,{rot:.785});windows(M,x,.2,z-.2,.72,.32);
  M.box(x-.12,.07,z+.2,.26,.07,.2,WHITE);M.beam([x-.36,.07,z+.34],[x-.36,.55,z+.34],.025,'#e0b52e');M.beam([x+.36,.07,z+.34],[x+.36,.55,z+.34],.025,'#e0b52e');M.beam([x-.36,.55,z+.34],[x+.36,.55,z+.34],.025,'#e0b52e');
  M.beam([x-.08,.55,z+.34],[x-.12,.24,z+.22],.008,HULL);M.lamp(x-.12,.2,z+.22,.05,'#8fd8ff',2.2);},
 med(M,x,z){pad(M,x,z,'#ff8f9f');M.box(x,.07,z,.68,.3,.6,'#e8ecf2');windows(M,x,.18,z,.68,.6,'#bfefff');M.box(x,.37,z,.46,.12,.42,'#e8ecf2');
  M.box(x,.49,z,.26,.02,.08,'#e52b3a',{e:.8,p:0});M.box(x,.49,z,.08,.022,.26,'#e52b3a',{e:.8,p:0});},
 park(M,x,z){pad(M,x,z,'#9dffb0');M.cyl(x,.07,z,.41,.07,HULL,{},24);M.cyl(x,.14,z,.37,.012,'#2f6b34',{p:0,m:.05},24);M.cyl(x+.05,.145,z+.08,.11,.012,'#2aa7c9',{p:0,m:1,e:.25});
  for(const[a,b,s]of[[-.17,-.05,1.2],[.14,-.18,1],[.2,.14,.8],[-.1,.2,.9],[-.02,-.22,.7]]){M.beam([x+a,.14,z+b],[x+a,.14+.14*s,z+b],.012,'#6b4423',{m:.05});M.dome(x+a,.14+.12*s,z+b,.08*s,'#3c9a46',{s:1.3,m:.05});}
  for(let i=0;i<6;i++){const a=i*1.0472;let p=null;for(let k=0;k<=5;k++){const t=k/5*1.5708,q=[x+Math.cos(a)*Math.cos(t)*.39,.14+Math.sin(t)*.4,z+Math.sin(a)*Math.cos(t)*.39];if(p)M.beam(p,q,.007,WHITE);p=q;}}},
 shield(M,x,z){pad(M,x,z,CYAN);M.lathe(x,z,[[.3,.07],[.17,.3],[.09,.95],[.12,1],[0,1.02]],6,HULL);for(const y of[.4,.62,.84])M.cyl(x,y,z,.22-y*.1,.025,CYAN,{e:1.3,p:0});M.dome(x,1.08,z,.09,CYAN,{e:1.8});},
 reactor(M,x,z){pad(M,x,z,'#ff8a3d');M.cyl(x,.07,z,.4,.16,DARK,{},8);M.lathe(x,z,[[.28,.23],[.21,.45],[.19,.62],[.24,.8],[.2,.8],[.17,.7]],24,'#b9b3aa');
  M.cyl(x,.7,z,.17,.04,'#ff8a2a',{e:2,p:0});for(let i=0;i<4;i++){const a=i*1.5708;M.beam([x+Math.cos(a)*.37,.2,z+Math.sin(a)*.37],[x+Math.cos(a)*.22,.5,z+Math.sin(a)*.22],.035,HULL);M.lamp(x+Math.cos(a)*.34,.23,z+Math.sin(a)*.34,.05,'#ff9a3d');}},
 hub(M,x,z){M.cyl(x,0,z,.48,.16,HULL,{},8);M.cyl(x,.16,z,.4,.14,DARK,{},8);for(let i=0;i<8;i++){const a=i*.7854;M.lamp(x+Math.cos(a)*.4,.21,z+Math.sin(a)*.4,.04,CYAN);}
  M.cyl(x,.3,z,.34,.05,WHITE);M.dome(x,.35,z,.31,'#2f7fb5',{e:.22,m:1});for(let i=0;i<8;i++){const a=i*.7854;let p=null;for(let k=0;k<=6;k++){const t=k/6*1.5708,q=[x+Math.cos(a)*Math.cos(t)*.315,.35+Math.sin(t)*.315,z+Math.sin(a)*Math.cos(t)*.315];if(p)M.beam(p,q,.006,WHITE);p=q;}}
  M.beam([x,.66,z],[x,1.15,z],.012,WHITE);M.lamp(x,1.15,z,.04,'#ff4d4d',2);}
};
// 土台：甲板・外周リング・推進部
function station(M){
 M.box(0,-.34,0,7.6,.3,7.6,'#4b5463',{b:.14});M.box(0,-.58,0,6.4,.24,6.4,'#333b49',{b:.1});
 for(let i=0;i<SIZE;i++)for(let j=0;j<SIZE;j++)M.box(i-MID,-.04,j-MID,.95,.04,.95,(i+j)%2?'#434c5b':'#4a5464',{b:.012,m:.55,p:2});
 for(let i=0;i<=SIZE;i++){const u=i-3.5;M.box(u,-.035,0,.016,.012,7,'#2a9fd0',{e:.45,p:0,b:0});M.box(0,-.036,u,7,.012,.016,'#2a9fd0',{e:.45,p:0,b:0});}
 for(let s=0;s<4;s++){const T=(u,v)=>[[u,v],[v,-u],[-u,-v],[-v,u]][s],W=(a,b)=>s%2?[b,a]:[a,b];
  for(let i=-7;i<=7;i++){const[x,z]=T(i*.48,3.8),[w,d]=W(.22,.05);M.box(x,-.23,z,w,.07,d,WARM,{e:i%4?1:.15,p:0,b:0});}
  for(let i=-2;i<=2;i++){const[x,z]=T(i*1.4,3.9),[w,d]=W(.5,.22);M.box(x,-.52,z,w,.26,d,'#596273');}
  const a=T(-3.7,3.86),b=T(3.7,3.86);M.beam([a[0],.1,a[1]],[b[0],.1,b[1]],.016,HULL);for(let i=-7;i<=7;i++){const[x,z]=T(i*.527,3.86);M.beam([x,-.05,z],[x,.1,z],.012,HULL);}}
 // 外周リングと支柱
 M.lathe(0,0,[[5.2,-.5],[5.55,-.5],[5.65,-.34],[5.55,-.18],[5.2,-.18],[5.12,-.34],[5.2,-.5]],72,'#6d7889');
 M.lathe(0,0,[[5.652,-.37],[5.655,-.31]],72,CYAN,{e:1,p:0});
 for(let i=0;i<24;i++){const a=i/24*6.28318;M.box(Math.cos(a)*5.38,-.18,Math.sin(a)*5.38,.22,i%3?.07:.2,.22,i%3?'#4b5463':WHITE);}
 for(let i=0;i<4;i++){const c=Math.cos(i*1.5708),s=Math.sin(i*1.5708);M.beam([c*3.7,-.34,s*3.7],[c*5.2,-.34,s*5.2],.11,'#59636f');M.lamp(c*5.4,.04,s*5.4,.09,'#ff5151',1.8);}
 M.lathe(0,0,[[.15,-4.6],[.5,-4.1],[1.1,-3],[1.35,-2.8],[1.2,-2.6],[2,-1.4],[2.2,-1.3],[2.2,-1],[2.9,-.58]],40,'#3d5f74');
 for(const[r,y]of[[1.34,-2.8],[2.22,-1.18],[.62,-3.9]])M.lathe(0,0,[[r,y-.03],[r+.02,y+.03]],40,CYAN,{e:1.2,p:0});
 M.dome(0,-4.75,0,.2,CYAN,{e:2.5});
}

/* ---- シェーダ ---- */
const VS=`#version 300 es
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec3 m;
uniform mat4 vp,lv;out vec3 P,N,C,M;out vec4 S;void main(){P=p;N=n;C=c;M=m;S=lv*vec4(p,1);gl_Position=vp*vec4(p,1);}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 P,N,C,M;in vec4 S;out vec4 o;uniform vec3 eye,sun;uniform sampler2DShadow sm;
float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
void main(){vec3 n=normalize(N),v=normalize(eye-P),col=pow(C,vec3(2.2));
 if(M.x>0.){o=vec4(col*M.x*1.5+col*.1,1);return;}
 float rough=0.;if(M.z>0.){ // 装甲パネルの継ぎ目と汚れ
  float s=M.z>1.5?3.2:7.;vec3 q=P*s+.13;vec3 f=abs(fract(q)-.5);vec3 w=fwidth(q);vec3 an=abs(n);
  vec3 l=smoothstep(vec3(.5)-w*1.5,vec3(.5),f)*(1.-step(.8,an));float seam=max(l.x,max(l.y,l.z));
  rough=h(floor(q-n*.2));col*=(.82+.3*rough)*(1.-.45*seam);col*=.92+.16*h(floor(P*60.));}
 vec3 s=S.xyz/S.w*.5+.5;float sh=1.;if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.){sh=0.;float bias=max(.0025*(1.-dot(n,sun)),.0008);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)sh+=texture(sm,vec3(s.xy+vec2(i,j)/2048.,s.z-bias));sh/=9.;}
 float d=max(dot(n,sun),0.)*sh;vec3 hv=normalize(sun+v);float sp=pow(max(dot(n,hv),0.),mix(12.,90.,M.y))*M.y*sh;
 vec3 amb=mix(vec3(.035,.09,.17),vec3(.17,.17,.24),n.y*.5+.5);
 amb*=.6+.4*smoothstep(-.02,.22,P.y+(n.y>.5?.12:0.)); // 接地部の陰
 float rim=pow(1.-max(dot(n,v),0.),3.);vec3 r=reflect(-v,n);
 vec3 env=mix(vec3(.02,.1,.22),vec3(.12,.08,.2),clamp(r.y+.3,0.,1.));
 o=vec4(col*(amb*1.1+d*vec3(1.35,1.15,.92))+sp*vec3(1.2,1.05,.85)*(.6+rough)+env*M.y*(.25+rim)+rim*vec3(.03,.12,.2),1);}`;
const QV=`#version 300 es
out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(u*2.-1.,0,1);}`;
const HD=`#version 300 es
precision highp float;in vec2 u;out vec4 o;`;
const SKY=HD+`uniform float asp,yaw;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
void main(){vec2 q=vec2(u.x*asp,u.y),w=q+vec2(yaw*.25,0);
 vec3 c=vec3(.003,.005,.014);float k=fb(w*2.2+fb(w*3.));c+=vec3(.16,.04,.3)*pow(k,3.)*smoothstep(1.3,0.,distance(q,vec2(asp*.85,.8)));c+=vec3(.01,.08,.16)*pow(fb(w*3.5+9.),4.);
 for(float s=90.;s<400.;s*=1.9){vec2 g=floor(w*s),f=fract(w*s)-.5;float r=h(g+s);if(r>.975)c+=vec3(.8,.85,1.)*smoothstep(.25,0.,length(f))*(r-.975)*70.;}
 vec2 d=q-vec2(-.12*asp,-.25);float R=.78,l=length(d);
 if(l<R){vec3 N=vec3(d/R,sqrt(1.-l*l/(R*R)));vec2 s=vec2(atan(N.x,N.z)+yaw*.15,asin(N.y));
  float land=smoothstep(.5,.56,fb(s*3.5));vec3 col=mix(vec3(.008,.05,.14),mix(vec3(.05,.09,.04),vec3(.2,.13,.07),fb(s*9.)),land);
  col=mix(col,vec3(.55,.6,.68),smoothstep(.48,.8,fb(s*vec2(5.,9.)+fb(s*7.)*2.)));
  float L=max(dot(N,normalize(vec3(.55,.6,.45))),0.);c=col*(L*1.3+.012);c+=vec3(.05,.3,.8)*pow(1.-N.z,2.5)*(L+.08)*1.6;}
 c+=vec3(.03,.22,.6)*exp(-max(l-R,0.)*28.)*step(R,l)*smoothstep(-.4,.5,dot(d/l,vec2(.65,.75)));
 o=vec4(pow(c,vec3(1./2.2)),1);}`;
const COPY=HD+`uniform sampler2D t;void main(){o=vec4(pow(texture(t,u).rgb,vec3(2.2)),1);}`;
const BRIGHT=HD+`uniform sampler2D t;void main(){vec3 c=texture(t,u).rgb;o=vec4(c*smoothstep(1.25,2.4,max(c.r,max(c.g,c.b))),1);}`;
const BLUR=HD+`uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture(t,u).rgb*.227;float w[4]=float[](.194,.121,.054,.016);
 for(int i=0;i<4;i++){vec2 k=d*float(i+1)*1.4;c+=(texture(t,u+k).rgb+texture(t,u-k).rgb)*w[i];}o=vec4(c,1);}`;
const FINAL=HD+`uniform sampler2D t,b,b2;uniform float flare,time;
void main(){vec3 c=texture(t,u).rgb+texture(b,u).rgb*.4+texture(b2,u).rgb*.35;c+=flare*vec3(.5,.18,.02)*(.7+.3*sin(time*4.));
 c*=.85;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c*=1.-.35*pow(distance(u,vec2(.5))*1.25,3.);o=vec4(c,1);}`;

let cv,gl,pr={},W=0,H=0,fbo={},smap,vaoS,vaoD,dynBuf,statBuf,nStat=0,float16,skyYaw=null,dirty=true,lastKey=null;
const cam={yaw:.785,pitch:.68,zoom:1};
function prog(v,f){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);
 if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));gl.attachShader(p,o);}gl.linkProgram(p);
 const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);}return{p,u};}
function vao(){const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);
 for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12);}return[v,b];}
function tex(w,h){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,float16?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,float16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
 for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h};}
function setup(){
 float16=!!gl.getExtension('EXT_color_buffer_float');
 pr={main:prog(VS,FS),depth:prog(VS,HD+'void main(){o=vec4(1);}'),sky:prog(QV,SKY),copy:prog(QV,COPY),bright:prog(QV,BRIGHT),blur:prog(QV,BLUR),final:prog(QV,FINAL)};
 [vaoS,statBuf]=vao();[vaoD,dynBuf]=vao();
 smap={t:gl.createTexture(),f:gl.createFramebuffer()};gl.bindTexture(gl.TEXTURE_2D,smap.t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048);
 for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 gl.bindFramebuffer(gl.FRAMEBUFFER,smap.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,smap.t,0);
 W=H=0;fbo={};dirty=true;lastKey=null;
}
function size(w,h){
 if(w===W&&h===H)return;W=w;H=h;cv.width=w;cv.height=h;skyYaw=null;
 for(const k in fbo){const o=fbo[k];gl.deleteFramebuffer(o.f);o.t&&gl.deleteTexture(o.t);o.c&&gl.deleteRenderbuffer(o.c);o.d&&gl.deleteRenderbuffer(o.d);}
 const fmt=float16?gl.RGBA16F:gl.RGBA8,s=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
 const ms={f:gl.createFramebuffer(),c:gl.createRenderbuffer(),d:gl.createRenderbuffer()};gl.bindFramebuffer(gl.FRAMEBUFFER,ms.f);
 gl.bindRenderbuffer(gl.RENDERBUFFER,ms.c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,fmt,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,ms.c);
 gl.bindRenderbuffer(gl.RENDERBUFFER,ms.d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,ms.d);
 const q=[w>>2||1,h>>2||1],e=[w>>3||1,h>>3||1];
 fbo={ms,res:tex(w,h),sky:tex(w,h),a:tex(...q),b:tex(...q),c:tex(...e),d:tex(...e)};
}
function quad(p,target,w,h,textures={},set){gl.useProgram(p.p);gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);
 Object.entries(textures).forEach(([n,t],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(p.u[n],i);});set&&set(p.u);gl.drawArrays(gl.TRIANGLES,0,3);}
function camera(){
 const asp=W/H,fy=.62,t=[0,-.55,0];
 const dist=Math.max(15.5,16.5/asp)/cam.zoom;
 const e=[Math.sin(cam.yaw)*Math.cos(cam.pitch)*dist,t[1]+Math.sin(cam.pitch)*dist,Math.cos(cam.yaw)*Math.cos(cam.pitch)*dist];
 return{e,t,vp:mm(persp(fy,asp,.5,120),look(e,t)),fy,asp};
}
// 画面座標(0..1)→甲板上の座標
function pick(nx,ny){const c=camera(),f=V.norm(V.sub(c.t,c.e)),s=V.norm(V.cross(f,[0,1,0])),u=V.cross(s,f),k=Math.tan(c.fy/2);
 const d=V.add(f,V.add(V.mul(s,(nx*2-1)*k*c.asp),V.mul(u,(1-ny*2)*k)));if(d[1]>-1e-4)return null;const a=(.12-c.e[1])/d[1];return[c.e[0]+d[0]*a,c.e[2]+d[2]*a];}
// 毎フレーム動く部品
function dynamic(g,t,mark){
 const M=new Mesh();
 g.grid.forEach((k,i)=>{if(!k)return;const x=i%SIZE-MID,z=(i/SIZE|0)-MID;
  if(k==='turret'){const a=t*.5+i,c=Math.cos(a),s=Math.sin(a);M.dome(x,.29,z,.17,'#a5323a',{m:.8});for(const o of[-.06,.06])M.beam([x-s*o,.37,z+c*o],[x+c*.46-s*o,.46,z+s*.46+c*o],.022,'#aab3bf');M.lamp(x+c*.12,.43,z+s*.12,.035,'#ff4545',2);}
  if(k==='lab'){const a=t*1.2+i;for(let j=0;j<3;j++){const b=a+j*2.09;M.lamp(x+Math.cos(b)*.36,.5,z+Math.sin(b)*.36,.035,'#f59bff',1.8);}}
  if(k==='shield'||k==='reactor'){const y=k==='shield'?1.1:.9+.05*Math.sin(t*3);M.lathe(x,z,[[.2,y],[.23,y+.015],[.2,y+.03]],32,k==='shield'?'#5fe3ff':'#ff9a3d',{e:1.2+.6*Math.sin(t*4+i),p:0});}});
 // 作業艇
 for(let j=0;j<3;j++){const a=t*(.12+j*.03)+j*2.1,r=4.5+j*.15,y=.9+j*.35+.12*Math.sin(t+j),x=Math.cos(a)*r,z=Math.sin(a)*r,dx=-Math.sin(a),dz=Math.cos(a);
  M.beam([x-dx*.16,y,z-dz*.16],[x+dx*.12,y,z+dz*.12],.07,'#c9d1dc');M.beam([x+dx*.12,y,z+dz*.12],[x+dx*.22,y,z+dz*.22],.03,'#2b6f9e');M.beam([x-dx*.24,y,z-dz*.24],[x-dx*.16,y,z-dz*.16],.035,'#6fd6ff',{e:2.2});}
 if(g.pending==='meteor')for(let j=0;j<8;j++){const u=(t*.25+j/8)%1,p=[7-u*8+(j%3),6-u*4.5+(j%2),-5+u*3+j*.5-2],r=.1+(j%3)*.07;
  M.lathe(p[0],p[2],[[0,p[1]-r],[r,p[1]-r*.3],[r*.7,p[1]+r*.7],[0,p[1]+r]],6,'#5d4d44',{m:.1,p:0,rot:t+j});M.beam([p[0]+r*.6,p[1]+r*.5,p[2]-r*.2],[p[0]+.8,p[1]+.5,p[2]-.3],r*.2,'#ff7a1a',{e:1.6});}
 if(g.pending==='pirate')for(let j=0;j<3;j++){const x=-6+j*1.3,z=-2-j*1.6,y=1.6+.2*Math.sin(t*2+j);M.beam([x,y,z],[x+.8,y-.1,z+.5],.13,'#4a2328');M.beam([x+.1,y,z-.2],[x+.3,y,z+.5],.04,'#2c2f36');M.lamp(x+.8,y-.12,z+.5,.1,'#ff2e2e',2.2);}
 if(mark){for(let i=0;i<SIZE*SIZE;i++){const k=g.grid[i],x=i%SIZE-MID,z=(i/SIZE|0)-MID;if(!x&&!z)continue;
   if(mark==='build'&&!k){for(const s of[-1,1]){M.box(x+s*.41,.005,z,.025,.012,.84,'#3fd8ff',{e:1+.4*Math.sin(t*5),p:0,b:0});M.box(x,.005,z+s*.41,.84,.012,.025,'#3fd8ff',{e:1+.4*Math.sin(t*5),p:0,b:0});}}
   if(mark==='scrap'&&k)M.lamp(x,1.35+.06*Math.sin(t*4),z,.1,'#ff3b3b',2);}}
 return M.a;
}
function draw(g,t,mark){
 const key=g.grid.join();
 if(key!==lastKey){lastKey=key;const M=new Mesh();station(M);BUILD.hub(M,0,0);g.grid.forEach((k,i)=>{if(k)BUILD[k](M,i%SIZE-MID,(i/SIZE|0)-MID);});
  gl.bindBuffer(gl.ARRAY_BUFFER,statBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(M.a),gl.STATIC_DRAW);nStat=M.a.length/12;}
 const d=dynamic(g,t,mark);gl.bindBuffer(gl.ARRAY_BUFFER,dynBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.DYNAMIC_DRAW);const nd=d.length/12;
 const c=camera(),sun=V.norm([.75,.9,.25]),lv=mm(ortho(6.8,1,40),look(V.mul(sun,18),[0,0,0]));
 if(skyYaw!==cam.yaw){skyYaw=cam.yaw;quad(pr.sky,fbo.sky.f,W,H,{},u=>{gl.uniform1f(u.asp,W/H);gl.uniform1f(u.yaw,cam.yaw);});}
 const scene=p=>{gl.bindVertexArray(vaoS);gl.drawArrays(gl.TRIANGLES,0,nStat);gl.bindVertexArray(vaoD);gl.drawArrays(gl.TRIANGLES,0,nd);};
 gl.enable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,smap.f);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.useProgram(pr.depth.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);gl.uniformMatrix4fv(pr.depth.u.vp,false,lv);scene();
 quad(pr.copy,fbo.ms.f,W,H,{t:fbo.sky.t});
 gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);const u=pr.main.u;gl.useProgram(pr.main.p);gl.uniformMatrix4fv(u.vp,false,c.vp);gl.uniformMatrix4fv(u.lv,false,lv);
 gl.uniform3fv(u.eye,c.e);gl.uniform3fv(u.sun,sun);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,smap.t);gl.uniform1i(u.sm,0);scene();gl.bindVertexArray(null);
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo.res.f);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
 const{res,a,b,c:cc,d:dd}=fbo;
 const blur=(src,x,y)=>{quad(pr.blur,y.f,y.w,y.h,{t:src.t},u=>gl.uniform2f(u.d,1/y.w,0));quad(pr.blur,x.f,x.w,x.h,{t:y.t},u=>gl.uniform2f(u.d,0,1/x.h));};
 quad(pr.bright,a.f,a.w,a.h,{t:res.t});blur(a,a,b);blur(a,cc,dd);blur(cc,cc,dd);
 quad(pr.final,null,W,H,{t:res.t,b:a.t,b2:cc.t},u=>{gl.uniform1f(u.flare,g.buff.flare>0?.06:0);gl.uniform1f(u.time,t);});
}
// 建設メニュー用の施設サムネイル
function thumbs(){
 const out={},keep=[W,H,{...cam}];const S=160;
 const tc=document.createElement('canvas');tc.width=tc.height=S;const x2=tc.getContext('2d');
 size(S,S);
 for(const k of Object.keys(MODS)){
  const M=new Mesh();BUILD[k](M,0,0);if(k==='turret'){M.dome(0,.29,0,.17,'#a5323a',{m:.8});M.beam([0,.37,0],[.4,.46,.15],.03,'#aab3bf');}
  gl.bindBuffer(gl.ARRAY_BUFFER,statBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(M.a),gl.STATIC_DRAW);
  const e=[1.6,1.55,1.6],t=[0,.34,0],vp=mm(persp(.5,1,.1,30),look(e,t)),sun=V.norm([.75,.9,.25]),lv=mm(ortho(1.2,1,10),look(V.mul(sun,4),[0,0,0]));
  const n=M.a.length/12;gl.bindVertexArray(vaoS);gl.enable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,smap.f);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(pr.depth.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);gl.uniformMatrix4fv(pr.depth.u.vp,false,lv);gl.drawArrays(gl.TRIANGLES,0,n);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.ms.f);gl.viewport(0,0,S,S);gl.clearColor(.004,.012,.03,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const u=pr.main.u;gl.useProgram(pr.main.p);gl.uniformMatrix4fv(u.vp,false,vp);gl.uniformMatrix4fv(u.lv,false,lv);gl.uniform3fv(u.eye,e);gl.uniform3fv(u.sun,sun);gl.bindTexture(gl.TEXTURE_2D,smap.t);gl.uniform1i(u.sm,0);gl.drawArrays(gl.TRIANGLES,0,n);gl.bindVertexArray(null);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo.res.f);gl.blitFramebuffer(0,0,S,S,0,0,S,S,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  quad(pr.bright,fbo.a.f,fbo.a.w,fbo.a.h,{t:fbo.res.t});quad(pr.blur,fbo.b.f,fbo.b.w,fbo.b.h,{t:fbo.a.t},u=>gl.uniform2f(u.d,1/fbo.b.w,0));quad(pr.blur,fbo.a.f,fbo.a.w,fbo.a.h,{t:fbo.b.t},u=>gl.uniform2f(u.d,0,1/fbo.a.h));
  quad(pr.final,null,S,S,{t:fbo.res.t,b:fbo.a.t,b2:fbo.a.t},u=>{gl.uniform1f(u.flare,0);gl.uniform1f(u.time,0);});
  x2.drawImage(cv,0,0,S,S);out[k]=tc.toDataURL();
 }
 gl.clearColor(0,0,0,0);lastKey=null;return out;
}
function init(canvas){cv=canvas;gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});if(!gl)return false;setup();
 cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',setup);return true;}
return{init,size,draw,pick,thumbs,cam};
})();
