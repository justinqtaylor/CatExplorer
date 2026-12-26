# python pack.py out.bin a.npz@x,z b.npz@x,z ... : cleans every box and puts them side by side in one 3D picture. First box in the list wins where they overlap.
import sys,json,gzip,struct,numpy as np
from scipy.ndimage import convolve
EM=6.0;u=lambda x:np.clip(np.round(x*255),0,255).astype(np.uint8);out=[];probe=[]
ROOMS=[]
def clean(d):
    A,B,S,bad=d['A'],d['B'],d['S'],d['bad'].copy();rm=json.loads(str(d['room'])) if 'room' in d else None;Y,Z,X=np.meshgrid(d['PY'],d['PZ'],d['PX'],indexing='ij')
    if rm:bad[Y>rm['y1']-rm.get('pitch',0)*np.abs(Z)-.04]=1
    else:
        for q in ROOMS: # in the big boxes the rooms count as solid, so that no darkness leaks out of them
            w=q.get('yaw',0);c,s=np.cos(w),np.sin(w);x=X-q['x'];z=Z-q['z'];lx=x*c-z*s;lz=x*s+z*c;bad[(np.abs(lx)<q['hx']+.2)&(np.abs(lz)<q['hz']+.2)&(Y>q['y0']-.5)&(Y<q['y1']-q.get('pitch',0)*np.abs(lz)+.1)]=1
    ok=(bad<.3).astype(np.float32);F=np.concatenate([A,B.reshape(*A.shape[:3],9),S[...,None]],-1)
    K=np.array([1,2,1],np.float32);K=K[:,None,None]*K[None,:,None]*K[None,None,:];K[1,1,1]=16
    W=ok.copy();F=F*ok[...,None];w=convolve(W,K,mode='nearest');G=np.stack([convolve(F[...,i],K,mode='nearest') for i in range(13)],-1)/np.maximum(w,1e-6)[...,None];F=np.where(ok[...,None]>0,G,0);K[1,1,1]=0
    for it in range(12):
        miss=W==0
        if not miss.any():break
        w=convolve(W,K,mode='constant');G=np.stack([convolve(F[...,i],K,mode='constant') for i in range(13)],-1)/np.maximum(w,1e-6)[...,None];new=miss&(w>0);F[new]=G[new];W[new]=1
    A=np.maximum(F[...,:3],1e-3);R=F[...,3:12].reshape(*A.shape[:3],3,3)/A[...,None]
    if rm and 'side' in rm:R=R*np.minimum(1,rm['side']/np.maximum(np.linalg.norm(R,axis=-1,keepdims=True),1e-3)) # how much of the light may come from one side: the walls around a small window would be black otherwise
    t0=u(np.concatenate([np.sqrt(A/EM),F[...,12:13]],-1));bl=[t0]+[np.concatenate([u(R[...,k,:]/4+.5),np.full((*A.shape[:3],1),255,np.uint8)],-1) for k in range(3)]
    return np.concatenate(bl,0).transpose(1,0,2,3),A,R,F
parts=[];boxes=[];ROOMS=[v for v in json.load(open('rooms.json')).values()]
for a in sys.argv[2:]:
    f,at=a.split('@');ax,az=[int(v) for v in at.split(',')];d=np.load(f);V,A,R,F=clean(d);PX,PY,PZ=d['PX'],d['PY'],d['PZ'];parts.append((V,ax,az));boxes.append(dict(o=[round(float(p[0]),4) for p in (PX,PY,PZ)],s=[round(float(p[1]-p[0]),4) for p in (PX,PY,PZ)],n=[len(PX),len(PY),len(PZ)],at=[ax,0,az]));rm=json.loads(str(d['room'])) if 'room' in d else None
    if rm:w=rm.get('yaw',0);c,s=np.cos(w),np.sin(w);boxes[-1].update(o=[round(float(v),4) for v in (rm['x']+PX[0]*c+PZ[0]*s,PY[0],rm['z']-PX[0]*s+PZ[0]*c)],turn=[round(float(c),6),round(float(s),6)],pitch=rm.get('pitch',0),room=1)
    0;probe.append((f,d,A,R,F))
X=max(v.shape[2]+ax for v,ax,az in parts);Y=max(v.shape[1] for v,ax,az in parts);Z=max(v.shape[0]+az for v,ax,az in parts);T=np.zeros((Z,Y,X,4),np.uint8);used=np.zeros((Z,X),bool)
for v,ax,az in parts:
    s=(slice(az,az+v.shape[0]),slice(ax,ax+v.shape[2]));assert not used[s].any(),'overlap';used[s]=True;T[s[0],:v.shape[1],s[1]]=v
# light in the open, from the last and coarsest box: 1 m over dry flat ground with the sun on it
f,d,A,R,F=[q for q in probe if 'isle' in q[0]][0];iy=int(round((23.2-d['PY'][0])/(d['PY'][1]-d['PY'][0])));m=(F[iy,...,12]>.99)&(d['bad'][iy]<.05);op=np.median(A[iy][m],0);print('open light',np.round(op,3),'slope up',np.round(np.median(R[iy][m],0)[:,1],3))
h=json.dumps(dict(size=[X,Y,Z],boxes=boxes,open=[round(float(v),3) for v in op],max=EM)).encode();raw=struct.pack('<I',len(h))+h+b'\0'*((4-(len(h)%4))%4)+T.tobytes();z=gzip.compress(raw,9);open(sys.argv[1],'wb').write(z);print('light',X,Y,Z,round(len(raw)/1e6,1),'->',round(len(z)/1e6,1),'MB')
