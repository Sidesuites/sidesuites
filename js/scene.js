/* Sidesuites home: the opening scene, "set down" (markup and styles in /index.html).

   One house, one move. It stands on the flat sky beside the slogan; as the page scrolls it lifts, the backyard slides in
   under it, and it sets down on the lawn behind the home that is already there. Then it takes the visitor's colours.

   FLIGHT   On a wide window scrolling carries the house from its place in the hero to a hover over the lawn; on an upright
            one it scrolls with the page, only rising a little. Setting down is not tied to the scroll: once its place on the
            lawn is in the window, the house goes there in its own time and drops the last bit, as a heavy thing does, and its
            shadow closes under it. From then on it belongs to the lawn and goes where the
            lawn goes, so that a visitor who stops early finds it standing, and one who goes back a little does not see it hop;
            it lifts off only when its place leaves the window again. Only transform and opacity change, and the loop runs only
            while something moves. html.live (set in the head) turns all this on; without it the page is still: the house in
            the sky, then the yard with the house already standing in it.
   WORDS    "Side home" drops through neighbor, income and hustle once, each word landing on the one before and bringing
            its colours, then rests. All of it ends within five seconds. A tap or the pointer on the letters drops the next
            word; wherever it is left or cut short, it comes back to "Side home" in its own colours.
   COAT     The four rows of swatches repaint the one picture of the house (/js/coat.js, in a worker), wherever it
            stands on the page. The design is kept for the 3D design tool, and read back from it.
   LINKS    A link to a part of this page far from here cuts to it softly instead of flying through everything between. */
(function(){
'use strict';
const root=document.documentElement, scene=document.getElementById('scene');
window.ssScene=true;   // the page waits five seconds for this, then goes on without the moving scene
if(!scene){ root.classList.remove('live'); return; }
const $=(s,el)=>(el||document).querySelector(s), $$=(s,el)=>Array.from((el||document).querySelectorAll(s));
const listen=(q,fn)=>{ if(q.addEventListener) q.addEventListener('change',fn); else if(q.addListener) q.addListener(fn); };
const calm=matchMedia('(prefers-reduced-motion: reduce)'), wideQ=matchMedia('(min-aspect-ratio: 5/4) and (min-width: 600px)'),
  shortQ=matchMedia('(min-aspect-ratio: 5/4) and (max-height: 539.98px), (min-aspect-ratio: 5/4) and (max-width: 799.98px)');
const canLive=!!(window.CSS && CSS.supports && CSS.supports('height','1lvh') && CSS.supports('overflow-x','clip'));
const cl=(v,a,b)=>v<a?a:v>b?b:v, seg=(t,a,b)=>cl((t-a)/(b-a),0,1), smooth=x=>x*x*(3-2*x), mix=(a,b,t)=>a+(b-a)*t;
const lang=()=>root.lang==='es'?'es':'en';
let live=root.classList.contains('live');

const slot=$('#heroHouse'), slotHouse=$('.house',slot), slotImg=$('img',slotHouse), skyShade=$('.sky-shade',slot);
const run=$('.yard-run'), yard=$('.yard'), world=$('.world'), soft=$('.shade-soft'), tight=$('.shade-tight');
const heroCopy=$('.hero-copy'), heroTag=$('.render-tag',slot), copy=$('.yard-copy'), panel=$('#paintPanel'), flyHouse=$('.fly-house'), flyFront=$('.fly-front'), flyTag=$('.fly .render-tag'), navBar=document.getElementById('nav');

/* ---------------------------------------------------------------- flight */
// where the house stands in the yard's picture, as shares of the picture (tools: the cut-out is 1160 x 880 of 2000 x 1116)
const AT={x:.226, y:.15771, w:.58}, FRONT={x:.222, y:.15233, w:.611};
// cur: the point of the ground the house is over, in the window; h: how high above it (1 hovers, 0 stands);
// g: how much of the way from the scroll's own path to its place on the lawn it has gone
let G=null, on=false, raf=0, last=0, cur=null, h=1, g=0, drop=null, extra=0, beat='', landed=false, home=false, offAt=-1e6, frontAt=0;
// as high as the window gets: a phone's browser slides its bars away with the first swipe
const probe=document.createElement('i'); probe.className='probe'; scene.appendChild(probe);

function measure(){
  const s=scene.getBoundingClientRect(), a=slotHouse.getBoundingClientRect(), c=heroCopy.getBoundingClientRect(), y=yard.getBoundingClientRect(), w=world.getBoundingClientRect(), r=run.getBoundingClientRect();
  const pin=parseFloat(getComputedStyle(yard).top)||0, X=w.left-y.left, Y=pin+w.top-y.top;
  const wide=wideQ.matches;
  G={wide, top:s.top+scrollY, vh:Math.max(320,wide ? innerHeight : probe.offsetHeight||innerHeight), bar:navBar ? navBar.offsetHeight : 68,
    R:{x:a.left-s.left, y:a.top-s.top, w:a.width},
    L:{x:X+AT.x*w.width, y:Y+AT.y*w.height, w:AT.w*w.width},
    F:{x:X+FRONT.x*w.width, y:Y+FRONT.y*w.height, w:FRONT.w*w.width},
    P:r.top-s.top-pin};                       // the scroll at which the yard comes to rest
  G.U=G.P+r.height-y.height;                  // and the one at which it leaves
  G.lift=G.wide ? cl(G.vh*.055,26,64) : cl(G.vh*.03,14,26);
  // how far short of its rest the yard may be when the house sets down on it: its place is in view but for the nearest corner. On a
  // phone it leaves while it is itself still in view up there (nearly half of it), if half of its place can be seen by then; on the
  // smallest, where that would leave a stretch of the page with no house in the window, a third of its place will do.
  // It stays until its place has left the window again, by a good margin, and there is some of its place in the hero to go back to.
  // And, on a phone, how far short when the words under the picture come in
  const tall=G.L.w*.7586, feet=G.L.y+tall, below=G.vh-feet, out=G.R.y+G.R.w*.7586-G.bar-40;
  G.near=G.wide ? cl(below+tall*.14,G.vh*.03,G.vh*.3) : cl(Math.max(cl(G.P-(G.R.y+G.R.w*.417-G.bar),below+tall*.2,below+tall*.5),Math.min(G.P-out,below+tall*.67)),0,G.P-72);
  G.stay=G.P-G.near-G.vh*.07; if(!G.wide) G.stay=Math.max(8,Math.min(G.stay,out));
  G.words=Math.max(G.vh*.2,G.vh-pin-y.height-36);
  // the hero's words, line by line: they stay for one notch of a wheel at least, and until all of them have been on the screen; after
  // that they go as the house reaches them (from far to end, in room between the two), and by gone nothing brings them back
  G.lines=[]; G.read=Math.max(112,c.bottom-s.top-G.vh+12);
  if(G.wide){
    $$('.hero-tag,.price-line,.price-cav,.hero-q,.hero-note,.btn',heroCopy).forEach(e=>{
      const t=document.createRange(); t.selectNodeContents(e);
      for(const q of e.matches('.btn') ? [e.getBoundingClientRect()] : t.getClientRects()) if(q.width>2) G.lines.push([q.right-s.left,q.top-s.top]);
    });
    const at=q=>{ const a=aim(q), m=above(a,a.up); return room(m.x,m.y,m.w,q); };
    G.far=Math.min(30,at(G.read)); G.end=G.far-(G.far>0 ? 60 : 40); for(G.gone=G.read; G.gone<G.P && at(G.gone)>G.end;) G.gone+=4;
  }
  scene.style.setProperty('--rest',G.P.toFixed(2)+'px');
  flyHouse.style.width=G.L.w+'px';
  // the plants and steps end where the lawn does: what the picture's lower edge cuts off is cut off here too
  const cut=G.F.y+G.F.w*flyFront.getAttribute('height')/flyFront.getAttribute('width')-pin-y.height;
  flyFront.style.cssText='left:'+G.F.x+'px;top:'+G.F.y+'px;width:'+G.F.w+'px;clip-path:inset(0 0 '+(cut>0 ? cut+1 : 0).toFixed(1)+'px)';
}
// the left outline of the house's picture, [across, down] in shares of its width: the roof's peak, its corner, the eave, the wall, the near corner
const LEFT=[[.276,.008],[.009,.039],[.015,.082],[.032,.094],[.063,.292],[.662,.751]];
const leftAt=q=>{ let i=1; while(i<LEFT.length-1 && q>LEFT[i][1]) i++; const [a,p]=LEFT[i-1], [b,r]=LEFT[i]; return mix(a,b,cl((q-p)/(r-p),0,1)); };
// the room between the hero's words and the house, drawn at x, y with the width w; below nought, so much of a line lies under it, or
// will: a line above its roof counts too, as on the way back the house comes up from below and passes over it
function room(x,y,w,s){
  let least=1e4;
  for(const [r,t] of G.lines){ const p=(t-s-y)/w; if(p<=.751) least=Math.min(least,x+w*leftAt(Math.max(.039,p))-r); }
  return least;
}
// how its picture is drawn, hovering over a point of the ground: never up behind the bar. On a phone, where it comes out from under
// the bar at full speed, the height comes in over several times its own length: all at once, it would hold the roof there for a moment
function above({x,y,w},hgt){
  const k=w/G.L.w, sc=k*(1+.014*hgt), low=G.bar+4, up=G.wide ? Math.min(G.lift*hgt,Math.max(0,y-low)) : G.lift*hgt*smooth(seg(y,low,low+G.lift*5));
  return {x:x-G.L.w*(sc-k)/2, y:y-up, w:G.L.w*sc, sc, up};
}
// where the scroll wants the house (hovering: the drop is added in draw)
function aim(s){
  const {R,L,P}=G;
  if(G.wide){ const e=smooth(seg(s,0,P*.96)); return {x:mix(R.x,L.x,e), y:mix(R.y,L.y,e), w:mix(R.w,L.w,e), up:smooth(seg(s,P*.02,P*.4))}; }
  // on a phone it stays with the page: it has only risen a little by the time it leaves for the lawn
  const off=P-G.near; return {x:R.x, y:R.y-s, w:R.w, up:smooth(seg(s,off*.3,off))};
}
// down it goes once its place is in view, and there it stays until its place has left it again (measure says when)
const wantsDown=s=>s>=(drop && drop.down ? G.stay : G.P-G.near);
// which words are on: none, the yard's, or the panel's. On a phone the words stand under the picture and come in with it
const beatAt=(s,down)=>!G.wide ? (s>=G.P-G.words-(beat==='1' ? .06*G.vh : 0) ? '1' : '0') : !down ? '0' : noPaint || (s-G.P)/G.vh<(beat==='2' ? .74 : .82) ? '1' : '2';
function setBeat(b){ if(b!==beat){ beat=b; scene.dataset.beat=b; } }
const ground=under=>({x:mix(cur.x,G.L.x,g), y:mix(cur.y,G.L.y+under,g), w:mix(cur.w,G.L.w,g)});
function draw(s){
  const there=!G.wide && !g && !(drop && drop.down); if(there!==home){ home=there; scene.classList.toggle('home',there); }
  const {R,L}=G, under=Math.max(0,G.P-s), spot=ground(under), {x,y}=spot, hgt=cur.up*h, pic=above(spot,hgt), up=pic.up;
  // (standing, its layer is the lawn's and not the window's, and on a phone, in its place in the sky, the hero's: .landed and .home
  // in the page's styles. So the browser itself scrolls it, with the page)
  flyHouse.style.transform='translate3d('+pic.x.toFixed(2)+'px,'+(pic.y+extra-(landed ? under : home ? -s : 0)).toFixed(2)+'px,0) scale('+pic.sc.toFixed(4)+')';
  // the shadow stays on the ground under the house: first the sky's, then the lawn's, which slides in beneath it
  const far=up*1.15+hgt*8;
  soft.style.transform='translate3d('+(x-L.x-far*.35).toFixed(1)+'px,'+(y-L.y-under+far).toFixed(1)+'px,0)';
  soft.style.opacity=(.62-.2*hgt).toFixed(3);
  tight.style.opacity=(.75*(1-h)*(1-h)*cur.up).toFixed(3);
  // lifting off, the steps, the plants and the credit fade on the lawn, where they belong, and not at its place in the window
  const at=landed ? 0 : performance.now()-offAt<400 ? under : frontAt;
  if(at!==frontAt){ frontAt=at; flyFront.style.translate=flyTag.style.translate=at ? '0 '+at.toFixed(1)+'px' : ''; }
  // on a wide window the house passes over where the hero's words were: they bow out as it reaches them, and on the way back they
  // wait until it has left them, so it is the room between the two that counts, not the scroll. (The picture's credit goes at once:
  // the house is over it first.) On a phone nothing lies over the words but a house in passing: only the credit goes, with the house
  if(G.wide) fadeCopy(Math.min(smooth(seg(room(pic.x,pic.y,pic.w,s),G.end,G.far)),1-seg(s,G.gone,G.gone+40)),1-smooth(seg(s,4,64)));
  else fadeCopy(1,1-smooth(seg(g,0,.12)));
  skyShade.style.transform='translate3d('+(x-R.x-far*.35).toFixed(1)+'px,'+(y-R.y+s+far).toFixed(1)+'px,0)';
  // (on a phone the sky's shadow is gone before it could fall on the words)
  skyShade.style.setProperty('--o',G.wide ? 1 : (1-smooth(seg(g,0,.12))).toFixed(3));
}
function fadeCopy(o,tag){ heroCopy.style.opacity=o<1 ? o.toFixed(3) : ''; heroCopy.style.pointerEvents=o<.06 ? 'none' : ''; heroTag.style.opacity=tag<1 ? tag.toFixed(3) : ''; }
// the drop: over to its place on the lawn, a fall that gathers speed, a short rebound, rest. Lifting off is slower and has no bounce:
// it leaves at the lawn's own pace, and comes over to where the scroll has it by then
function dropStep(now,s){
  const down=wantsDown(s), under=cl(G.P-s,0,G.P);
  if(!drop || drop.down!==down){
    const way=down ? Math.min(G.wide ? 680 : 780,220+under*2.4) : Math.min(760,460+under*.6);   // the further it has to go, the longer it takes
    drop={down,t:now,from:h,g,way,wait:down && under>8 ? way*.42 : 0}; if(!down) grounded(false);
  }
  const d=now-drop.t;
  if(drop.down){
    g=mix(drop.g,1,smooth(cl(d/drop.way,0,1)));
    if(!drop.fall && (d>=drop.wait || under<=8)) drop.fall=now;               // (a yard that is there already need not be waited for)
    const T=380*Math.sqrt(Math.max(.05,drop.from)), f=drop.fall ? now-drop.fall : 0;
    if(f<T || g<1 && under>1){ h=drop.from*(1-Math.pow(cl(f/T,0,1),2)); return true; }
    g=1;
    const b=grounded(true) ? (drop.hit=now) && 0 : now-(drop.hit||0);
    h=b<180 ? .05*Math.sin(Math.PI*b/180) : 0; return b<180;
  }
  const e=cl(d/drop.way,0,1); g=drop.g*(1-smooth(e)); h=mix(drop.from,1,smooth(Math.pow(e,.8)));
  return e<1;
}
function grounded(b){ if(landed===b) return false; landed=b; if(!b) offAt=performance.now(); scene.classList.toggle('landed',b); return true; }
function frame(now){
  raf=0; if(!on || !G) return;
  const s=scrollY-G.top, dt=Math.min(50,last ? now-last : 16); last=now;
  const t=aim(cl(s,0,G.P+1)), k=1-Math.exp(-dt/80); let moving=false;
  for(const p of ['x','y','w','up']){ const d=t[p]-cur[p]; if(Math.abs(d)>(p==='up'?.002:.05) && (G.wide || p!=='y')){ cur[p]+=d*k; moving=true; } else cur[p]=t[p]; }
  if(extra){ extra*=1-k; if(Math.abs(extra)<.1) extra=0; else moving=true; }
  if(dropStep(now,s)) moving=true;
  draw(cl(s,0,G.P));
  setBeat(beatAt(s,landed));
  if(moving) raf=requestAnimationFrame(frame); else last=0;
}
function wake(){ if(on && !raf && !document.hidden) raf=requestAnimationFrame(frame); }
window.ssMoving=()=>on && !!raf;                        // (the language switch asks: a cross-fade would show a flying house twice)
// no travel: the scene as it stands at this scroll (first paint, a jump)
function settle(){
  if(!on || !G) return;
  const s=scrollY-G.top, down=s>=G.P-G.near;
  cur=aim(cl(s,0,G.P+1)); h=down?0:1; g=1-h; drop={down,t:-1e6,from:h,g,way:1,wait:0}; extra=0; grounded(down);
  setBeat(beatAt(s,down)); draw(cl(s,0,G.P)); wake();
}
// the house passes from the hero's box to the layer that can move, exactly where it is and in the colours it wears
function takeOver(){
  if(on || !live) return;
  measure();
  const m=getComputedStyle(slotImg).transform, dy=m && m!=='none' && window.DOMMatrix ? new DOMMatrix(m).m42 : 0;
  on=true; scene.classList.add('on'); settle(); refresh(houses.find(o=>o.box===flyHouse)); extra=scrollY-G.top<G.vh ? dy : 0; draw(cl(scrollY-G.top,0,G.P)); wake();
}
function release(){
  on=home=false; cancelAnimationFrame(raf); raf=0; last=0; grounded(false); scene.classList.remove('on','home'); setBeat('');
  frontAt=0; [soft,tight,skyShade,heroCopy,heroTag,flyTag].forEach(el=>el.removeAttribute('style'));
}
function setLive(b){
  b=b && canLive && !calm.matches && !shortQ.matches;
  if(b===live && on===b) return;
  if(b && !live && fill()){ const im=$('img',flyHouse), go=()=>setLive(true); if(im.decode) im.decode().then(go,go); else go(); return; }
  cut(); live=b; root.classList.toggle('live',b); if(b) boot(); else release();
  houses.forEach(o=>refresh(o));
}
// the moving layer's pictures; true if they were not there yet
function fill(){
  if(flyHouse.firstElementChild) return false;
  // (made afresh, sizes first: a clone would ask for its picture before it knows its size, and fetch a bigger one)
  const im=new Image(1160,880); im.sizes=slotImg.sizes; im.srcset=slotImg.srcset; im.src=slotImg.src; im.alt=''; flyHouse.appendChild(im);
  flyFront.sizes=flyFront.dataset.sizes; flyFront.srcset=flyFront.dataset.srcset; flyFront.src=flyFront.dataset.src;
  return true;
}
function boot(){
  if(!live || on) return;
  const fresh=fill(), im=$('img',flyHouse), go=()=>{
    // once the entrance is over (and the coat that may be going on it), or at the first sign of scrolling
    const an=slotImg.getAnimations ? slotImg.getAnimations()[0] : null;
    if(scrollY>2 || !an || an.playState==='finished') return takeOver();
    const first=()=>{ removeEventListener('scroll',first); takeOver(); };
    addEventListener('scroll',first,{passive:true});
    an.finished.then(()=>{ const c=$('.coat-on',slotHouse), a=c && c.getAnimations && c.getAnimations()[0]; return a && a.finished; }).then(first,first);
  };
  if(im.decode && (fresh || !im.complete)) im.decode().then(go,go); else go();
}
addEventListener('scroll',wake,{passive:true});
document.addEventListener('visibilitychange',wake);
let rsW=innerWidth, rsH=innerHeight, rsT=0;
// a new window size: the house stands if it stood, and flies if it flew; what has to change after that does so in its own time
function resized(){
  if(!on) return;
  if(G.wide!==wideQ.matches) cut();
  measure(); const s=scrollY-G.top; cur=aim(cl(s,0,G.P+1)); extra=0; setBeat(beatAt(s,landed)); draw(cl(s,0,G.P)); wake();
}
// another layout starts as it is: nothing fades over from the one before
function cut(){ scene.classList.add('cut'); requestAnimationFrame(()=>requestAnimationFrame(()=>scene.classList.remove('cut'))); }
addEventListener('resize',()=>{
  if(on && G.wide!==wideQ.matches) cut();             // (before anything here asks for the new layout)
  // a phone's address bar sliding away changes only the height, and nothing here is sized by it
  if(innerWidth===rsW && Math.abs(innerHeight-rsH)<140){ if(on && wideQ.matches){ measure(); wake(); } return; }
  if(innerWidth!==rsW && window.ssLow) ssLow();       // a phone turned round: the slogan in one line or two (set in the head)
  rsW=innerWidth; rsH=innerHeight; clearTimeout(rsT); resized(); rsT=setTimeout(resized,220);
});
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ if(on){ measure(); settle(); } });
if('ResizeObserver' in window){ let hh=0; new ResizeObserver(()=>{ const n=run.offsetTop; if(n!==hh){ hh=n; resized(); } }).observe($('.hero')); }
[calm,shortQ].forEach(q=>listen(q,()=>{ setLive(true); if(calm.matches) rest(); }));
listen(wideQ,resized);
let printing=false, printY=0;
addEventListener('beforeprint',()=>{ printing=live; printY=scrollY; if(live) setLive(false); houses.forEach(o=>refresh(o,false,true)); });
addEventListener('afterprint',()=>{ if(!printing) return; setLive(true); scrollTo({top:printY,behavior:'instant'}); settle(); });

/* a page key within the scene goes to where there is something to read (the hero, the words, the panel), not to a point in the
   air between two of them */
addEventListener('keydown',e=>{
  if(!on || !G.wide || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const way=e.key==='PageDown' || e.key===' ' && !e.shiftKey ? 1 : e.key==='PageUp' || e.key===' ' ? -1 : 0;
  if(!way || e.target.closest && e.target.closest('button,input,select,textarea,summary,dialog,[contenteditable]')) return;
  const s=scrollY-G.top, stops=[0,G.P+.14*G.vh,G.P+.95*G.vh], to=way>0 ? stops.find(y=>y>s+8) : stops.reverse().find(y=>y<s-8);
  if(to===undefined || way<0 && s>G.U+8) return;        // (coming up from the sections below: an ordinary page, until the scene fills the window)
  e.preventDefault(); scrollTo({top:G.top+to,behavior:'smooth'});
});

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
const NAMES={ // in the page's language; the English names of the roof and the awning are the makers' own (tools/design/src/data.js)
  en:{paint:{blue:'Light blue',green:'Light green',terracotta:'Terracotta',white:'White',mustard:'Mustard',red:'Red'},
    roof:{blue:'Slate Blue',green:'Patina Green',terracotta:'Terra Cotta',white:'Bone White',mustard:'Sierra Tan',red:'Deep Red'},
    awning:{blue:'Aqua',green:'Sage',terracotta:'Brick',white:'White',mustard:'Yellow',red:'Red'}},
  es:{paint:{blue:'Azul claro',green:'Verde claro',terracotta:'Terracota',white:'Blanco',mustard:'Mostaza',red:'Rojo'},
    roof:{blue:'Azul pizarra',green:'Verde pátina',terracotta:'Terracota',white:'Blanco hueso',mustard:'Beige tostado',red:'Rojo intenso'},
    awning:{blue:'Aguamarina',green:'Verde salvia',terracotta:'Ladrillo',white:'Blanco',mustard:'Amarillo',red:'Rojo'}} };
const KEY='sidesuites-design';                      // the 3D design tool's own key: one design, both places
const okCode=c=>{ const p=String(c||'').split('-'); return p.length===4 && p.every(i=>Object.prototype.hasOwnProperty.call(NAMES.en.paint,i)) ? p.join('-') : ''; };
let coat=BASE, own=false, seenTool='';
const houses=$$('.house').map(box=>({box, code:BASE, coats:[]}));
const near=box=>{ const r=box.getBoundingClientRect(); return r.width>0 && r.bottom>-600 && r.top<innerHeight+600; };
const seen=box=>{ const r=box.getBoundingClientRect(); return r.width>0 && r.bottom>0 && r.top<innerHeight; };

// the engine: a worker, or this page's own thread where a worker cannot draw (then only once a colour is picked: slow).
// A browser that scrambles what a canvas holds, against tracking, cannot repaint a picture: there the panel stays away (noPaint)
let slow=!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap, noPaint=false;
try{ const x=document.createElement('canvas').getContext('2d'); x.fillStyle='#28783c'; x.fillRect(0,0,2,2); const d=x.getImageData(0,0,1,1).data; noPaint=Math.abs(d[0]-40)+Math.abs(d[1]-120)+Math.abs(d[2]-60)>9; }catch(e){ noPaint=true; }
if(noPaint) root.classList.add('no-paint');
let size=[1160,880], engine=null, ready=false, asked=0, plain=null; const painted=new Map(), waiting=[];
function start(){
  if(engine) return;
  const dpr=Math.min(3,devicePixelRatio||1), w=Math.max(slotHouse.offsetWidth,flyHouse.offsetWidth)*dpr;
  if(w>1500 && innerWidth>=900 && (navigator.deviceMemory||8)>=4) size=[1740,1320];
  const init={house:'/img/home/yard/house-'+size[0]+'.webp', mask:'/img/home/yard/coat-mask.webp', w:size[0], h:size[1]};
  const fallback=()=>{ slow=true; engine={paint:mainThread}; ready=true; waiting.splice(0).forEach(f=>f()); };
  if(slow){ fallback(); return; }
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
    window.SSCoat.paint(b,window.SSCoat.parse(code),o); x.putImageData(o,0,0); cb(c); }).catch(()=>{ plain=null; });       // a file that did not come is asked for again at the next pick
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
function refresh(o,roll,all){                       // bring one house up to the present coat, if it can be seen
  if(o.code===coat || !all && (!near(o.box) || o.box===slotHouse && on)) return;
  const code=coat; o.code=code;
  if(code===BASE && !o.coats.length) return;
  picture(code,pic=>{ if(o.code===code && coat===code) lay(o,pic,roll===true && !calm.matches && seen(o.box)); });
}
if('IntersectionObserver' in window){ const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting) refresh(houses.find(o=>o.box===e.target)); }),{rootMargin:'500px 0px'}); houses.forEach(o=>io.observe(o.box)); }
function setCoat(code){ if(noPaint || !okCode(code)) return; coat=code; houses.forEach(o=>refresh(o,true)); label(); }

/* the panel */
const link3d=$('#see3d');
function label(){
  const c=coat.split('-'), l=lang();
  PARTS.forEach((p,i)=>{
    const r=$('input[name="'+p+'"][value="'+c[i]+'"]',panel); if(r && !r.checked) r.checked=true;
    const n=$('#pn-'+p); if(n) n.textContent=(NAMES[l][p]||NAMES[l].paint)[c[i]];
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
new MutationObserver(()=>{ label(); if(on){ measure(); wake(); } }).observe(root,{attributes:true,attributeFilter:['lang']});

/* ---------------------------------------------------------------- words */
const title=$('#heroTitle'), side=$('.sl-s'), words=$$('.sl-w>span');
const COATS=[BASE,'green-terracotta-white-terracotta','blue-mustard-blue-white','red-white-white-white'];   // sets no picture elsewhere on the site wears
let wi=0, wTimer=0, restT=0, coatT=0, wBusy=false, playing=false, missed=false;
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
  gone[gone.length-1].finished.then(()=>{ if(words[wi]!==old) old.classList.remove('on'); gone.forEach(a=>a.cancel()); },()=>{});
  // what it lands on gives a little: "Side" above it, and the house beside it
  $$('i',side).forEach((c,i)=>c.animate([{transform:'none'},{transform:'translateY(.03em) scale(1.012,.97)',offset:.3},{transform:'translateY(-.012em)',offset:.62},{transform:'none'}],{duration:420,delay:hit+i*18,easing:'ease-out'}));
  if(live) (on ? flyHouse : slotHouse).animate([{translate:'0 0'},{translate:'0 6px',offset:.28},{translate:'0 -2px',offset:.62},{translate:'0 0'}],{duration:480,delay:hit+30,easing:'ease-out'});
  clearTimeout(coatT); if(!own && !slow) coatT=setTimeout(()=>{ if(!own) setCoat(COATS[n]); },hit);
  setTimeout(()=>{ wBusy=false; },640+L.length*st);
}
function stopWords(){ clearTimeout(wTimer); clearTimeout(restT); wTimer=restT=0; playing=false; }
function rest(){                                    // "Side home" again: dropped in where it can be seen, put there where it cannot
  stopWords(); clearTimeout(coatT);
  if(wi && !wBusy && !document.hidden && !calm.matches && title.getBoundingClientRect().bottom>0){ dropWord(0); return; }
  if(wi){ words.forEach((w,i)=>w.classList.toggle('on',i===0)); wi=0; }
  if(!own) setCoat(BASE);
}
function play(){                                    // one pass, over within five seconds of its first drop
  wTimer=0;
  if(document.hidden){ missed=true; return; }       // a tab opened behind another: once it is looked at
  if(calm.matches || own || scrollY>60) return;
  playing=true;
  const next=()=>{ wTimer=0; if(!playing) return; if(scrollY>60){ rest(); return; } const n=(wi+1)%words.length; dropWord(n); if(n!==0) wTimer=setTimeout(next,1240); else playing=false; };
  next();
}
const poke=()=>{ if(calm.matches || wBusy || playing || wTimer) return; stopWords(); dropWord((wi+1)%words.length); if(wi) restT=setTimeout(rest,2600); };
title.addEventListener('click',poke);
words.concat(side).forEach(w=>w.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse' && scrollY<60) poke(); }));
document.addEventListener('visibilitychange',()=>{ if(document.hidden) rest(); else if(missed){ missed=false; play(); } });
if('IntersectionObserver' in window) new IntersectionObserver(es=>{ if(!es[es.length-1].isIntersecting && (wi || playing)) rest(); }).observe(title);

/* ---------------------------------------------------------------- links within the page */
// Back and Forward go there at once: the page's soft scrolling would race through everything between
let mine=-1e6;                                          // (a link's own change of address is neither)
addEventListener('popstate',()=>{
  if(calm.matches || performance.now()-mine<400) return;
  const y=scrollY, look=()=>{ if(Math.abs(scrollY-y)>innerHeight*.5) settle(); }; root.classList.add('jump'); void root.offsetWidth;
  requestAnimationFrame(()=>{ look(); requestAnimationFrame(()=>{ root.classList.remove('jump'); look(); }); });
});
document.addEventListener('click',e=>{
  if(e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a=e.target.closest && e.target.closest('a[href*="#"]'); if(!a || a.target || a.hasAttribute('data-loan')) return;
  const u=new URL(a.href); if(u.origin!==location.origin || u.pathname!==location.pathname || u.hash.length<2) return;
  const to=document.getElementById(u.hash.slice(1)), same=u.search===location.search; if(!to || !same && u.search) return;
  mine=performance.now();
  const there=()=>{ mine=performance.now(); if(location.hash===u.hash) to.scrollIntoView(); else location.hash=u.hash; };
  if(calm.matches || Math.abs(to.getBoundingClientRect().top)<innerHeight*1.6 && !scene.contains(to)){   // near: the browser's own glide
    if(!same){ e.preventDefault(); there(); }           // (an address with ?utm_… or ?fbclid: to the browser the link is another page, and it would load it)
    return;
  }
  e.preventDefault();
  const jump=()=>{ root.classList.add('jump'); there(); settle(); requestAnimationFrame(()=>root.classList.remove('jump')); };
  if(document.startViewTransition){ document.startViewTransition(jump).ready.catch(()=>{}); return; }          // (skipped by the browser: the jump is made all the same)
  const main=$('#main'); main.classList.add('is-cut'); setTimeout(()=>{ jump(); requestAnimationFrame(()=>main.classList.remove('is-cut')); },150);
});

/* ---------------------------------------------------------------- once: the fifteen-week ruler, the closing sun */
$$('[data-once]').forEach(el=>{
  if(calm.matches || !('IntersectionObserver' in window) || el.getBoundingClientRect().top<innerHeight*.8) return;
  el.classList.add('wait');
  const io=new IntersectionObserver(es=>{ if(!es.some(x=>x.isIntersecting)) return; io.disconnect(); el.classList.add('run'); requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.remove('wait'))); setTimeout(()=>el.classList.remove('run'),3200); },{threshold:Math.min(+el.dataset.once||.3,.6*innerHeight/Math.max(1,el.offsetHeight))});
  io.observe(el);
});

/* ---------------------------------------------------------------- go */
label();
if(live) setLive(true); boot();
const idle=window.requestIdleCallback ? f=>requestIdleCallback(f,{timeout:1200}) : f=>setTimeout(f,200);
const begin=()=>idle(()=>{
  if(!remembered() && !own && !calm.matches){
    if(!slow && !noPaint){ start(); const go=()=>{ wTimer=setTimeout(play,500); }; if(ready) go(); else waiting.push(go); }
    else wTimer=setTimeout(play,900);
  }
});
if(document.readyState==='complete') begin(); else addEventListener('load',begin,{once:true});
})();
