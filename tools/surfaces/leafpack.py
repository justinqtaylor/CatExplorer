# Cuts single leaves out of the scans and lays them on twigs. Writes, per card, colour (background filled) and normal x, normal y, cover.
import sys,zipfile,io,math,json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
root,out,prev=sys.argv[1:4];only=sys.argv[4].split(',') if len(sys.argv)>4 else None
S=2048;OUT=1024
def load(n):
    z=zipfile.ZipFile(f'{root}/{n}/{n}.zip');r=lambda k,m:np.asarray(Image.open(io.BytesIO(z.read(f'{n}_2K-JPG_{k}.jpg'))).convert(m),np.float32)/255
    return (r('Color','RGB')**2.2,r('Opacity','L'),r('NormalGL','RGB')*2-1)
def rot(img,deg,order=1):return nd.rotate(img,deg,axes=(1,0),reshape=True,order=order,mode='constant',cval=0)
def cut(n,turn): # -> list of (rgb,a,nx,ny) with the stem at the bottom
    c,a,N=load(n);L,k=nd.label(nd.binary_opening(a>.5,iterations=1));R=[]
    for i,s in enumerate(nd.find_objects(L)):
        if (L[s]==i+1).sum()<20000:continue
        m=nd.binary_dilation(L[s]==i+1,iterations=2);al=a[s]*m;col=c[s].copy();idx=nd.distance_transform_edt(al<.9,return_distances=False,return_indices=True);col=col[idx[0],idx[1]];nx,ny=N[s][...,0],N[s][...,1]
        for _ in range(turn):col=np.rot90(col);al=np.rot90(al);nx,ny=np.rot90(-ny),np.rot90(nx)
        R.append([col.copy(),al.copy(),nx.copy()*al,ny.copy()*al])
    return R
class Card:
    def __init__(s,n=S):s.n=n;s.c=np.zeros((n,n,3),np.float32);s.a=np.zeros((n,n),np.float32);s.nx=np.zeros((n,n),np.float32);s.ny=np.zeros((n,n),np.float32)
    def put(s,leaf,x,y,ang,size,squash=1,tint=(1,1,1),tilt=(0,0),shade=.5,flip=False,gain=1):
        """stem end at x,y; ang: 0 = up, clockwise; size: length in px"""
        col,al,nx,ny=leaf;h,w=al.shape;k=size/h;R=int(size*1.25)+4;x0,y0=int(x)-R,int(y)-R;yy,xx=np.mgrid[0:2*R,0:2*R].astype(np.float32);dx=xx-(x-x0);dy=yy-(y-y0);ca,sa=math.cos(ang),math.sin(ang)
        u=(dx*ca+dy*sa)/(k*squash)*(-1 if flip else 1)+w/2;v=(-dx*sa+dy*ca)/k+h-1
        g=lambda i,o=1:nd.map_coordinates(i,[v,u],order=1,mode='constant',cval=0,prefilter=False)
        A=g(al);ys=slice(max(0,-y0),min(2*R,s.n-y0));xs=slice(max(0,-x0),min(2*R,s.n-x0))
        if ys.stop<=ys.start or xs.stop<=xs.start:return
        A=A[ys,xs];Y=slice(y0+ys.start,y0+ys.stop);X=slice(x0+xs.start,x0+xs.stop);C=np.stack([nd.map_coordinates(col[...,i],[v[ys,xs],u[ys,xs]],order=1,mode='nearest',prefilter=False) for i in range(3)],-1)*np.array(tint,np.float32)
        n0=g(nx)[ys,xs]*(-1 if flip else 1);n1=g(ny)[ys,xs];up=-1 # image y runs down, normal y up
        wx=n0*ca+n1*sa;wy=-n0*sa+n1*ca;wx=wx*gain+tilt[0];wy=wy*gain+tilt[1]
        if shade:
            o=int(size*.05)+2;B=nd.gaussian_filter(np.pad(A,((o,0),(0,0)))[:-o],size*.05+1);s.c[Y,X]*=(1-shade*B*(1-A))[...,None]
        A3=A[...,None];s.c[Y,X]=s.c[Y,X]*(1-A3)+C*A3;s.nx[Y,X]=s.nx[Y,X]*(1-A)+wx*A;s.ny[Y,X]=s.ny[Y,X]*(1-A)+wy*A;s.a[Y,X]=np.maximum(s.a[Y,X],A)
    def twig(s,pts,w0,w1,col=(.17,.125,.08)):
        P=np.array(pts,np.float32);seg=np.hypot(*np.diff(P,axis=0).T);L=np.concatenate([[0],np.cumsum(seg)]);n=int(L[-1])*2+2;t=np.linspace(0,L[-1],n);x=np.interp(t,L,P[:,0]);y=np.interp(t,L,P[:,1]);dx=np.gradient(x);dy=np.gradient(y);l=np.hypot(dx,dy)+1e-6;px,py=-dy/l,dx/l;w=w0+(w1-w0)*t/L[-1];rn=np.random.RandomState(int(x[0]*7+y[-1])%9999);g=nd.gaussian_filter(rn.rand(n),3);g=.8+(g-g.mean())*2.2
        m=int(max(w0,w1)*2)+3
        for o in np.linspace(-1,1,m):
            X=np.round(x+px*o*w/2).astype(int);Y=np.round(y+py*o*w/2).astype(int);k=(X>=0)&(X<s.n)&(Y>=0)&(Y<s.n);X,Y=X[k],Y[k];s.c[Y,X]=np.array(col)*g[k][:,None]*(1-.35*abs(o));s.nx[Y,X]=px[k]*o*.8;s.ny[Y,X]=-py[k]*o*.8;s.a[Y,X]=1
    def save(s,name,q=(74,82)):
        f=s.n//OUT;a=s.a;W=np.maximum(a,1e-4)[...,None];C=s.c;idx=nd.distance_transform_edt(a<.5,return_distances=False,return_indices=True);C=np.where((a<.5)[...,None],C[idx[0],idx[1]],C);nx=np.where(a<.5,s.nx[idx[0],idx[1]],s.nx);ny=np.where(a<.5,s.ny[idx[0],idx[1]],s.ny)
        d=lambda i:i.reshape(OUT,f,OUT,f,-1).mean((1,3)).squeeze();A=d(a);C=d(C*W)/d(W)[...,None] if False else d(C);soft=np.stack([nd.gaussian_filter(C[...,i],24) for i in range(3)],-1);far=nd.distance_transform_edt(A<.02)>12;C=np.where(far[...,None],soft,C)
        c8=Image.fromarray((np.clip(C,0,1)**(1/2.2)*255+.5).astype(np.uint8));n8=Image.fromarray((np.clip(np.stack([d(nx)*.5+.5,d(ny)*.5+.5,A],-1),0,1)*255+.5).astype(np.uint8));c8.save(f'{out}/leaf_{name}_c.avif',quality=q[0]);n8.save(f'{out}/leaf_{name}_n.avif',quality=q[1],subsampling='4:4:4')
        p=np.asarray(c8,np.float32)/255;p=p*A[...,None]+np.array([.62,.72,.85])*(1-A[...,None]);Image.fromarray((p*255).astype(np.uint8)).resize((560,560),Image.LANCZOS).save(f'{prev}/{name}.png');print(name,'cover',round(float(A.mean()),2),flush=True)
def rnd(seed):return np.random.RandomState(seed)
def desat(c,k):l=c@np.array([.2126,.7152,.0722],np.float32);return c*(1-k)+l[...,None]*k
def tone(leaf,mul,sat=0.,g=1.):c,a,x,y=leaf;return [np.clip(desat(c,sat),0,1)**g*np.array(mul,np.float32),a,x,y]
def roundleaf(leaf,W=940): # sea grape: a heart-shaped scan pulled out to an almost round plate, notched at the stem
    col,al,nx,ny=leaf;h,w=al.shape;ys,xs=np.nonzero(al>.5);cx=w/2;body=np.nonzero((al>.5).sum(1)>w*.25)[0];y0,y1=body[0],body[-1];cy=(y0+y1)*.5+ (y1-y0)*.08
    TH=np.linspace(-math.pi,math.pi,721);rs=[]
    for t in TH: # outline of the scan
        r=np.arange(4,max(h,w));X=np.clip(cx+r*np.sin(t),0,w-1).astype(int);Y=np.clip(cy-r*np.cos(t),0,h-1).astype(int);ins=(al[Y,X]>.5)&(cx+r*np.sin(t)<w)&(cx+r*np.sin(t)>=0)&(cy-r*np.cos(t)>=0)&(cy-r*np.cos(t)<h)&(cy-r*np.cos(t)<y1+4);k=np.nonzero(ins)[0];rs.append(r[k[-1]] if len(k) else 5)
    rs=nd.gaussian_filter1d(np.array(rs,float),3,mode='wrap');H=int(W*1.06);yy,xx=np.mgrid[0:H,0:W].astype(np.float32);dx=xx-W/2;dy=yy-W*.47;r=np.hypot(dx,dy);t=np.arctan2(dx,-dy);wob=1+.012*np.sin(t*7+cx)+.010*np.sin(t*11+3);tgt=W*.465*wob*(1-.05*np.cos(t)**2)*(1-.30*np.exp(-((np.abs(t)-math.pi)/.20)**2));k=r/tgt;sr=np.interp(t,TH,rs)*np.minimum(k,1)*.97
    X=cx+np.sin(t)*sr;Y=cy-np.cos(t)*sr;g=lambda i:nd.map_coordinates(i,[Y,X],order=1,mode='nearest',prefilter=False);A=np.clip((1-k)*tgt/1.5+.5,0,1);st=(np.abs(dx)<9)&(dy>W*.28)&(yy<H-2);C=np.stack([g(col[...,i]) for i in range(3)],-1);l=C@np.array([.2126,.7152,.0722],np.float32);big=nd.gaussian_filter(l,14);vein=np.clip((l-big)/big*3.2,0,1);C[st]=(.42,.16,.09);A=np.maximum(A,st.astype(np.float32));bump=.22*dx/W*2
    return [C,A,g(nx)*1.3+bump,g(ny)*1.3-.16*dy/W*2,vein]
def want(n):return only is None or n in only
if want('grape'):
    H=cut('LeafSet023',1);r=rnd(3);K=Card()
    for i,(mul,vc,sat) in enumerate([((.40,.52,.42),(.62,.36,.13),.12),((.46,.56,.40),(.60,.30,.12),.10),((.62,.62,.38),(.70,.42,.16),.05),((.98,.46,.30),(.66,.26,.12),.15)]):
        c,a,x,y,v=roundleaf(H[i]);c=desat(c,sat)*np.array(mul,np.float32)*1.05;n=nd.gaussian_filter(r.rand(*a.shape),26);n=(n-n.mean())/n.std();c*=(1+.10*n)[...,None];sp=nd.gaussian_filter(r.rand(*a.shape),4);sp=np.clip((sp-sp.mean())/sp.std()-2.5,0,1);c=c*(1-sp[...,None]*.8)+np.array([.20,.11,.045])*sp[...,None]*.8;c=c*(1-v[...,None]*.75)+np.array(vc)*v[...,None]*.75
        e=nd.distance_transform_edt(a>.5);rim=np.exp(-(e/7)**2)*(a>.5);c=c*(1-rim[...,None]*.5)+np.array([.40,.24,.08])*rim[...,None]*.5
        if i==3:n2=nd.gaussian_filter(r.rand(*a.shape),40);n2=np.clip((n2-n2.mean())/n2.std()*.7+.3,0,1)[...,None];L=(c@np.array([.2126,.7152,.0722]))[...,None];c=c*(1-n2)+np.array([.26,.33,.10])*(.35+.65*L/L.mean())*n2
        ox,oy=(i%2)*1024+42,(i//2)*1024+14;h,w=a.shape;h=min(h,1000);K.c[oy:oy+h,ox:ox+w]=c[:h];K.a[oy:oy+h,ox:ox+w]=a[:h];K.nx[oy:oy+h,ox:ox+w]=x[:h];K.ny[oy:oy+h,ox:ox+w]=y[:h]
    K.save('grape')
def shrub(name,leaves,seed,twigs,size,step,col,vary,spread=.75,bloom=None,q=(70,78)):
    r=rnd(seed);K=Card();T=[]
    for i in range(twigs):
        a=r.uniform(-1.25,1.25)*spread;l=S*r.uniform(.42,.86)*(1-.28*abs(a));x,y=S*(.5+r.uniform(-.10,.10)),S*.985;pts=[(x,y)];d=a*.35
        for j in range(9):d+=(a-d)*.22+r.uniform(-.11,.11);x+=math.sin(d)*l/9;y-=math.cos(d)*l/9;pts.append((x,y))
        T.append((r.rand(),pts,l))
        for _ in range(2):
            j=r.randint(2,7);x2,y2=pts[j];d2=d+r.choice([-1,1])*r.uniform(.45,.9);l2=l*r.uniform(.22,.42);p2=[(x2,y2)]
            for q2 in range(6):d2*=.93;x2+=math.sin(d2)*l2/6;y2-=math.cos(d2)*l2/6;p2.append((x2,y2))
            T.append((r.rand(),p2,l2))
    T.sort(key=lambda t:t[0])
    for ti,(depth,pts,l) in enumerate(T):
        K.twig(pts,7+l*.004,3,col);P=np.array(pts);n=max(3,int(l/step));lit=.55+.55*ti/len(T)
        for i in range(n):
            t=(i+.6)/n
            if t<.16 and l>S*.4:continue
            f=t*(len(P)-1);j=min(int(f),len(P)-2);x,y=P[j]+(P[j+1]-P[j])*(f-j);d=math.atan2(P[j+1][0]-P[j][0],-(P[j+1][1]-P[j][1]));side=1 if i%2 else -1;ang=d+side*r.uniform(.45,1.25)*(1-.55*t);lf=leaves[r.randint(len(leaves))];v=r.uniform(1-vary,1+vary)*lit;hue=r.uniform(-.10,.10)
            K.put(lf,x,y,ang,size*r.uniform(.7,1.2)*(1-.25*t),r.uniform(.5,1.),(v*(1+hue),v,v*(1-hue)),(r.uniform(-.45,.45),r.uniform(-.25,.55)),.42,r.rand()<.5,.8)
            if bloom and r.rand()<bloom[1]*(.35+t):bloom[0](K,x+r.uniform(-1,1)*size*.35,y+r.uniform(-1,1)*size*.35,r,lit)
    K.save(name,q)
def scaled(L,h):
    R=[]
    for c,a,x,y in L:
        k=h/a.shape[0];z=lambda i,o=1:nd.zoom(nd.gaussian_filter(i,(.45/k,.45/k)+(0,)*(i.ndim-2)),(k,k)+(1,)*(i.ndim-2),order=1);R.append([z(c),np.clip(z(a)*1.2-.1,0,1),z(x),z(y)])
    return R
if only is None or any(want(n) for n in ('scrub0','scrub1','scrub2','oleander','bougain')):
    A=cut('LeafSet022',0);good=[A[i] for i in range(len(A))];green=sorted(good,key=lambda l:float((l[0][...,0]*l[1]).sum()/(l[0][...,1]*l[1]).sum()))
    if want('scrub0'):shrub('scrub0',[tone(l,(.74,.66,.50),.18) for l in scaled(green[:4],260)]+[tone(l,(.85,.80,.55),.1) for l in scaled(green[4:],260)],3,9,205,46,(.20,.155,.105),.28)
    if want('scrub1'):shrub('scrub1',[tone(l,(.44,.50,.42),.22) for l in scaled(green[:4],260)],5,10,185,42,(.17,.14,.105),.28)
    if want('scrub2'):shrub('scrub2',[tone(l,(1.05,.62,.42),.22) for l in scaled(green[3:],240)]+[tone(l,(.80,.62,.45),.25) for l in scaled(green[:3],240)],7,9,165,46,(.21,.165,.12),.32)
    if want('oleander'):
        def ol(K,x,y,r,lit):
            for _ in range(r.randint(1,4)):
                X,Y=x+r.uniform(-60,60),y+r.uniform(-60,60);a0=r.rand()*6.28;sz=r.uniform(46,66);yy,xx=np.mgrid[0:96,0:64].astype(np.float32);u=(xx-32)/32;v=(95-yy)/95;w=np.interp(v,[0,.25,.7,.93,1],[.10,.35,.88,.62,.0]);al=np.clip((w-np.abs(u+.10*np.sin(v*3)))*14,0,1);c=np.stack([.80-.12*v*0+.05*np.sin(u*20),.22+.24*v+.03*np.sin(u*20),.34+.22*v],-1).astype(np.float32)*(.82+.25*v)[...,None];sh=r.uniform(.85,1.1)*(.6+.4*lit)
                for p in range(5):K.put([c,al.astype(np.float32),u*.35*al,(v-.5)*.5*al],X,Y,a0+p*1.2566,sz,1,(sh,sh,sh),(0,0),.25,False,1)
                K.put([np.full((20,20,3),.62,np.float32)*np.array([1,.55,.35],np.float32),np.clip(9-np.hypot(*(np.mgrid[0:20,0:20]-9.5)),0,1).astype(np.float32),np.zeros((20,20),np.float32),np.zeros((20,20),np.float32)],X,Y+7,0,13,1,(sh,sh,sh),(0,0),0)
        shrub('oleander',[tone([np.asarray(nd.zoom(l[0],(1.35,.62,1),order=1)),nd.zoom(l[1],(1.35,.62),order=1),nd.zoom(l[2],(1.35,.62),order=1),nd.zoom(l[3],(1.35,.62),order=1)],(.42,.47,.38),.15) for l in scaled(green[:4],260)],11,9,300,52,(.22,.18,.13),.25,.7,(ol,.30))
    if want('bougain'):
        B=scaled(cut('LeafSet024',0)[:4],150);m=[]
        for l in B:c=desat(l[0],1);c=c/(c*l[1][...,None]).sum()*l[1].sum()*1.0;m.append([np.clip(c**1.4*np.array([1.30,.045,.52],np.float32),0,1),l[1],l[2],l[3]])
        def bo(K,x,y,r,lit):
            for _ in range(r.randint(2,5)):
                X,Y=x+r.uniform(-95,95),y+r.uniform(-95,95);a0=r.rand()*6.28;s=r.uniform(.72,1.25)*(.55+.45*lit);h=r.uniform(-.3,.6)
                for p in range(3):K.put(m[r.randint(len(m))],X,Y,a0+p*2.094+r.uniform(-.3,.3),r.uniform(78,108),r.uniform(.7,1.05),(s,s*(1+h),s*(1+h*.4)),(r.uniform(-.55,.55),r.uniform(-.4,.6)),.38,False,.9)
                K.put([np.full((20,20,3),.80,np.float32)*np.array([1,.95,.72],np.float32),np.clip(7-np.hypot(*(np.mgrid[0:20,0:20]-9.5)),0,1).astype(np.float32),np.zeros((20,20),np.float32),np.zeros((20,20),np.float32)],X,Y+6,0,14,1,(s,s,s),(0,0),0)
        shrub('bougain',[tone(l,(.46,.56,.42),.1) for l in scaled(cut('LeafSet024',0)[:5],200)],13,9,150,62,(.22,.17,.12),.25,.8,(bo,.95))
if want('cas'): # casuarina: twigs that carry long hanging threads
    r=rnd(21);n=S;c=np.zeros((n,n,3),np.float32);Z=np.full((n,n),-1e9,np.float32);nx=np.zeros((n,n),np.float32);ny=np.zeros((n,n),np.float32);a=np.zeros((n,n),np.float32)
    def line(P,w0,w1,col0,col1,z):
        P=np.asarray(P);seg=np.hypot(*np.diff(P,axis=0).T);L=np.concatenate([[0],np.cumsum(seg)]);m=int(L[-1]*1.6)+2;t=np.linspace(0,L[-1],m);x=np.interp(t,L,P[:,0]);y=np.interp(t,L,P[:,1]);dx=np.gradient(x);dy=np.gradient(y);l=np.hypot(dx,dy)+1e-6;px,py=-dy/l,dx/l;f=t/L[-1];w=w0+(w1-w0)*f;joint=1-.22*((t/17%1)<.14);k=int(max(w0,w1)*2)+2
        for o in np.linspace(-1,1,k):
            X=np.round(x+px*o*w/2).astype(int);Y=np.round(y+py*o*w/2).astype(int);g=(X>=2)&(X<n-2)&(Y>=2)&(Y<n-2);X,Y=X[g],Y[g];g2=Z[Y,X]<=z;X,Y=X[g2],Y[g2];q=np.nonzero(g)[0][g2];Z[Y,X]=z;c[Y,X]=(np.array(col0)*(1-f[q])[:,None]+np.array(col1)*f[q][:,None])*joint[q][:,None]*(1-.30*o*o);nx[Y,X]=px[q]*o*.75;ny[Y,X]=-py[q]*o*.75;a[Y,X]=1
    for b in range(15):
        x,y=n*(.5+r.uniform(-.06,.06)),n*.03;d=r.uniform(-1.25,1.25);l=n*r.uniform(.30,.62)*(1-.2*abs(d));P=[(x,y)];z=r.rand()
        for j in range(12):d*=.93;d+=r.uniform(-.07,.07);x+=math.sin(d)*l/12;y+=math.cos(d)*l/12;P.append((x,y))
        line(P,9,3.5,(.13,.095,.065),(.12,.115,.05),z);P=np.array(P)
        for i in range(74):
            t=r.uniform(.08,1);f=t*12;j=min(int(f),11);x,y=P[j]+(P[j+1]-P[j])*(f-j);dd=math.atan2(P[j+1][0]-P[j][0],P[j+1][1]-P[j][1]);e=dd+r.choice([-1,1])*r.uniform(.2,.95);L=n*r.uniform(.12,.27);Q=[(x,y)];zz=z+r.uniform(-.25,.25)
            for q in range(9):e+=(-.06*0-e*.10)+r.uniform(-.035,.035);x+=math.sin(e)*L/9;y+=math.cos(e)*L/9;Q.append((x,y))
            v=(.45+.75*np.clip(zz,0,1))*r.uniform(.78,1.2);old=r.rand()<.10;g0=np.array([.135,.165,.062])*v if not old else np.array([.27,.17,.075])*v;g1=np.array([.215,.26,.085])*v if not old else np.array([.33,.22,.10])*v;line(Q,r.uniform(3.0,4.3),2.2,g0,g1,zz)
        for i in range(3): # small cones
            j=r.randint(2,9);x,y=P[j];x+=r.uniform(-14,14);y+=16;R=r.uniform(11,16);yy,xx=np.mgrid[-20:21,-20:21];m=(xx/R)**2+(yy/(R*1.25))**2;Y,X=np.nonzero(m<1);X2=X+int(x)-20;Y2=Y+int(y)-20;g=(X2>1)&(X2<n-1)&(Y2>1)&(Y2<n-1);X,Y,X2,Y2=X[g],Y[g],X2[g],Y2[g];tx=.6+.5*(np.sin(xx[Y,X]*1.1+yy[Y,X]*.9)*np.sin(xx[Y,X]*1.1-yy[Y,X]*.9));c[Y2,X2]=np.array([.16,.105,.06])*tx[:,None];nx[Y2,X2]=xx[Y,X]/R*.7;ny[Y2,X2]=-yy[Y,X]/R*.6;a[Y2,X2]=1
    K=Card();K.c,K.a,K.nx,K.ny=c,a,nx,ny;K.save('cas',(76,84))
