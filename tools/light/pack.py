# python pack.py out.bin a.npz b.npz ... : cleans every box and puts them side by side in one 3D picture. First box in the list wins where they overlap. The light in the open is read from box-main.npz
import sys,json,gzip,struct,numpy as np
from scipy.ndimage import convolve
EM=6.0;u=lambda x:np.clip(np.round(x*255),0,255).astype(np.uint8)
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
for f in sys.argv[2:]:
    d=np.load(f);V,A,R,F=clean(d);PX,PY,PZ=d['PX'],d['PY'],d['PZ'];parts.append(V);boxes.append(dict(o=[round(float(p[0]),4) for p in (PX,PY,PZ)],s=[round(float(p[1]-p[0]),4) for p in (PX,PY,PZ)],n=[len(PX),len(PY),len(PZ)]));rm=json.loads(str(d['room'])) if 'room' in d else None
    if rm:w=rm.get('yaw',0);c,s=np.cos(w),np.sin(w);boxes[-1].update(o=[round(float(v),4) for v in (rm['x']+PX[0]*c+PZ[0]*s,PY[0],rm['z']-PX[0]*s+PZ[0]*c)],turn=[round(float(c),6),round(float(s),6)],pitch=rm.get('pitch',0),room=1)
    if f.endswith('box-main.npz'):
        iy=int(round((23.2-PY[0])/(PY[1]-PY[0])));m=(F[iy,...,12]>.99)&(d['bad'][iy]<.05);op=np.median(A[iy][m],0);print('open light',np.round(op,3),'slope up',np.round(np.median(R[iy][m],0)[:,1],3))
# Where each one goes: the biggest first, always into the corner that keeps the picture shortest. Every width is tried and the smallest picture taken
def lay(W,H):
    done=[];at=[None]*len(parts)
    for i in sorted(range(len(parts)),key=lambda i:-parts[i].size):
        z,y,x=parts[i].shape[:3];best=None
        for X0 in {0}|{q[0]+q[3] for q in done}:
            if X0+x>W:continue
            for Y0 in {0}|{q[1]+q[4] for q in done}:
                if Y0+y>H:continue
                for Z0 in {0}|{q[2]+q[5] for q in done}:
                    if best and (Z0+z,Y0,X0)>=best:continue
                    if all(X0+x<=q[0] or X0>=q[0]+q[3] or Y0+y<=q[1] or Y0>=q[1]+q[4] or Z0+z<=q[2] or Z0>=q[2]+q[5] for q in done):best=(Z0+z,Y0,X0)
        Z1,Y0,X0=best;at[i]=(X0,Y0,Z1-z);done.append((X0,Y0,Z1-z,x,y,z))
    return max(q[2]+q[5] for q in done)*W*H,W,H,max(q[2]+q[5] for q in done),at
H=max(v.shape[1] for v in parts);w0=max(v.shape[2] for v in parts);_,X,Y,Z,at=min((lay(W,h) for h in (H,H+20,H+48) for W in range(w0,w0*2+40,6)),key=lambda q:q[0]);T=np.zeros((Z,Y,X,4),np.uint8);used=np.zeros((Z,Y,X),bool)
for v,(ax,ay,az),b in zip(parts,at,boxes):
    s=(slice(az,az+v.shape[0]),slice(ay,ay+v.shape[1]),slice(ax,ax+v.shape[2]));assert not used[s].any(),'overlap';used[s]=True;T[s]=v;b['at']=[ax,ay,az]
h=json.dumps(dict(size=[X,Y,Z],boxes=boxes,open=[round(float(v),3) for v in op],max=EM)).encode();raw=struct.pack('<I',len(h))+h+b'\0'*((4-(len(h)%4))%4)+T.tobytes();z=gzip.compress(raw,9);open(sys.argv[1],'wb').write(z);print('light',X,Y,Z,'full',round(float(used.mean()),2),round(len(raw)/1e6,1),'->',round(len(z)/1e6,1),'MB')
