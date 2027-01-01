# Where cars park in Provincetown. Run in docs/provincetown of the archive:  python <this file> <src/levels/town/data/parking.json>
# The big lot at the wharf has its rows from the satellite picture (looked at and measured, nothing copied); the small lots are filled from their outline on OpenStreetMap.
import json,math,sys
D=json.load(open('data/numbers.json'));O=D['origin'];kx=111319.49*math.cos(math.radians(O[1]));ky=111132.
xz=lambda lo,la:((lo-O[0])*kx,-(la-O[1])*ky)
E=json.load(open('data/osm_ground.json'))['elements'];lots=[[xz(n['lon'],n['lat']) for n in w['geometry']] for w in E if w['type']=='way' and 'geometry' in w and (w.get('tags') or {}).get('amenity')=='parking']
town=json.load(open(sys.argv[1].replace('parking.json','town.json')));X0,Z0,w_,h_=town['rect']
W,L=2.72,5.3;S=[]   # one stall: [x, z, yaw of the car's nose, lot number, 1 = along the curb]
def inside(p,q):
    r=False;j=len(q)-1
    for i in range(len(q)):
        a,b=q[i],q[j]
        if (a[1]>p[1])!=(b[1]>p[1]) and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]: r=not r
        j=i
    return r
def boxes():
    for h in town['houses']:
        c,s=math.cos(h[2]),math.sin(h[2])
        for p in h[10]: yield h[0]+p[0]*c+p[1]*s,h[1]-p[0]*s+p[1]*c,p[2],p[3],c,s
B=list(boxes())
def free(x,z,r=1.9):
    for bx,bz,hx,hz,c,s in B:
        dx,dz=x-bx,z-bz
        if abs(dx*c-dz*s)<hx+r and abs(dx*s+dz*c)<hz+r: return False
    return True
def put(x,z,yaw,k,poly=None,along=0):
    s,c=math.sin(yaw),math.cos(yaw);hw,hl=(W/2-.25,L/2-.5)
    if poly and not all(inside((x+s*b*hl+c*a*hw,z+c*b*hl-s*a*hw),poly) for a in(-1,1) for b in(-1,1)): return
    if not free(x,z) or any(math.hypot(x-t[0],z-t[1])<2.3 for t in S): return
    S.append([round(x,2),round(z,2),round(yaw,3),k,along])
# the wharf
P=lambda x,y:(266+(x-1615)*.0871,38.5+(y-470)*.0871)
def row(a,b,both):
    a,b=P(*a),P(*b);l=math.dist(a,b);d=((b[0]-a[0])/l,(b[1]-a[1])/l);n=(-d[1],d[0]);k=int(l/W)
    for i in range(k):
        c=(a[0]+d[0]*(i+.5)*W,a[1]+d[1]*(i+.5)*W)
        for s in((1,-1) if both else (1,)): put(c[0]+n[0]*s*L/2,c[1]+n[1]*s*L/2,math.atan2(-n[0]*s,-n[1]*s),0)
row((455,105),(75,545),False);row((690,170),(205,745),True);row((925,200),(345,895),True);row((1135,290),(560,985),True);row((1325,410),(800,1040),True)
big=len(S)
# the small ones
k=0
for q in lots:
    q=q[:-1] if q[0]==q[-1] else q;cx=sum(p[0] for p in q)/len(q);cz=sum(p[1] for p in q)/len(q)
    if not(X0+30<cx<X0+w_-60 and Z0+30<cz<Z0+h_-60) or any(math.hypot(cx-a,cz-b)<14 for a,b in((192,39),(299,215),(180,104),(203,55))): continue
    if inside((200,40),q): continue
    k+=1;e=max(((math.dist(q[i],q[(i+1)%len(q)]),i) for i in range(len(q))));a,b=q[e[1]],q[(e[1]+1)%len(q)];d=((b[0]-a[0])/e[0],(b[1]-a[1])/e[0]);n=(-d[1],d[0])
    U=[(p[0]-a[0])*d[0]+(p[1]-a[1])*d[1] for p in q];V=[(p[0]-a[0])*n[0]+(p[1]-a[1])*n[1] for p in q];u0,u1,v0,v1=min(U),max(U),min(V),max(V);h=v1-v0;yaw=math.atan2(n[0],n[1])
    at=lambda u,v:(a[0]+d[0]*u+n[0]*v,a[1]+d[1]*u+n[1]*v)
    if h<4.6:   # a strip along the curb
        g=6.1;m=int((u1-u0)/g)
        for i in range(m): put(*at(u0+(u1-u0-m*g)/2+(i+.5)*g,(v0+v1)/2),math.atan2(d[0],d[1]),k,None,1)
        continue
    rows=[(v0+L/2+.15,-1)];v=v0+L+5.8
    while v+L<=v1+.6: rows.append((v+L/2,1));rows.append((v+L*1.5,-1));v+=2*L+5.8
    if h>L*2+4.2 and (len(rows)<2 or v1-rows[-1][0]>L*1.5+4.2): rows.append((v1-L/2-.15,1))
    m=int((u1-u0)/W)
    for v,s in rows:
        for i in range(m): put(*at(u0+(i+.5)*(u1-u0)/m,v),yaw+(math.pi if s<0 else 0),k,q)
json.dump(S,open(sys.argv[1],'w'),separators=(',',':'));print('wharf',big,'small',len(S)-big,'lots',k)
from PIL import Image,ImageDraw
im=Image.open(sys.argv[1].replace('parking.json','ways.png')).convert('RGB').resize((int(w_*3),int(h_*3)));g=ImageDraw.Draw(im);Q=lambda x,z:((x-X0)*3,(z-Z0)*3)
for bx,bz,hx,hz,c,s in B: g.polygon([Q(bx+a*c+b*s,bz-a*s+b*c) for a,b in((-hx,-hz),(hx,-hz),(hx,hz),(-hx,hz))],fill=(120,110,100))
for x,z,y,_,al in S:
    s,c=math.sin(y),math.cos(y);g.polygon([Q(x+s*b+c*a,z+c*b-s*a) for a,b in((-.9,-2.3),(.9,-2.3),(0,2.6))],fill=(255,255,0))
for x,z,hh,r in town['trees']: g.ellipse([*Q(x-.8,z-.8),*Q(x+.8,z+.8)],fill=(0,160,0))
im.crop((int((-140-X0)*3),int((-280-Z0)*3),int((340-X0)*3),int((140-Z0)*3))).save('F:/APP/CatExplorer-archive/old-builds/w/parkmap.png')
