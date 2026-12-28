"""Run from the repository root:  python3 tests/test_all.py [site folder]"""
import sys, json, subprocess, os; sys.path.insert(0,'sim')
import numpy as np
from metric import *; import reconstruct as rc
site=sys.argv[1] if len(sys.argv)>1 else 'page'
def ok(n): print('ok  ',n)
# distances
r=np.zeros(1,REC)[0]; r['c']=np.random.default_rng(0).random((NC,4)); r['vw']=np.random.default_rng(1).random((NV,2)); r['s']=-1; r['s'][:,0]=np.arange(NM)%12; r['s'][:,1]=14+np.arange(NM)%6
X,L=enc(r); assert L.min()==2 and all(pd_(X[m],L[m],X[m],L[m])==0 for m in range(NM)); a,b=pd_(X[0],2,X[7],2),pd_(X[7],2,X[0],2); assert abs(a-b)<1e-12 and 0<a<=1; ok('utterance distance is zero on itself, symmetric, bounded')
# neighbour joining recovers a known tree exactly when distances are additive
D=np.array([[0,3,7,8],[3,0,8,9],[7,8,0,5],[8,9,5,0]],float); j,_=rc.nj(D); assert {j[0][0],j[0][1]} in ({0,1},{2,3}); ok('neighbour joining finds the right pair')
# reconstruction from identical daughters must return the mother
X_,_=enc(r); rec,_,_=rc.reconstruct([r]*3+[r],ms=range(12)); assert rc.score(rec,r,range(12))<1e-9; ok('reconstruction of an unchanged language is perfect')
# the page data
A=json.load(open(f'{site}/atlas.json')); S=json.load(open(f'{site}/speech.json')); G=A['gens'][-1]
assert len(A['names'])==len(A['island']['sites'])==len({n['n'] for n in A['names']}); assert all(len(x['s'].split(' '))==NM for x in S); assert sum(x['g']==G for x in S)==len(A['names']); assert sorted(A['stats']['tour'])==list(range(len(A['names'])))
for v,(f,p) in enumerate(zip(A['island']['found'],A['island']['parent'])): assert p<0 or A['island']['found'][p]<f; assert not any(x['v']==v and x['g']<f for x in S)
ok('every village has a unique name, a full phrasebook, an older parent, and says nothing before it exists')
# page (JavaScript) and analysis (Python) must read every phrase identically
js='''const fs=require("fs");let s=fs.readFileSync("page/atlas.js","utf8");const cut=s.indexOf("// ---- which part");
const f=new Function("document",s.slice(1,cut)+";return decode");const d=f({getElementById(){}});const S=JSON.parse(fs.readFileSync(process.argv[1]+"/speech.json"));
console.log(JSON.stringify(S.map(r=>{const l=d(r);return l.say.map(w=>w.map(x=>l.ipa[x]).join("")).join(" ")})))'''
J=json.loads(subprocess.run(['node','-e',js,site],capture_output=True,text=True,check=True).stdout); bad=0
for x,t in zip(S,J):
    q=dict(c=np.array(x['c'])/100,vw=np.array(x['w'])/100); T=table(q)  # 64-bit, as in the browser: rounded positions can tie
    T[ZERO]=''
    py=' '.join(''.join(T[12 if c=='-' else ord(c)-97 if c>='a' else ord(c)-51] for c in w) for w in x['s'].split(' ')); bad+=py!=t
assert bad==0,(bad,py[:80],t[:80]); ok(f'JavaScript and Python transcribe all {len(S)*NM:,} phrases identically')
# the voice: measured resonances of the five cardinal vowels
code='''eval(require("fs").readFileSync("page/voice.js","utf8")+";global.S=speakSamples");const x=S([[null,[+process.argv[1],+process.argv[2]]],[null,[+process.argv[1],+process.argv[2]]]],22050);process.stdout.write(Buffer.from(x.buffer))'''
from scipy.linalg import solve_toeplitz
for n,h,b,f1,f2 in [('i',1,.05,(230,380),(1950,2450)),('e',.62,.05,(400,560),(1800,2300)),('a',.03,.35,(620,850),(1200,1650)),('o',.66,.97,(360,520),(700,1050))]:
    x=np.frombuffer(subprocess.run(['node','-e',code,str(h),str(b)],capture_output=True,check=True).stdout,'<f4'); assert np.isfinite(x).all() and .5<np.abs(x).max()<=1
    q=x[2600:3400]*np.hamming(800); q=np.append(q[0],q[1:]-.95*q[:-1]); ac=np.correlate(q,q,'full')[799:824]; p=np.roots(np.r_[1,-solve_toeplitz(ac[:24],ac[1:25])]); p=p[p.imag>0]; fr=np.angle(p)*22050/2/np.pi; bw=-np.log(abs(p))*22050/np.pi; fr=np.sort(fr[(bw<400)&(fr>180)])
    assert f1[0]<fr[0]<f1[1] and f2[0]<fr[1]<f2[1],(n,fr[:3])
ok('synthesised i e a o have the resonances real vowels have')
