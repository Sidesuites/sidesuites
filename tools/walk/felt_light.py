"""Run last (after felt_seamless.py). Usage: felt_light.py <site root> <unit>. Needs numpy, scipy and Pillow.

Smooths the baked lighting on the felt. The bake was made with the old kitchen drop in place, so the felt around it
kept the drop's shadow and seams: a band of copied light on the curve where the drop stood, a dark row where the
curve meets the flat ceiling, a hairline where the patches of the light map meet. The bake is also grainy on the felt.

For every lightmap texel of the felt it finds the point on the felt it lights, in the felt's own flat layout (u along
the unit, v across the sheet, both in inches, set by felt_seamless.py), blurs the light there with a Gaussian
(normalized, so it never mixes in light from outside the felt), and writes it back. Rooms are kept apart (the kitchen
and the hall share one sheet, being open to each other), so light never crosses a partition. The walls across the unit
(the kitchen end wall and the vent wall) are one flat sheet, laid out by depth and height. Texels just outside the
felt's patches in the light map that no other surface uses are filled from the felt next to them, so the texture filter never reads the
old values at a patch's edge. Other surfaces' texels are never written."""
import json,base64,struct,sys
import numpy as np
from PIL import Image
from scipy import ndimage

root,u=sys.argv[1],sys.argv[2]
SIGMA=3.0      # inches
CELL=0.5       # inches per grid cell
d=f'{root}/walkthrough/{u}'
U=json.load(open(f'{d}/unit.json')); G=json.load(open(f'{d}/geo.json')); B=base64.b64decode(G['b64'])
AW,AH=U['atlas']; RNG=U['range']
IN=0.0254
img={k:np.array(Image.open(f'{d}/{k}.png').convert('RGB')).astype(np.float64) for k in ('lm_day','lm_elec','lm_m')}

def decode(k,ch):  # linear light: rgb * (m/255)^2 * range/255
  return img[k]*((img['lm_m'][...,ch:ch+1]/255)**2*RNG[ch]/255)
lin={'day':decode('lm_day',0),'elec':decode('lm_elec',1)}

def arr(b,key,c): return np.frombuffer(B,np.float32,b['nv']*c,b[key]).reshape(-1,c).astype(np.float64)
def raster(b):
  """texels whose centres lie inside the batch's real triangles: (py,px, u,v, x,y,z in inches, normal)"""
  I=np.frombuffer(B,np.uint32,b['ni'],b['idx']).reshape(-1,3)
  P=arr(b,'pos',3)/IN; T=arr(b,'uv2',2)*[AW,AH]; UV=arr(b,'uv',2)
  out=[]
  for t in I:
    p=P[t]; n=np.cross(p[1]-p[0],p[2]-p[0]); m=np.linalg.norm(n)
    if m<1e-6: continue
    n=n/m; q=T[t]
    x0,y0=np.floor(q.min(0)).astype(int); x1,y1=np.ceil(q.max(0)).astype(int)
    xs,ys=np.meshgrid(np.arange(max(x0,0),min(x1,AW)),np.arange(max(y0,0),min(y1,AH)))
    if xs.size==0: continue
    c=np.stack([xs.ravel()+.5,ys.ravel()+.5],1)
    v0=q[1]-q[0]; v1=q[2]-q[0]; den=v0[0]*v1[1]-v0[1]*v1[0]
    if abs(den)<1e-9: continue
    r=c-q[0]; b1=(r[:,0]*v1[1]-r[:,1]*v1[0])/den; b2=(v0[0]*r[:,1]-v0[1]*r[:,0])/den; b0=1-b1-b2
    k=(b0>=-1e-6)&(b1>=-1e-6)&(b2>=-1e-6)
    if not k.any(): continue
    w=np.stack([b0[k],b1[k],b2[k]],1)
    out.append((c[k,1].astype(int),c[k,0].astype(int),w@UV[t],w@p,np.repeat(n[None],k.sum(),0)))
  if not out: return None
  return [np.concatenate(z) for z in zip(*out)]

def is_cross_wall(n): return abs(n[0])>0.5
felt=[b for b in U['batches'] if b['mat'] in ('felt','ceil_felt') and b['mode']=='lm']
others=[b for b in U['batches'] if b['mode']=='lm' and b not in felt]

# every texel another surface uses: never written
taken=np.zeros((AH,AW),bool)
for b in others:
  r=raster(b)
  if r: taken[r[0],r[1]]=True

# the felt's texels, by sheet
sheets={}
for b in felt:
  r=raster(b)
  if not r: continue
  py,px,uv,pos,nrm=r
  wall=np.abs(nrm[:,0])>0.5
  zone=b['zone']; key=('kit' if zone in ('kit','hall') else zone)
  for sel,name,coords in ((~wall,key,uv),(wall,key+':wall',np.stack([-pos[:,2],pos[:,1]],1))):
    if sel.any():
      s=sheets.setdefault(name,[[],[],[],[]])
      # the hall's flat strip runs under the kitchen ceiling where that was carried over the old drop (x < 120 in):
      # there it only takes the kitchen's light, and gives none
      src=~((zone=='hall')&(pos[sel][:,0]<120.5)&(pos[sel][:,1]>107.9)) if name=='kit' else np.ones(sel.sum(),bool)
      s[0].append(py[sel]); s[1].append(px[sel]); s[2].append(coords[sel]); s[3].append(src)

written=np.zeros((AH,AW),bool)
newv={k:v.copy() for k,v in lin.items()}
for name,(pys,pxs,cs,srcs) in sheets.items():
  py=np.concatenate(pys); px=np.concatenate(pxs); c=np.concatenate(cs); src=np.concatenate(srcs)
  keep=~taken[py,px]; py,px,c,src=py[keep],px[keep],c[keep],src[keep]
  lo=c.min(0)-4*SIGMA; gi=((c-lo)/CELL).round().astype(int); shape=tuple(gi.max(0)+int(8*SIGMA/CELL)+1)
  gs=gi[src]
  wsum=np.zeros(shape); np.add.at(wsum,(gs[:,0],gs[:,1]),1)
  sw=ndimage.gaussian_filter(wsum,SIGMA/CELL,mode='constant')
  for k in lin:
    for ch in range(3):
      vs=np.zeros(shape); np.add.at(vs,(gs[:,0],gs[:,1]),lin[k][py[src],px[src],ch])
      sv=ndimage.gaussian_filter(vs,SIGMA/CELL,mode='constant')
      newv[k][py,px,ch]=sv[gi[:,0],gi[:,1]]/np.maximum(sw[gi[:,0],gi[:,1]],1e-9)
  written[py,px]=True
  print(u,name,'texels',len(py))

# pad: fill a few texels around the felt's patches in the light map that nothing else uses, from the felt next to them
free=~taken
for _ in range(3):
  ring=ndimage.binary_dilation(written)&~written&free
  if not ring.any(): break
  cnt=ndimage.convolve(written.astype(float),np.ones((3,3)),mode='constant')
  for k in newv:
    for ch in range(3):
      s=ndimage.convolve(np.where(written,newv[k][...,ch],0),np.ones((3,3)),mode='constant')
      newv[k][...,ch]=np.where(ring,s/np.maximum(cnt,1),newv[k][...,ch])
  written|=ring

# encode the written texels: rgb * (m/255)^2 * range/255, m as small as the brightest channel allows
out={k:img[k].copy() for k in img}
for k,mk,ch in (('day','lm_day',0),('elec','lm_elec',1)):
  v=np.maximum(newv[k][written],0)
  m=np.clip(np.ceil(255*np.sqrt(v.max(1)/RNG[ch])),1,255)
  rgb=np.clip(np.round(v*255/((m[:,None]/255)**2*RNG[ch])),0,255)
  out[mk][written]=rgb; out['lm_m'][written,ch]=m
for k in out:
  Image.fromarray(out[k].astype(np.uint8)).save(f'{d}/{k}.png',optimize=True)
print(u,'felt light smoothed:',int(written.sum()),'texels written')
