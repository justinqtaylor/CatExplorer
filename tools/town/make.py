# Packs the stretch of Provincetown for the game (Level 6). Run in docs/provincetown of the archive after plan.py and houses.py:
#   python <this file> <out folder>
# Game metres: x = east, y = up, z = south, middle = Town Hall. Sea level 0 = NAVD88.
import json,math,sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from collections import deque
OUT=sys.argv[1];X0,X1,Z0,Z1=-440,440,-440,580   # the stretch
D=json.load(open('data/numbers.json'));O=D['origin'];kx=111319.49*math.cos(math.radians(O[1]));ky=111132.
xz=lambda lo,la:((lo-O[0])*kx,-(la-O[1])*ky)
G=np.load('data/ground.npy')[::-1]   # rows now run from north to south, 2 m, first cell x -1100, z -1500
i0,j0=(X0+1100)//2,(Z0+1500)//2;W,H=(X1-X0)//2+1,(Z1-Z0)//2+1;g=G[j0:j0+H,i0:i0+W].astype(float).copy()
def blur(a,n=1):
    for _ in range(n):
        p=np.pad(a,1,mode='edge');a=(p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:]+4*p[1:-1,1:-1])/8
    return a
g=np.where(np.isnan(g),-1.4,g);med=np.median(np.stack([np.pad(g,1,mode='edge')[1+a:H+1+a,1+b:W+1+b] for a in(-1,0,1) for b in(-1,0,1)]),0);g=np.where(np.abs(g-med)>.6,med,g);g=blur(g,2)
sea=np.zeros((H,W),bool);q=deque([(H-1,W-1)]);sea[H-1,W-1]=True
while q:
    j,i=q.popleft()
    for a,b in((j+1,i),(j-1,i),(j,i+1),(j,i-1)):
        if 0<=a<H and 0<=b<W and not sea[a,b] and g[a,b]<.35: sea[a,b]=True;q.append((a,b))
dist=np.where(sea,1e9,0.)
for _ in range(2):   # rough distance to the shore, both ways
    for j in range(H):
        for i in range(W):
            if dist[j,i]: dist[j,i]=min(dist[j,i],(dist[j-1,i] if j else 1e9)+2,(dist[j,i-1] if i else 1e9)+2)
    dist=dist[::-1,::-1]
g=np.where(sea,np.minimum(g,.35-np.minimum(dist*.045,4.5)),g);g=blur(g,1);np.round(g*100).astype('<i2').tofile(OUT+'/ground.bin')
print('ground',W,H,g.min().round(2),g.max().round(2),'sea',round(sea.mean(),2))
# what lies on the ground, 0.5 m: red road, green brick, blue other paving, painted four times finer
s=8;im=Image.new('RGB',((X1-X0)*s//2,(Z1-Z0)*s//2));d=ImageDraw.Draw(im);P=lambda p:((p[0]-X0)*s/2,(p[1]-Z0)*s/2)
def road(l,w,c):
    l=[P(p) for p in l];r=w*s/4;d.line(l,fill=c,width=int(r*2),joint='curve')
    for x,y in l: d.ellipse([x-r,y-r,x+r,y+r],fill=c)
E=json.load(open('data/osm_ground.json'))['elements'];ways=[(w['tags'],[xz(n['lon'],n['lat']) for n in w['geometry']]) for w in E if w['type']=='way' and 'geometry' in w and w.get('tags')]
hw=lambda t:t.get('highway')
def nudge(p):   # by the square at the pier the drawn line runs along the houses; in the photos the road lies more to the harbor
    k=max(0,1-math.hypot(p[0]-187,p[1]+94)/17);return(p[0]+1.5*k,p[1]+1.25*k)
main=[(t,[nudge(p) for p in l]) for t,l in ways if t.get('name') in('Commercial Street','Bradford Street') and hw(t)]
for t,l in ways:
    if t.get('amenity')=='parking' and l[0]==l[-1]: d.polygon([P(p) for p in l],fill=(0,0,255))
# courts and squares seen in the photos. i = photo point along the street (street.js has the same list), o = meters from its middle, + toward the harbor
PT=[(-57.8,156.1),(-50.5,144.2),(-43.7,132),(-36.9,119.7),(-30,107.6),(-21.8,96.2),(-13.5,84.9),(-5.3,73.7),(3,62.3),(12.3,51.9),(21.6,41.4),(31.1,31.2),(40.9,21.1),(50.7,11.2),(60.6,1.2),(71.6,-7.4),(82.9,-15.6),(94.9,-22.8),(107,-29.9),(119,-37),(131.1,-44.1),(143,-51.5),(153.9,-60.2),(164.3,-69.6),(173.8,-79.9),(183.6,-90),(192.5,-100.7),(200.8,-112.1),(209.6,-122.9)]
def al(i,o):
    k=max(0,min(len(PT)-2,math.floor(i)));p,q=PT[k],PT[k+1];l=math.dist(p,q);dx,dz=(q[0]-p[0])/l,(q[1]-p[1])/l;t=i-k;return(p[0]+(q[0]-p[0])*t-dz*o,p[1]+(q[1]-p[1])*t+dx*o)
def court(i0,i1,o0,o1,c): d.polygon([P(al(i0+(i1-i0)*k/6,o0)) for k in range(7)]+[P(al(i1-(i1-i0)*k/6,o1)) for k in range(7)],fill=c)
G_,B_=(0,255,0),(0,0,255)
hx,hz,ht=4.5,-2.4,-.77;hall=lambda x,z:P((hx+x*math.cos(ht)+z*math.sin(ht),hz-x*math.sin(ht)+z*math.cos(ht)))
# the middle of town is paved from house to house, with a few lawns
def middle():
    d.polygon([P(al(k/2,-13)) for k in range(-1,57)]+[P(al(k/2,13)) for k in range(56,-2,-1)],fill=(0,0,255))
    for c in((3.25,4.62,-6,-14),(2.55,3.1,-5.2,-14)): court(*c,(0,0,0))
    d.polygon([hall(19,-16.5),hall(33,-16.5),hall(33,16.5),hall(19,16.5)],fill=(0,0,0))
middle()
for t,l in main: road(l,9.4 if t['name'][0]=='C' else 8.6,(0,255,0))
for t,l in ways:
    if hw(t) in('footway','path','steps','pedestrian'): road(l,1.8,(0,110,0) if hw(t)=='path' else (0,255,0))
    elif hw(t) and t.get('name') not in('Commercial Street','Bradford Street'): road(l,3.2 if hw(t)=='service' else 4.6,(0,0,255))
for c in((3.1,3.8,-3,-12,G_),(4.75,6.1,-3,-13.5,G_),(6.1,7.65,-3,-11.5,G_),(-.9,.7,3,15,B_),(2,3.5,3,9,B_),(5.95,7.2,3,18,B_),(21.6,22.4,3,14,G_),(23,24,3,20,G_),(25.4,26.7,3,11,G_),(14.6,15.8,-3,-9,G_)): court(*c)
d.polygon([hall(33,-17),hall(41,-17),hall(41,17),hall(33,17)],fill=G_);d.polygon([hall(19,-3.7),hall(34,-3.7),hall(34,3.7),hall(19,3.7)],fill=G_)
for t,l in main: road(l,5.6 if t['name'][0]=='C' else 6.6,(255,0,0))
im=im.resize(((X1-X0)*2,(Z1-Z0)*2),Image.BOX).filter(ImageFilter.GaussianBlur(.9));im.save(OUT+'/ways.png',optimize=True)
# houses
S=[l for _,l in main];seg=np.array([a+b for l in S for a,b in zip(l,l[1:])])
def near(p):
    a=seg[:,:2];v=seg[:,2:]-a;t=np.clip(((p-a)*v).sum(1)/np.maximum((v*v).sum(1),1e-9),0,1);c=a+v*t[:,None];e=np.hypot(*(c-p).T);k=e.argmin();return c[k],e[k],k
name=[t['name'][0] for t,l in main for _ in l[1:]];B=[];n=0
KIND=dict(flat=0,x=1,y=2,hip=3)
for h in json.load(open('data/houses.json')):
    m=np.array([h['mid'][0],-h['mid'][1]])
    if not(X0+4<m[0]<X1-4 and Z0+4<m[1]<Z1-4): continue
    c,e,k=near(m);use=(h['use'] or '')+' '+(h['style'] or '');shop=int(any(w in use.upper() for w in('STORE','C/I/M','RESTAUR','MU-','RETAIL','COMM','SHOP')))
    num=''.join(ch for ch in (h['addr'] or '').split(' ')[0] if ch.isdigit());B.append([round(m[0],2),round(m[1],2),h['turn'],h['base'],round(math.atan2(c[0]-m[0],c[1]-m[1]),3),round(float(e),1),'CB'.index(name[k]),shop,h['year'] or 0,int(num or 0),[[p['at'][0],-p['at'][1],*p['half'],p['eave'],max(p['ridge'],p['eave']),KIND[p['kind']]] for p in h['parts']]]);n+=len(h['parts'])
PIER=[[float(t.get('width') or 2),[[round(a,1),round(b,1)] for a,b in l]] for t,l in ways if t.get('man_made')=='pier' and l[0]!=l[-1]]
# trees: what stands high and is no house
T=json.load(open('data/trees.json')) if __import__('os').path.exists('data/trees.json') else []
json.dump(dict(rect=[X0,Z0,X1-X0,Z1-Z0],streets=[dict(name=t['name'][0],line=[[round(a,1),round(b,1)] for a,b in l]) for t,l in main if any(X0<a<X1 and Z0<b<Z1 for a,b in l)],piers=PIER,houses=B,trees=[[round(x,1),round(-y,1),round(hh,1),round(r,1)] for x,y,hh,r in T if X0<x<X1 and Z0<-y<Z1]),open(OUT+'/town.json','w'),separators=(',',':'))
print('houses',len(B),'parts',n,'trees',len(T))
