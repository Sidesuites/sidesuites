"""Usage: entry_window.py <site root> <unit>. Run once; it refuses files it has already changed.

The entry wall's window is W1 of plan set DD-11 (A-101 window schedule): a 5'-0" x 4'-0" horizontal sliding window,
the same window as W2 in the back wall, sill at 2'-10" and head at 6'-10" above the floor, its frame from 4 1/2" to
5'-4 1/2" from the Side A wall. The model had a narrow glass panel to the floor there (32 to 65 in from Side A).

This takes that panel out, cuts the opening of W1 in the wall's inside and outside faces, and copies the back wall's
window assembly (the fill below the sill inside and out, the reveals, casing, frame, sashes, glass and handles) onto
the entry wall, mirrored through the wall and moved along it to W1's place. The copied pieces carry vertex light; it
is scaled by how much brighter the entry wall is than the back wall where each window stands. The walking colliders
are unchanged: the entry wall was already solid there."""
import json,base64,struct,sys
import numpy as np

root,u=sys.argv[1],sys.argv[2]
up=f'{root}/walkthrough/{u}/unit.json'; gp=f'{root}/walkthrough/{u}/geo.json'
U=json.load(open(up)); G=json.load(open(gp)); B=bytearray(base64.b64decode(G['b64']))
assert not U.get('entryWindowW1'), 'already done'
IN=0.0254
XI=0.4                      # inside face of the entry wall (in)
XO=-6.8                     # outside face
D0,D1=4.5,64.5              # W1's frame along the wall, from Side A (in)
HOLE=(D0,65.0,0.8,82.8)     # opening cut in the wall faces: d0,d1,y0,y1 (to the old panel's edge on the door side)

def arr(b,key,c,n=None): return np.frombuffer(bytes(B),np.float32,(n or b['nv'])*c,b[key]).reshape(-1,c).copy()
def idx(b): return np.frombuffer(bytes(B),np.uint32,b['ni'],b['idx']).reshape(-1,3).copy()
def put(a):
  global B
  while len(B)%4: B+=b'\0'
  off=len(B); B+=np.ascontiguousarray(a).tobytes(); return off
VATTR={'lm':[('pos',3),('nrm',3),('uv',2),('uv2',2)],'vtx':[('pos',3),('nrm',3),('uv',2),('cday',3),('celec',3)]}
def attrs(b): return [(k,c) for k,c in VATTR[b['mode']] if k in b]
def write(b,A,I):
  for k,c in attrs(b): b[k]=put(A[k].astype(np.float32))
  b['nv']=len(A['pos']); b['idx']=put(I.astype(np.uint32).ravel()); b['ni']=I.size

# -- the back wall's window assembly: the batches that lie wholly in the back wall's opening
L=U['L']; XB=None
for b in U['batches']:
  if b['mat']=='glass':
    P=arr(b,'pos',3)/IN
    if P[:,0].min()>L-6: back_glass=b; XB=None
walls=[b for b in U['batches'] if b['mat']=='walnut' and b['mode']=='lm']
for b in walls:
  P=arr(b,'pos',3)/IN
  xs=P[:,0][P[:,0]>L-3]
  if len(xs): XB=float(np.round(np.median(xs),2))
assert XB and abs(XB-(L-0.3))<0.2, XB
assembly=[]
for b in U['batches']:
  if b['mode']!='vtx': continue
  P=arr(b,'pos',3)/IN
  if P[:,0].min()>XB-2 and P[:,0].max()<XB+9 and -P[:,2].max()>36.5 and -P[:,2].min()<99.5 and P[:,1].min()>0.5:
    assembly.append(b)
assert sorted(b['mat'] for b in assembly)==['glass','nickel','siding','trim','walnut','winframe'], [b['mat'] for b in assembly]
# the back window's frame runs 38..98 in; W1's runs D0..D1
SHIFT=D0-38.0
MX=XB+XI                     # x' = MX - x (mirror through the wall, inside face onto inside face)

# -- light: the entry wall vs the back wall, from the walls' light maps near each window
from PIL import Image
im={k:np.array(Image.open(f'{root}/walkthrough/{u}/{k}.png').convert('RGB')).astype(np.float64) for k in ('lm_day','lm_elec','lm_m')}
AW,AH=U['atlas']; RNG=U['range']
def lmval(uv2,ch):
  x=int(min(max(uv2[0]*AW,0),AW-1)); y=int(min(max(uv2[1]*AH,0),AH-1))
  key='lm_day' if ch==0 else 'lm_elec'
  return im[key][y,x]*(im['lm_m'][y,x,ch]/255)**2*RNG[ch]/255
def wall_light(xplane,d0,d1,y0,y1):
  s=np.zeros((2,3)); n=0
  for b in walls:
    P=arr(b,'pos',3)/IN; T=arr(b,'uv2',2)
    for t in idx(b):
      p=P[t]
      if np.all(np.abs(p[:,0]-xplane)<0.05):
        c=p.mean(0); d=-c[2]
        if d0<=d<=d1 and y0<=c[1]<=y1:
          uv=T[t].mean(0); s[0]+=lmval(uv,0); s[1]+=lmval(uv,1); n+=1
  return s/max(n,1),n
le,ne=wall_light(XI,0,70,0,108); lb,nb=wall_light(XB,20,116,0,108)
assert ne>3 and nb>3, (ne,nb)
scale=le/np.maximum(lb,1e-6)
print(u,'light scale entry/back: day',np.round(scale[0],2),'elec',np.round(scale[1],2))

# -- take the old panel out: its glass, casing and frame, and the outside reveals of its opening
drop=[]
for b in U['batches']:
  P=arr(b,'pos',3)/IN
  if b['mat'] in ('glass','trim','winframe') and P[:,0].max()<1 and -P[:,2].min()>31.5 and -P[:,2].max()<65.5:
    drop.append(b)
assert sorted(b['mat'] for b in drop)==['glass','trim','winframe'], [b['mat'] for b in drop]
U['batches']=[b for b in U['batches'] if b not in drop]

# -- cut W1's opening in the wall's inside face (walnut) and outside face (siding)
def clip(poly,axis,val,keep_below):
  out=[]
  for i in range(len(poly)):
    a,b=poly[i],poly[(i+1)%len(poly)]
    ina=(a['p'][axis]<=val) if keep_below else (a['p'][axis]>=val)
    inb=(b['p'][axis]<=val) if keep_below else (b['p'][axis]>=val)
    if ina: out.append(a)
    if ina!=inb:
      t=(val-a['p'][axis])/(b['p'][axis]-a['p'][axis])
      out.append({k:a[k]+(b[k]-a[k])*t for k in a})
  return out
def cut_face(b,xplane,old_box=None):
  """remove the hole from the triangles on the plane x = xplane; with old_box, also drop the old opening's reveals"""
  A={k:arr(b,k,c) for k,c in attrs(b)}; I=idx(b); P=A['pos']/IN
  d0,d1,y0,y1=HOLE
  keep=[]; newv={k:[] for k in A}; newi=[]
  for t in I:
    p=P[t]
    if old_box is not None:
      dd=-p[:,2]
      if np.all((dd>31.9)&(dd<65.1)) and not np.all(np.abs(p[:,0]-xplane)<0.05) and p[:,0].max()<0:
        continue                                   # a reveal of the old opening
    if not np.all(np.abs(p[:,0]-xplane)<0.05): keep.append(t); continue
    dd=-p[:,2]
    if dd.max()<=d0 or dd.min()>=d1 or p[:,1].max()<=y0 or p[:,1].min()>=y1: keep.append(t); continue
    poly=[{**{k:A[k][i].astype(np.float64) for k in A},'p':np.array([-P[i,2],P[i,1]])} for i in t]
    # the parts outside the hole: d<d0 ; d>d1 ; d0..d1 below y0 ; d0..d1 above y1
    parts=[clip(poly,0,d0,True),clip(poly,0,d1,False)]
    mid=clip(clip(poly,0,d0,False),0,d1,True)
    if mid: parts+= [clip(mid,1,y0,True),clip(mid,1,y1,False)]
    for q in parts:
      if len(q)<3: continue
      base=len(A['pos'])+len(newv['pos'])
      for v in q:
        for k in A: newv[k].append(v[k])
      for j in range(1,len(q)-1): newi.append([base,base+j,base+j+1])
  for k in A:
    if newv[k]: A[k]=np.concatenate([A[k],np.array(newv[k])])
  I2=np.array(keep+newi,dtype=np.uint32).reshape(-1,3)
  write(b,A,I2)
def on_plane(b,xplane):
  P=arr(b,'pos',3)/IN
  return sum(1 for t in idx(b) if np.all(np.abs(P[t][:,0]-xplane)<0.05) and np.linalg.norm(np.cross(P[t[1]]-P[t[0]],P[t[2]]-P[t[0]]))>1e-6)
inside=[b for b in walls if b['zone']=='kit' and on_plane(b,XI)>50]
outside=[b for b in U['batches'] if b['mat']=='siding' and b['zone']=='ext' and on_plane(b,XO)>20]
assert len(inside)==1 and len(outside)==1, (len(inside),len(outside))
cut_face(inside[0],XI); cut_face(outside[0],XO,old_box=True)

# -- copy the back window's assembly onto the entry wall
for b in assembly:
  A={k:arr(b,k,c) for k,c in attrs(b)}; I=idx(b)
  p=A['pos']; p[:,0]=MX*IN-p[:,0]; p[:,2]=p[:,2]-SHIFT*IN
  A['nrm'][:,0]*=-1
  for k,ch in (('cday',0),('celec',1)):
    if k in A: A[k]=A[k]*scale[ch]
  nb=dict(b); nb['zone']='kit'; nb.pop('group',None)
  write(nb,A,I[:,::-1])
  U['batches'].append(nb)

G['b64']=base64.b64encode(bytes(B)).decode(); G['n']=len(B); U['geoBytes']=len(B)
U['entryWindowW1']=True
json.dump(G,open(gp,'w'),separators=(',',':')); json.dump(U,open(up,'w'),separators=(',',':'))
print(u,'entry window W1: removed',len(drop),'batches of the old panel, copied',len(assembly),'from the back wall')
