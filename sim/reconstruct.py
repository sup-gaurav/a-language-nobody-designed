"""The comparative method: rebuild the ancestor from living dialects only.
Input is what a fieldworker could write down today. No founding dates, no family tree, no symbols ids shared between villages."""
import numpy as np
from metric import *
def nj(D):
    """neighbour joining -> list of (a,b,parent,la,lb); leaves 0..n-1"""
    D=D.copy(); n=len(D); ids=list(range(n)); out=[]; nx=n
    while len(ids)>2:
        k=len(ids); r=D.sum(1); Q=(k-2)*D-r[:,None]-r[None]; np.fill_diagonal(Q,1e9); i,j=np.unravel_index(Q.argmin(),Q.shape)
        li=max(0,D[i,j]/2+(r[i]-r[j])/(2*(k-2))); lj=max(0,D[i,j]-li); out.append((ids[i],ids[j],nx,li,lj))
        d=(D[i]+D[j]-D[i,j])/2; keep=[q for q in range(k) if q not in(i,j)]; D=np.block([[D[np.ix_(keep,keep)],d[keep][:,None]],[d[keep][None],np.zeros((1,1))]]); ids=[ids[q] for q in keep]+[nx]; nx+=1
    out.append((ids[0],ids[1],nx,D[0,1]/2,D[0,1]/2)); return out,nx
def tree(joins,root):
    adj={}
    for a,b,p,la,lb in joins[:-1]: adj.setdefault(a,[]).append((p,la)); adj.setdefault(p,[]).append((a,la)); adj.setdefault(b,[]).append((p,lb)); adj.setdefault(p,[]).append((b,lb))
    a,b,_,l,_=joins[-1]; adj.setdefault(a,[]).append((b,2*l)); adj.setdefault(b,[]).append((a,2*l)); return adj
def midroot(adj,n):
    def far(s):
        dist={s:0}; pr={s:None}; st=[s]
        while st:
            u=st.pop()
            for v,l in adj[u]:
                if v not in dist: dist[v]=dist[u]+l; pr[v]=u; st.append(v)
        e=max(range(n),key=lambda q:dist[q]); return e,dist,pr
    a,_,_=far(0); b,d,pr=far(a); u=b
    if d[b]<=0: return 0,adj[0][0][0],0.,0.   # identical languages: any root will do
    while d[pr[u]]>d[b]/2: u=pr[u]
    return u,pr[u],d[u]-d[b]/2,d[b]/2-d[pr[u]]   # root sits on edge (u,p)
def align(A,B):
    """align two profiles (lists of columns; column = (mean features, share present))"""
    n,m=len(A),len(B); D=np.zeros((n+1,m+1)); D[:,0]=np.cumsum([0]+[GAP*a[1] for a in A]); D[0]=np.cumsum([0]+[GAP*b[1] for b in B])
    c=lambda a,b: 9. if a[0][6]!=b[0][6] else min(1.,np.sqrt(((a[0]-b[0])**2).sum())*1.6)*a[1]*b[1]+GAP*(a[1]*(1-b[1])+b[1]*(1-a[1]))
    for i in range(1,n+1):
        for j in range(1,m+1): D[i,j]=min(D[i-1,j-1]+c(A[i-1],B[j-1]),D[i-1,j]+GAP*A[i-1][1],D[i,j-1]+GAP*B[j-1][1])
    i,j=n,m; o=[]
    while i or j:
        if i and j and abs(D[i,j]-D[i-1,j-1]-c(A[i-1],B[j-1]))<1e-9: i-=1;j-=1;o.append((i,j))
        elif i and abs(D[i,j]-D[i-1,j]-GAP*A[i-1][1])<1e-9: i-=1;o.append((i,None))
        else: j-=1;o.append((None,j))
    return o[::-1],D[n,m]
def merge(A,wa,B,wb):
    al,_=align(A,B); s=wa+wb; o=[]
    for i,j in al:
        a=A[i] if i is not None else None; b=B[j] if j is not None else None
        pa=a[1] if a else 0; pb=b[1] if b else 0; p=(wa*pa+wb*pb)/s; q=wa*pa+wb*pb
        f=((wa*pa*a[0] if a else 0)+(wb*pb*b[0] if b else 0))/max(q,1e-9); o.append((f,p))
    return o
def reconstruct(rs,ms=range(NM),verbose=False):
    """rs: today's village records. Returns per scene a list of feature points for the ancestral form."""
    n=len(rs); X,L=stack(rs); D=cross(X,L,X,L,np.arange(0,NM,2)); joins,root=nj(D); adj=tree(joins,root); u,p,lu,lp=midroot(adj,n)
    out=[]
    for m in ms:
        # upward pass, Felsenstein-style: nearer relatives count for more
        def up(v,frm):
            if v<n: return [(X[v,m,k],1.) for k in range(L[v,m])],0.
            ch=[(up(w,v),l) for w,l in adj[v] if w!=frm]; (A,ea),la=ch[0]; va=ea+la+.02
            for (B,eb),lb in ch[1:]:
                vb=eb+lb+.02; A=merge(A,1/va,B,1/vb); va=va*vb/(va+vb)
            return A,va
        (A,ea),(B,eb)=up(u,p),up(p,u); P=merge(A,1/(ea+lu+.02),B,1/(eb+lp+.02))
        cons_=[f for f,q in P if q>=.5]
        # the smoothed consensus can be nobody's word; also consider every living form, and keep whichever sits closest to all, weighting by independence
        w=weights(D); C=[np.array(cons_).reshape(-1,7)]+[X[v,m,:L[v,m]] for v in range(n)]
        sc=[sum(w[v]*pd_(np.ascontiguousarray(c),len(c),X[v,m],L[v,m]) for v in range(n))*(.97 if k==0 else 1) for k,c in enumerate(C)]
        out.append(C[int(np.argmin(sc))])
    return out,D,joins
def weights(D): # villages in a dense cluster are not independent witnesses
    w=1/(np.exp(-(D/.25)**2).sum(1)); return w/w.sum()
def spell(f):
    s=''
    for x in f: s+= vows(x[None,4:6])[0] if x[6]>2 else cons((x[:4]/W)[None])[0]
    return s
def score(rec,r,ms=range(NM)):
    X,L=enc(r); return np.mean([pd_(np.ascontiguousarray(f),len(f),X[m],L[m]) for f,m in zip(rec,ms)])
