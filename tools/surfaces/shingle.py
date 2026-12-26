import sys,zipfile,io,json,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
root,out=sys.argv[1:3];S=1024;lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
info=json.load(open(out+'/town.json'));info['mean']=info['mean'][:10];info['names']=info['names'][:10]
for i,n in enumerate(['WoodSiding010','WoodSiding013']):
    z=zipfile.ZipFile(f'{root}/{n}/{n}.zip');f=lambda k:Image.open(io.BytesIO(z.read(f'{n}_2K-JPG_{k}.jpg'))).resize((S,S),Image.LANCZOS)
    d=lin(np.asarray(f('Color').convert('RGB'),np.float32)/255);l=d@np.array([.2126,.7152,.0722]);moss=np.clip((d[...,1]/np.maximum(d[...,0],1e-4)-1.02)*6,0,1);moss=gaussian_filter(moss,1.5);m0=d[moss<.2].mean(0);d=d*(1-moss[...,None])+(m0*(l/l.mean())[...,None]*.8)*moss[...,None]
    b=np.stack([gaussian_filter(d[...,c],S/9,mode='wrap') for c in range(3)],-1);m=d.mean((0,1));d=d*.6+.4*d*m/b;m=d.mean((0,1));info['mean'].append([round(float(v),4) for v in m]);info['names'].append(n)
    h=np.asarray(f('Displacement').convert('L'),np.float32)/255;lo,hi=np.percentile(h,[.5,99.5]);h=np.clip((h-lo)/(hi-lo),0,1);q=np.asarray(f('NormalGL').convert('RGB'),np.float32)/255;r=np.dstack([q[...,0],q[...,1],h])
    Image.fromarray((np.clip(srgb(d),0,1)*255+.5).astype(np.uint8)).save(f'{out}/town{10+i}c.avif',quality=70,subsampling='4:2:0',speed=4);Image.fromarray((np.clip(r,0,1)*255+.5).astype(np.uint8)).save(f'{out}/town{10+i}n.avif',quality=68,subsampling='4:4:4',speed=4);print(n,m)
json.dump(info,open(out+'/town.json','w'))
