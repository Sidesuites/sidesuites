"""Run after felt_ceiling.py and flush_ceiling.py. Usage: kitchen_walls.py <site root> <unit>.

The kitchen's stone covered whole walls. It stays only as the backsplash of the L counter: from the counter top
(36.75 in) to the felt line (62 in), along the long wall and along the end wall where the counter returns (from 86 in
out to the corner). Below that the wall is the walnut PVC panel; on the end wall, from 62 in up to the drywall with the
vent, felt. Every stone triangle is clipped to those regions (the surfaces are flat, so position, normal, texture
and baked-light coordinates are interpolated exactly) and goes into a new batch of its material; the stone batch is
replaced. The texture coordinates are in inches, the same for every wall material, so nothing else changes."""
import json,base64,struct,sys
root,u=sys.argv[1],sys.argv[2]
up=f'{root}/walkthrough/{u}/unit.json'; gp=f'{root}/walkthrough/{u}/geo.json'
U=json.load(open(up)); G=json.load(open(gp)); B=bytearray(base64.b64decode(G['b64']))
IN=0.0254; INF=1e9
TOP,FELT=36.75,62.0          # counter top, felt line (in)
RET=86.0                     # where the counter's return along the end wall starts (in from the long wall's far side)
st=[b for b in U['batches'] if b['mat']=='stone' and b['zone']=='kit']
assert len(st)==1 and st[0]['mode']=='lm', 'kitchen stone already changed?'
st=st[0]; nv=st['nv']
A=[list(struct.unpack_from('<3f',B,st['pos']+12*i))+list(struct.unpack_from('<3f',B,st['nrm']+12*i))
   +list(struct.unpack_from('<2f',B,st['uv']+8*i))+list(struct.unpack_from('<2f',B,st['uv2']+8*i)) for i in range(nv)]
idx=struct.unpack_from('<%dI'%st['ni'],B,st['idx'])
def regions(n):
  # (a, b) = (along the wall, height), both in inches; returns [(material, amin, amax, bmin, bmax)]
  if n[2]>0.9:      # the long wall behind the counter: a = x
    return lambda v:(v[0]/IN, v[1]/IN), [('walnut',-INF,INF,-INF,TOP),('stone',-INF,INF,TOP,INF)]
  if n[0]<-0.9:     # the end wall (bath partition): a = distance into the unit
    return lambda v:(-v[2]/IN, v[1]/IN), [('walnut',-INF,INF,-INF,TOP),('walnut',-INF,RET,TOP,FELT),
                                          ('stone',RET,INF,TOP,FELT),('felt',-INF,INF,FELT,INF)]
  raise SystemExit('unexpected stone face %r'%(n,))
def clip(poly,f,k,lo,hi):
  for keep in ((lambda q: f(q)[k]>=lo, lambda q: f(q)[k]-lo),(lambda q: f(q)[k]<=hi, lambda q: hi-f(q)[k])):
    ins,dist=keep; out=[]
    for i in range(len(poly)):
      p,q=poly[i],poly[(i+1)%len(poly)]
      if ins(p): out.append(p)
      if ins(p)!=ins(q):
        t=dist(p)/(dist(p)-dist(q)); out.append([p[j]+t*(q[j]-p[j]) for j in range(10)])
    poly=out
    if not poly: break
  return poly
pieces={}
for t in range(0,len(idx),3):
  tri=[A[v] for v in idx[t:t+3]]
  f,R=regions(tri[0][3:6])
  for mat,a0,a1,b0,b1 in R:
    poly=clip(clip(tri,f,0,a0,a1),f,1,b0,b1)
    if len(poly)>=3: pieces.setdefault(mat,[]).append(poly)
def put(blob):
  global B
  while len(B)%4: B+=b'\0'
  o=len(B); B+=blob; return o
new=[]
for mat,polys in pieces.items():
  V=[];I=[]
  for poly in polys:
    base=len(V); V+=poly
    for k in range(1,len(poly)-1): I+=[base,base+k,base+k+1]
  b=dict(st); b.update(mat=mat,nv=len(V),ni=len(I))
  b['pos']=put(b''.join(struct.pack('<3f',*v[0:3]) for v in V))
  b['nrm']=put(b''.join(struct.pack('<3f',*v[3:6]) for v in V))
  b['uv']=put(b''.join(struct.pack('<2f',*v[6:8]) for v in V))
  b['uv2']=put(b''.join(struct.pack('<2f',*v[8:10]) for v in V))
  b['idx']=put(struct.pack('<%dI'%len(I),*I))
  new.append(b)
k=U['batches'].index(st); U['batches'][k:k+1]=new
G['n']=len(B); U['geoBytes']=len(B); G['b64']=base64.b64encode(bytes(B)).decode()
json.dump(G,open(gp,'w'),separators=(',',':')); json.dump(U,open(up,'w'),separators=(',',':'))
print(u,{m:len(p) for m,p in pieces.items()},'pieces')
