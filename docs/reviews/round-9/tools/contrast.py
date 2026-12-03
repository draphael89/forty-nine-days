import json, sys, math
from PIL import Image
import numpy as np
def oklab(rgb):
    c = rgb.astype(np.float64)/255.0
    c = np.where(c<=0.04045, c/12.92, ((c+0.055)/1.055)**2.4)
    l = 0.4122214708*c[...,0]+0.5363325363*c[...,1]+0.0514459929*c[...,2]
    m = 0.2119034982*c[...,0]+0.6806995451*c[...,1]+0.1073969566*c[...,2]
    s = 0.0883024619*c[...,0]+0.2817188376*c[...,1]+0.6299787005*c[...,2]
    l_,m_,s_ = np.cbrt(l),np.cbrt(m),np.cbrt(s)
    return np.stack([0.2104542553*l_+0.7936177850*m_-0.0040720468*s_, 1.9779984951*l_-2.4285922050*m_+0.4505937099*s_, 0.0259040371*l_+0.7827717662*m_-0.8086757660*s_],-1)
def comps(mask):
    H,W = mask.shape; lab = np.zeros((H,W),int); n=0; out=[]
    for y in range(H):
        for x in range(W):
            if mask[y,x] and not lab[y,x]:
                n+=1; st=[(y,x)]; lab[y,x]=n; px=[]
                while st:
                    a,b=st.pop(); px.append((a,b))
                    for da in (-1,0,1):
                        for db in (-1,0,1):
                            c,d=a+da,b+db
                            if 0<=c<H and 0<=d<W and mask[c,d] and not lab[c,d]: lab[c,d]=n; st.append((c,d))
                out.append(px)
    return out
def run(name, label, base):
    info = json.load(open(f'{base}/{name}-{label}-info.json'))
    fin = np.array(Image.open(f'{base}/{name}-{label}-final.png').convert('RGB')); lay = np.array(Image.open(f'{base}/{name}-{label}-layer.png').convert('RGB'))
    p = info['player']; cam = info['cam']; hx, hy = int(p['x']+6-cam['x']), int(p['y']+14-cam['y'])
    hx=min(639,max(0,hx)); hy=min(359,max(0,hy))
    # actor colour = the layer colour at the hero's chest (search a small window for the most common colour)
    win = lay[max(0,hy-6):hy+6, max(0,hx-3):hx+3].reshape(-1,3); vals,cnt = np.unique(win,axis=0,return_counts=True); ac = vals[cnt.argmax()]
    mask = (lay==ac).all(-1)
    L = oklab(fin)
    res=[]
    for px in comps(mask):
        if len(px) < 40: continue
        ys=np.array([a for a,b in px]); xs=np.array([b for a,b in px])
        m = np.zeros(mask.shape,bool); m[ys,xs]=True
        # edge pairs: actor pixel with a 4-neighbour outside every actor
        de=[]
        for dy,dx in ((0,1),(0,-1),(1,0),(-1,0)):
            y2,x2 = ys+dy, xs+dx; ok=(y2>=0)&(y2<360)&(x2>=0)&(x2<640); y1,x1=ys[ok],xs[ok]; y2,x2=y2[ok],x2[ok]
            out = ~mask[y2,x2]
            d = np.linalg.norm(L[y1[out],x1[out]]-L[y2[out],x2[out]],axis=1); de.append(d)
        de=np.concatenate(de)
        # ring
        y0,y1b,x0,x1b = max(0,ys.min()-8),min(360,ys.max()+9),max(0,xs.min()-8),min(640,xs.max()+9)
        ring = ~mask[y0:y1b,x0:x1b]
        Lm = L[ys,xs].mean(0); Rm = L[y0:y1b,x0:x1b][ring].mean(0)
        isHero = m[max(0,hy-10):hy+10, max(0,hx-4):hx+4].any()
        res.append(dict(who='HERO' if isHero else 'actor', n=len(px), cx=int(xs.mean()), cy=int(ys.mean()), L_actor=round(Lm[0],3), L_ring=round(Rm[0],3), dL=round(abs(Lm[0]-Rm[0]),3), dE_mean=round(float(np.linalg.norm(Lm-Rm)),3),
                        edge_med=round(float(np.median(de)),3), edge_lost=round(float((de<0.06).mean()),2), chroma_actor=round(float(np.hypot(Lm[1],Lm[2])),3), chroma_ring=round(float(np.hypot(Rm[1],Rm[2])),3)))
    print(name, info['room'], 'tick', info['tick'], [(e['type'],e['x']-int(cam['x']),e['y']-int(cam['y'])) for e in info.get('enemies',[])])
    for r in res: print('   ', r)
base=sys.argv[1]
for a in sys.argv[2:]:
    n,l=a.split(':'); run(n,l,base)
