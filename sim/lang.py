"""Reading the simulator's recordings: phonetics -> IPA, and measures of structure."""
import numpy as np
F=(8,6,5); NM=240; NC,ZERO,END,NCS,NV,SL=12,12,13,14,6,10
WHO=['heron','crab','seal','goat','child','old woman','moon','boat']
DOES=['sleeps','feeds','sings','waits','hides','returns']
WHERE=['on the shore','in the reeds','on the hill','by the fire','out at sea']
W=np.array([1,.8,.5,.8]); REC=np.dtype([('g','<i4'),('v','<i4'),('c','<f4',(NC,4)),('vw','<f4',(NV,2)),('s','i1',(NM,SL))])
def load(p): return np.fromfile(p,REC)
M=np.array([(a,b,c) for a in range(8) for b in range(6) for c in range(5)])
def mid(a,b,c): return (a*6+b)*5+c
# (symbol, place, openness, voice, nasal)
IPA=[('p',.02,0,0,0),('b',.02,0,1,0),('m',.02,.05,1,1),('f',.08,.5,0,0),('v',.08,.5,1,0),('w',.02,1,1,0),('ʋ',.08,.78,1,0),
('θ',.24,.5,0,0),('ð',.24,.5,1,0),('t',.36,0,0,0),('d',.36,0,1,0),('n',.36,.05,1,1),('s',.38,.5,0,0),('z',.38,.5,1,0),('ɾ',.36,.72,1,0),('l',.38,.9,1,0),
('tʃ',.52,.2,0,0),('dʒ',.52,.2,1,0),('ʃ',.55,.52,0,0),('ʒ',.55,.52,1,0),('ɲ',.6,.05,1,1),('c',.64,0,0,0),('ɟ',.64,0,1,0),('ç',.66,.55,0,0),('j',.62,.95,1,0),
('k',.82,0,0,0),('g',.82,0,1,0),('ŋ',.82,.05,1,1),('x',.82,.5,0,0),('ɣ',.82,.5,1,0),('ɰ',.82,.9,1,0),('q',.94,.0,0,0),('ʁ',.95,.6,1,0),('ʔ',1,0,0,0),('h',1,.7,0,0),('ɦ',1,.8,1,0)]
VIPA=[('i',1,.05),('y',.95,.3),('ɨ',.95,.5),('u',1,.97),('ɪ',.8,.15),('ʊ',.8,.85),('e',.66,.05),('ø',.62,.3),('ə',.5,.5),('o',.66,.97),('ɛ',.36,.1),('œ',.36,.32),('ʌ',.36,.72),('ɔ',.36,.95),('æ',.15,.12),('a',.03,.35),('ɑ',.04,.8)]
IC=np.array([x[1:] for x in IPA]); IV=np.array([x[1:] for x in VIPA])
def cons(c):  # greedy unique naming is unnecessary: two near categories may share a letter
    d=(((c[:,None]-IC[None])*W)**2).sum(-1); return [IPA[i][0] for i in d.argmin(1)]
def vows(v): d=((v[:,None]-IV[None])**2).sum(-1); return [VIPA[i][0] for i in d.argmin(1)]
def table(r):
    return cons(r['c'])+['','.']+vows(r['vw'])
def seg(row,t): return [t[s] for s in row if s>=0]
def word(row,t): return ''.join(seg(row,t))
def lev(a,b):
    p=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        q=[i]
        for j,y in enumerate(b,1): q.append(min(p[j]+1,q[-1]+1,p[j-1]+(x!=y)))
        p=q
    return p[-1]
def topsim(S,n=1500,seed=0):
    r=np.random.default_rng(seed); i=r.integers(0,NM,n); j=r.integers(0,NM,n); k=i!=j; i,j=i[k],j[k]
    dm=(M[i]!=M[j]).sum(1); L=[[x for x in row if x>=0 and x!=ZERO] for row in S.tolist()]
    df=np.array([lev(L[a],L[b])/max(len(L[a]),len(L[b]),1) for a,b in zip(i,j)])
    from scipy.stats import spearmanr
    return spearmanr(dm,df).correlation
def show(r,n=0):
    t=table(r); out=[]
    for a in range(0,8): out.append(' '.join(f'{word(r["s"][mid(a,b,c)],t):>11}' for b,c in [(0,0),(1,0),(2,0),(3,0),(0,1),(0,2),(0,3),(1,3)]))
    return '\n'.join(out)
