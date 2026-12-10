/* The front page's intro (B-117, D-067): a 21-second film of the idea and what makes Compicasa different, with a
   made-up example (D-055). One SVG scene drawn from keyframes, like story.js, on a stage that is dark in both themes.
   It sets only SVG attributes and uses the CSSOM, so it works under the site's CSP (no inline styles or scripts).
   Reduced motion shows the last frame, still. mount() also runs the rest of the front page's motion: sections that
   rise into view, numbers that count up and the sign-up bar that appears once the hero's buttons scroll away. */
(function(){
'use strict';
const NS='http://www.w3.org/2000/svg';
const END=21,BEAT=[0,3.4,7.2,10.4,14,18];
const RM=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};

/* Easings, on progress p from 0 to 1 */
const E={lin:p=>p,in:p=>p*p*p,out:p=>1-(1-p)**3,io:p=>p<.5?4*p*p*p:1-(2-2*p)**3/2,
  back:p=>1+2.70158*(p-1)**3+1.70158*(p-1)**2,
  spring:p=>p>=1?1:1-Math.exp(-5.5*p)*Math.cos(3.5*Math.PI*p)};

/* Nodes: an SVG element plus keyframes per property. x, y, s (scale), sx (extra x scale) and r (rotation) make the
   transform; o is opacity; dash draws a stroke (needs pathLength 1); w is a rect's width. */
const DEF={x:0,y:0,s:1,sx:1,r:0,o:1,dash:1,w:0};
let NODES=[],UID=0,FAM='system-ui,sans-serif',CTX;
function el(tag,a,parent){const e=document.createElementNS(NS,tag);if(a)for(const k in a)if(a[k]!=null)e.setAttribute(k,a[k]);if(parent)parent.appendChild(e);return e;}
function node(parent,b,tag,a){const n={el:el(tag||'g',a,parent),b:Object.assign({},b),k:{},cur:{}};NODES.push(n);return n;}
const bv=(n,p)=>p in n.b?n.b[p]:DEF[p];
/* Animate props from their previous value, starting at `at` (or when the previous key ends) for d seconds */
function to(n,at,d,props,e){
  for(const p in props){const ks=n.k[p]||(n.k[p]=[]),last=ks[ks.length-1],t0=last?Math.max(at,last.t):at;
    ks.push({t:t0,v:last?last.v:bv(n,p),e:'lin'},{t:Math.max(t0,at+d),v:props[p],e:e||'io'});}
  return n;
}
const set=(n,at,props)=>to(n,at,0,props,'lin');
function val(n,p,T){
  const ks=n.k[p];if(!ks)return bv(n,p);if(T<ks[0].t)return ks[0].v;
  let i=ks.length-1;while(i>0&&ks[i].t>T)i--;
  const a=ks[i],b=ks[i+1];return b?a.v+(b.v-a.v)*E[b.e]((T-a.t)/(b.t-a.t)):a.v;
}
const r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000;
function apply(n,T){
  const g=p=>n.k[p]?val(n,p,T):bv(n,p),c=n.cur,e=n.el,x=g('x'),y=g('y'),s=g('s'),sx=g('sx'),r=g('r');
  let tf=x||y?'translate('+r2(x)+' '+r2(y)+')':'';
  if(r)tf+=' rotate('+r2(r)+')';
  if(s!==1||sx!==1)tf+=' scale('+r3(s*sx)+' '+r3(s)+')';
  tf=tf.trim();
  if(tf!==c.tf){c.tf=tf;if(tf)e.setAttribute('transform',tf);else e.removeAttribute('transform');}
  const o=Math.min(1,Math.max(0,g('o'))),os=o>.999?'':o.toFixed(3);
  if(os!==c.o){c.o=os;if(os)e.setAttribute('opacity',os);else e.removeAttribute('opacity');}
  let hid=o<.002||Math.abs(s*sx)<.001;
  if(n.k.dash||'dash' in n.b){const d=Math.min(1,Math.max(0,g('dash'))),ds=(1-d).toFixed(4);if(ds!==c.d){c.d=ds;e.setAttribute('stroke-dashoffset',ds);}if(d<.001)hid=true;}
  if(n.k.w||'w' in n.b){const v=Math.max(0,r2(g('w')));if(v!==c.w){c.w=v;e.setAttribute('width',v);}}
  if(hid!==c.h){c.h=hid;if(hid)e.setAttribute('visibility','hidden');else e.removeAttribute('visibility');}
}
function frame(T){for(const n of NODES)apply(n,T);}
function measure(s,size,wt){
  if(CTX===undefined){try{CTX=document.createElement('canvas').getContext('2d');}catch(e){CTX=null;}}
  if(!CTX)return s.length*size*.56;
  CTX.font=(wt||400)+' '+size+'px '+FAM;return CTX.measureText(s).width;
}

/* A fixed night palette: the stage is dark in both themes, so these never follow the page's theme */
const C={ink:'#f5f7fb',muted:'#a7b2c6',line:'#3a4767',card:'#202a45',card2:'#2a3556',dark:'#0f1626',grey:'#4c5875',
  you:'#ff7a45',a:'#4fd1c5',b:'#a98bf0',good:'#5bd39b',gold:'#f3b45f'};
/* Text centred on (x,y) unless anchor says otherwise; squeezed to max if wider */
function txt(parent,x,y,s,size,wt,fill,anchor,max){
  const e=el('text',{x:x,y:y,'font-size':size,'font-weight':wt||null,fill:fill||C.ink,'text-anchor':anchor||'middle','dominant-baseline':'central'},parent);
  e.textContent=s;
  if(max&&measure(s,size,wt)>max){e.setAttribute('textLength',max);e.setAttribute('lengthAdjust','spacingAndGlyphs');}
  return e;
}
/* 12-unit icons centred on 0, as in story.js */
const IC={
  lock:'M-4-1H4V4.8H-4Z',shackle:'M-2.6-1V-3.2A2.6 2.6 0 0 1 2.6-3.2V-1',
  coin:'M4.6 0A4.6 4.6 0 1 1-4.6 0A4.6 4.6 0 1 1 4.6 0ZM2.5 0A2.5 2.5 0 1 1-2.5 0A2.5 2.5 0 1 1 2.5 0Z',
  check:'M-3.2.2L-1 2.4L3.4-2.2',
  person:'M2-3.6A2 2 0 1 1-2-3.6A2 2 0 1 1 2-3.6ZM-4 5.4Q-4 .2 0 .2Q4 .2 4 5.4',
  // a thumbs-up, never a heart: this isn't a dating site (D-056)
  thumb:'M-4.98-.96H-2.72V4.76H-4.98ZM-1.95-.74L-.25-4.26A1.04 1.04 0 0 1 1.68-3.6L1.29-1.35H3.88A1.1 1.1 0 0 1 4.98-.03L4.21 3.66A1.32 1.32 0 0 1 2.89 4.76H-1.95Z',
  spark:'M0-6L1.4-1.4L6 0L1.4 1.4L0 6L-1.4 1.4L-6 0L-1.4-1.4Z'
};
function icon(parent,name,x,y,o){
  o=o||{};
  return el('path',{d:IC[name],transform:'translate('+x+' '+y+')'+(o.sc&&o.sc!==1?' scale('+o.sc+')':''),fill:o.fill||'none',
    stroke:o.stroke||null,'stroke-width':o.stroke?(o.sw||1.4):null,'stroke-linecap':'round','stroke-linejoin':'round'},parent);
}
/* A stroke that draws itself from start to end */
const drawn=(parent,d,stroke,sw,b)=>node(parent,Object.assign({dash:0},b),'path',{d:d,fill:'none',stroke:stroke,'stroke-width':sw,pathLength:1,'stroke-dasharray':'1 2','stroke-linecap':'round','stroke-linejoin':'round'});
/* A tick in a filled circle, centred on 0 */
function tick(parent,r,fill,ink){el('circle',{r:r,fill:fill},parent);icon(parent,'check',0,0,{stroke:ink,sw:2.1,sc:r/6.5});}
function grad(S,k,stops,radial){
  const g=el(radial?'radialGradient':'linearGradient',Object.assign({id:S.id(k)},radial?null:{x1:0,y1:0,x2:1,y2:0}),S.defs);
  stops.forEach(([o,c,a])=>el('stop',{offset:o,'stop-color':c,'stop-opacity':a==null?null:a},g));
  return 'url(#'+S.id(k)+')';
}
/* The caption for beat i: its words rise in one at a time and leave as the next beat starts. *Stars* mark an accent;
   the line shrinks to fit 332 units if it has to. */
function caption(S,i){
  const size=20,wt=800,sp=measure(' ',size,wt),at=BEAT[i]+.12,next=BEAT[i+1];
  let acc=false;
  const words=t('inCaps')[i].split(/\s+/).map(w=>{const segs=[];w.split('*').forEach((p,k)=>{if(k)acc=!acc;if(p)segs.push([p,acc]);});
    return {segs:segs,w:measure(w.replace(/\*/g,''),size,wt)};});
  const total=words.reduce((a,w)=>a+w.w,0)+sp*(words.length-1),k=Math.min(1,332/total);
  const g=el('g',{transform:'translate(180 52)'+(k<1?' scale('+r3(k)+')':'')},S.capL);
  let x=-total/2;
  words.forEach((w,j)=>{
    const n=node(g,{x:r2(x),y:12,o:0}),te=el('text',{'font-size':size,'font-weight':wt,'dominant-baseline':'central',fill:C.ink},n.el);
    w.segs.forEach(([p,a])=>{const ts=el('tspan',a?{fill:S.acc}:null,te);ts.textContent=p;});
    to(n,at+j*.07,.45,{y:0,o:1},'out');
    if(next!=null)to(n,next-.32+j*.02,.24,{y:-10,o:0},'in');
    x+=w.w+sp;
  });
}
/* People: you, Ana (a) and Luis and Marta (b), as initials, never faces (D-055). a and b start grey, like anyone
   else, and take their colour when the match is made. */
function face(g,who,init,col){
  const f=col?C[who]:C.grey,ink=col?C.dark:C.ink;
  if(who==='b')[[-9,init[0]],[9,init[1]]].forEach(([dx,ch])=>{el('circle',{cx:dx,r:12.5,fill:f,stroke:C.dark,'stroke-width':2},g);txt(g,dx,.5,ch,11.5,800,ink);});
  else{const r=who==='you'?18:15;el('circle',{r:r,fill:f,stroke:C.dark,'stroke-width':2},g);txt(g,0,.5,init,who==='you'?12:13,800,ink,null,who==='you'?28:null);}
}
function avatar(L,who,init,b){
  const n=node(L,b);
  if(who!=='you')face(el('g',null,n.el),who,init,false);
  n.col=node(n.el,{o:who==='you'?1:0});face(n.col.el,who,init,true);
  return n;
}
/* Someone who doesn't fit this time: a grey figure */
function stranger(L,x,y){
  const n=node(L,{x:x,y:y,s:0});
  el('circle',{r:14,fill:C.grey,stroke:C.dark,'stroke-width':2},n.el);icon(n.el,'person',0,.5,{stroke:C.muted,sw:1.2,sc:1.3});
  return n;
}
/* The scene, 360 by 300: the tag and the caption, then the stage 22 units down, its layers from back to front. The
   home has its own group, centred on its doorstep, so it can bounce when the tenant moves in. */
function build(){
  NODES=[];UID++;
  const svg=el('svg',{viewBox:'0 0 360 300',class:'in-svg','aria-hidden':'true',focusable:'false'});
  const S={svg:svg,defs:el('defs',null,svg),id:k=>'in'+UID+k};
  S.acc=grad(S,'acc',[[0,'#ffc46b'],[1,'#ff8a5c']]);
  S.barF=grad(S,'bar',[[0,'#36b37e'],[1,'#7be0b0']]);
  S.glowF=grad(S,'glow',[[0,C.gold,.5],[.55,C.gold,.12],[1,C.gold,0]],true);
  const tg=el('g',{transform:'translate(10 10)'},svg),ts=t('stTag'),tw=r2(measure(ts,11.5,600)+18);
  el('rect',{width:tw,height:22,rx:11,fill:C.dark,'fill-opacity':.55,stroke:C.line},tg);txt(tg,r2(tw/2),11.5,ts,11.5,600,C.muted);
  S.capL=el('g',null,svg);
  const sc=el('g',{transform:'translate(0 22)'},svg);
  S.L={links:el('g',null,sc)};
  S.homeN=node(sc,{x:262,y:204});
  const hg=el('g',{transform:'translate(-262 -204)'},S.homeN.el);
  ['glow','house','hover'].forEach(k=>S.L[k]=el('g',null,hg));
  ['bar','card','people','over','fly'].forEach(k=>S.L[k]=el('g',null,sc));
  const bn=t('lB').split(/\s+/);
  S.ana=avatar(S.L.people,'a',t('lA').charAt(0),{x:34,y:116,s:0});
  S.lm=avatar(S.L.people,'b',[bn[0].charAt(0),bn[bn.length-1].charAt(0)],{x:142,y:116,s:0});
  S.you=avatar(S.L.people,'you',t('lC'),{x:88,y:170,s:0});
  alone(S);meet(S);together(S);plan(S);home(S);why(S);
  for(let i=0;i<BEAT.length;i++)caption(S,i);
  return svg;
}
/* 0. On your own: what you have is a long way short of the home, which stays locked */
function alone(S){
  const L=S.L,H='M212 154L262 112L312 154M222 146V204H302V146M284 130V117H294V138M252 204V184Q252 178 258 178H266Q272 178 272 184V204';
  S.glow=node(L.glow,{x:262,y:160,s:.3,o:0},'circle',{r:92,fill:S.glowF});
  to(drawn(L.house,'M188 205H336',C.line,2),.1,.8,{dash:1},'out');
  to(drawn(L.house,H,C.muted,2.2),.25,1.2,{dash:1},'io');
  const dw=node(L.house,{o:0});
  [232,276].forEach(x=>el('rect',{x:x,y:158,width:16,height:14,rx:2,fill:'none',stroke:C.line,'stroke-width':1.6},dw.el));
  to(dw,1.1,.4,{o:1});
  S.lit=node(L.house,{o:0});
  el('path',{d:'M222 146L262 113L302 146V204H222Z',fill:C.card},S.lit.el);
  el('path',{d:'M252 204V184Q252 178 258 178H266Q272 178 272 184V204Z',fill:C.gold,'fill-opacity':.3},S.lit.el);
  [232,276].forEach(x=>el('rect',{x:x,y:158,width:16,height:14,rx:2,fill:C.gold},S.lit.el));
  el('path',{d:H,fill:'none',stroke:C.ink,'stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round'},S.lit.el);
  S.lock=node(L.hover,{x:262,y:190,s:0});
  const lg=el('g',{transform:'scale(1.7)'},S.lock.el);
  S.shackle=node(lg,{},'path',{d:IC.shackle,fill:'none',stroke:C.gold,'stroke-width':1.5,'stroke-linecap':'round'});
  el('path',{d:IC.lock,fill:C.gold},lg);el('circle',{cy:1.9,r:.85,fill:C.dark},lg);
  to(S.lock,1.25,.45,{s:1},'back');
  [[2.2,-12],[2.32,10],[2.44,-7],[2.56,4],[2.68,0]].forEach(([at,r])=>to(S.lock,at,.12,{r:r},'io'));
  to(S.you,.15,.5,{s:1},'back');
  const by=238;
  S.bar=node(L.bar,{o:0,y:8});const g=S.bar.el;
  el('rect',{x:24,y:by-6,width:312,height:12,rx:6,fill:C.card2},g);
  S.mine=node(g,{w:0},'rect',{x:24,y:by-6,height:12,rx:6,fill:C.you});
  S.all=node(g,{w:56,o:0},'rect',{x:24,y:by-6,height:12,rx:6,fill:S.barF});
  el('path',{d:'M262 211V226',stroke:C.muted,'stroke-width':1.4,'stroke-dasharray':'2.5 3','stroke-linecap':'round'},g);
  el('circle',{cx:262,cy:by,r:7,fill:C.dark,stroke:C.muted,'stroke-width':2},g);
  S.goalOk=node(g,{x:262,y:by,s:0});tick(S.goalOk.el,9,C.good,C.dark);
  S.lMine=node(g,{});txt(S.lMine.el,24,by+20,t('inMine'),12,600,C.muted,'start',196);
  S.lAll=node(g,{o:0});txt(S.lAll.el,24,by+20,t('inAll'),12,700,C.good,'start',196);
  txt(g,262,by+20,t('inHome'),12,600,C.muted,null,76);
  to(S.bar,.6,.5,{o:1,y:0},'out');
  to(S.mine,1.15,1,{w:56},'out');
}
/* 1. Meet compatible people: others appear, two fit, and each side gives a thumbs-up (never a heart, D-056) */
function meet(S){
  const L=S.L;
  [3.55,4.25].forEach(at=>{const p=node(L.links,{x:88,y:170,s:.45,o:0},'circle',{r:30,fill:'none',stroke:C.you,'stroke-width':1.6});
    set(p,at,{o:.85});to(p,at,1.15,{s:2.7,o:0},'out');});
  S.grey=[[88,90],[178,168],[22,184]].map(([x,y],i)=>{const n=stranger(L.people,x,y);to(n,3.7+i*.12,.4,{s:1},'back');return n;});
  to(S.ana,3.6,.4,{s:1},'back');to(S.lm,3.8,.4,{s:1},'back');
  to(S.ana.col,4.9,.35,{o:1});to(S.lm.col,5.15,.35,{o:1});
  S.grey.forEach((n,i)=>to(n,5+i*.06,.45,{o:.18,s:.85},'io'));
  S.badges=[[50,100,5.25],[166,100,5.5]].map(([x,y,at])=>{const n=node(L.over,{x:x,y:y,s:0});
    el('circle',{r:10,fill:C.good,stroke:C.dark,'stroke-width':2},n.el);icon(n.el,'thumb',0,0,{fill:C.dark,sc:1.05});
    to(n,at,.4,{s:1},'back');return n;});
  S.links=[[34,116],[142,116]].map(([x,y],i)=>{const l=drawn(L.links,'M88 170L'+x+' '+y,C.good,2.2,{o:.9});to(l,5.8+i*.15,.55,{dash:1},'out');return l;});
}
/* A coin, centred on 0; toss() throws it in an arc to (x,y), peaking at py, and it lands at at+.75 */
function coin(L,x,y){
  const n=node(L,{x:x,y:y,s:0});
  el('circle',{r:7,fill:C.gold,stroke:C.dark,'stroke-width':1.5},n.el);el('circle',{r:3.4,fill:'none',stroke:'#b9802f','stroke-width':1.3},n.el);
  return n;
}
function toss(c,at,x,y,py){
  to(c,at,.18,{s:1},'back');to(c,at+.1,.65,{x:x},'lin');
  to(c,at+.1,.3,{y:py},'out');to(c,at+.4,.35,{y:y},'in');
  to(c,at+.75,.14,{o:0,s:.5},'in');
}
function spark(L,x,y,at,sc){
  const n=node(L,{x:x,y:y,s:0,r:-30});icon(n.el,'spark',0,0,{fill:C.gold,sc:sc||.9});
  to(n,at,.3,{s:1,r:0},'back');to(n,at+.45,.35,{s:0,r:30},'in');return n;
}
/* 2. Together it adds up: the others' shares fly in and the group's total reaches the home, which unlocks. One bar,
   never who put in what (D-044). */
function together(S){
  const L=S.L;
  to(S.lMine,7.25,.25,{o:0});to(S.lAll,7.4,.35,{o:1});
  to(S.all,7.35,.3,{o:1});to(S.mine,7.65,.1,{o:0});
  [[34,7.5,100],[34,7.62,132],[142,7.85,196],[142,7.97,232]].forEach(([x,at,tx])=>toss(coin(L.fly,x,116),at,tx,238,92));
  to(S.all,8.25,.4,{w:150},'out');to(S.all,8.6,.6,{w:244},'out');
  to(S.goalOk,9.1,.4,{s:1},'back');
  to(S.shackle,9.2,.15,{y:-2.2},'out');
  to(S.lock,9.35,.55,{y:230,r:28,o:0},'in');
  to(S.lit,9.35,.5,{o:1});
  to(S.glow,9.35,.5,{s:1.15,o:1},'out');to(S.glow,9.85,.9,{s:1,o:.65},'io');
  [[212,122],[316,128],[240,96],[292,94]].forEach(([x,y],i)=>spark(L.hover,x,y,9.45+i*.1));
}
/* 3. Agree the plan and the exit: before choosing a home, you settle how you'll pay, who manages it and how anyone
   can leave. The exit is the one people forget, so it gets the highlight. */
function plan(S){
  const L=S.L,X=10.4;
  [S.bar].concat(S.links,S.grey).forEach(n=>to(n,X+.05,.35,{o:0}));
  S.badges.forEach(n=>to(n,X+.05,.3,{s:0},'in'));
  [[S.ana,44],[S.you,92],[S.lm,140]].forEach(([n,x],i)=>to(n,X+.1+i*.08,.6,{x:x,y:226,s:.82},'io'));
  const c=node(L.card,{y:14,o:0});
  el('rect',{x:14,y:62,width:176,height:132,rx:14,fill:C.card,stroke:C.line,'stroke-width':1.5},c.el);
  txt(c.el,32,85,t('inPlanH'),14,800,C.ink,'start',140);
  const hl=node(c.el,{o:0},'rect',{x:24,y:154,width:158,height:28,rx:8,fill:C.gold,'fill-opacity':.14,stroke:C.gold,'stroke-width':1.2});
  t('inPlan').forEach((s,i)=>{const y=112+i*28,r=node(c.el,{x:-8,o:0});
    el('circle',{cx:38,cy:y,r:8,fill:'none',stroke:C.muted,'stroke-width':1.6},r.el);
    txt(r.el,54,y,s,12.5,600,C.ink,'start',124);
    const k=node(r.el,{x:38,y:y,s:0});tick(k.el,8.5,C.good,C.dark);
    to(r,X+.65+i*.1,.4,{x:0,o:1},'out');to(k,X+.9+i*.6,.35,{s:1},'back');});
  to(hl,X+2.25,.35,{o:1});spark(c.el,180,154,X+2.35,.8);
  to(c,X+.45,.5,{y:0,o:1},'out');to(c,14,.35,{y:-8,o:0},'in');
}
/* 4. Choose a home and rent it out: everyone votes in secret and all say yes; a tenant moves in and the rent is
   shared out */
function home(S){
  const L=S.L,X=14,px=[44,92,140];
  const ring=drawn(L.glow,'M216 100H308Q324 100 324 116V198Q324 214 308 214H216Q200 214 200 198V116Q200 100 216 100Z',C.you,2);
  to(ring,X+.1,.6,{dash:1},'out');to(ring,X+1.6,.3,{o:0});
  px.forEach((x,i)=>{const n=node(L.over,{x:x,y:190,s:0}),h=node(n.el,{}),v=node(n.el,{sx:0});
    el('circle',{r:11,fill:C.card2,stroke:C.line,'stroke-width':1.5},h.el);[-4.5,0,4.5].forEach(d=>el('circle',{cx:d,r:1.7,fill:C.muted},h.el));
    tick(v.el,11,C.good,C.dark);
    to(n,X+.3+i*.15,.35,{s:1},'back');to(h,X+1.2,.15,{sx:0},'in');to(v,X+1.35,.2,{sx:1},'out');to(n,X+2.9,.3,{o:0});});
  const aw=r2(measure(t('stAgreed'),13,800)+28),ag=node(L.over,{x:262,y:88,s:0});
  el('rect',{x:r2(-aw/2),y:-13,width:aw,height:26,rx:13,fill:C.good,stroke:C.dark,'stroke-width':1.5},ag.el);txt(ag.el,0,.5,t('stAgreed'),13,800,C.dark);
  to(ag,X+1.6,.4,{s:1},'back');to(ag,X+3.6,.3,{o:0});
  const sw=Math.min(78,r2(measure(t('inLet'),11.5,800)+18)),post=drawn(L.hover,'M180 205V178',C.muted,2.4),sg=node(L.hover,{x:180,y:178,s:0});
  el('rect',{x:r2(-sw/2),y:-24,width:sw,height:22,rx:5,fill:C.gold,stroke:C.dark,'stroke-width':1.5},sg.el);
  txt(sg.el,0,-12.5,t('inLet'),11.5,800,C.dark,null,sw-12);
  to(post,X+1.8,.3,{dash:1},'out');to(sg,X+2,.35,{s:1},'back');
  [[X+2.35,8],[X+2.5,-5],[X+2.65,3],[X+2.8,0]].forEach(([at,r])=>to(sg,at,.15,{r:r},'io'));
  [post,sg].forEach(n=>to(n,X+3.85,.3,{o:0}));
  const tn=node(L.hover,{x:372,y:192});icon(tn.el,'person',0,0,{stroke:C.ink,sw:1.3,sc:2});
  to(tn,X+2.2,.75,{x:284},'out');
  for(let k=0;k<5;k++){to(tn,X+2.2+k*.15,.075,{y:188},'out');to(tn,X+2.275+k*.15,.075,{y:192},'in');}
  to(tn,X+2.95,.3,{x:262,s:.7,o:0},'in');
  const door=node(L.house,{o:0},'path',{d:'M252 204V184Q252 178 258 178H266Q272 178 272 184V204Z',fill:C.gold});
  to(door,X+3,.3,{o:.9},'out');
  to(S.homeN,X+3,.14,{s:1.04},'out');to(S.homeN,X+3.14,.3,{s:1},'io');
  [S.ana,S.you,S.lm].forEach((p,i)=>{const at=X+3+i*.1;toss(coin(L.fly,262,192),at,px[i],212,136);
    to(p,at+.75,.12,{s:.94},'out');to(p,at+.87,.22,{s:.82},'io');});
}
/* 5. What makes us different: the selling points as pills, the last (free) in green. This is also the still that
   reduced motion shows. */
function why(S){
  const X=18;
  t('inPills').forEach((s,i)=>{const last=i===4,w=Math.min(190,r2(measure(s,12.5,700)+40)),n=node(S.L.card,{x:2,y:72+i*29,o:0});
    el('rect',{x:0,y:-12,width:w,height:24,rx:12,fill:last?C.good:C.card2,stroke:last?null:C.line},n.el);
    tick(el('g',{transform:'translate(13 0)'},n.el),7.5,last?C.dark:C.good,last?C.good:C.dark);
    txt(n.el,27,.5,s,12.5,700,last?C.dark:C.ink,'start',w-36);
    to(n,X+.2+i*.14,.45,{x:14,o:1},'out');});
  to(S.glow,X+.9,.8,{s:1.08,o:.85},'io');
  [[214,118],[318,150],[300,96]].forEach(([x,y],i)=>spark(S.L.hover,x,y,X+1.3+i*.18,.8));
}
/* The figure: the stage, a play button, one button per part and a summary for screen readers */
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const ico=(d,cls)=>'<svg class="in-ico '+cls+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+d+'"/></svg>';
const I={play:ico('M8 5.5v13l10.5-6.5z','in-fill in-i-play'),pause:ico('M8.5 5.5v13M15.5 5.5v13','in-i-pause'),replay:ico('M4.5 12a7.5 7.5 0 1 0 2.2-5.3M6.7 2.7v4h4','in-i-replay')};
/* Where each part has settled: the still that a part's button shows under reduced motion */
const STILL=[3,6.8,10.05,13.6,17.55,END];
const st={t:0,playing:false,started:false,done:false,userPaused:false,auto:false,inView:false};
let host=null,raf=0,last=0,io=null,seg=-1;
const segEnd=i=>i+1<BEAT.length?BEAT[i+1]:END;
function draw(){
  if(!host)return;
  frame(st.t);
  let b=0;while(b+1<BEAT.length&&st.t>=BEAT[b+1])b++;
  host.querySelectorAll('.in-seg').forEach((c,i)=>{c.querySelector('b').style.transform='scaleX('+r3(Math.min(1,Math.max(0,(st.t-BEAT[i])/(segEnd(i)-BEAT[i]))))+')';
    if(b!==seg){if(i===b)c.setAttribute('aria-current','step');else c.removeAttribute('aria-current');}});
  seg=b;
}
function sync(){
  if(!host)return;
  host.classList.toggle('is-playing',st.playing);host.classList.toggle('is-done',st.done);
  host.querySelector('.in-play').setAttribute('aria-label',t(st.playing?'inPause':st.done?'inReplay':'inPlay'));
}
function loop(now){
  raf=0;if(!st.playing||!host)return;
  st.t=Math.min(END,st.t+Math.min(.1,Math.max(0,(now-last)/1000)));last=now;draw();
  if(st.t>=END){st.playing=false;st.done=true;sync();return;}
  raf=requestAnimationFrame(loop);
}
function play(){
  if(!host)return;
  if(st.done||st.t>=END){st.t=0;st.done=false;}
  st.playing=st.started=true;st.userPaused=st.auto=false;last=performance.now();
  if(!raf)raf=requestAnimationFrame(loop);sync();
}
function pause(user){st.playing=false;if(user)st.userPaused=true;if(raf)cancelAnimationFrame(raf);raf=0;sync();}
function seek(T){st.t=Math.min(END,Math.max(0,+T||0));st.done=st.t>=END;st.started=true;draw();sync();}
function onClick(e){
  const b=e.target.closest('[data-in],[data-in-seg]');if(!b||!host||!host.contains(b))return;
  if(b.dataset.inSeg!=null){const i=+b.dataset.inSeg;if(RM.matches){pause(true);seek(STILL[i]);}else{seek(BEAT[i]);play();}}
  else if(st.playing)pause(true);else play();
}
/* Plays once it's mostly in view, pauses when scrolled away or the tab is hidden, and never restarts by itself */
function observe(){
  if(io)io.disconnect();io=null;
  if(!('IntersectionObserver' in window)){st.inView=true;if(!st.started&&!RM.matches)play();return;}
  io=new IntersectionObserver(es=>{const r=es[es.length-1].intersectionRatio;
    if(r>=.4){st.inView=true;if(!RM.matches&&!st.userPaused&&!st.done&&!st.playing&&(!st.started||st.auto)&&!document.hidden)play();}
    else if(r<.15){st.inView=false;if(st.playing){pause();st.auto=true;}}},{threshold:[0,.15,.4]});
  io.observe(host);
}
document.addEventListener('visibilitychange',()=>{if(!host)return;
  if(document.hidden){if(st.playing){pause();st.auto=true;}}else if(st.auto&&st.inView&&!st.userPaused)play();});

/* The rest of the front page's motion: each section rises into view once, its numbers count up the first time, and a
   sign-up bar shows whenever the hero's buttons aren't wholly in sight (on a phone they start at or below the bottom of
   the first screen), except over the sign-up form and the footer */
const seen=new Set();let rv=null,sk=null,onScr=null,entered=false;
function fx(root){
  if(rv)rv.disconnect();if(sk)sk.disconnect();rv=sk=null;
  if(onScr){removeEventListener('scroll',onScr);removeEventListener('resize',onScr);onScr=null;}
  const land=(root||document).querySelector('.landing');if(!land)return;
  const IO='IntersectionObserver' in window;
  if(!entered){entered=true;if(!RM.matches)land.classList.add('l-enter');}
  if(IO&&!RM.matches){
    land.classList.add('fx');
    rv=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){rv.unobserve(e.target);reveal(e.target);}}),{rootMargin:'0px 0px -8% 0px'});
    land.querySelectorAll('[data-rv]').forEach(x=>{if(seen.has(x.dataset.rv))x.classList.add('in');else rv.observe(x);});
  }
  const bar=land.querySelector('.lstick'),cta=land.querySelector('.lhero .lctas');
  if(!bar||!cta)return;
  const join=land.querySelector('.ljoin'),foot=document.getElementById('footnote');
  /* Measured afresh each time rather than kept from the observer's reports, which a resize can leave out of date */
  const shows=x=>{if(!x)return false;const r=x.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;};
  const upd=()=>{const c=cta.getBoundingClientRect();bar.classList.toggle('on',bar.isConnected&&(c.bottom<=0||c.bottom>innerHeight)&&!shows(join)&&!shows(foot));};
  let q=0;onScr=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;upd();});};
  addEventListener('scroll',onScr,{passive:true});addEventListener('resize',onScr,{passive:true});
  if(IO){sk=new IntersectionObserver(onScr);[cta,join,foot].forEach(x=>{if(x)sk.observe(x);});}
  upd();
}
function reveal(x){seen.add(x.dataset.rv);x.classList.add('in');x.querySelectorAll('[data-count]').forEach(count);}
/* The page already shows the real number (and screen readers get a copy that never moves); this only animates it */
function count(x){
  const v=+x.dataset.count,d=+x.dataset.dec||0,t0=performance.now();
  let f;try{f=new Intl.NumberFormat(document.documentElement.lang||'es',{minimumFractionDigits:d,maximumFractionDigits:d});}catch(e){return;}
  const step=now=>{const p=Math.min(1,(now-t0)/1400);x.textContent=f.format(v*E.out(p));if(p<1&&x.isConnected)requestAnimationFrame(step);};
  requestAnimationFrame(step);
}
addEventListener('beforeprint',()=>document.querySelectorAll('.landing [data-rv]').forEach(x=>x.classList.add('in')));

/* Called after every render: builds the intro when the page has one (and stops it when not), then runs the rest of the
   front page's motion, once the film has its size. A re-render (a language switch, say) keeps the film's place and
   whether it was playing. */
function mount(root){
  const fig=(root||document).querySelector('#intro');
  if(!fig){if(raf)cancelAnimationFrame(raf);raf=0;st.playing=false;if(io)io.disconnect();io=null;host=null;}
  else if(fig!==host)film(fig);
  fx(root);
}
function film(fig){
  host=fig;seg=-1;
  FAM=getComputedStyle(fig).fontFamily||FAM;
  if(RM.matches&&!st.started){st.t=END;st.done=st.started=true;}
  fig.innerHTML='<div class="in-stage"></div><div class="in-ctl"><button type="button" class="in-play" data-in="play">'+I.play+I.pause+I.replay+'</button>'
    +'<div class="in-segs" role="group" aria-label="'+esc(t('inSegs'))+'">'+t('inBeats').map((s,i)=>'<button type="button" class="in-seg" data-in-seg="'+i+'" aria-label="'+esc(t('inSeg',i+1,s))+'"><i aria-hidden="true"><b></b></i></button>').join('')+'</div></div>'
    +'<figcaption class="sr">'+esc(t('inSum'))+'</figcaption>';
  fig.querySelector('.in-stage').appendChild(build());
  fig.addEventListener('click',onClick);
  draw();sync();observe();
  if(st.playing){last=performance.now();if(!raf)raf=requestAnimationFrame(loop);}
}
window.Intro={mount:mount,play:play,pause:()=>pause(true),seek:seek,state:()=>Object.assign({end:END,beats:BEAT.slice()},st)};
})();
