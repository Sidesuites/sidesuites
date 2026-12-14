"""Run last (after kitchen_walls.py). Usage: felt_seamless.py <site root> <unit>.

Lays the felt's texture out as one sheet over the curve and the flat ceiling, so the grooves and the felt's mottling
run on without a break where the sections meet:
- along the unit, u is the distance from the entry end (in), everywhere (the curve's strip stretched over the old
  kitchen drop kept its old u);
- across, v is the distance along the surface from the near side's felt line: up the near curve (as it was), then on
  across the flat ceiling (it counted from the other side before), then down the far curve (it counted up from its own
  felt line before). The hall's flat strip already followed this rule.
Walls across the unit (the kitchen end wall, the vent wall) keep their own flat layout."""
import json,base64,struct,sys
root,u=sys.argv[1],sys.argv[2]
up=f'{root}/walkthrough/{u}/unit.json'; gp=f'{root}/walkthrough/{u}/geo.json'
U=json.load(open(up)); G=json.load(open(gp)); B=bytearray(base64.b64decode(G['b64']))
IN=0.0254; YTOP=2.743
def used(b):
  """Vertices of the batch's real (non-degenerate) triangles that are not on a wall across the unit."""
  I=struct.unpack_from('<%dI'%b['ni'],B,b['idx']); out=set()
  for t in range(0,len(I),3):
    P=[struct.unpack_from('<3f',B,b['pos']+12*i) for i in I[t:t+3]]
    e1=[P[1][k]-P[0][k] for k in range(3)]; e2=[P[2][k]-P[0][k] for k in range(3)]
    n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]]; m=sum(c*c for c in n)**.5
    if m<1e-9 or abs(n[0])/m>0.5: continue
    out.update(I[t:t+3])
  return out
bs=[b for b in U['batches'] if b['mat'] in ('felt','ceil_felt')]
def verts(b):
  for i in sorted(used(b)):
    yield (b['pos']+12*i, b['nrm']+12*i, b['uv']+8*i)
# the curve's v at its top (the same on both sides as built) and where the flat ceiling runs across
vt=set(); d0=1e9; d1=-1e9
for b in bs:
  for po,no,uo in verts(b):
    x,y,z=struct.unpack_from('<3f',B,po); nx,ny,nz=struct.unpack_from('<3f',B,no); d=-z/IN
    if abs(nx)>0.5: continue
    if y>YTOP-0.0005 and ny<-0.9 and b['mat']=='ceil_felt': d0=min(d0,d); d1=max(d1,d)
for b in bs:
  if b['mat']!='felt': continue
  for po,no,uo in verts(b):
    x,y,z=struct.unpack_from('<3f',B,po); nx,ny,nz=struct.unpack_from('<3f',B,no); d=-z/IN
    if abs(nx)<0.5 and y>YTOP-0.0005 and abs(d-d0)<0.05: vt.add(round(struct.unpack_from('<f',B,uo+4)[0],3))
assert len(vt)==1 and d0<d1, (vt,d0,d1)
VT=vt.pop(); W=d1-d0; MID=(d0+d1)/2
n=0; done=set()
for b in bs:
  for po,no,uo in verts(b):
    x,y,z=struct.unpack_from('<3f',B,po); nx=struct.unpack_from('<f',B,no)[0]; d=-z/IN
    if abs(nx)>0.5 or uo in done: continue        # a wall across the unit keeps its own layout
    done.add(uo); v=struct.unpack_from('<f',B,uo+4)[0]
    if y>YTOP-0.0005 and d0-0.05<=d<=d1+0.05: v=VT+(d-d0)       # the flat ceiling (and the curve's top rows)
    elif d>MID: v=VT+W+(VT-v)                                     # the far curve, continued down from the flat
    struct.pack_into('<2f',B,uo,x/IN,v); n+=1
G['b64']=base64.b64encode(bytes(B)).decode()
json.dump(G,open(gp,'w'),separators=(',',':'))
print(u,'felt laid out as one sheet:',n,'vertices; curve top v %.3f, flat %.1f..%.1f in'%(VT,d0,d1))
