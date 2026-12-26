/* Sidesuites home: the opening scene, "set down" (markup and styles in /index.html).

   One house, one move. It stands on the flat sky beside the slogan; as the page scrolls it lifts, the backyard slides in
   under it, and it sets down on the lawn behind the home that is already there. Then it takes the visitor's colours.

   FLIGHT   Scrolling carries the house from its place in the hero to a hover over the lawn. Setting down is not tied to
            the scroll: once the yard has come to rest, the house drops the last bit in its own time, as a heavy thing
            does, and its shadow closes under it. Only transform and opacity change, and the loop runs only while
            something moves. html.live (set in the head) turns all this on; without it the page is still: the house in
            the sky, then the yard with the house already standing in it.
   WORDS    "Side home" drops through neighbor, income and hustle once, each word landing on the one before and bringing
            its colours, then rests. All of it ends within five seconds. A tap or the pointer on it drops the next word.
   COAT     The four rows of swatches repaint the one picture of the house (/js/coat.js, in a worker), wherever it
            stands on the page. The design is kept for the 3D design tool, and read back from it.
   LINKS    A link to a part of this page far from here cuts to it softly instead of flying through everything between. */
(function(){
'use strict';
const root=document.documentElement, scene=document.getElementById('scene');
if(!scene){ root.classList.remove('live'); return; }
const $=(s,el)=>(el||document).querySelector(s), $$=(s,el)=>Array.from((el||document).querySelectorAll(s));
const listen=(q,fn)=>{ if(q.addEventListener) q.addEventListener('change',fn); else if(q.addListener) q.addListener(fn); };
const calm=matchMedia('(prefers-reduced-motion: reduce)'), wideQ=matchMedia('(min-aspect-ratio: 5/4) and (min-width: 600px)'),
  shortQ=matchMedia('(min-aspect-ratio: 5/4) and (max-height: 479.98px)');
const canLive=!!(window.CSS && CSS.supports && CSS.supports('height','1lvh') && CSS.supports('overflow-x','clip'));
const cl=(v,a,b)=>v<a?a:v>b?b:v, seg=(t,a,b)=>cl((t-a)/(b-a),0,1), smooth=x=>x*x*(3-2*x), mix=(a,b,t)=>a+(b-a)*t;
const lang=()=>root.lang==='es'?'es':'en';
let live=root.classList.contains('live');

const slot=$('#heroHouse'), slotHouse=$('.house',slot), slotImg=$('img',slotHouse), skyShade=$('.sky-shade',slot);
const run=$('.yard-run'), yard=$('.yard'), world=$('.world'), soft=$('.shade-soft'), tight=$('.shade-tight');
const heroCopy=$('.hero-copy'), heroTag=$('.render-tag',slot), copy=$('.yard-copy'), panel=$('#paintPanel'), flyHouse=$('.fly-house'), flyFront=$('.fly-front');

/* ---------------------------------------------------------------- flight */
// where the house stands in the yard's picture, as shares of the picture (tools: the cut-out is 1160 x 880 of 2000 x 1116)
const AT={x:.226, y:.15771, w:.58}, FRONT={x:.222, y:.15233, w:.611};
let G=null, on=false, raf=0, last=0, cur=null, h=1, drop=null, extra=0, beat='';

function measure(){
  scene.classList.add('measuring');
  const s=scene.getBoundingClientRect(), a=slotHouse.getBoundingClientRect(), c=heroCopy.getBoundingClientRect(), y=yard.getBoundingClientRect(), w=world.getBoundingClientRect(), r=run.getBoundingClientRect();
  scene.classList.remove('measuring');
  const pin=parseFloat(getComputedStyle(yard).top)||0, X=w.left-y.left, Y=pin+w.top-y.top;
  G={wide:wideQ.matches, top:s.top+scrollY, vh:Math.max(320,innerHeight),
    R:{x:a.left-s.left, y:a.top-s.top, w:a.width},
    L:{x:X+AT.x*w.width, y:Y+AT.y*w.height, w:AT.w*w.width},
    F:{x:X+FRONT.x*w.width, y:Y+FRONT.y*w.height, w:FRONT.w*w.width},
    P:r.top-s.top-pin};                       // the scroll at which the yard comes to rest
  G.U=G.P+r.height-y.height;                  // and the one at which it leaves
  G.lift=G.wide ? cl(G.vh*.055,26,64) : cl(G.vh*.03,14,26);
  G.read=Math.max(G.P*.03,c.bottom-s.top-G.vh+12);   // the scroll by which all of the hero's words have been on the screen
  flyHouse.style.width=G.L.w+'px';
  // the plants and steps end where the lawn does: what the picture's lower edge cuts off is cut off here too
  const cut=G.F.y+G.F.w*flyFront.getAttribute('height')/flyFront.getAttribute('width')-pin-y.height;
  flyFront.style.cssText='left:'+G.F.x+'px;top:'+G.F.y+'px;width:'+G.F.w+'px;clip-path:inset(0 0 '+(cut>0 ? cut+1 : 0).toFixed(1)+'px)';
}
// where the scroll wants the house (hovering: the drop is added in draw)
function aim(s){
  const {R,L,P}=G;
  if(G.wide){ const e=smooth(seg(s,0,P*.96)); return {x:mix(R.x,L.x,e), y:mix(R.y,L.y,e), w:mix(R.w,L.w,e), up:smooth(seg(s,P*.02,P*.4))}; }
  // on a phone the house rides up with the page to its place under the bar, and waits there for the yard
  const way=Math.max(1,R.y-L.y), e=smooth(seg(s,0,way*1.25)), y=s<way*.5 ? R.y-s : s<way*1.5 ? L.y+(way*1.5-s)*(way*1.5-s)/(2*way) : L.y;
  return {x:mix(R.x,L.x,e), y:R.y<L.y ? mix(R.y,L.y,e) : y, w:mix(R.w,L.w,e), up:smooth(seg(s,way*.6,way*1.7))};
}
const wantsDown=s=>s>=G.P+(G.wide ? .035*G.vh : 2);
function setBeat(b){ if(b!==beat){ beat=b; scene.dataset.beat=b; } }
function draw(s){
  const {R,L}=G, k=cur.w/L.w, hgt=cur.up*h, up=G.lift*hgt, y=cur.y-up+extra, sc=k*(1+.014*hgt);
  flyHouse.style.transform='translate3d('+(cur.x-L.w*(sc-k)/2).toFixed(2)+'px,'+y.toFixed(2)+'px,0) scale('+sc.toFixed(4)+')';
  // the shadow stays on the ground under the house: first the sky's, then the lawn's, which slides in beneath it
  const under=Math.max(0,G.P-s), dx=cur.x-L.x, far=up*1.15+hgt*8;
  soft.style.transform='translate3d('+(dx-far*.35).toFixed(1)+'px,'+(cur.y-L.y-under+far).toFixed(1)+'px,0)';
  soft.style.opacity=(.62-.2*hgt).toFixed(3);
  tight.style.opacity=(.75*(1-h)*(1-h)*cur.up).toFixed(3);
  // on a wide window the house passes over where the hero's small print was: the words bow out first
  // (on a phone only the picture's credit does, as the house rides up over it)
  const show=G.wide ? 1-smooth(seg(s,G.read,G.read+G.P*.3)) : 1; fadeCopy(show,G.wide ? show : 1-smooth(seg(s,4,64)));
  skyShade.style.transform='translate3d('+(cur.x-R.x-far*.35).toFixed(1)+'px,'+(cur.y-R.y+s+far).toFixed(1)+'px,0)';
  // (on a phone the yard is a band, not the whole window: the sky's shadow is gone before it could fall on the words)
  skyShade.style.setProperty('--o',G.wide ? 1 : (1-smooth(seg(s,0,Math.max(1,R.y-L.y)*1.1))).toFixed(3));
  // and the veil of sky behind the house, which the hero's words fade into, reaches down to its feet as it grows
  if(!G.wide) slot.style.setProperty('--vy',Math.max(0,cur.y-up-Math.max(R.y-s,L.y)+(cur.w-R.w)*.7586).toFixed(1)+'px');
}
function fadeCopy(o,tag){ heroCopy.style.opacity=o<1 ? o.toFixed(3) : ''; heroCopy.style.pointerEvents=o<.2 ? 'none' : ''; heroTag.style.opacity=tag<1 ? tag.toFixed(3) : ''; }
// the drop: a fall that gathers speed, a short rebound, rest. Lifting off is slower and has no bounce.
function dropStep(now,s){
  const down=wantsDown(s);
  if(!drop || drop.down!==down){ if(drop===null ? (down ? h>0 : h<1) : true) drop={down,t:now,from:h}; if(!down) grounded(false); }
  const d=now-drop.t;
  if(drop.down){
    const T=380*Math.sqrt(Math.max(.05,drop.from));
    if(d<T) h=drop.from*(1-(d/T)*(d/T));
    else { grounded(true); h=d<T+180 ? .05*Math.sin(Math.PI*(d-T)/180) : 0; return d<T+180; }
    return true;
  }
  const e=cl(d/520,0,1); h=drop.from+(1-drop.from)*(1-Math.pow(1-e,3));
  return e<1;
}
function grounded(b){ if(scene.classList.contains('landed')!==b) scene.classList.toggle('landed',b); }
function frame(now){
  raf=0; if(!on || !G) return;
  const s=scrollY-G.top, dt=Math.min(50,last ? now-last : 16); last=now;
  const t=aim(cl(s,0,G.P+1)), k=1-Math.exp(-dt/80); let moving=false;
  for(const p of ['x','y','w','up']){ const d=t[p]-cur[p]; if(Math.abs(d)>(p==='up'?.002:.05)){ cur[p]+=d*k; moving=true; } else cur[p]=t[p]; }
  if(extra){ extra*=1-k; if(Math.abs(extra)<.1) extra=0; else moving=true; }
  if(dropStep(now,s)) moving=true;
  draw(cl(s,0,G.P));
  const q=(s-G.P)/G.vh;
  setBeat(!scene.classList.contains('landed') ? '0' : q<.82 ? '1' : '2');
  if(moving) raf=requestAnimationFrame(frame); else last=0;
}
function wake(){ if(on && !raf && !document.hidden) raf=requestAnimationFrame(frame); }
// no travel: the scene as it stands at this scroll (first paint, a jump, a new window size)
function settle(){
  if(!on || !G) return;
  const s=scrollY-G.top, down=wantsDown(s);
  cur=aim(cl(s,0,G.P+1)); h=down?0:1; drop={down,t:-1e6,from:h}; extra=0; grounded(down);
  setBeat(!down ? '0' : (s-G.P)/G.vh<.82 ? '1' : '2'); draw(cl(s,0,G.P)); wake();
}
// the house passes from the hero's box to the layer that can move, exactly where it is
function takeOver(){
  if(on || !live) return;
  measure();
  const m=getComputedStyle(slotImg).transform, dy=m && m!=='none' && window.DOMMatrix ? new DOMMatrix(m).m42 : 0;
  on=true; scene.classList.add('on'); settle(); extra=scrollY-G.top<G.vh ? dy : 0; draw(cl(scrollY-G.top,0,G.P)); wake();
}
function release(){
  on=false; cancelAnimationFrame(raf); raf=0; last=0; scene.classList.remove('on','landed'); setBeat('');
  [soft,tight,skyShade,heroCopy,heroTag,slot].forEach(el=>el.removeAttribute('style'));
}
function setLive(b){
  b=b && canLive && !calm.matches && !shortQ.matches;
  if(b===live && on===b) return;
  live=b; root.classList.toggle('live',b); if(b) boot(); else release();
  houses.forEach(o=>refresh(o));
}
function boot(){
  if(!live || on) return;
  if(!flyHouse.firstElementChild){
    // (made afresh, sizes first: a clone would ask for its picture before it knows its size, and fetch a bigger one)
    const im=new Image(1160,880); im.sizes=slotImg.sizes; im.srcset=slotImg.srcset; im.src=slotImg.src; im.alt=''; flyHouse.appendChild(im);
    flyFront.sizes=flyFront.dataset.sizes; flyFront.srcset=flyFront.dataset.srcset; flyFront.src=flyFront.dataset.src;
  }
  const im=$('img',flyHouse), go=()=>{
    // once the entrance is over, or at the first sign of scrolling
    const an=slotImg.getAnimations ? slotImg.getAnimations()[0] : null;
    if(scrollY>2 || !an || an.playState==='finished') return takeOver();
    const first=()=>{ removeEventListener('scroll',first); takeOver(); };
    addEventListener('scroll',first,{passive:true}); an.finished.then(first,first);
  };
  if(im.decode) im.decode().then(go,go); else go();
}
addEventListener('scroll',wake,{passive:true});
document.addEventListener('visibilitychange',wake);
let rsW=innerWidth, rsH=innerHeight, rsT=0;
function resized(){ if(!on) return; measure(); settle(); }
addEventListener('resize',()=>{
  // a phone's address bar sliding away changes only the height, and nothing here is sized by it
  if(innerWidth===rsW && !wideQ.matches && Math.abs(innerHeight-rsH)<140){ return; }
  rsW=innerWidth; rsH=innerHeight; clearTimeout(rsT); resized(); rsT=setTimeout(resized,220);
});
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ if(on){ measure(); settle(); } });
if('ResizeObserver' in window){ let hh=0; new ResizeObserver(()=>{ const n=run.offsetTop; if(n!==hh){ hh=n; resized(); } }).observe($('.hero')); }
[calm,shortQ].forEach(q=>listen(q,()=>setLive(true)));
listen(wideQ,resized);
let printing=false;
addEventListener('beforeprint',()=>{ printing=live; if(live) setLive(false); });
addEventListener('afterprint',()=>{ if(printing) setLive(true); });

/* a keyboard visitor reaching the words or the swatches while the scene shows something else: go to them, with no travel */
scene.addEventListener('focusin',e=>{
  if(!on || !G.wide || !e.target.matches(':focus-visible')) return;
  const go=y=>{ scrollTo({top:G.top+y,behavior:'instant'}); settle(); };
  if(heroCopy.contains(e.target)){ if(scrollY-G.top>G.read) go(0); return; }
  const b=copy.contains(e.target) ? '1' : panel.contains(e.target) ? '2' : '';
  if(!b || beat===b) return;
  go(G.P+(b==='1' ? .4 : 1.1)*G.vh);
});

/* ---------------------------------------------------------------- coat */
const PARTS=['walls','door','roof','awning'], BASE='mustard-white-mustard-green', TOOL_DEFAULT='blue-terracotta-white-mustard';
const NAMES={ // paint in the page's language; the roof's and the awning's are the makers' own names (tools/design/src/data.js)
  en:{blue:'Light blue',green:'Light green',terracotta:'Terracotta',white:'White',mustard:'Mustard',red:'Red'},
  es:{blue:'Azul claro',green:'Verde claro',terracotta:'Terracota',white:'Blanco',mustard:'Mostaza',red:'Rojo'},
  roof:{blue:'Slate Blue',green:'Patina Green',terracotta:'Terra Cotta',white:'Bone White',mustard:'Sierra Tan',red:'Deep Red'},
  awning:{blue:'Aqua',green:'Sage',terracotta:'Brick',white:'White',mustard:'Yellow',red:'Red'} };
const KEY='sidesuites-design';                      // the 3D design tool's own key: one design, both places
const okCode=c=>{ const p=String(c||'').split('-'); return p.length===4 && p.every(i=>NAMES.en[i]) ? p.join('-') : ''; };
let coat=BASE, own=false, seenTool='';
const houses=$$('.house').map(box=>({box, code:BASE, coats:[]}));
const near=box=>{ const r=box.getBoundingClientRect(); return r.width>0 && r.bottom>-600 && r.top<innerHeight+600; };
const seen=box=>{ const r=box.getBoundingClientRect(); return r.width>0 && r.bottom>0 && r.top<innerHeight; };

// the engine: a worker, or this page's own thread where a worker cannot draw (then only once a colour is picked)
let size=[1160,880], engine=null, ready=false, asked=0, plain=null; const painted=new Map(), waiting=[];
function start(){
  if(engine) return;
  const dpr=Math.min(3,devicePixelRatio||1), w=Math.max(slotHouse.offsetWidth,flyHouse.offsetWidth)*dpr;
  if(w>1500 && innerWidth>=900 && (navigator.deviceMemory||8)>=4) size=[1740,1320];
  const init={house:'/img/home/yard/house-'+size[0]+'.webp', mask:'/img/home/yard/coat-mask.webp', w:size[0], h:size[1]};
  const fallback=()=>{ engine={paint:mainThread}; ready=true; waiting.splice(0).forEach(f=>f()); };
  if(!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap){ fallback(); return; }
  try{
    const w=new Worker('/js/coat.js'), jobs={};
    engine={paint:(code,cb)=>{ const id=++asked; jobs[id]=cb; w.postMessage({paint:code,id}); }};
    w.onmessage=e=>{ const m=e.data;
      if(m.ready){ ready=true; waiting.splice(0).forEach(f=>f()); }
      else if(m.failed){ w.terminate(); fallback(); }
      else if(jobs[m.id]){ const f=jobs[m.id]; delete jobs[m.id]; f(m.bmp); } };
    w.onerror=()=>{ if(!ready){ w.terminate(); fallback(); } };
    w.postMessage({init});
  }catch(e){ fallback(); }
}
function mainThread(code,cb){
  const load=src=>new Promise((ok,no)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=no; i.src=src; });
  plain=plain || new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='/js/coat.js'; s.onload=ok; s.onerror=no; document.head.appendChild(s); })
    .then(()=>Promise.all([load('/img/home/yard/house-1160.webp'),load('/img/home/yard/coat-mask.webp')]))
    .then(r=>window.SSCoat.prepare(r[0],r[1],1160,880));
  plain.then(b=>{ const c=document.createElement('canvas'); c.width=b.W; c.height=b.H; const x=c.getContext('2d'), o=x.createImageData(b.W,b.H);
    window.SSCoat.paint(b,window.SSCoat.parse(code),o); x.putImageData(o,0,0); cb(c); }).catch(()=>{});
}
function picture(code,cb){                          // the house in these colours: from the last few, or painted now
  if(painted.has(code)){ const p=painted.get(code); painted.delete(code); painted.set(code,p); cb(p); return; }
  const go=()=>engine.paint(code,p=>{
    painted.set(code,p);
    if(painted.size>4){ const k=[...painted.keys()].find(c=>c!==coat && !houses.some(o=>o.code===c)); if(k!==undefined){ const old=painted.get(k); painted.delete(k); if(old.close) old.close(); } }
    cb(p); });
  start(); if(ready) go(); else waiting.push(go);
}
/* A coat is a sheet laid over the house: drawn once, then uncovered from the far end to the door by a soft-edged mask
   (.coat-on in the page's styles), so that repainting costs the page one drawing. A colour picked while another is still
   going on lies over it; once a coat is all the way on, the ones under it come off and are used again. */
const spare=[];
function sheet(){
  if(spare.length) return spare.pop();
  const c=document.createElement('canvas'); c.width=size[0]; c.height=size[1]; c.setAttribute('aria-hidden','true');
  const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.globalCompositeOperation='copy'; return {c,x};
}
function lay(o,pic,roll){
  const s=sheet(), n=s.n=(s.n||0)+1; s.up=false;
  s.x.drawImage(pic,0,0,size[0],size[1]); s.c.className=roll ? 'coat-on' : ''; o.box.appendChild(s.c); o.coats.push(s);
  const done=()=>{
    const i=o.coats.indexOf(s); if(s.up || s.n!==n || i<0) return;    // up already, or covered by a later coat (and perhaps in use again)
    s.up=true; s.c.className=''; o.box.classList.add('painted');
    o.coats.splice(0,i).forEach(u=>{ o.box.removeChild(u.c); if(spare.length<2) spare.push(u); });
  };
  if(!roll){ done(); return; }
  s.c.addEventListener('animationend',done,{once:true}); setTimeout(done,900);
}
function refresh(o,roll){                           // bring one house up to the present coat, if it can be seen
  if(o.code===coat || !near(o.box) || (o.box===slotHouse && on)) return;
  const code=coat; o.code=code;
  if(code===BASE && !o.coats.length) return;
  picture(code,pic=>{ if(o.code===code && coat===code) lay(o,pic,roll===true && !calm.matches && seen(o.box)); });
}
if('IntersectionObserver' in window){ const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting) refresh(houses.find(o=>o.box===e.target)); }),{rootMargin:'500px 0px'}); houses.forEach(o=>io.observe(o.box)); }
function setCoat(code){ if(!okCode(code)) return; coat=code; houses.forEach(o=>refresh(o,true)); label(); }

/* the panel */
const link3d=$('#see3d');
function label(){
  const c=coat.split('-'), l=lang();
  PARTS.forEach((p,i)=>{
    const r=$('input[name="'+p+'"][value="'+c[i]+'"]',panel); if(r && !r.checked) r.checked=true;
    const n=$('#pn-'+p); if(n) n.textContent=(NAMES[p]||NAMES[l])[c[i]];
  });
  if(link3d) link3d.href='/design/?lang='+l+'#'+coat;
}
function keep(){ seenTool=coat; try{ localStorage.setItem(KEY,coat); sessionStorage.setItem(KEY,coat); }catch(e){} }
panel.addEventListener('change',e=>{
  const i=PARTS.indexOf(e.target.name); if(i<0) return;
  const c=coat.split('-'); c[i]=e.target.value; own=true; stopWords(); setCoat(c.join('-')); keep();
});
// a design made before: here in this visit, or in the 3D tool (its untouched default says nothing about the visitor)
function recall(){
  let mine='', tool=''; try{ mine=okCode(sessionStorage.getItem(KEY)); tool=okCode(localStorage.getItem(KEY)); }catch(e){}
  if(tool && tool!==seenTool && (mine || tool!==TOOL_DEFAULT)) return tool;
  return mine;
}
function remembered(){ const c=recall(); if(!c || c===coat){ if(c) own=true; return false; } own=true; stopWords(); setCoat(c); seenTool=c; return true; }
addEventListener('pageshow',e=>{ if(e.persisted) remembered(); });
new MutationObserver(label).observe(root,{attributes:true,attributeFilter:['lang']});

/* ---------------------------------------------------------------- words */
const title=$('#heroTitle'), side=$('.sl-s'), words=$$('.sl-w>span');
const COATS=[BASE,'terracotta-blue-blue-blue','green-mustard-green-white','white-red-red-red'];
let wi=0, wTimer=0, wBusy=false;
words.concat(side).forEach(w=>{ w.innerHTML=[...w.textContent].map(c=>'<i>'+c+'</i>').join(''); });
function dropWord(n){
  const old=words[wi], next=words[n]; if(old===next || !next.animate) return;
  wBusy=true; wi=n; next.classList.add('on'); old.style.zIndex=0; next.style.zIndex=1;
  const L=$$('i',next), st=28, hit=170;
  L.forEach((c,i)=>c.animate([
    {transform:'translateY(-.62em) rotate('+(i%2?1.4:-1.4)+'deg)',opacity:0,easing:'cubic-bezier(.5,0,.9,.5)'},
    {opacity:1,offset:.12,easing:'cubic-bezier(.55,.1,.95,.6)'},
    {transform:'translateY(0) rotate(0)',offset:.27,easing:'ease-out'},
    {transform:'translateY(.012em) scale(1.09,.8)',offset:.36,easing:'ease-out'},
    {transform:'translateY(-.075em) scale(.975,1.03)',offset:.57,easing:'ease-in-out'},
    {transform:'translateY(.006em) scale(1.02,.965)',offset:.77,easing:'ease-in-out'},
    {transform:'none'}],{duration:640,delay:i*st,fill:'backwards'}));
  // the word before is pressed flat under it
  const O=$$('i',old), r=L.length/O.length;
  const gone=O.map((c,i)=>c.animate([{transform:'none',opacity:1},{transform:'translateY(.02em) scale(1.12,.1)',opacity:1,offset:.75},{transform:'translateY(.02em) scale(1.16,.04)',opacity:0}],
    {duration:120,delay:hit-75+i*r*st,fill:'both',easing:'ease-in'}));
  gone[gone.length-1].finished.then(()=>{ old.classList.remove('on'); gone.forEach(a=>a.cancel()); },()=>{});
  // what it lands on gives a little: "Side" above it, and the house beside it
  $$('i',side).forEach((c,i)=>c.animate([{transform:'none'},{transform:'translateY(.03em) scale(1.012,.97)',offset:.3},{transform:'translateY(-.012em)',offset:.62},{transform:'none'}],{duration:420,delay:hit+i*18,easing:'ease-out'}));
  if(live) (on ? flyHouse : slotHouse).animate([{translate:'0 0'},{translate:'0 4px',offset:.28},{translate:'0 -1.5px',offset:.62},{translate:'0 0'}],{duration:480,delay:hit+30,easing:'ease-out'});
  if(!own) setTimeout(()=>{ if(!own) setCoat(COATS[n]); },hit);
  setTimeout(()=>{ wBusy=false; },640+L.length*st);
}
function stopWords(){ clearTimeout(wTimer); wTimer=0; playing=false; }
let playing=false;
function play(){                                    // one pass, over within five seconds of its first drop
  if(calm.matches || own || document.hidden || scrollY>60) return;
  playing=true;
  const next=()=>{ if(!playing || scrollY>60 || document.hidden){ playing=false; return; } const n=(wi+1)%words.length; dropWord(n); if(n!==0) wTimer=setTimeout(next,1240); else playing=false; };
  next();
}
const poke=()=>{ if(calm.matches || wBusy) return; stopWords(); dropWord((wi+1)%words.length); };
title.addEventListener('click',poke);
title.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse' && !playing && scrollY<60) poke(); });
// once the hero has left the screen, it is "Side home" again
if('IntersectionObserver' in window) new IntersectionObserver(es=>{ if(!es[es.length-1].isIntersecting && wi && !wBusy){ stopWords(); words.forEach((w,i)=>w.classList.toggle('on',i===0)); wi=0; } }).observe(title);

/* ---------------------------------------------------------------- links within the page */
document.addEventListener('click',e=>{
  if(e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a=e.target.closest && e.target.closest('a[href*="#"]'); if(!a || a.target || a.hasAttribute('data-loan')) return;
  const u=new URL(a.href); if(u.origin!==location.origin || u.pathname!==location.pathname || u.hash.length<2) return;
  const to=document.getElementById(u.hash.slice(1)); if(!to || calm.matches) return;
  const same=u.search===location.search; if(!same && u.search) return;
  if(Math.abs(to.getBoundingClientRect().top)<innerHeight*1.6 && !scene.contains(to)) return;   // near: the browser's own glide
  e.preventDefault();
  const jump=()=>{ root.classList.add('jump'); if(location.hash===u.hash) to.scrollIntoView(); else location.hash=u.hash; settle(); requestAnimationFrame(()=>root.classList.remove('jump')); };
  if(document.startViewTransition){ document.startViewTransition(jump); return; }
  const main=$('#main'); main.classList.add('is-cut'); setTimeout(()=>{ jump(); requestAnimationFrame(()=>main.classList.remove('is-cut')); },150);
});

/* ---------------------------------------------------------------- once: the fifteen-week ruler, the closing sun */
$$('[data-once]').forEach(el=>{
  if(calm.matches || !('IntersectionObserver' in window) || el.getBoundingClientRect().top<innerHeight*.8) return;
  el.classList.add('wait');
  const io=new IntersectionObserver(es=>{ if(!es.some(x=>x.isIntersecting)) return; io.disconnect(); el.classList.add('run'); requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.remove('wait'))); setTimeout(()=>el.classList.remove('run'),3200); },{threshold:+el.dataset.once||.3});
  io.observe(el);
});

/* ---------------------------------------------------------------- go */
label();
if(live) setLive(true); boot();
const idle=window.requestIdleCallback ? f=>requestIdleCallback(f,{timeout:1200}) : f=>setTimeout(f,200);
const begin=()=>idle(()=>{
  if(!remembered() && !own && !calm.matches){
    if(window.OffscreenCanvas && window.Worker){ start(); const go=()=>{ wTimer=setTimeout(play,500); }; if(ready) go(); else waiting.push(go); }
    else wTimer=setTimeout(play,900);
  }
});
if(document.readyState==='complete') begin(); else addEventListener('load',begin,{once:true});
})();
