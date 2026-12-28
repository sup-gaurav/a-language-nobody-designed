"""Turn a run into what the page needs, plus the measurements quoted in it."""
import sys,json; sys.path.insert(0,'sim'); from metric import *; import reconstruct as rc
from scipy.stats import spearmanr
run=sys.argv[1]; STEP=int(sys.argv[2]) if len(sys.argv)>2 else 10; out=sys.argv[3] if len(sys.argv)>3 else 'page'
I=json.load(open('data/island.json')); R=load(f'data/{run}.bin'); G=int(R['g'].max()); G-=G%STEP; V=len(I['sites']); at={(int(r['g']),int(r['v'])):r for r in R}
found,parent=I['found'],I['parent']; first=parent.index(-1); gens=list(range(0,G+1,STEP)); st={}
log=np.array([l.split() for l in open(f'data/{run}.log')],float)
# ---- names: a village is called whatever its founders would have said about the place, clipped by use
ROM={'ʃ':'sh','ʒ':'zh','tʃ':'ch','dʒ':'j','ŋ':'ng','ɲ':'ny','ɾ':'r','ʁ':'r','θ':'th','ð':'dh','x':'kh','ɣ':'gh','ɰ':'w','ʋ':'v','ʔ':'','ɦ':'h','ç':'h','c':'ky','ɟ':'gy','j':'y','ɨ':'y','ɪ':'i','ʊ':'u','ɛ':'e','ə':'a','ɔ':'o','ʌ':'a','æ':'a','ɑ':'a','ø':'oe','œ':'oe'}
rng=np.random.default_rng(3); names=[None]*V; used=set(); useds=set()
where={'shore':0,'reeds':1,'hill':2,'sea':4}
for v in sorted(range(V),key=lambda v:found[v]):
    src=at[(max(found[v],0) if parent[v]>=0 else 60,v)]; t=table(src); best=None   # the first village takes its name once there is a language to name it in
    for _ in range(600):
        m=mid(rng.integers(8),rng.integers(6),where[I['kind'][v]] if rng.random()<.8 or parent[v]>=0 else 0); 
        if m in useds: continue
        s=[x for x in src['s'][m] if x>=0][:6]; ip=[t[x] for x in s]; ro=''.join(ROM.get(x,x if x!='.' else '') for x in ip)
        import re; ro=re.sub(r'(.)\1\1+',r'\1\1',ro); syl=len(s)//2; sc=abs(len(ro)-6)+(3 if len(set(ip))<4 else 0)+(2 if re.search('[aeiouy]{3}',ro) else 0)+3*sum(max(0,3-lev(ro,u)) for u in used)+rng.random()
        if best is None or sc<best[0]: best=(sc,m,ro,''.join(ip).replace('.',''))
    _,m,ro,ip=best; used.add(ro); useds.add(m); a,b,c=M[m]; names[v]=dict(n=ro.capitalize(),ipa=ip,m=int(m),gloss=f"{WHO[a]} {DOES[b]} {WHERE[c]}")
# ---- colours: 3-D scaling of every village at every time, against today's villages
keys=[(g,v) for g in gens for v in range(V) if (g,v) in at]; X,L=stack([at[k] for k in keys]); ms=np.arange(0,NM,3)
last=[i for i,k in enumerate(keys) if k[0]==G]; anc=[i for i,k in enumerate(keys) if k[1]==first and k[0]>=60 and k[0]<G]; lm=last   # axes are the ways villages differ today; the past is projected onto them
D=cross(X,L,X[lm],L[lm],ms); DL=D[lm]; n=len(lm); mu=(DL**2).mean(0); B=-.5*(DL**2-mu-mu[:,None]+(DL**2).mean()); w,U=np.linalg.eigh(B); w,U=w[::-1][:3],U[:,::-1][:,:3]; E=-.5*((D**2-mu)@(U/np.sqrt(w))); st['mds']=[float(x) for x in w/np.abs(np.linalg.eigvalsh(B)).sum()]
c0=E[last].mean(0); E=E-c0; sc=np.quantile(np.abs(E[last]),.9,axis=0)
np.save('data/mds.npy',E)
col={k:[round(float(x),3) for x in np.clip(E[i]/sc,-1.3,1.3)] for i,k in enumerate(keys)}
with open(f'{out}/speech.json','w') as f:
    f.write('[\n'); rows=[]
    for g,v in keys:
        r=at[(g,v)]; s=' '.join(''.join('-' if x==ZERO else chr(97+x) if x<ZERO else chr(65+x-NCS) for x in row if x>=0) for row in r['s'])
        rows.append(json.dumps(dict(g=g,v=v,k=col[(g,v)],c=[[int(round(float(q)*100)) for q in c] for c in r['c']],w=[[int(round(float(q)*100)) for q in c] for c in r['vw']],s=s),separators=(',',':')))
    f.write(',\n'.join(rows)+'\n]\n')
# ---- what explains who sounds like whom?
XT,LT=X[last],L[last]; DT=cross(XT,LT,XT,LT,np.arange(NM)); iu=np.triu_indices(V,1); T=np.array(I['T'])
def ancs(v):
    o=[v]
    while parent[o[-1]]>=0: o.append(parent[o[-1]])
    return o
def split(a,b): # generation at which two villages last shared a home
    A,B=ancs(a),ancs(b); 
    for x in A:
        if x in B: break
    ia=A.index(x); ib=B.index(x); return min([found[A[ia-1]]] if ia else [10**6])if ib==0 else (min([found[B[ib-1]]]) if ia==0 else min(found[A[ia-1]],found[B[ib-1]]))
S=np.array([[G-split(a,b) if a!=b else 0 for b in range(V)] for a in range(V)],float)
def rk(x): return np.argsort(np.argsort(x)).astype(float)
def partial(x,y,z):
    x,y,z=[rk(q) for q in(x,y,z)]; rx=x-np.polyval(np.polyfit(z,x,1),z); ry=y-np.polyval(np.polyfit(z,y,1),z); return float(np.corrcoef(rx,ry)[0,1])
st['travel']=float(spearmanr(T[iu],DT[iu])[0]); st['tree']=float(spearmanr(S[iu],DT[iu])[0]); st['travel_given_tree']=partial(T[iu],DT[iu],S[iu]); st['tree_given_travel']=partial(S[iu],DT[iu],T[iu])
pm=[]; 
for _ in range(999): p=rng.permutation(V); pm.append((spearmanr(T[np.ix_(p,p)][iu],DT[iu])[0],spearmanr(S[np.ix_(p,p)][iu],DT[iu])[0]))
st['mantel_p']=[float((np.array(pm)[:,i]>=[st['travel'],st['tree']][i]).mean()) for i in (0,1)]
mat=np.array([l.split() for l in open(f'data/{run}.mat')],float); M_=mat[mat[:,0]==mat[-1,0]][0,1:].reshape(V,V); st['intel']=dict(self=float(np.diag(M_).mean()),near=float(np.mean([M_[a,np.argsort(T[a])[1:4]].mean() for a in range(V)])),far=float(np.mean([M_[a,np.argsort(T[a])[-8:]].mean() for a in range(V)])))
st['shuffled']=float(np.mean([pd_(XT[a,m],LT[a,m],XT[b,(m*7+31)%240],LT[b,(m*7+31)%240]) for m in range(240) for a,b in [(0,1),(3,9),(20,11)]]))
# ---- growth of grammar in the first village
f=log[log[:,1]==first]; st['wug']=[[int(g)]+[round(float(x),3) for x in (lambda w:(w[:,2].sum()/max(1,w[:,3].sum()),w[:,4].sum()/max(1,w[:,5].sum())))(f[(f[:,0]>=g-2)&(f[:,0]<=g+2)&(f[:,0]>0)])]+[round(float(topsim(at[(g,first)]['s'],1500)),3)] for g in range(0,G+1,5)]
# ---- reconstruction
now=[at[(G,v)] for v in range(V)]; rec,Dn,joins=rc.reconstruct(now); t0=sorted(found)[1]
curve=[[g,round(float(rc.score(rec,at[(g,first)])),4)] for g in range(0,G+1,2) if (g,first) in at]; pro=at[(t0,first)]; XP,LP=enc(pro)
per=[float(pd_(np.ascontiguousarray(rec[m]),len(rec[m]),XP[m],LP[m])) for m in range(NM)]; per_v=[[float(pd_(XT[v,m],LT[v,m],XP[m],LP[m])) for m in range(NM)] for v in range(V)]; vs_=[float(rc.score([XT[v,m,:LT[v,m]] for m in range(NM)],pro)) for v in range(V)]
base=float(np.mean([pd_(np.ascontiguousarray(rec[m]),len(rec[m]),XP[(m*7+31)%NM],LP[(m*7+31)%NM]) for m in range(NM)]))
tp=table(pro); st['recon']=dict(t0=t0,curve=curve,score=float(np.mean(per)),villages=vs_,chance=base,per=[round(x,3) for x in per],forms=[rc.spell(f) for f in rec],feat=[[[round(float(q),3) for q in (list(x[:4]/W) if x[6]<2 else [9,x[4],x[5]])] for x in f] for f in rec],exact=int(sum(rc.spell(rec[m])==word(pro['s'][m],tp).replace('.','') for m in range(NM))))
# ---- sound correspondences: what each ancestral consonant became, village by village
def pairs(A,la,B,lb):
    D=np.zeros((la+1,lb+1)); D[:,0]=np.arange(la+1)*GAP; D[0]=np.arange(lb+1)*GAP
    for i in range(1,la+1):
        for j in range(1,lb+1): D[i,j]=min(D[i-1,j]+GAP,D[i,j-1]+GAP,D[i-1,j-1]+(2 if A[i-1,6]!=B[j-1,6] else sub(A[i-1],B[j-1])))
    i,j=la,lb; o=[]
    while i:
        if j and abs(D[i,j]-D[i-1,j-1]-(2 if A[i-1,6]!=B[j-1,6] else sub(A[i-1],B[j-1])))<1e-9: i-=1;j-=1;o.append((i,j))
        elif abs(D[i,j]-D[i-1,j]-GAP)<1e-9: i-=1;o.append((i,None))
        else: j-=1
    return o
from collections import Counter
sp=[[x for x in row if x>=0 and x!=ZERO] for row in pro['s'].tolist()]; use=Counter(x for r_ in sp for x in r_); law={}; tn=[table(r) for r in now]; sn=[[[x for x in row if x>=0 and x!=ZERO] for row in r['s'].tolist()] for r in now]
for x,n_ in use.most_common():
    if n_<12: continue
    row=[]
    for v in range(V):
        c=Counter()
        for m in range(NM):
            if per_v[v][m]>.42: continue      # the word itself was replaced; its sounds are no evidence
            for i,j in pairs(XP[m],LP[m],XT[v,m],LT[v,m]):
                if sp[m][i]==x: c[tn[v][sn[v][m][j]] if j is not None else '∅']+=1
        t=sum(c.values()); row.append([c.most_common(1)[0][0],round(c.most_common(1)[0][1]/t,2),t] if t else ['',0,0])
    law[tp[x]+('' if tp[x] not in law else "'")]=dict(n=n_,v=int(x>=NCS),row=row)
st['laws']=law
st['survive']=float(np.mean(np.array(per_v)<=.42)); cl=[(x[1],x[2]) for q in law.values() if not q['v'] for x in q['row']]; st['regular']=float(sum(a*b for a,b in cl)/sum(b for _,b in cl)); vl=[(x[1],x[2]) for q in law.values() if q['v'] for x in q['row']]; st['regular_v']=float(sum(a*b for a,b in vl)/sum(b for _,b in vl))
# who owns which letters? share of consonants / vowels that change when only one part of the scene changes
def owners(r):
    S=[[x for x in row if x>=0 and x!=ZERO] for row in r['s'].tolist()]; T_=np.zeros((2,3)); 
    for m in range(NM):
        a=list(M[m]); rate=np.zeros((len(S[m]),3))
        for f in range(3):
            alt=[mid(*[(q if k==f else a[k]) for k in range(3)]) for q in range(F[f]) if q!=a[f]]
            for z in alt:
                A,B=S[m],S[z]; D=np.zeros((len(A)+1,len(B)+1)); D[:,0]=range(len(A)+1); D[0]=range(len(B)+1); c=lambda x,y:0 if x==y else (1 if (x<NCS)==(y<NCS) else 3)
                for i in range(1,len(A)+1):
                    for j in range(1,len(B)+1): D[i,j]=min(D[i-1,j]+1,D[i,j-1]+1,D[i-1,j-1]+c(A[i-1],B[j-1]))
                i,j=len(A),len(B)
                while i:
                    if j and D[i,j]==D[i-1,j-1]+c(A[i-1],B[j-1]): i-=1;j-=1; rate[i,f]+=(A[i]!=B[j])/len(alt)
                    elif D[i,j]==D[i-1,j]+1: i-=1; rate[i,f]+=1/len(alt)
                    else: j-=1
        for i,x in enumerate(S[m]): T_[int(x>=NCS),rate[i].argmax()]+=1
    return (T_/np.maximum(1,T_.sum(1,keepdims=True)))
st['own']=[np.round(owners(r),2).tolist() for r in now]; st['own0']=np.round(owners(pro),2).tolist()
# a walk that calls at every village
tour=[first]; left=set(range(V))-{first}
while left: b=min(left,key=lambda q:T[tour[-1],q]); tour.append(b); left.remove(b)
ln=lambda t:sum(T[t[i],t[i+1]] for i in range(len(t)-1)); imp=True
while imp:
    imp=False
    for i in range(1,V-1):
        for j in range(i+1,V):
            q=tour[:i]+tour[i:j+1][::-1]+tour[j+1:]
            if ln(q)<ln(tour)-1e-9: tour=q; imp=True
st['tour']=tour
st['joins']=[[int(a),int(b),int(p),round(float(x),4),round(float(y),4)] for a,b,p,x,y in joins]
ev=[l.split() for l in open(f'data/{run}.events')]; st['events']=[[int(e[0]),int(e[1]),e[2],e[3],int(e[4]),int(e[5])] for e in ev if int(e[0])<=G]
st['mat']=np.round(M_,2).tolist()
json.dump(dict(gens=gens,first=first,names=names,stats=st,island={k:I[k] for k in I if k!='T'}),open(f'{out}/atlas.json','w'),separators=(',',':'))
import os; print({k:v for k,v in st.items() if k not in('wug','recon','joins','events','mat','laws','own','tour')}); print('own ancestor [C,V]x[who,does,where]',st['own0'],'today mean',np.mean(st['own'],0).round(2).tolist()); print({k:(q['n'],' '.join(x[0] or '-' for x in q['row']),round(float(np.mean([x[1] for x in q['row'] if x[2]])),2)) for k,q in law.items()}); r=st['recon']; print('recon',round(r['score'],3),'best village',round(min(vs_),3),'mean village',round(np.mean(vs_),3),'chance',round(base,3),'exact',r['exact'],'t0',t0,'curve min at',min(curve,key=lambda c:c[1])); print('curve',curve[::8]); print([n['n'] for n in names]); print(os.path.getsize(f'{out}/speech.json')//1024,'KB',os.path.getsize(f'{out}/atlas.json')//1024,'KB'); print('events',len(st['events']))
