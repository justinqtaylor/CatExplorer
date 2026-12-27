"""python -I -B ledge.py <folder of the downloads> [out folder]: the rocky edge of Salt Cay, public/photo/things/ledge0 to ledge4. Out of two scanned cliffs from Poly Haven, ph/coastal_cliff_01 and ph/coastal_cliff_04 (8K glTF),
come five pieces, each six meters long, with a straight, level edge, so that they stand beside each other in any order. All five share one sheet."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pack
from pack import *
SRC = os.path.abspath(sys.argv[1]) + '/ph/'
if len(sys.argv) > 2: pack.OUT = os.path.abspath(sys.argv[2]) + '/'
os.makedirs(pack.OUT, exist_ok=True)
SX,SD,SZ=.25,.33,.25   # along the shore, out to sea, up
def smooth1(a,w):
    k=np.hanning(w*2+3)[1:-1];k/=k.sum();return np.convolve(np.pad(a,w,'edge'),k,'valid')
def piece(src,x0,x1,half=3.0):
    """A stretch of cliff from x0 to x1 with its edge made straight and level: the edge ends up at depth 1.1 and height 0, both ends turn back into the land."""
    o=copy(src,'high');cut(o,lambda c,n:(c[:,0]<x0-.5)|(c[:,0]>x1+.5));v=verts(o).astype(np.float64);x,y,z=v[:,0],-v[:,1],v[:,2]   # y: out to sea
    N=int((x1-x0)/.5)+3;X=np.linspace(x0-.5,x1+.5,N);i=np.clip(np.round((x-X[0])/(X[1]-X[0])).astype(int),0,N-1);T=np.full(N,np.nan);L=np.full(N,np.nan)
    for k in range(N):
        m=i==k
        if m.sum()<8: continue
        zz=z[m];yy=y[m];t=np.percentile(zz[zz>zz.max()-2.2],40);T[k]=t;q=zz>t-1.0;L[k]=np.percentile(yy[q],96)
    ok=~np.isnan(T);T=np.interp(X,X[ok],T[ok]);L=np.interp(X,X[ok],L[ok]);T=smooth1(T,5);L=smooth1(L,4);t=np.interp(x,X,T);l=np.interp(x,X,L)
    a=(x-(x0+x1)/2)*SX;s=2*half/((x1-x0)*SX);a*=s;w=np.interp(x,X,smooth1(L,12));d=(y-l+(l-w)*.45)*SD+1.1;h=(z-t)*SZ
    e=np.clip((np.abs(a)-(half-1.1))/1.1,0,1);e=e*e;d-=e*1.15;h-=e*.10
    top=np.clip((h+.55)/.35,0,1);d=np.where(d<.5,.5-(.5-d)*(1+1.5*top),d);b=np.clip((-1.0-d)/.7,0,1)*top;h-=b*.20   # the top reaches far back, and there goes under the ground
    h=np.where(h>.03,.03+(h-.03)*.3,h)
    setverts(o,np.stack([a,-d,h],1).astype(np.float32));cut(o,lambda c,q:c[:,1]>1.95);whole(o);print('piece',x0,x1,'depth',d.min().round(2),d.max().round(2),'height',h.min().round(2),h.max().round(2),tris(o));return o

def whole(o):
    """No splinters: only what hangs together with the big piece stays. Under the top lies a slab, so that nobody looks through a notch in it."""
    me=o.data;n=len(me.vertices);E=np.empty(len(me.edges)*2,np.int64);me.edges.foreach_get('vertices',E);E=E.reshape(-1,2);l=np.arange(n)
    while True:
        m=np.minimum(l[E[:,0]],l[E[:,1]]);k=l.copy();np.minimum.at(k,l[E[:,0]],m);np.minimum.at(k,l[E[:,1]],m);k=k[k];k=k[k]
        if (k==l).all(): break
        l=k
    c=np.bincount(l,minlength=n);small=c[l]<c.max()*.04;print('loose',int(small.sum()),'of',n);A=o.data.attributes.new('small','FLOAT','POINT');A.data.foreach_set('value',small.astype(np.float32))
    import bmesh;b=bmesh.new();b.from_mesh(me);y=b.verts.layers.float['small'];bmesh.ops.delete(b,geom=[v for v in b.verts if v[y]>.5],context='VERTS');b.verts.layers.float.remove(b.verts.layers.float['small'])
    bmesh.ops.remove_doubles(b,verts=b.verts[:],dist=2e-3);uv=b.loops.layers.uv.active;n0=len(b.faces);res=bmesh.ops.holes_fill(b,edges=[e for e in b.edges if e.is_boundary],sides=260)['faces'];new=set(res)
    for f in res:   # a filled hole wears what lies round it
        near=[next((l[uv].uv.copy() for l in v.link_loops if l.face not in new),None) for v in f.verts];one=next((u for u in near if u),None);f.material_index=0
        for l in f.loops:
            if one: l[uv].uv=one
    bmesh.ops.triangulate(b,faces=res);top=max((v for v in b.verts if abs(v.co.x)<1 and abs(v.co.y)<.5 and v.normal.z>.9),key=lambda v:-abs(v.co.z));u0=top.link_loops[0][uv].uv.copy();print('holes',len(res))
    X=np.linspace(-2.8,2.8,24);Y=np.linspace(1.93,-.55,10);r=np.random.default_rng(5);V=[[b.verts.new((x*(1-.42*max(0,(.9-q)/1.45)),q,-.04-.12*(abs(x)/2.8)**4-.10*max(0,.1-q)-.03*r.random())) for x in X] for q in Y]
    for j in range(9):
        for i in range(23):
            for l in b.faces.new((V[j+1][i],V[j+1][i+1],V[j][i+1],V[j][i])).loops: l[uv].uv=u0
    b.to_mesh(me);b.free();me.update()
def bare(c):
    """No moss on this dry coast: green goes back to the gray of the stone beside it. Paler, as the sun has it there."""
    m=c.mean(-1,keepdims=True);g=np.clip((c[...,1:2]-np.maximum(c[...,0:1],c[...,2:3]*1.05))/np.maximum(m,.02)/.18+.55,0,1);warm=m*np.array([1.09,1.,.86],np.float32)*(1+.25*g);c=c*(1-g)+warm*g
    m=c.mean(-1,keepdims=True);return np.clip((m*np.array([1.04,1.,.92],np.float32)*.30+c*.70)*1.55,0,.80)
def ledges(n=(3200,520),size=2048,nsize=2048):
    A=load(SRC+'coastal_cliff_01/coastal_cliff_01.gltf');P=[piece(A,*c) for c in ((-44.5,-22),(-22,.5),(1,24),(23,44.8))];bpy.data.objects.remove(A)
    B=load(SRC+'coastal_cliff_04/coastal_cliff_04.gltf');o=piece(B,-46.5,-24.5);bpy.data.objects.remove(B);cut(o,lambda c,q:-c[:,1]>1.9);P.append(o)
    lows=[]
    for k,h in enumerate(P): move(h,Matrix.Translation((k*12,0,0)));lows.append(reduce(copy(h,f'low{k}'),n[0]))
    J=[copy(q,'j') for q in lows]
    for k,q in enumerate(J):
        a=q.data.attributes.new('part','INT','FACE');a.data.foreach_set('value',np.full(len(q.data.polygons),k,np.int32))
    pick(*P);bpy.ops.object.join();H=bpy.context.view_layer.objects.active;pick(*J);bpy.ops.object.join();L=bpy.context.view_layer.objects.active;unwrap(L,.002,72);p=bake(H,L,size,cage=.05,far=.16,samples=8,ao=1.,aod=.6)
    for k in range(5):
        o=copy(L,f'o{k}');cut(o,lambda c,q:np.round(c[:,0]/12)!=k);move(o,Matrix.Translation((-k*12,0,0)));pick(o);bpy.ops.object.shade_smooth();far=reduce(copy(o),n[1]);save(f'ledge{k}',[o,far],p if k==0 else None,size,nsize,shade=.55,tone=bare)
if __name__=='__main__': fresh();ledges()
