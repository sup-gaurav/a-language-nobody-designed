"""Distances between utterances, measured in the mouth rather than on paper."""
import numpy as np, numba as nb
from lang import *
def feats(r):
    """each symbol as a point: consonants (place, openness, voice, nasal, 0,0), vowels (.., height, backness)"""
    P=np.full((NCS+NV,7),np.nan); P[:NC,:4]=r['c']*W; P[:NC,4:]=0; P[NCS:,:4]=0; P[NCS:,4:6]=r['vw']; P[NCS:,6]=5; return P   # 5 = never align C with V
def enc(r):
    """-> array (NM,SL,7) of features with the empty onset dropped, and lengths"""
    P=feats(r); X=np.zeros((NM,SL,7)); L=np.zeros(NM,int)
    for m in range(NM):
        s=[x for x in r['s'][m] if x>=0 and x!=ZERO]; L[m]=len(s); X[m,:len(s)]=P[s]
    return X,L
@nb.njit(cache=True)
def sub(a,b):
    t=0.
    for k in range(7): t+=(a[k]-b[k])**2
    return min(1.,np.sqrt(t)*1.6)
GAP=.6
@nb.njit(cache=True)
def pd_(A,la,B,lb):
    D=np.zeros((la+1,lb+1))
    for i in range(la+1): D[i,0]=i*GAP
    for j in range(lb+1): D[0,j]=j*GAP
    for i in range(1,la+1):
        for j in range(1,lb+1):
            D[i,j]=min(D[i-1,j]+GAP,D[i,j-1]+GAP,D[i-1,j-1]+(2 if A[i-1,6]!=B[j-1,6] else sub(A[i-1],B[j-1])))
    return D[la,lb]/max(la,lb,1)
@nb.njit(parallel=True,cache=True)
def cross(XA,LA,XB,LB,ms):
    """mean utterance distance for every pair of languages; X: (n,NM,SL,7)"""
    n,k=len(XA),len(XB); D=np.zeros((n,k))
    for i in nb.prange(n):
        for j in range(k):
            t=0.
            for m in ms: t+=pd_(XA[i,m],LA[i,m],XB[j,m],LB[j,m])
            D[i,j]=t/len(ms)
    return D
def stack(rs): 
    e=[enc(r) for r in rs]; return np.stack([x for x,_ in e]),np.stack([l for _,l in e])
