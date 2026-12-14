"""Remove the kitchen's lowered ceiling (the drop over the kitchen in front of the bath wall) and put felt on the
ceiling except in the bath. Usage: felt_ceiling.py <site root> <unit>. Edits <unit>/geo.json and unit.json in place."""
import json,base64,struct,sys
root,u=sys.argv[1],sys.argv[2]
up=f'{root}/walkthrough/{u}/unit.json'; gp=f'{root}/walkthrough/{u}/geo.json'
U=json.load(open(up)); G=json.load(open(gp)); B=bytearray(base64.b64decode(G['b64']))
f=lambda o: struct.unpack_from('<f',B,o)[0]
def setf(o,v): struct.pack_into('<f',B,o,v)
bt={(b['mat'],b['zone']):b for b in U['batches'] if b['mat'] in('ceil','walnut','grille','grille_dark','stone')}
ck=bt[('ceil','kit')]
# the face of the drop toward the kitchen, and the tiled wall behind it
X0=min(f(ck['pos']+12*i) for i in range(ck['nv']) if f(ck['nrm']+12*i)<-0.9)
st=bt[('stone','kit')]; X1=max(f(st['pos']+12*i) for i in range(st['nv']))
YC=max(f(ck['pos']+12*i+4) for i in range(ck['nv']) if f(ck['nrm']+12*i+4)<-0.9)   # the flat ceiling (2.686)
assert abs(X0-2.438)<0.01 and abs(X1-3.048)<0.01 and abs(YC-2.686)<0.003, (X0,X1,YC)
moved=Counter=0
def each(b):
  for i in range(b['nv']): yield b['pos']+12*i, b['nrm']+12*i
n=0
for po,no in each(ck):
  if abs(f(po)-X0)<0.002: setf(po,X1); n+=1            # the drop's face and the ceiling's edge go back to the tiled wall
  if f(no+4)<-0.9 and f(po+4)<YC-0.002: setf(po+4,YC); n+=1   # the drop's underside goes up to the ceiling (now no width)
wh=bt[('walnut','hall')]
for po,no in each(wh):
  # only the drop's face toward the hall (at the bathroom wall's line, above the drop's underside) goes back to the
  # tiled wall; the entry-side wall and its cap stay where they are
  if abs(f(po)-X0)<0.002 and f(po+8)<-0.9 and f(po+4)>YC-0.6: setf(po,X1); n+=1
for k in (('grille','kit'),('grille_dark','kit')):       # the vent on the drop's face moves back with it
  for po,no in each(bt[k]): setf(po,f(po)+(X1-X0)); n+=1
G['b64']=base64.b64encode(bytes(B)).decode(); assert len(B)==G['n']
U['materials']['ceil_felt']=dict(U['materials']['felt'])
for b in U['batches']:
  if b['mat']=='ceil' and b['zone']!='bath': b['mat']='ceil_felt'
json.dump(G,open(gp,'w'),separators=(',',':')); json.dump(U,open(up,'w'),separators=(',',':'))
print(u,'vertices changed',n)

# The curved wall over the kitchen between the old drop's face and the tiled wall was hidden behind the drop, so its
# baked light was never drawn. Give that strip the light of the wall just in front of it (the same height, at X0).
U=json.load(open(up)); G=json.load(open(gp)); B=bytearray(base64.b64decode(G['b64']))
fk=[b for b in U['batches'] if b['mat']=='felt' and b['zone']=='kit'][0]
P=[struct.unpack_from('<3f',B,fk['pos']+12*i) for i in range(fk['nv'])]
T=[list(struct.unpack_from('<2f',B,fk['uv2']+8*i)) for i in range(fk['nv'])]
far=[i for i in range(fk['nv']) if P[i][2]<-1.73]
uX1=sorted(T[i][0] for i in far if abs(P[i][0]-X1)<0.002)[0]
strip=[i for i in far if abs(P[i][0]-X1)<0.002 or (abs(P[i][0]-X0)<0.002 and abs(T[i][0]-uX1)<0.05)]
col=sorted((P[i][1],T[i]) for i in far if abs(P[i][0]-X0)<0.002 and abs(T[i][0]-uX1)>0.05)
assert col and len(strip)>=40, (len(col),len(strip))
def at(y):
  if y<=col[0][0]: return col[0][1]
  for (y0,t0),(y1,t1) in zip(col,col[1:]):
    if y0<=y<=y1:
      k=0 if y1==y0 else (y-y0)/(y1-y0); return [t0[0]+k*(t1[0]-t0[0]), t0[1]+k*(t1[1]-t0[1])]
  return col[-1][1]
for i in strip: struct.pack_into('<2f',B,fk['uv2']+8*i,*at(P[i][1]))
G['b64']=base64.b64encode(bytes(B)).decode(); json.dump(G,open(gp,'w'),separators=(',',':'))
print(u,'relit',len(strip),'vertices of the hidden strip')

# Above the old drop the curved wall stopped at X0 (nothing was built behind the drop). Stretch the kitchen's piece of
# curved wall from X0 to the tiled wall above the drop's old underside: from its last row below it, so it overlaps the
# strip that was always there instead of leaving a sliver open.
U=json.load(open(up)); G=json.load(open(gp)); B=bytearray(base64.b64decode(G['b64']))
P=[struct.unpack_from('<3f',B,fk['pos']+12*i) for i in range(fk['nv'])]
T=[struct.unpack_from('<2f',B,fk['uv2']+8*i) for i in range(fk['nv'])]
own=[i for i in far if abs(P[i][0]-X0)<0.002 and i not in strip]
YD=2.153
ystart=max(P[i][1] for i in own if P[i][1]<YD-0.001)
moved=[i for i in own if P[i][1]>=ystart-1e-4]
for i in moved: struct.pack_into('<f',B,fk['pos']+12*i,X1)
G['b64']=base64.b64encode(bytes(B)).decode(); json.dump(G,open(gp,'w'),separators=(',',':'))
print(u,'curved wall stretched over the old drop:',len(moved),'vertices from y',round(ystart,3))
