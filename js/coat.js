/* Sidesuites: the coat of paint on the home page's cut-out house (img/home/yard/house-*.webp).

   Repaints the walls, the front door, the roof and the grill awning in any of the six colours, in the browser, so one
   picture stands for every design. It is the method of the photo-real view of the 3D design tool
   (tools/design/src/real.js explains the colour math) for one picture: the render that wears mustard walls, a white
   door, a tan roof and a sage awning (BASE). img/home/yard/coat-mask.webp holds one grey strip per part, stacked: how
   much of each pixel is that part. LOOK is that view's row of design/real.json: what each colour looks like on each part,
   in Oklab. A pixel keeps its own light, grain and reflections; only the paint changes.

   One file, two lives:
   - as a Worker (js/scene.js starts it): {init:{house,mask,w,h}} loads and prepares, {paint:"walls-door-roof-awning",id}
     answers {id,bmp} with an ImageBitmap. Nothing of it runs on the page's own thread, so scrolling never waits for it.
   - as a plain script, where a worker cannot draw (no OffscreenCanvas): window.SSCoat.{prepare,paint}. */
(function(G){
  'use strict';
  var PARTS=['walls','door','roof','awning'];
  var BASE={walls:'mustard',door:'white',roof:'mustard',awning:'green'};
  var LOOK={
    walls:{blue:[.8713,-.0066,-.0153],white:[.9053,.005,.0113],green:[.8538,-.0154,.0092],terracotta:[.6291,.0966,.0953],mustard:[.7508,.0274,.1241],red:[.522,.1411,.0762]},
    door:{blue:[.8516,-.0151,-.0192],white:[.894,.0033,.0098],green:[.8375,-.0266,.0184],terracotta:[.4982,.0953,.0975],mustard:[.6856,.0301,.1364],red:[.4072,.1007,.0706]},
    roof:{blue:[.6474,-.0262,-.0549],white:[.8816,.0032,-.0013],green:[.7504,-.0347,.0171],terracotta:[.506,.069,.0418],mustard:[.7471,.0143,.0196],red:[.5282,.1173,.0347]},
    awning:{blue:[.841,-.052,-.0307],white:[.939,.0032,-.0022],green:[.7501,-.0176,.0136],terracotta:[.5135,.0912,.0394],mustard:[.8511,.0175,.1168],red:[.573,.1798,.0744]}
  };
  var WORKER=typeof document==='undefined', i;

  // sRGB both ways, by table
  var LIN=new Float32Array(256), N8=8192, SRGB=new Uint8ClampedArray(N8+1);
  for(i=0;i<256;i++){ var v0=i/255; LIN[i]=v0<=.04045?v0/12.92:Math.pow((v0+.055)/1.055,2.4); }
  for(i=0;i<=N8;i++){ var v1=i/N8; SRGB[i]=Math.round(255*(v1<=.0031308?v1*12.92:1.055*Math.pow(v1,1/2.4)-.055)); }
  function enc(v){ return SRGB[v<=0?0:v>=1?N8:(v*N8+.5)|0]; }

  function canvas(w,h){ if(WORKER) return new OffscreenCanvas(w,h); var c=document.createElement('canvas'); c.width=w; c.height=h; return c; }

  // Everything that depends only on the picture: which pixels take paint, how much of each part they are, and their own
  // colour in Oklab. About .2s of work at 1160 x 880, once.
  function prepare(img,mask,W,H){
    var N=W*H, g=canvas(W,H).getContext('2d',{willReadFrequently:true}), i, j, k, m, x, y;
    g.imageSmoothingQuality='high';
    g.drawImage(img,0,0,W,H);
    var src=g.getImageData(0,0,W,H), sd=src.data, mw=mask.naturalWidth||mask.width, sh=(mask.naturalHeight||mask.height)/PARTS.length;
    var full=PARTS.map(function(p,j){
      g.globalCompositeOperation='copy';
      g.drawImage(mask,0,j*sh,mw,sh,0,0,W,H);
      var d=g.getImageData(0,0,W,H).data, o=new Uint8Array(N);
      for(var i=0,k=0;i<N;i++,k+=4) o[i]=d[k];
      return o;
    });
    var F0=full[0], F1=full[1], F2=full[2], F3=full[3], M=0;
    for(i=0;i<N;i++) if(F0[i]|F1[i]|F2[i]|F3[i]) M++;
    var idx=new Int32Array(M), L=new Float32Array(M), A=new Float32Array(M), B=new Float32Array(M);
    var w=PARTS.map(function(){ return new Float32Array(M); }), wl=PARTS.map(function(){ return null; }), shr=PARTS.map(function(){ return null; });
    var from=PARTS.map(function(p){ return LOOK[p][BASE[p]]; }), strong=from.map(function(s){ return Math.hypot(s[1],s[2])/s[0]>.06; });
    var matted=PARTS.map(function(p){ return p==='awning'||p==='door'; });
    var E=W>1400?3:2, R=Math.round(W/290);   // the edge's reach and the smoothing radius, in this picture's pixels
    function edge(f,i){ var x=i%W; return f[i]<255||x<E||x>=W-E||i<E*W||i>=N-E*W||f[i-E]<255||f[i+E]<255||f[i-E*W]<255||f[i+E*W]<255; }
    var Q=PARTS.map(function(p,j){ return strong[j]?new Float32Array(N).fill(-1):null; });
    for(i=0,m=0;i<N;i++){
      if(!(F0[i]|F1[i]|F2[i]|F3[i])) continue;
      k=i*4;
      var r=LIN[sd[k]], gg=LIN[sd[k+1]], b=LIN[sd[k+2]];
      var l=Math.cbrt(.4122214708*r+.5363325363*gg+.0514459929*b), mm=Math.cbrt(.2119034982*r+.6806995451*gg+.1073969566*b), s=Math.cbrt(.0883024619*r+.2817188376*gg+.6299787005*b);
      var ap=1.9779984951*l-2.4285922050*mm+.4505937099*s, bp=.0259040371*l+.7827717662*mm-.8086757660*s;
      idx[m]=i; L[m]=.2104542553*l+.7936177850*mm-.0040720468*s; A[m]=ap; B[m]=bp;
      for(j=0;j<4;j++){
        var f=full[j][i];
        if(f&&strong[j]){
          var sl=from[j], cs=Math.hypot(sl[1],sl[2]), par=(ap*sl[1]+bp*sl[2])/cs, q=Math.min(1.3,Math.max(0,par/cs));
          if(edge(full[j],i)){
            if(matted[j]) q=f/255;
            else if(q>0){ var perp=Math.abs(ap*sl[2]-bp*sl[1])/cs, tt=par/cs; q=(tt>1.2?Math.max(0,1-(tt-1.2)/.4):Math.min(1,tt))*Math.min(1,Math.max(0,1-(perp/par-.3)/.3))*Math.min(1,2*f/255); }
            Q[j][i]=-2-q; w[j][m]=1; continue;
          }
          Q[j][i]=q;
        }
        w[j][m]=f/255;
      }
      m++;
    }
    var tS=new Float32Array(N), tC=new Uint8Array(N), qm=new Float32Array(N);
    Q.forEach(function(q,j){
      if(!q) return;
      for(y=0;y<H;y++){ var s=0, n=0, o=y*W;
        for(x=-R;x<W;x++){ var a=x+R, d=x-R-1, v; if(a<W){ v=q[o+a]; if(v>=0){ s+=v; n++; } } if(d>=0){ v=q[o+d]; if(v>=0){ s-=v; n--; } } if(x>=0){ tS[o+x]=s; tC[o+x]=n; } } }
      for(x=0;x<W;x++){ var s2=0, n2=0;
        for(y=-R;y<H;y++){ var a2=y+R, d2=y-R-1; if(a2<H){ s2+=tS[a2*W+x]; n2+=tC[a2*W+x]; } if(d2>=0){ s2-=tS[d2*W+x]; n2-=tC[d2*W+x]; } if(y>=0) qm[y*W+x]=n2>0?s2/n2:-1; } }
      var wo=w[j], wn=wl[j]=new Float32Array(M), ws=shr[j]=new Uint8Array(M);
      for(var m=0;m<M;m++){ var i=idx[m], v3=q[i]; if(v3===-1) continue;
        if(v3<=-2){ var e=-2-v3, u=qm[i]>=0?qm[i]:1; wo[m]=wn[m]=matted[j]?e*u:e; ws[m]=Math.round(Math.min(1,e)*255); }
        else{ var qb=qm[i], t=Math.min(1,Math.max(0,(Math.abs(v3-qb)-.15)/.2)); wo[m]=v3; wn[m]=qb+t*(v3-qb); ws[m]=255; } }
    });
    return {W:W,H:H,src:src,idx:idx,L:L,A:A,B:B,w:w,wl:wl,shr:shr,from:from,strong:strong};
  }

  // Repaint into out, an ImageData of the prepared size (the cut-out's own transparency is kept). 2 to 26ms at 1160 x 880.
  function paint(b,s,out){
    var o=out.data; o.set(b.src.data);
    var act=[];
    PARTS.forEach(function(p,j){
      var sl=b.from[j], tl=LOOK[p][s[p]];
      if(!tl||(tl[0]===sl[0]&&tl[1]===sl[1]&&tl[2]===sl[2])) return;
      act.push({w:b.w[j],wl:b.wl[j],ws:b.shr[j],strong:b.strong[j],dl:tl[0]-sl[0],rl:tl[0]/sl[0]-1,lt:tl[0],dark:tl[0]<sl[0],da:tl[1]-sl[1],db:tl[2]-sl[2],sa:sl[1],sb:sl[2],ta:tl[1],tb:tl[2],inv:1/sl[0],
        kc:1-Math.min(1,Math.hypot(tl[1],tl[2])/Math.max(1e-6,Math.hypot(sl[1],sl[2])))});
    });
    var idx=b.idx, L=b.L, A=b.A, B=b.B, M=idx.length, na=act.length;
    if(!na) return;
    for(var m=0;m<M;m++){
      var L0=L[m], l=L0, a=A[m], bb=B[m], hit=false;
      for(var q=0;q<na;q++){
        var P=act[q], w=P.w[m];
        if(P.strong){ var v=P.wl[m]; if(w===0&&v===0) continue; hit=true; var k=1-P.ws[m]/255*P.kc; l+=v*P.dl; a=(a-w*P.sa)*k+v*P.ta; bb=(bb-w*P.sb)*k+v*P.tb; continue; }
        if(w===0) continue; hit=true;
        var r=L0*P.inv; l+=w*(P.dark?P.lt*r*Math.sqrt(r)-L0:L0*P.rl); var f=w*Math.min(r,1.1); a+=P.da*f; bb+=P.db*f;
      }
      if(!hit) continue;
      if(l>.9&&l>L0) l=.9+.1*Math.tanh((l-.9)/.1);
      var l_=l+.3963377774*a+.2158037573*bb, m_=l-.1055613458*a-.0638541728*bb, s_=l-.0894841775*a-1.2914855480*bb;
      var L3=l_*l_*l_, M3=m_*m_*m_, S3=s_*s_*s_, kk=idx[m]*4;
      o[kk]=enc(4.0767416621*L3-3.3077115913*M3+.2309699292*S3); o[kk+1]=enc(-1.2684380046*L3+2.6097574011*M3-.3413193965*S3); o[kk+2]=enc(-.0041960863*L3-.7034186147*M3+1.7076147010*S3);
    }
  }

  function parse(code){ var c=String(code).split('-'), s={}; PARTS.forEach(function(p,j){ s[p]=LOOK[p].hasOwnProperty(c[j])?c[j]:BASE[p]; }); return s; }

  if(!WORKER){ G.SSCoat={prepare:prepare,paint:paint,parse:parse,BASE:BASE,PARTS:PARTS}; return; }

  var base=null, out=null, cv=null, cx=null;
  function load(u){ return fetch(u).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.blob(); }).then(function(b){ return createImageBitmap(b); }); }
  G.onmessage=function(e){
    var m=e.data;
    if(m.init){
      Promise.all([load(m.init.house),load(m.init.mask)]).then(function(r){
        base=prepare(r[0],r[1],m.init.w,m.init.h);
        r[0].close(); r[1].close();
        cv=canvas(base.W,base.H); cx=cv.getContext('2d'); out=new ImageData(base.W,base.H);
        G.postMessage({ready:true});
      }).catch(function(err){ G.postMessage({failed:String(err)}); });
    }
    else if(m.paint&&base){
      paint(base,parse(m.paint),out); cx.putImageData(out,0,0);
      var bmp=cv.transferToImageBitmap(); G.postMessage({id:m.id,bmp:bmp},[bmp]);
    }
  };
})(self);
