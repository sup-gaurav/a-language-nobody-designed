// node tests/games.js  - are the games fair, solvable and repeatable?
const fs=require('fs'),assert=require('assert');const src=['core','rules'].map(f=>fs.readFileSync(`docs/${f}.js`,'utf8')).join('\n');
const X=new Function('document',src+';return{decode,newcomerGame,lostGame,lostScore,beginner,letters,unlike,dice,un,LEVELS,ASKS}')({getElementById(){}});
const A=JSON.parse(fs.readFileSync('docs/atlas.json')),S=JSON.parse(fs.readFileSync('docs/speech.json')),now=[];S.filter(r=>r.g===360).forEach(r=>now[r.v]=X.decode(r));const T=A.island.T;
const N=300;let t0=Date.now(),worst=0,seen=new Set(),pos=[0,0,0,0];
for(let i=0;i<N;i++){const t=Date.now(),g=X.newcomerGame('t'+i,now);worst=Math.max(worst,Date.now()-t);assert.equal(new Set(g.map(l=>l.v)).size,3);
 g.forEach((l,n)=>{seen.add(l.v);assert.equal(l.questions.length,X.LEVELS[n].ask);for(const q of l.questions){assert(!l.lessons.includes(q.m));assert(q.options.every(o=>!l.lessons.includes(o)));assert.equal(new Set(q.options).size,4);assert.equal(new Set(q.options.map(o=>X.letters(now[l.v],o).join(''))).size,4);assert.equal(q.options[X.beginner(q,l.lessons,now[l.v])],q.m);pos[q.options.indexOf(q.m)]++;}});}
assert.deepEqual(X.newcomerGame('abc',now),X.newcomerGame('abc',now));assert.notDeepEqual(X.newcomerGame('abc',now),X.newcomerGame('abd',now));const tot=pos.reduce((a,b)=>a+b);assert(pos.every(p=>Math.abs(p/tot-.25)<.03));
console.log(`ok   ${N} Newcomer games: every question is new, unambiguous and solvable from its lessons (slowest ${worst} ms, ${seen.size} of 32 villages used)`);
// a player who asks sensibly: start central, then always ask the villages most likely given what was heard
let bot=0,rnd=0,right=0,n=0;const R=X.dice('bot');worst=0;
for(let i=0;i<N;i++){const t=Date.now(),g=X.lostGame('t'+i,now);worst=Math.max(worst,Date.now()-t);assert.equal(new Set(g.map(r=>r.v)).size,5);
 for(const r of g){const d=u=>r.scenes.reduce((a,m)=>a+X.unlike(X.letters(now[u],m),X.letters(now[r.v],m)),0)/3,asked=[];
  for(let k=0;k<X.ASKS;k++){let b=-1,bs=-1e9;for(let u=0;u<32;u++)if(!asked.some(a=>a[0]===u)){const near=asked.length?asked.reduce((s,[a,x])=>s-Math.abs(T[a][u]/290-x),0)/asked.length:-T[u].reduce((a,b)=>a+b)/9e3;if(near>bs){bs=near;b=u}}asked.push([b,d(b)]);if(d(b)===0)break;}
  const guess=asked.sort((a,b)=>a[1]-b[1])[0][0];const s=X.lostScore(T,r.v,guess);bot+=s.points;right+=s.off===0;rnd+=X.lostScore(T,r.v,R.int(32)).points;n++;}}
assert.equal(X.lostScore(T,4,4).points,1000);assert(bot/n>1.5*rnd/n,`asking must help: ${bot/n} against ${rnd/n}`);
console.log(`ok   ${N} Lost games: a sensible player averages ${Math.round(bot/n)} points a morning (${Math.round(100*right/n)}% exact), a random guess ${Math.round(rnd/n)} (slowest ${worst} ms)`);
