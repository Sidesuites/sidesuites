"""Run after felt_ceiling.py. Usage: flush_ceiling.py <site root> <unit>. Edits <unit>/geo.json and unit.json in place.

1. The flat strip of ceiling between the two curves sat 2.25 in below the top of the curved felt, with a small lip at
   each side, so it read as a dropped ceiling. It goes up to the top of the curve: one flush surface. The tops of the
   walls under it go up with it, and so do the ceiling lights and smoke alarms (and the lights' entries).
2. The kitchen's wall above the tile, where the vent is, is felt like the wall beside it: its triangles move to a batch
   of their own with the felt's texture laid flat on the wall (in inches, grooves level, as on the other felt walls). The new batch reuses the vertices; only its index list is
   added at the end of the geometry."""
import json,base64,struct,sys
root,u=sys.argv[1],sys.argv[2]
up=f'{root}/walkthrough/{u}/unit.json'; gp=f'{root}/walkthrough/{u}/geo.json'
U=json.load(open(up)); G=json.load(open(gp)); B=bytearray(base64.b64decode(G['b64']))
assert 'ceil_felt' in U['materials'], 'run felt_ceiling.py first'
YF,YT=2.686,2.743                       # the flat strip and the top of the curve (m)
ZA,ZB=-2.6925,-0.7615                   # the flat strip's sides
ceil=[b for b in U['batches'] if b['mat']=='ceil_felt']
assert all(any(abs(struct.unpack_from('<f',B,b['pos']+12*i+4)[0]-YT)<1e-3 for i in range(b['nv'])) for b in ceil)
D=YT-YF; INCH=0.0254
movers={'fixture','led','led_green'}    # what hangs on the flat ceiling: lights, smoke alarms
n=0
for b in U['batches']:
  for i in range(b['nv']):
    o=b['pos']+12*i; x,y,z=struct.unpack_from('<3f',B,o)
    if not (ZA-1e-3<=z<=ZB+1e-3): continue
    if b['mat'] in movers:
      if y>2.6: struct.pack_into('<f',B,o+4,y+D); n+=1
    elif abs(y-YF)<0.0008: struct.pack_into('<f',B,o+4,YT); n+=1
for L in U['lights']:
  if not L['ext'] and L['n']==[0,0,-1] and abs(L['pos'][2]-104.75)<0.01: L['pos'][2]=round(L['pos'][2]+D/INCH,2)
for zn in U['zones']:
  if abs(zn['box'][5]-105.75)<0.01: zn['box'][5]=108
# 2. the wall above the kitchen tile: felt
ck=[b for b in U['batches'] if b['mat']=='ceil_felt' and b['zone']=='kit'][0]
xs=[struct.unpack_from('<f',B,ck['pos']+12*i)[0] for i in range(ck['nv'])]
XW=max(xs)                              # the wall above the tile: every triangle of the batch in its plane
idx=list(struct.unpack_from('<%dI'%ck['ni'],B,ck['idx']))
wall=[]
for t in range(0,ck['ni'],3):
  tri=idx[t:t+3]
  if all(abs(xs[v]-XW)<0.001 for v in tri): wall+=tri; idx[t:t+3]=[tri[0]]*3     # out of the felt batch (no area)
assert len(wall)>=30, len(wall)
struct.pack_into('<%dI'%ck['ni'],B,ck['idx'],*idx)
# The wall's triangles share some corner vertices with the ceiling, whose normals and baked light are the ceiling's.
# The drywall batch gets its own copy of the vertices: those on the wall that belong to the ceiling take the wall's
# normal and the baked light of the nearest true wall vertex.
nv=ck['nv']
P=[struct.unpack_from('<3f',B,ck['pos']+12*i) for i in range(nv)]
N=[list(struct.unpack_from('<3f',B,ck['nrm']+12*i)) for i in range(nv)]
T=[list(struct.unpack_from('<2f',B,ck['uv2']+8*i)) for i in range(nv)]
true=[i for i in range(nv) if abs(P[i][0]-XW)<0.001 and N[i][0]<-0.9]
for i in set(wall):
  if N[i][0]>=-0.9:
    j=min(true,key=lambda k:(P[k][1]-P[i][1])**2+(P[k][2]-P[i][2])**2)
    N[i]=[-1.0,0.0,0.0]; T[i]=T[j]
def put(blob):
  global B
  while len(B)%4: B+=b'\0'
  o=len(B); B+=blob; return o
nb=dict(ck)
nb['pos']=put(B[ck['pos']:ck['pos']+12*nv])
nb['nrm']=put(b''.join(struct.pack('<3f',*n) for n in N))
nb['uv']=put(b''.join(struct.pack('<2f',p[2]/INCH,p[1]/INCH) for p in P))
nb['uv2']=put(b''.join(struct.pack('<2f',*t) for t in T))
nb.update(mat='felt',ni=len(wall),idx=put(struct.pack('<%dI'%len(wall),*wall)))
U['batches'].insert(U['batches'].index(ck)+1,nb)
G['n']=len(B); U['geoBytes']=len(B); G['b64']=base64.b64encode(bytes(B)).decode()
json.dump(G,open(gp,'w'),separators=(',',':')); json.dump(U,open(up,'w'),separators=(',',':'))
print(u,'raised',n,'vertices by %.1f in;'%(D/INCH),'drywall wall triangles',len(wall)//3)
