/* Sidesuites home: the opening scene, "set down" (markup and styles in /index.html).

   One house, one move. It stands on plain white under the slogan; as the page scrolls it lifts and grows, the backyard
   slides in under it, and it sets down on the lawn behind the home that is already there. Then it takes the visitor's colours.

   FLIGHT   On a wide window scrolling carries the house from its place in the hero to a hover over the lawn; on an upright
            one it scrolls with the page, only rising a little. Setting down is not tied to the scroll: once its place on the
            lawn is in the window, the house goes there in its own time and drops the last bit, as a heavy thing does, and its
            shadow closes under it. From then on it belongs to the lawn and goes where the lawn goes, so that a visitor who stops
            early finds it standing, and one who goes back a little does not see it hop; it lifts off only when its place leaves
            the window again. Only transform and opacity change, and the loop runs only while something moves. html.live (set in the head) turns all this on; without it the page is still: the house on
            white, then the yard with the house already standing in it.
   WORDS    "Side home" becomes neighbor, income, hustle and home again by itself, softly, each word with its colours on the
            house. It goes on while the slogan is on the screen and holds where it is when it is not; the small button under the
            house stops it. With Reduce Motion it stays "Side home".
   VIEWS    The backyard's words and the paint panel share one spot: "Customize colorway" and #design show the panel, the back
            arrow, Escape and #backyard the words.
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

const slot=$('#heroHouse'), slotHouse=$('.house',slot), slotImg=$('img',slotHouse), shade=$('.hero-shade',slot), shadePin=$('.shade-pin'), shadeBox=$('i',shadePin), shadeHeld=$('img',shadeBox);
const run=$('.yard-run'), yard=$('.yard'), world=$('.world'), soft=$('.shade-soft'), tight=$('.shade-tight'), lawnHouse=$('.house-b',world), lawnImg=$('img',lawnHouse), lawnFront=$('.front',world);
const acts=$('#heroActs'), note=$('.hero-es'), hold=$('#heroHold'), copy=$('.yard-copy'), panel=$('#paintPanel'), flyHouse=$('.fly-house'), flyFront=$('.fly-front'), flyTag=$('.fly .render-tag'), navBar=document.getElementById('nav');

/* ---------------------------------------------------------------- flight */
// where the house stands in the yard's picture, as shares of the picture (tools: the cut-out is 1160 x 880 of 2000 x 1116)
const AT={x:.226, y:.15771, w:.58}, FRONT={x:.222, y:.15233, w:.611};
// cur: the point of the ground the house is over, in the window; h: how high above it (1 hovers, 0 stands);
// g: how much of the way from the scroll's own path to its place on the lawn it has gone
let G=null, on=false, raf=0, last=0, cur=null, h=1, g=0, drop=null, extra=0, beat='', landed=false, home=false, offAt=-1e6, frontAt=0, onLawn=false, fallFrom=null, owned=false;
// as high as the window gets: a phone's browser slides its bars away with the first swipe
const probe=document.createElement('i'); probe.className='probe'; scene.appendChild(probe);

function measure(){
  const s=scene.getBoundingClientRect(), a=slotHouse.getBoundingClientRect(), y=yard.getBoundingClientRect(), w=world.getBoundingClientRect(), r=run.getBoundingClientRect();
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
  // phone it leaves when as much of it has gone under the bar as is still missing of its place at the window's foot; on the smallest,
  // where that would leave a stretch of the page with no house in the window, a third of its place will do.
  // It stays until its place has left the window again, by a good margin, and there is some of its place in the hero to go back to.
  // And, on a phone, how far short when the words under the picture come in
  const tall=G.L.w*.7586, below=G.vh-G.L.y-tall, high=G.R.w*.7586, air=G.R.y-G.bar, out=air+high-40, even=((G.P-below)*high+air*tall)/(high+tall);
  G.near=G.wide ? cl(below+tall*.14,G.vh*.03,G.vh*.3) : cl(Math.max(G.P-even,Math.min(G.P-out,below+tall*.67)),0,G.P-72);
  G.stay=G.P-G.near-G.vh*.07; if(!G.wide) G.stay=Math.max(8,Math.min(G.stay,out));
  G.words=Math.max(G.vh*.2,G.vh-pin-y.height-36);
  G.acts=G.wide ? Math.max(0,acts.getBoundingClientRect().bottom-s.top-G.vh+16) : 0;      // how far below the window the two actions begin: only with text the visitor has enlarged
  scene.style.setProperty('--rest',G.P.toFixed(2)+'px');
  flyHouse.style.width=G.L.w+'px';
  shadeBox.style.cssText='left:'+G.R.x+'px;top:'+G.R.y+'px;width:'+G.R.w+'px;height:'+G.R.w*880/1160+'px';
  // the plants and steps end where the lawn does: what the picture's lower edge cuts off is cut off here too
  const cut=G.F.y+G.F.w*flyFront.getAttribute('height')/flyFront.getAttribute('width')-pin-y.height;
  flyFront.style.cssText='left:'+G.F.x+'px;top:'+G.F.y+'px;width:'+G.F.w+'px;clip-path:inset(0 0 '+(cut>0 ? cut+1 : 0).toFixed(1)+'px)';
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
// whether the backyard's words are on. On a phone they stand under the picture and come in with it; on a wide window, with the house
const beatAt=(s,down)=>(G.wide ? down : s>=G.P-G.words-(beat==='1' ? .06*G.vh : 0)) ? '1' : '0';
// (scrolled away, the swatches let go of the keyboard: the arrow keys are the page's again)
function setBeat(b){ if(b!==beat){ beat=b; scene.dataset.beat=b; if(b==='0' && panel.contains(document.activeElement)) document.activeElement.blur(); } }
const ground=under=>({x:mix(cur.x,G.L.x,g), y:mix(cur.y,G.L.y+under,g), w:mix(cur.w,G.L.w,g)});
function draw(s){
  const there=!G.wide && !g && !(drop && drop.down); if(there!==home){ home=there; scene.classList.toggle('home',there); }
  const {R,L}=G, under=Math.max(0,G.P-s), spot=ground(under), {x,y}=spot, hgt=cur.up*h, pic=above(spot,hgt), up=pic.up;
  // (standing, its layer is the lawn's and not the window's, and on a phone, in its place in the hero, the hero's: .landed and .home
  // in the page's styles. So the browser itself scrolls it, with the page)
  flyHouse.style.transform='translate3d('+pic.x.toFixed(2)+'px,'+(pic.y+extra-(onLawn ? under : home ? -s : 0)).toFixed(2)+'px,0) scale('+pic.sc.toFixed(4)+')';
  // the shadow stays on the ground under the house: first the white's, then the lawn's, which slides in beneath it. Both are held in the
  // window, as the house is, and go over to the lawn with it (.shade-pin and .shade-hold in the page's styles)
  const far=up*1.15+hgt*8;
  soft.style.transform='translate3d('+(x-L.x-far*.35).toFixed(1)+'px,'+(y-L.y-(onLawn ? under : 0)+far).toFixed(1)+'px,0)';
  soft.style.opacity=(.62-.2*hgt).toFixed(3);
  tight.style.opacity=(.75*(1-h)*(1-h)*cur.up).toFixed(3);
  // lifting off, the steps, the plants and the credit fade on the lawn, where they belong, and not at its place in the window
  const at=onLawn ? 0 : performance.now()-offAt<400 ? under : frontAt;
  if(at!==frontAt){ frontAt=at; flyFront.style.translate=flyTag.style.translate=at ? '0 '+at.toFixed(1)+'px' : ''; }
  // on a wide window the two actions stand beside the house, which grows on its way: after the first turn of the wheel they bow out.
  // On a phone nothing lies over them but a house in passing. (The small button under the house goes with the house)
  const bow=from=>1-smooth(seg(s-from,G.vh*.12,G.vh*.28)), o=G.wide ? bow(G.acts) : 1; dim(acts,o); dim(note,o); dim(hold,G.wide ? bow(0) : 1-smooth(seg(g,0,.12)));
  // (on a phone the white's is the hero's own, which goes with the page, and is gone before it could fall on the words)
  if(G.wide) shadeHeld.style.transform='translate3d('+(x-R.x-far*.35).toFixed(1)+'px,'+(y-R.y+far).toFixed(1)+'px,0)';
  else{ shade.style.transform='translate3d('+(x-R.x-far*.35).toFixed(1)+'px,'+(y-R.y+s+far).toFixed(1)+'px,0)'; shade.style.setProperty('--o',(1-smooth(seg(g,0,.12))).toFixed(3)); }
}
function dim(el,o){ el.style.opacity=o<1 ? o.toFixed(3) : ''; el.style.pointerEvents=o<.06 ? 'none' : ''; el.style.setProperty('--press',o<.06 ? 'none' : 'auto'); }      // what cannot be seen cannot be pressed
// the drop: over to its place on the lawn, a fall that gathers speed, a short rebound, rest. Lifting off is slower and has no bounce:
// it leaves at the lawn's own pace, and comes over to where the scroll has it by then
function dropStep(now,s){
  const down=wantsDown(s), under=cl(G.P-s,0,G.P);
  if(!drop || drop.down!==down){
    const way=down ? Math.min(G.wide ? 680 : 780,220+under*2.4) : Math.min(760,460+under*.6);   // the further it has to go, the longer it takes
    drop={down,t:now,from:h,g,way,wait:down && under>8 ? way*.42 : 0};
    // from here the fall is measured on the lawn, not in the window: it goes by the clock, so a scroll that the browser draws
    // ahead of this script cannot shake the house against the picture
    if(down){ fallFrom={x:cur.x, y:cur.y-under, w:cur.w}; toLawn(true); } else { grounded(false); toLawn(false); ownHouse(false); }
  }
  if(drop.down && g<1){ cur.x=fallFrom.x; cur.y=fallFrom.y+under; cur.w=fallFrom.w; }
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
function toLawn(b){ if(onLawn!==b){ onLawn=b; scene.classList.toggle('onlawn',b); } }
// once it stands still, the lawn's own house takes its place: one sheet with the picture, which nothing has to keep in step
function ownHouse(b){
  if(b===owned) return; owned=b;
  if(!b){ scene.classList.remove('settled'); return; }
  // (the very files the flying house shows: the same pixels, and nothing more to fetch)
  const both=[[lawnImg,$('img',flyHouse)],[lawnFront,flyFront]];
  both.forEach(([to,from])=>{ const src=from && (from.currentSrc || from.src); if(src && to.getAttribute('src')!==src){ to.removeAttribute('srcset'); to.removeAttribute('sizes'); to.loading='eager'; to.src=src; } });
  const go=()=>{ if(!owned || !on) return; scene.classList.add('settled'); refresh(houses.find(o=>o.box===lawnHouse),'',true); };
  Promise.all(both.map(([to])=>to.decode ? to.decode().catch(()=>{}) : 0)).then(go);
}
function grounded(b){ if(landed===b) return false; landed=b; if(!b) offAt=performance.now(); scene.classList.toggle('landed',b); return true; }
function frame(now){
  raf=0; if(!on || !G) return;
  const s=scrollY-G.top, dt=Math.min(50,last ? now-last : 16); last=now;
  const t=aim(cl(s,0,G.P+1)), k=1-Math.exp(-dt/80); let moving=false;
  for(const p of ['x','y','w','up']){ const d=t[p]-cur[p]; if(Math.abs(d)>(p==='up'?.002:.05) && (G.wide || p!=='y')){ cur[p]+=d*k; moving=true; } else cur[p]=t[p]; }
  if(extra){ extra*=1-k; if(Math.abs(extra)<.1) extra=0; else moving=true; }
  const falling=dropStep(now,s); if(falling) moving=true;
  draw(cl(s,0,G.P));
  if(landed && !falling) ownHouse(true);
  setBeat(beatAt(s,landed));
  if(moving) raf=requestAnimationFrame(frame); else last=0;
}
function wake(){ if(on && !raf && !document.hidden) raf=requestAnimationFrame(frame); }
window.ssMoving=()=>on && !!raf;                        // (the language switch asks: a cross-fade would show a flying house twice)
// no travel: the scene as it stands at this scroll (first paint, a jump)
function settle(){
  if(!on || !G) return;
  const s=scrollY-G.top, down=s>=G.P-G.near;
  cur=aim(cl(s,0,G.P+1)); h=down?0:1; g=1-h; drop={down,t:-1e6,from:h,g,way:1,wait:0}; extra=0; grounded(down); toLawn(down); ownHouse(down);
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
  on=home=false; cancelAnimationFrame(raf); raf=0; last=0; grounded(false); toLawn(false); ownHouse(false); scene.classList.remove('on','home'); setBeat('');
  frontAt=0; [soft,tight,shade,shadeHeld,acts,note,hold,flyTag].forEach(el=>el.removeAttribute('style'));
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
    an.finished.then(()=>{ const c=$('.coat-on,.coat-in',slotHouse), a=c && c.getAnimations && c.getAnimations()[0]; return a && a.finished; }).then(first,first);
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
  rsW=innerWidth; rsH=innerHeight; clearTimeout(rsT); resized();
  rsT=setTimeout(()=>{ resized(); const r=run.getBoundingClientRect(); if(designing && r.top<innerHeight*.9 && r.bottom>innerHeight*.3) toYard(); },220);   // (the colours stay in sight when a phone is turned)
});
if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ if(on){ measure(); settle(); } });
if('ResizeObserver' in window){ let hh=0; new ResizeObserver(()=>{ const n=run.offsetTop; if(n!==hh){ hh=n; resized(); } }).observe($('.hero')); }
[calm,shortQ].forEach(q=>listen(q,()=>setLive(true)));
listen(wideQ,resized);
let printing=false, printY=0;
addEventListener('beforeprint',()=>{ printing=live; printY=scrollY; if(live) setLive(false); houses.forEach(o=>refresh(o,false,true)); });
addEventListener('afterprint',()=>{ if(!printing) return; setLive(true); scrollTo({top:printY,behavior:'instant'}); settle(); });

/* a page key within the scene goes to where there is something to read (the hero, the backyard), not to a point in the air
   between the two */
addEventListener('keydown',e=>{
  if(!live || !wideQ.matches || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const way=e.key==='PageDown' || e.key===' ' && !e.shiftKey ? 1 : e.key==='PageUp' || e.key===' ' ? -1 : 0;
  if(!way || e.target.closest && e.target.closest('button,input,select,textarea,summary,dialog,[contenteditable]')) return;
  if(!on) measure();                                    // (pressed in the first second, before the moving layer has taken over)
  const s=scrollY-G.top, stops=[0,G.P+.08*G.vh], to=way>0 ? stops.find(y=>y>s+8) : stops.reverse().find(y=>y<s-8);
  if(to===undefined || way<0 && s>G.U+8) return;        // (coming up from the sections below: an ordinary page, until the scene fills the window)
  e.preventDefault(); scrollTo({top:G.top+to,behavior:'smooth'});
});

/* a keyboard visitor reaching the words or the swatches while the scene shows something else: go to them, with no travel */
scene.addEventListener('focusin',e=>{
  if(!on || !e.target.matches(':focus-visible')) return;
  const go=y=>{ scrollTo({top:G.top+y,behavior:'instant'}); settle(); };
  if(!G.wide){ if(e.target===hold && g>0) go(0); return; }          // (on a phone all but the small button under the house stays with the page)
  if(acts.contains(e.target) || e.target===hold){ if(G.acts || scrollY-G.top>G.vh*.12) go(e.target===hold ? 0 : G.acts); }
  else if((copy.contains(e.target) || panel.contains(e.target)) && (beat!=='1' || scrollY-G.top>G.U+8)) go(G.P+.08*G.vh);
});

/* ---------------------------------------------------------------- views: the words, or the colours, in one spot */
const colorBtn=$('#colorBtn'), backBtn=$('#paintBack');
let designing=false;
function view(b){
  b=b && !noPaint; if(b===designing) return; designing=b;
  if(b) scene.dataset.view='design'; else delete scene.dataset.view;
  colorBtn.setAttribute('aria-expanded',String(b));
}
// the picture and what stands with it, in full: only if they are not. (On a phone on its side the panel stands beside the picture and
// the words under it; in other small, wide windows both are under it, and some of the picture stays in sight)
const besideQ=matchMedia('(min-aspect-ratio: 8/5) and (min-width: 600px) and (max-height: 539.98px)');
let left=null;                                       // where the backyard stood when its button was pressed: the way back leads there
function toYard(){
  const r=run.getBoundingClientRect(), vh=innerHeight, bar=navBar ? navBar.offsetHeight : 68, acting=$('.yard-acts').getBoundingClientRect(); let by=0;
  if(on && G.wide){ const s=scrollY-G.top; if(s<G.P-1 || s>G.U) by=G.P+.08*G.vh-s; }
  else if(!designing && left && left.w===innerWidth) by=r.top-left.y;
  else if(shortQ.matches && !(designing && besideQ.matches)){ const c=designing ? $('.paint-card').getBoundingClientRect() : acting, strip=Math.min(90,vh*.25); by=c.top<bar+strip || c.bottom>vh ? Math.min(c.bottom-vh+(designing ? 12 : 56),c.top-bar-strip) : 0; }
  else{ by=r.top-(wideQ.matches ? bar : bar-28); if(!designing && acting.bottom-by>vh+20) by=acting.bottom-vh+16; if(Math.abs(by)<12) by=0; }
  if(by) scrollBy({top:by,behavior:calm.matches || besideQ.matches ? 'instant' : 'smooth'});
}
let flip=-1e6; run.addEventListener('click',e=>{ if(e.detail && performance.now()-flip<450){ e.preventDefault(); e.stopPropagation(); } },true);   // (the second half of a double click would land on what has just come up there)
function design(b){                                 // from the button, and back
  if(b && noPaint) return;                           // (the page itself sends that button to the 3D tool)
  flip=performance.now();
  if(b) left={w:innerWidth,y:run.getBoundingClientRect().top};
  const turn=()=>{ view(b); toYard(); (b ? backBtn : colorBtn).focus({preventScroll:true}); };
  if(besideQ.matches && !calm.matches) dissolve(turn); else turn();      // (there the page itself changes its height: a glide would pass over what stands below)
  if(!b && location.hash==='#design'){ history.replaceState(history.state,'',location.pathname+location.search); was=''; }   // (or a reload would open it again)
}
colorBtn.addEventListener('click',()=>design(true));
backBtn.addEventListener('click',()=>design(false));
panel.addEventListener('keydown',e=>{ if(e.key==='Escape' && !e.defaultPrevented){ e.preventDefault(); design(false); } });
// an address with #design opens the colours; Back from there closes them again (a link to another part leaves them as they are)
let was='';
const byHash=()=>{ const h=location.hash; if(h==='#design'){ left=null; view(true); } else if(h==='#backyard' || was==='#design' && performance.now()-mine>400) view(false); was=h; };
addEventListener('popstate',byHash); addEventListener('hashchange',byHash);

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
let coat=BASE, own=false, held=false, seenTool='';   // own: the visitor has picked colours; held: has stopped the words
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
   (.coat-on in the page's styles; .coat-in, the opening's, comes up all over), so that repainting costs the page one
   drawing. A colour picked while another is still going on lies over it; once a coat is all the way on, the ones under it
   come off and are used again. */
const spare=[];
function sheet(){
  if(spare.length) return spare.pop();
  const c=document.createElement('canvas'); c.width=size[0]; c.height=size[1]; c.setAttribute('aria-hidden','true');
  const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.globalCompositeOperation='copy'; return {c,x};
}
function lay(o,pic,roll){
  const s=sheet(), n=s.n=(s.n||0)+1; s.up=false;
  s.x.drawImage(pic,0,0,size[0],size[1]); s.c.className=roll; o.box.appendChild(s.c); o.coats.push(s);
  const done=()=>{
    const i=o.coats.indexOf(s); if(s.up || s.n!==n || i<0) return;    // up already, or covered by a later coat (and perhaps in use again)
    s.up=true; s.c.className=''; o.box.classList.add('painted');
    o.coats.splice(0,i).forEach(u=>{ o.box.removeChild(u.c); if(spare.length<2) spare.push(u); });
  };
  if(!roll){ done(); return; }
  s.c.addEventListener('animationend',done,{once:true}); setTimeout(done,1500);
}
function refresh(o,roll,all){                       // bring one house up to the present coat, if it can be seen
  if(o.code===coat || !all && (!near(o.box) || o.box===slotHouse && on)) return;
  const code=coat; o.code=code;
  if(code===BASE && !o.coats.length) return;
  picture(code,pic=>{ if(o.code===code && coat===code) lay(o,pic,typeof roll==='string' && !calm.matches && seen(o.box) ? roll : ''); });
}
if('IntersectionObserver' in window){ const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting) refresh(houses.find(o=>o.box===e.target)); }),{rootMargin:'500px 0px'}); houses.forEach(o=>io.observe(o.box)); }
function setCoat(code,roll){ if(noPaint || !okCode(code)) return; coat=code; houses.forEach(o=>refresh(o,roll||'coat-on')); label(); }

/* the panel */
const link3d=$('#see3d'), dots=$$('.dots i',colorBtn), SAY={en:['Pause the changing headline','Play the changing headline'],es:['Pausar el titular que cambia','Reanudar el titular que cambia']};
function label(){
  const c=coat.split('-'), l=lang();
  PARTS.forEach((p,i)=>{
    const r=$('input[name="'+p+'"][value="'+c[i]+'"]',panel); if(r && !r.checked) r.checked=true;
    const n=$('#pn-'+p); if(n) n.textContent=(NAMES[l][p]||NAMES[l].paint)[c[i]];
    if(r && dots[i]) dots[i].style.setProperty('--c',r.parentNode.style.getPropertyValue('--c'));
  });
  hold.setAttribute('aria-label',SAY[l][held ? 1 : 0]);
  if(link3d) link3d.href='/design/?lang='+l+'#'+coat;
}
function keep(){ seenTool=coat; try{ localStorage.setItem(KEY,coat); sessionStorage.setItem(KEY,coat); }catch(e){} }
panel.addEventListener('change',e=>{
  const i=PARTS.indexOf(e.target.name); if(i<0) return;
  const c=coat.split('-'); c[i]=e.target.value; own=true; setCoat(c.join('-')); keep();
});
// a design made before: here in this visit, or in the 3D tool (its untouched default says nothing about the visitor)
function recall(){
  let mine='', tool=''; try{ mine=okCode(sessionStorage.getItem(KEY)); tool=okCode(localStorage.getItem(KEY)); }catch(e){}
  if(tool && tool!==seenTool && (mine || tool!==TOOL_DEFAULT)) return tool;
  return mine;
}
function remembered(){ const c=recall(); if(!c) return; own=true; if(c!==coat) setCoat(c); keep(); }
addEventListener('pageshow',e=>{ if(e.persisted){ remembered(); arm(); } });
new MutationObserver(()=>{ label(); if(on){ measure(); wake(); } }).observe(root,{attributes:true,attributeFilter:['lang']});

/* ---------------------------------------------------------------- words */
const title=$('#heroTitle'), line=$('.sl'), words=$$('.sl-w>span');
const COATS=[BASE,'green-terracotta-white-terracotta','blue-mustard-blue-white','red-white-white-white'];   // sets no picture elsewhere on the site wears
const STAY=3400;                                    // from one change to the next
let wi=0, wTimer=0, shown=true;
const may=()=>!calm.matches && !held && !hold.hidden && shown && !document.hidden;   // (never without the control that stops it: out of sight, for the Tab key and a screen reader)
function arm(ms){ clearTimeout(wTimer); wTimer=may() ? setTimeout(turn,ms||STAY) : 0; }
// the next word waits for its colours, so that the two change as one (a painter that does not answer is not waited for long)
function turn(){
  wTimer=0; const n=(wi+1)%words.length; let done=false;
  const go=()=>{ if(done) return; done=true; if(may()) say(n); arm(); };
  if(own || slow || noPaint || painted.has(COATS[n])) go(); else{ picture(COATS[n],go); setTimeout(go,1500); }
}
// a thin line runs along the words: behind it the next one stands, ahead of it what is left of the last
const scan=$('.sl-scan'); let sweep=[];
function unsweep(){ sweep.forEach(a=>a.cancel()); sweep=[]; }
// the cell is as wide as the longest word: the line moves over by half of what this one leaves, in its own size
function middle(){
  const w=words.map(x=>x.offsetWidth), em=(Math.max(...w)-w[wi])/2/parseFloat(getComputedStyle(title).fontSize);
  line.style.transform=calm.matches ? '' : 'translateX('+em.toFixed(4)+'em)';
}
middle(); if(document.fonts && document.fonts.ready) document.fonts.ready.then(middle);
function say(n){
  const old=words[wi], next=words[n]; if(old===next) return; wi=n;
  unsweep();
  old.classList.remove('on'); next.classList.add('on'); middle();
  if(next.animate && scan){
    const to=next.offsetWidth, far=Math.max(old.offsetWidth,to), how={duration:760,easing:'cubic-bezier(.7,0,.3,1)'};
    const cut=(left,right)=>'inset(0 '+right+'px 0 '+left+'px)';
    sweep=[
      old.animate([{clipPath:cut(0,0),opacity:1,visibility:'visible'},{clipPath:cut(far,0),opacity:1,visibility:'visible'}],how),
      next.animate([{clipPath:cut(0,to)},{clipPath:cut(0,to-far)}],how),
      scan.animate([{transform:'translateX(0px)',opacity:0},{opacity:1,offset:.08},{opacity:1,offset:.92},{transform:'translateX('+far+'px)',opacity:0}],how)];
  }
  if(!own && !slow) setCoat(COATS[n],'coat-in');
}
function still(){ clearTimeout(wTimer); wTimer=0; unsweep(); words.forEach((w,i)=>w.classList.toggle('on',i===0)); wi=0; middle(); if(!own) setCoat(BASE); }
hold.addEventListener('click',()=>{ held=!held; hold.classList.toggle('is-held',held); label(); arm(held ? 0 : 500); });
document.addEventListener('visibilitychange',()=>arm());
if('IntersectionObserver' in window) new IntersectionObserver(es=>{ const b=es[es.length-1].intersectionRatio>=.5; if(b!==shown){ shown=b; arm(1600); } },{rootMargin:'-68px 0px 0px',threshold:.5}).observe(title);
listen(calm,()=>{ hold.hidden=calm.matches; if(calm.matches) still(); else arm(); });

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
  mine=performance.now(); if(location.hash===u.hash) byHash();
  // (the address first: with it the browser notes where the page stands, for the way back, and the colours may change its height)
  const there=()=>{ mine=performance.now(); if(location.hash===u.hash) to.scrollIntoView(); else{ location.hash=u.hash; byHash(); } };
  if(calm.matches || Math.abs(to.getBoundingClientRect().top)<innerHeight*1.6 && !scene.contains(to)){   // near: the browser's own glide
    if(!same){ e.preventDefault(); there(); }           // (an address with ?utm_… or ?fbclid: to the browser the link is another page, and it would load it)
    return;
  }
  e.preventDefault();
  dissolve(()=>{ there(); settle(); });
});
// to another place at once, softly: the page dissolves from the one into the other
function dissolve(f){
  const jump=()=>{ root.classList.add('jump'); f(); requestAnimationFrame(()=>root.classList.remove('jump')); };
  if(document.startViewTransition){ document.startViewTransition(jump).ready.catch(()=>{}); return; }          // (skipped by the browser: the jump is made all the same)
  const main=$('#main'); main.classList.add('is-cut'); setTimeout(()=>{ jump(); requestAnimationFrame(()=>main.classList.remove('is-cut')); },150);
}

/* ---------------------------------------------------------------- once: the fifteen-week ruler, the closing sun */
$$('[data-once]').forEach(el=>{
  if(calm.matches || !('IntersectionObserver' in window) || el.getBoundingClientRect().top<innerHeight*.8) return;
  el.classList.add('wait');
  const io=new IntersectionObserver(es=>{ if(!es.some(x=>x.isIntersecting)) return; io.disconnect(); el.classList.add('run'); requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.remove('wait'))); setTimeout(()=>el.classList.remove('run'),3200); },{threshold:Math.min(+el.dataset.once||.3,.6*innerHeight/Math.max(1,el.offsetHeight))});
  io.observe(el);
});

/* ---------------------------------------------------------------- go */
label(); byHash();
if(live) setLive(true); boot();
const idle=window.requestIdleCallback ? f=>requestIdleCallback(f,{timeout:1200}) : f=>setTimeout(f,200);
const begin=()=>idle(()=>{
  remembered(); if(calm.matches) return;
  hold.hidden=false; if(!own && !slow && !noPaint) picture(COATS[1],()=>{});
  arm(2200);
});
if(document.readyState==='complete') begin(); else addEventListener('load',begin,{once:true});
})();
