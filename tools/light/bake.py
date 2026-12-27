# Traces sunlight and skylight through the island's real triangles and stores, for a grid of points, how much light arrives from where.
#   python bake.py indir out.bin rays x0 x1 z0 z1 step ystep
import sys,time,json,gzip,math
import numpy as np
from numba import njit,prange
ind,out,RAYS=sys.argv[1],sys.argv[2],int(sys.argv[3]);
if sys.argv[4]=='room':
    RM=json.load(open('rooms.json'))[sys.argv[5]];sys.argv=sys.argv[:4];X0,X1,Z0,Z1=RM['x']-RM['hx']-1,RM['x']+RM['hx']+1,RM['z']-RM['hz']-1,RM['z']+RM['hz']+1;ST=SY=RM.get('step',.45);sys.argv+=['']*6+['50']
else:RM=None;X0,X1,Z0,Z1,ST,SY=[float(v) for v in sys.argv[4:10]]
SEA=20.0;t0=time.time();T=np.fromfile(ind+'/tri.f32',np.float32).reshape(-1,9);C=np.fromfile(ind+'/col.u8',np.uint8).reshape(-1,4)
MG=float(sys.argv[10]) if len(sys.argv)>10 else 1e9;mx=np.maximum(np.maximum(T[:,0:3],T[:,3:6]),T[:,6:9]);mn=np.minimum(np.minimum(T[:,0:3],T[:,3:6]),T[:,6:9]);ok=np.isfinite(T).all(1)&(np.abs(T).max(1)<5000)&(mx[:,0]>X0-MG)&(mn[:,0]<X1+MG)&(mx[:,2]>Z0-MG)&(mn[:,2]<Z1+MG);del mx,mn;T=T[ok];C=C[ok];N=len(T);print('triangles',N,flush=True)
lo=np.minimum(np.minimum(T[:,0:3],T[:,3:6]),T[:,6:9]);hi=np.maximum(np.maximum(T[:,0:3],T[:,3:6]),T[:,6:9]);cen=(lo+hi)/2
@njit(cache=True)
def build(lo,hi,cen,leaf=4):
    n=len(cen);idx=np.arange(n);M=2*n//2+64;nlo=np.empty((M,3),np.float32);nhi=np.empty((M,3),np.float32);a=np.empty(M,np.int32);b=np.empty(M,np.int32) # b>0: leaf with b triangles from a; b==0: children at a, a+1
    st=[(0,0,n)];cnt=1;NB=12
    while st:
        nd,s,e=st.pop();mn=np.full(3,1e30);mx=np.full(3,-1e30);cmn=np.full(3,1e30);cmx=np.full(3,-1e30)
        for i in range(s,e):
            t=idx[i]
            for k in range(3):
                if lo[t,k]<mn[k]:mn[k]=lo[t,k]
                if hi[t,k]>mx[k]:mx[k]=hi[t,k]
                if cen[t,k]<cmn[k]:cmn[k]=cen[t,k]
                if cen[t,k]>cmx[k]:cmx[k]=cen[t,k]
        for k in range(3):nlo[nd,k]=mn[k];nhi[nd,k]=mx[k]
        if e-s<=leaf or cnt+2>M:a[nd]=s;b[nd]=e-s;continue
        best=1e30;bk=-1;bs=0
        for k in range(3):
            w=cmx[k]-cmn[k]
            if w<1e-6:continue
            c=np.zeros(NB,np.int64);bl=np.full((NB,3),1e30);bh=np.full((NB,3),-1e30);stp=max(1,(e-s)//4096)
            for i in range(s,e,stp):
                t=idx[i];q=min(NB-1,int((cen[t,k]-cmn[k])/w*NB));c[q]+=1
                for j in range(3):
                    if lo[t,j]<bl[q,j]:bl[q,j]=lo[t,j]
                    if hi[t,j]>bh[q,j]:bh[q,j]=hi[t,j]
            ra=np.zeros(NB);rc=np.zeros(NB,np.int64);l=np.full(3,1e30);h=np.full(3,-1e30);cc=0
            for q in range(NB-1,0,-1):
                cc+=c[q]
                for j in range(3):l[j]=min(l[j],bl[q,j]);h[j]=max(h[j],bh[q,j])
                d=np.maximum(h-l,0);ra[q]=d[0]*d[1]+d[1]*d[2]+d[2]*d[0];rc[q]=cc
            l=np.full(3,1e30);h=np.full(3,-1e30);cc=0
            for q in range(NB-1):
                cc+=c[q]
                for j in range(3):l[j]=min(l[j],bl[q,j]);h[j]=max(h[j],bh[q,j])
                if cc==0 or rc[q+1]==0:continue
                d=np.maximum(h-l,0);v=(d[0]*d[1]+d[1]*d[2]+d[2]*d[0])*cc+ra[q+1]*rc[q+1]
                if v<best:best=v;bk=k;bs=q
        m=-1
        if bk>=0:
            w=cmx[bk]-cmn[bk];i=s;j=e-1
            while i<=j:
                if min(NB-1,int((cen[idx[i],bk]-cmn[bk])/w*NB))<=bs:i+=1
                else:idx[i],idx[j]=idx[j],idx[i];j-=1
            m=i
        if m<=s or m>=e:m=(s+e)//2
        a[nd]=cnt;b[nd]=0;st.append((cnt,s,m));st.append((cnt+1,m,e));cnt+=2
    return idx,nlo[:cnt],nhi[:cnt],a[:cnt],b[:cnt]
idx,nlo,nhi,na,nb=build(lo,hi,cen);T=T[idx].copy();C=C[idx].copy();print('tree',len(na),round(time.time()-t0,1),'s',flush=True)
V0=T[:,0:3].copy();E1=T[:,3:6]-V0;E2=T[:,6:9]-V0;del T,lo,hi,cen
SUN=np.array([-0.46,0.74,-0.50]);SUN/=np.linalg.norm(SUN);SC=4.6*np.array([1.0,0.871,0.687])
@njit(inline='always')
def rnd(s):
    s[0]^=(s[0]<<np.uint64(13));s[0]^=(s[0]>>np.uint64(7));s[0]^=(s[0]<<np.uint64(17));return (s[0]>>np.uint64(11))*(1.0/9007199254740992.0)
@njit(cache=True)
def hit(ox,oy,oz,dx,dy,dz,tmax,any_,V0,E1,E2,C,nlo,nhi,na,nb,s,stack):
    ix=1.0/(dx if abs(dx)>1e-9 else 1e-9);iy=1.0/(dy if abs(dy)>1e-9 else 1e-9);iz=1.0/(dz if abs(dz)>1e-9 else 1e-9);sp=0;stack[0]=0;sp=1;bt=tmax;bi=-1
    while sp>0:
        sp-=1;n=stack[sp]
        t1=(nlo[n,0]-ox)*ix;t2=(nhi[n,0]-ox)*ix;mn=min(t1,t2);mx=max(t1,t2);t1=(nlo[n,1]-oy)*iy;t2=(nhi[n,1]-oy)*iy;mn=max(mn,min(t1,t2));mx=min(mx,max(t1,t2));t1=(nlo[n,2]-oz)*iz;t2=(nhi[n,2]-oz)*iz;mn=max(mn,min(t1,t2));mx=min(mx,max(t1,t2))
        if mx<max(mn,0.0) or mn>bt:continue
        c=nb[n]
        if c==0:
            k=na[n];d0=(nlo[k,0]+nhi[k,0]-nlo[k+1,0]-nhi[k+1,0])*dx+(nlo[k,1]+nhi[k,1]-nlo[k+1,1]-nhi[k+1,1])*dy+(nlo[k,2]+nhi[k,2]-nlo[k+1,2]-nhi[k+1,2])*dz
            if d0>0:stack[sp]=k;stack[sp+1]=k+1
            else:stack[sp]=k+1;stack[sp+1]=k
            sp+=2;continue
        for i in range(na[n],na[n]+c):
            ax=E1[i,0];ay=E1[i,1];az=E1[i,2];bx=E2[i,0];by=E2[i,1];bz=E2[i,2];px=dy*bz-dz*by;py=dz*bx-dx*bz;pz=dx*by-dy*bx;det=ax*px+ay*py+az*pz
            if abs(det)<1e-12:continue
            inv=1.0/det;tx=ox-V0[i,0];ty=oy-V0[i,1];tz=oz-V0[i,2];u=(tx*px+ty*py+tz*pz)*inv
            if u<0 or u>1:continue
            qx=ty*az-tz*ay;qy=tz*ax-tx*az;qz=tx*ay-ty*ax;v=(dx*qx+dy*qy+dz*qz)*inv
            if v<0 or u+v>1:continue
            t=(bx*qx+by*qy+bz*qz)*inv
            if t<=1e-3 or t>=bt:continue
            if C[i,3]<255 and rnd(s)*255.0>C[i,3]:continue
            bt=t;bi=i
            if any_:return bt,bi
    return bt,bi
@njit(cache=True)
def albedo(i,x,y,z,C,o):
    if C[i,0]==1 and C[i,1]==2: # ground
        if C[i,2]==6: # sea over it
            d=min(1.0,max(0.0,(SEA+0.35-y)/3.5));o[0]=.50*(1-d)**2+.035;o[1]=.60*(1-d)+.16*d;o[2]=.55*(1-d)+.24*d
        elif C[i,2]==5:o[0]=.36;o[1]=.28;o[2]=.225
        elif C[i,2]==4:o[0]=.30;o[1]=.275;o[2]=.14
        else:o[0]=.66;o[1]=.60;o[2]=.50
    else:
        for k in range(3):o[k]=min(.85,C[i,k]/255.0)
@njit(inline='always')
def sky(dy,ds,o,scale):
    h=max(dy,0.0);k=math.exp(-h*3.0);r=.105+.30*k;g=.185+.36*k;b=.36+.34*k;gl=max(ds,0.0)**8*.35;o[0]=(r+gl)*scale;o[1]=(g+gl*.9)*scale;o[2]=(b+gl*.75)*scale
@njit(parallel=True,cache=True)
def bake(PX,PY,PZ,R,V0,E1,E2,C,nlo,nhi,na,nb,SUN,SC,SK,RT,LP,NB,LC):
    nx,ny,nz=len(PX),len(PY),len(PZ);A=np.zeros((ny,nz,nx,3),np.float32);B=np.zeros((ny,nz,nx,3,3),np.float32);S=np.zeros((ny,nz,nx),np.float32);bad=np.zeros((ny,nz,nx),np.float32)
    for jj in prange(nz*ny):
        iz=jj%nz;iy=jj//nz;s=np.array([np.uint64(jj*7919+12345)*np.uint64(2654435761)+np.uint64(88172645463325252)],np.uint64);stack=np.empty(96,np.int64);o=np.zeros(3);thr=np.zeros(3);acc=np.zeros(3)
        for ixx in range(nx):
            px,py,pz=RT[0]+PX[ixx]*RT[2]+PZ[iz]*RT[3],PY[iy],RT[1]-PX[ixx]*RT[3]+PZ[iz]*RT[2];back=0;solid=0;off=rnd(s);of2=rnd(s);sa=np.zeros(3);sb=np.zeros((3,3));early=False
            for r in range(R):
                yy=1-2*((r+off)/R);rr=math.sqrt(max(0.0,1-yy*yy));ph=6.283185307*((r*0.61803398875+of2)%1.0);dx0=rr*math.cos(ph);dz0=rr*math.sin(ph);dy0=yy;dx,dy,dz=dx0,dy0,dz0;ox,oy,oz=px,py,pz;thr[:]=1.0;acc[:]=0.0
                for bn in range(NB):
                    t,i=hit(ox,oy,oz,dx,dy,dz,1e4,False,V0,E1,E2,C,nlo,nhi,na,nb,s,stack)
                    if i<0:
                        sky(dy,dx*SUN[0]+dy*SUN[1]+dz*SUN[2],o,SK)
                        for k in range(3):acc[k]+=thr[k]*o[k]
                        break
                    gx=E1[i,1]*E2[i,2]-E1[i,2]*E2[i,1];gy=E1[i,2]*E2[i,0]-E1[i,0]*E2[i,2];gz=E1[i,0]*E2[i,1]-E1[i,1]*E2[i,0];l=1.0/math.sqrt(gx*gx+gy*gy+gz*gz+1e-30);gx*=l;gy*=l;gz*=l;dn=gx*dx+gy*dy+gz*dz
                    if bn==0 and C[i,3]==255:
                        solid+=1
                        if dn>0:back+=1
                    if dn>0:gx=-gx;gy=-gy;gz=-gz
                    hx=ox+dx*t+gx*2e-3;hy=oy+dy*t+gy*2e-3;hz=oz+dz*t+gz*2e-3;albedo(i,hx,hy,hz,C,o)
                    for k in range(3):thr[k]*=o[k]
                    c=gx*SUN[0]+gy*SUN[1]+gz*SUN[2]
                    if C[i,3]<255:c=.5*abs(c)+.25
                    if c>0:
                        t2,i2=hit(hx,hy,hz,SUN[0],SUN[1],SUN[2],1e4,True,V0,E1,E2,C,nlo,nhi,na,nb,s,stack)
                        if i2<0:
                            for k in range(3):acc[k]+=thr[k]*SC[k]*c*0.31830988618
                    if len(LP):
                        q0=min(len(LP)-1,int(rnd(s)*len(LP)));f=(rnd(s)-.5)*1.1;ax=LP[q0,0]+f*LP[q0,4]-hx;ay=LP[q0,1]-hy;az=LP[q0,2]+f*LP[q0,5]-hz;d=math.sqrt(ax*ax+ay*ay+az*az+.02);ax/=d;ay/=d;az/=d;c=gx*ax+gy*ay+gz*az
                        if c>0:
                            t2,i2=hit(hx,hy,hz,ax,ay,az,d-.08,True,V0,E1,E2,C,nlo,nhi,na,nb,s,stack)
                            if i2<0:
                                for k in range(3):acc[k]+=thr[k]*LC[k]*LP[q0,3]*len(LP)*c/(d*d)*.31830988618
                    if bn==NB-1:break
                    # next direction: cosine-weighted
                    u1=rnd(s);u2=rnd(s)*6.283185307;zz=1-2*u1;q=math.sqrt(max(0.0,1-zz*zz));dx=gx+q*math.cos(u2);dy=gy+zz;dz=gz+q*math.sin(u2);l=1.0/math.sqrt(dx*dx+dy*dy+dz*dz+1e-20);dx*=l;dy*=l;dz*=l;ox,oy,oz=hx,hy,hz
                for k in range(3):
                    v=min(acc[k],6.0);sa[k]+=v;sb[k,0]+=v*dx0;sb[k,1]+=v*dy0;sb[k,2]+=v*dz0
                if r==R//4 and back>RT[4]*(r+1):early=True;break
            bad[iy,iz,ixx]=1.0 if early else back/R if RT[4]<.9 else 0.0
            if early:continue
            for k in range(3):
                A[iy,iz,ixx,k]=sa[k]/R*3.14159265
                for j in range(3):B[iy,iz,ixx,k,j]=sb[k,j]/R*3*2.0943951
            for q0 in range(len(LP)):
                for m in range(8):
                    f=(m+rnd(s))/8*1.1-.55;ax=LP[q0,0]+f*LP[q0,4]-px;ay=LP[q0,1]-py;az=LP[q0,2]+f*LP[q0,5]-pz;d=math.sqrt(ax*ax+ay*ay+az*az+.02);ax/=d;ay/=d;az/=d
                    t2,i2=hit(px,py,pz,ax,ay,az,d-.08,True,V0,E1,E2,C,nlo,nhi,na,nb,s,stack)
                    if i2<0:
                        e=LP[q0,3]/(d*d)/8
                        for k in range(3):
                            A[iy,iz,ixx,k]+=e/4*LC[k];B[iy,iz,ixx,k,0]+=e/2*ax*LC[k];B[iy,iz,ixx,k,1]+=e/2*ay*LC[k];B[iy,iz,ixx,k,2]+=e/2*az*LC[k]
            v=0
            for q in range(6):
                t,i=hit(px+(rnd(s)-.5)*.5,py+(rnd(s)-.5)*.3,pz+(rnd(s)-.5)*.5,SUN[0]+(rnd(s)-.5)*.02,SUN[1],SUN[2]+(rnd(s)-.5)*.02,1e4,True,V0,E1,E2,C,nlo,nhi,na,nb,s,stack)
                if i<0:v+=1
            S[iy,iz,ixx]=v/6
    return A,B,S,bad
if RM:
    M=.12;ln=lambda a,e:np.linspace(a,e,max(2,int(round((e-a)/ST))+1));PX=ln(-RM['hx']+M,RM['hx']-M);PZ=ln(-RM['hz']+M,RM['hz']-M);PY=ln(RM['y0']+M,RM['y1']-M);w=RM.get('yaw',0);RT=np.array([RM['x'],RM['z'],math.cos(w),math.sin(w),.97])
    LP=np.array([[RT[0]+l[0]*RT[2]+l[2]*RT[3],l[1],RT[1]-l[0]*RT[3]+l[2]*RT[2],l[3],RT[2]*RM.get('tube',1),-RT[3]*RM.get('tube',1)] for l in RM.get('lamps',[])]).reshape(-1,6)
else:
    TOP=float(sys.argv[11]) if len(sys.argv)>11 else 15.6;PX=np.arange(X0,X1+1e-6,ST);PZ=np.arange(Z0,Z1+1e-6,ST);PY=SEA-1.1+np.arange(0,int(round(TOP/SY))+1)*SY;RT=np.array([0.,0.,1.,0.,.8]);LP=np.zeros((0,6))
SK=0.72;t1=time.time();A,B,S,bad=bake(PX,PY,PZ,int(RAYS*RM.get('rays',1)) if RM else RAYS,V0,E1,E2,C,nlo,nhi,na,nb,SUN,SC,SK,RT,LP,RM.get('bounces',4) if RM else 4,np.array(RM.get('tint',[1,1,1]) if RM else [1,1,1],np.float64));print('points',A.shape[:3],'light',round(time.time()-t1,1),'s; inside solids',round(float((bad>.3).mean()),3),'mean',np.round(A.mean((0,1,2)),2),flush=True)
for j in range(RM.get('lid',0) if RM else 0,0,-1): A[-j]=A[-j-1]*.8;B[-j]=B[-j-1]*.8 # layers up between the joists, where no light was found
if RM and RM.get('gain'): A*=RM['gain'];B*=RM['gain'] # how far the eye opens in a dim room
if RM and RM.get('used'): c=A[(bad<.3)&(PY[:,None,None]<=RM['y1']-RM.get('pitch',0)*np.abs(PZ)[None,:,None]-.04)].mean(0);c=(c@np.array([.3,.6,.1])/c)**RM['used'];A*=c;B*=c[:,None] # how far the eye gets used to the color of the light in there
np.savez(out.replace('.bin','.npz'),A=A,B=B,S=S,bad=bad,PX=PX,PY=PY,PZ=PZ,room=json.dumps(RM))
