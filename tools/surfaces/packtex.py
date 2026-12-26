# python packtex.py outdir set size name... : one picture strip per map. color: sRGB with the slow light and dark patches evened out; relief: normal x, normal y, height
import sys,os,glob,json,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
Image.MAX_IMAGE_PIXELS=None;out,setn,S=sys.argv[1],sys.argv[2],int(sys.argv[3]);names=sys.argv[4:];os.makedirs(out,exist_ok=True);info=[]
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
for i,spec in enumerate(names):
    n,flat=(spec.split(':')+['.8'])[:2];f=lambda m:Image.open(glob.glob('tex/'+n+'_'+m+'_2k.*')[0])
    d=lin(np.asarray(f('d').convert('RGB').resize((S,S),Image.LANCZOS),np.float32)/255);k=float(flat);b=np.stack([gaussian_filter(d[...,c],S/9,mode='wrap') for c in range(3)],-1);m=d.mean((0,1));d=d*(1-k)+k*d*m/np.maximum(b,1e-3);m=d.mean((0,1));info.append([round(float(v),4) for v in m])
    h=f('h');h=np.asarray(h.convert('I;16') if h.mode.startswith('I') else h.convert('L'),np.float32);h=np.asarray(Image.fromarray(h).resize((S,S),Image.BILINEAR));h=h-gaussian_filter(h,S/7,mode='wrap');lo,hi=np.percentile(h,[.5,99.5]);h=np.clip((h-lo)/(hi-lo),0,1)
    q=np.asarray(f('n').convert('RGB').resize((S,S),Image.LANCZOS),np.float32)/255;r=np.dstack([q[...,0],q[...,1],h]);r[...,:2]+=.50196-r[...,:2].mean((0,1))
    Image.fromarray((np.clip(srgb(d),0,1)*255+.5).astype(np.uint8)).save(f'{out}/{setn}{i}c.avif',quality=68,subsampling='4:2:0',speed=4);Image.fromarray((np.clip(r,0,1)*255+.5).astype(np.uint8)).save(f'{out}/{setn}{i}n.avif',quality=66,subsampling='4:4:4',speed=4)
json.dump(dict(size=S,mean=info,names=names),open(f'{out}/{setn}.json','w'));print(setn,info,round(sum(os.path.getsize(f) for f in glob.glob(f'{out}/{setn}*.avif'))/1e6,1),'MB')
