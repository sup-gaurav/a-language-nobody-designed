"""Fold the side experiments into the page data."""
import json,sys
A=json.load(open('docs/atlas.json')); S=A['stats']; S['compare']=json.load(open('data/compare.json')); I=json.load(open('data/iso_out/atlas.json'))['stats']
S['iso']={k:I[k] for k in('travel','tree','travel_given_tree','tree_given_travel','intel')}|dict(curve=I['recon']['curve'],score=I['recon']['score'],chance=I['recon']['chance'],villages=I['recon']['villages'],exact=I['recon']['exact'])
T=json.load(open('sim/text.json')) if len(sys.argv)<2 else dict(isoText='(pending)'); S.update(T)
A['island']['travel']=[[min(99,int(x)) for x in t] for t in A['island']['travel']]
A['island']['T']=[[round(x) for x in t] for t in json.load(open('data/island.json'))['T']]   # site-to-site travel, for the games
json.dump(A,open('docs/atlas.json','w'),separators=(',',':')); print({k:v for k,v in S['iso'].items() if k not in('curve','villages')}, 'min at',min(S['iso']['curve'],key=lambda c:c[1]))
