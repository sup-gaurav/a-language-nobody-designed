"""Make the island: terrain, contours, rivers, village sites, travel cost, settlement history."""
import numpy as np, json, sys
from scipy.ndimage import gaussian_filter, label, distance_transform_edt
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from contourpy import contour_generator
from PIL import Image, ImageDraw
seed=int(sys.argv[1]) if len(sys.argv)>1 else 4
W,H=300,210; r=np.random.default_rng(seed)
yy,xx=np.mgrid[0:H,0:W].astype(float)
def fbm(base,oct,gain=.5):
    z=np.zeros((H,W)); a=1
    for o in range(oct): n=gaussian_filter(r.standard_normal((H,W)),base/2**o,mode='wrap'); z+=a*n/n.std(); a*=gain
    return z/z.std()
warpx,warpy=fbm(34,4)*17,fbm(34,4)*15
X,Y=xx+warpx,yy+warpy
# a bent spine: distance to a crooked line of peaks
P=np.array([[52,142],[92,112],[128,118],[164,84],[204,92],[246,62]],float); rad=np.array([30,37,30,41,34,24],float)
d=np.full((H,W),9.)
for i in range(len(P)-1):
    a,b=P[i],P[i+1]; t=np.clip(((X-a[0])*(b-a)[0]+(Y-a[1])*(b-a)[1])/((b-a)**2).sum(),0,1); q=np.hypot(X-a[0]-t*(b-a)[0],Y-a[1]-t*(b-a)[1])/(rad[i]*(1-t)+rad[i+1]*t); d=np.minimum(d,q)
for cx,cy,rr in [(222,150,15),(247,143,8),(92,42,11),(40,82,7)]: d=np.minimum(d,np.hypot(X-cx,Y-cy)/rr*1.0+.12)
ridge=1-np.abs(fbm(26,5,.55)); base=1.05-d
h=base*0.75+0.16*fbm(16,5)*np.clip(base+.25,0,1)+np.clip(base,0,1)**1.5*np.clip(ridge+.4,0,2)*0.75
edge=np.minimum.reduce([xx,yy,W-1-xx,H-1-yy]); h-=np.clip(12-edge,0,12)*.09
lab,n=label(h>0); sz=np.bincount(lab.ravel()); 
for i in range(1,n+1):
    if sz[i]<45: h[lab==i]=-.02
h=gaussian_filter(h,.8); land=h>0; h/=h.max()
# rivers: drain downhill after filling pits, keep the big ones
import heapq
fill=np.where(land,np.inf,h); par=-np.ones((H,W,2),int); pq=[]; done=~land
for y,x in zip(*np.where(~land)): 
    heapq.heappush(pq,(h[y,x],y,x)) if land[max(0,y-1):y+2,max(0,x-1):x+2].any() else None
order=[]
while pq:
    z,y,x=heapq.heappop(pq)
    for dy in(-1,0,1):
        for dx in(-1,0,1):
            v,u=y+dy,x+dx
            if 0<=v<H and 0<=u<W and not done[v,u]: done[v,u]=True; fill[v,u]=max(z+1e-5,h[v,u]); par[v,u]=(y,x); order.append((v,u)); heapq.heappush(pq,(fill[v,u],v,u))
acc=np.ones((H,W))
for y,x in reversed(order): acc[tuple(par[y,x])]+=acc[y,x]
TH=170; river=land&(acc>TH); riv=[]; seen=np.zeros((H,W),bool)
for y,x in sorted(zip(*np.where(river)),key=lambda p:-fill[p]):
    if seen[y,x]: continue
    line=[(x,y)]; 
    while True:
        seen[y,x]=True; y,x=par[y,x]; line.append((int(x),int(y)))
        if not land[y,x] or seen[y,x]: break
    if len(line)>6: riv.append(line)
def smooth(l):
    a=np.array(l,float)
    for _ in range(3): a[1:-1]=(a[:-2]+2*a[1:-1]+a[2:])/4
    return a[::2].tolist()+[a[-1].tolist()]
# sites
sl=np.hypot(*np.gradient(gaussian_filter(h,1.5))); dc=distance_transform_edt(land); dr=distance_transform_edt(~river)
suit=np.where(land&(dc>1.5),np.exp(-dc/9)+.8*np.exp(-dr/4)-sl*7-h*.7+.15*r.random((H,W)),-9)
NVIL=32; sites=[]; s2=suit.copy()
def put(y,x,R=13): sites.append((int(x),int(y))); s2[np.hypot(yy-y,xx-x)<R]=-9
lb,_=label(land); 
for cx,cy in [(222,150),(92,42)]:     # someone always lives on the islets if they exist
    m=np.where((np.hypot(xx-cx,yy-cy)<26)&(lb!=np.bincount(lb[land]).argmax()),s2,-9)
    if m.max()>-5: put(*np.unravel_index(m.argmax(),m.shape))
while len(sites)<NVIL and s2.max()>-5: put(*np.unravel_index(s2.argmax(),s2.shape))
NVIL=len(sites); S=np.array(sites)
# travel cost
cost=np.where(land,1+14*sl+3.2*h+0.0,np.where(distance_transform_edt(~land)<7,.75,1.5)); shore=land&(dc<=1.5); cost[shore]+=1.0
idx=np.arange(W*H).reshape(H,W); I=[];J=[];V=[]
for dy,dx in((0,1),(1,0),(1,1),(1,-1)):
    a=idx[:H-dy,max(0,-dx):W-max(0,dx)]; b=idx[dy:,max(0,dx):W+min(0,dx)]; w=(cost.ravel()[a]+cost.ravel()[b])/2*np.hypot(dy,dx); I+=[a.ravel()];J+=[b.ravel()];V+=[w.ravel()]
G=coo_matrix((np.concatenate(V),(np.concatenate(I),np.concatenate(J))),(W*H,W*H)).tocsr(); G=G+G.T
D,pred=dijkstra(G,indices=[idx[y,x] for x,y in sites],return_predecessors=True); T=D[:,[idx[y,x] for x,y in sites]]
# settlement: landfall in the south-west, then outward, nearest unsettled place first with some luck
START,END_=100,200
first=int(np.argmin(S[:,0]-.9*S[:,1]*0.6)); found={first:0}; parent={first:-1}; t=START
while len(found)<NVIL:
    c=[(T[a,b]*(.75+.5*r.random()),a,b) for a in found for b in range(NVIL) if b not in found]; _,a,b=min(c); found[b]=int(t); parent[b]=a; t+=(END_-START)/(NVIL-2)
tau=np.median(np.sort(T,1)[:,1])*0.8; K=np.exp(-T/tau); np.fill_diagonal(K,0)
K/=np.median(K.sum(1)); 
with open('data/sites.txt','w') as f:
    f.write(f'{NVIL}\n'); [f.write(f'{found[i]} {parent[i]}\n') for i in range(NVIL)]; [f.write(' '.join(f'{x:.5f}' for x in k)+'\n') for k in K]
cg=contour_generator(xx,yy,gaussian_filter(h,.5)); lv=[0,.1,.2,.32,.45,.6,.75]; con=[[np.round(l,1).tolist() for l in cg.lines(v) if len(l)>10] for v in lv]
sea=contour_generator(xx,yy,distance_transform_edt(~land)); wl=[[np.round(l[::2],1).tolist() for l in sea.lines(v) if len(l)>20] for v in (2.2,4.8,8.2)]
def path(a,b):
    p=idx[S[b][1],S[b][0]]; o=[]
    while p>=0: o.append((int(p%W),int(p//W))); p=pred[a][p]
    return smooth(o[::-1]) if len(o)>4 else o
cs=4; tf=[np.clip(D[i].reshape(H,W)[cs//2::cs,cs//2::cs],0,200) for i in range(NVIL)]; tf=[np.round(t).astype(int).ravel().tolist() for t in tf]
kind=['w' if False else ('sea' if lb[y,x]!=np.bincount(lb[land]).argmax() else 'reeds' if dr[y,x]<4 else 'shore' if dc[y,x]<6 else 'hill') for x,y in sites]
json.dump(dict(w=W,h=H,sites=sites,found=[found[i] for i in range(NVIL)],parent=[parent[i] for i in range(NVIL)],T=np.round(T,1).tolist(),contours=con,sea=wl,rivers=[np.round(smooth(l),1).tolist() for l in riv],routes=[np.round(path(parent[i],i),1).tolist() if parent[i]>=0 else [] for i in range(NVIL)],cell=cs,travel=tf,kind=kind,dem=(np.clip(h,0,1)*255).astype(int).ravel().tolist()),open('data/island.json','w'))
im=Image.new('RGB',(W*4,H*4),(207,222,224)); dr_=ImageDraw.Draw(im)
for k,ls in enumerate(con):
    for l in ls: dr_.line([(x*4,y*4) for x,y in l],fill=(40+k*20,60,60) if k else (0,0,0),width=3 if k==0 else 1)
for l in riv: dr_.line([(x*4,y*4) for x,y in smooth(l)],fill=(40,90,200),width=2)
for i,(x,y) in enumerate(sites):
    if parent[i]>=0: dr_.line([(a*4,b*4) for a,b in path(parent[i],i)],fill=(200,120,40),width=2)
    dr_.ellipse((x*4-6,y*4-6,x*4+6,y*4+6),fill=(200,0,0)); dr_.text((x*4+8,y*4-6),f'{i}:{found[i]}',fill=(0,0,0))
im.save(f'data/island.png'); print(seed,NVIL,'land frac',land.mean().round(2),'contact',np.round(K.sum(1),2).min(),K.sum(1).max().round(2),'maxT',T.max().round())
