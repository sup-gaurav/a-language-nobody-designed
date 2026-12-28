"""What did eight other islands invent, and what happens when nothing is left unheard?"""
import sys,json,re; sys.path.insert(0,'sim'); from metric import *
src=open('sim/export.py').read(); exec(re.search(r"def owners\(r\):.*?return \(T_.*?\n",src,re.S).group(0))
out={}
for n in sys.argv[1:]:
    R=load(f'data/{n}.bin'); G=R['g'].max(); l=np.array([q.split() for q in open(f'data/{n}.log')],float); mat=np.array([q.split() for q in open(f'data/{n}.mat')],float)[-1,1:]; V=len(set(R['v'])); mat=mat.reshape(V,V); out[n]=[]
    for v in range(V):
        r=R[(R['v']==v)&(R['g']==G)][0]; o=owners(r); q=l[(l[:,1]==v)&(l[:,0]>G-10)]; h=q[:,2].sum()/max(1,q[:,3].sum()); t=table(r)
        d=dict(cons=o[0].round(2).tolist(),vow=o[1].round(2).tolist(),topsim=round(float(topsim(r['s'],3000)),2),wug=round(float(h),2),unheard=round(float(q[:,3].sum()/(q[:,3]+q[:,5]).sum()),3),heard=round(float(q[:,4].sum()/q[:,5].sum()),2),und=round(float(mat[v,v]),2),distinct=len({tuple(x) for x in r['s'].tolist()}),ex=[word(r['s'][m],t).replace('.','') for m in (mid(0,0,3),mid(3,0,3),mid(5,0,3),mid(3,2,3),mid(3,0,4))]); out[n].append(d); print(n,v,d)
json.dump(out,open('data/compare.json','w'))
