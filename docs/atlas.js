{
let A, L, first, END = 360, G = 360, sel, pick = [0, 0, 0], view = {}; // L[g][v] = that village's speech at that generation
const sayAt = v => speak(syll(L[G][v], mid(...pick)), voiceOf(v));

const draw = () => A && drawIsland(A, L[G], v => { const l = L[G][v]; if (!l) return null; const ps = parts(l, mid(...pick)); return { parts: ps, on: v === sel, label: `${A.names[v].n}: ${ps.map(p => p[0]).join('')}` }; });
// ---- the panel for one village
function card() {
  const v = sel, l = L[G][v], N = A.names[v], m = mid(...pick), f = A.island.found[v], now = G === END, M = A.stats.mat, ps = parts(l, m), by = i => ps.filter(p => p[1] === i).map(p => p[0]).join(' … ');
  const others = M[v].map((x, i) => [x, i]).filter(q => q[1] !== v).sort((a, b) => b[0] - a[0]), hi = others[0], lo = others[others.length - 1], cur = l.say[N.m].map(s => l.ipa[s]).join('');
  $('card').innerHTML = `<h3>${esc(N.n)}</h3><p>${f ? `Settled in generation ${f} from ${esc(A.names[A.island.parent[v]].n)}` : 'Where the first people landed'}.</p>
  <p class="big">${html(l, m)}</p><button type="button" id="b-say">Hear ${esc(N.n)} say it</button>
  <ul style="margin-top:14px">${[WHO[pick[0]], DOES[pick[1]], WHERE[pick[2]]].map((g, i) => `<li><span class="${PART[i]}"><b>${g}</b></span> ${by(i) ? `<span class="ipa ${PART[i]}">${by(i)}</span>` : 'leaves no sound of its own here'}</li>`).join('')}</ul>
  <p>The name comes from <span class="ipa">${esc(N.ipa)}</span>, “${esc(N.gloss)}”, as people spoke ${f ? 'when it was founded' : 'in generation 60'}.${G > Math.max(f, 60) ? (cur === N.ipa ? ' They still say it that way.' : ` In generation ${G} they say <span class="ipa">${cur}</span>.`) : ''}</p>
  ${now ? `<p style="margin:0">Best understood in ${esc(A.names[hi[1]].n)} (${Math.round(hi[0] * 100)}% of scenes), worst in ${esc(A.names[lo[1]].n)} (${Math.round(lo[0] * 100)}%).</p>` : ''}`;
  $('b-say').onclick = () => sayAt(v);
}
function para() {
  const l = L[G][sel], w = pick[2], shown = [0, 1, 2, 3, 4, 5];
  $('para').innerHTML = `<thead><tr><th class="name"></th>${shown.map(b => `<th scope="col">${DOES[b]}</th>`).join('')}</tr></thead><tbody>${WHO.map((n, a) => `<tr><th scope="row" class="name">${n}</th>${shown.map(b => `<td>${html(l, mid(a, b, w))}</td>`).join('')}</tr>`).join('')}</tbody>`;
  $('c-para').innerHTML = `${esc(A.names[sel].n)}, generation ${G}, everything happening ${WHERE[w]}. Colour shows which part of the scene a sound depends on: <span class="who">who</span>, <span class="does">does what</span>, <span class="where">where</span>. Pick another village on the map and this table follows.`;
}
function when() {
  const n = L[G].filter(Boolean).length; $('gen').value = G;
  $('when').textContent = `Generation ${G}. ` + (G === 0 ? 'One village, no shared words.' : G < 40 ? 'One village, still mostly babble.' : n === 1 ? 'One village, one language forming.' : n < 32 ? `${n} villages and spreading.` : G < END ? `All 32 villages settled, drifting apart.` : 'The present day: 32 villages.');
}
function render() { if (!L[G][sel]) sel = first; when(); draw(); card(); para(); answer(); }

// ---- charts
function frame(svg, x0, x1, y0, y1, xt, yt, fy) {
  const w = svg.clientWidth, h = svg.clientHeight, l = 44, r = 10, t = 14, b = 30, X = x => l + (x - x0) / (x1 - x0) * (w - l - r), Y = y => h - b - (y - y0) / (y1 - y0) * (h - t - b);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  return [X, Y, yt.map(y => `<line x1="${l}" x2="${w - r}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--rule)"/><text x="${l - 8}" y="${Y(y) + 5}" text-anchor="end">${fy(y)}</text>`).join('') + xt.map(x => `<text x="${X(x)}" y="${h - 6}" text-anchor="${x === x0 ? 'start' : 'middle'}">${x === x0 && w > 520 ? 'Generation ' : ''}${x}</text>`).join(''), w];
}
const line = (d, X, Y, i) => 'M' + d.map(p => X(p[0]).toFixed(1) + ' ' + Y(p[i]).toFixed(1)).join('L');
function charts() {
  if (!A) return; const S = A.stats, W = S.wug.filter(p => p[0] > 0);
  { const s = $('wug'), [X, Y, g] = frame(s, 0, END, 0, 1, [0, 100, 200, 300], [0, .25, .5, .75, 1], y => Math.round(y * 100) + '%'), e = W[W.length - 1];
    s.innerHTML = g + `<path d="${line(W, X, Y, 2)}" fill="none" stroke="var(--ink)" stroke-opacity=".5" stroke-width="2"/><path d="${line(W, X, Y, 1)}" fill="none" stroke="var(--sea)" stroke-width="4" stroke-linejoin="round"/><text x="${X(END - 5)}" y="${Y(e[2]) - 12}" text-anchor="end">scenes they had heard</text><text x="${X(END - 5)}" y="${Y(e[1]) + 52}" text-anchor="end" font-weight="700">scenes they had never heard</text>`; }
  { const s = $('curve'), R = S.recon, C = R.curve, N = S.iso.curve, nb = N.reduce((a, c) => c[1] < a[1] ? c : a), hi = Math.ceil(R.chance * 10 + .3) / 10, [X, Y, g] = frame(s, 0, END, 0, hi, [0, 100, 200, 300], [0, .2, .4, .6], y => y.toFixed(1)), b = C.reduce((a, c) => c[1] < a[1] ? c : a), wide = s.clientWidth > 480;
    s.innerHTML = g + `<line x1="${X(0)}" x2="${X(END)}" y1="${Y(R.chance)}" y2="${Y(R.chance)}" stroke="var(--ink)" stroke-dasharray="3 5"/><text x="${X(END - 4)}" y="${Y(R.chance) - 8}" text-anchor="end">unrelated phrases</text><line x1="${X(R.t0)}" x2="${X(R.t0)}" y1="${Y(0)}" y2="${Y(hi)}" stroke="var(--ink)" stroke-width="1.5"/><text x="${X(R.t0) - 8}" y="${Y(0) - 10}" text-anchor="end">${wide ? 'the family really splits here' : 'true split'}</text><path d="${line(N, X, Y, 1)}" fill="none" stroke="var(--does)" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${X(nb[0])}" cy="${Y(nb[1])}" r="6" fill="var(--does)" stroke="var(--sea)" stroke-width="3"/><text x="${X(END - 4)}" y="${Y(N[N.length - 1][1]) - 24}" text-anchor="end" style="fill:var(--does)">${wide ? `without contact, closest at ${nb[0]}` : `no contact: ${nb[0]}`}</text><path d="${line(C, X, Y, 1)}" fill="none" stroke="var(--who)" stroke-width="4" stroke-linejoin="round"/><circle cx="${X(b[0])}" cy="${Y(b[1])}" r="7" fill="var(--who)" stroke="var(--sea)" stroke-width="3"/><text x="${X(b[0]) + (b[0] > END * .7 ? -10 : 12)}" y="${Y(b[1]) + (b[0] > END * .7 ? 26 : 24)}" text-anchor="${b[0] > END * .7 ? 'end' : 'start'}" font-weight="700">${wide ? 'this island, closest at' : 'closest at'} ${b[0]}</text>`; }
}
function answer() {
  const R = A.stats.recon, m = mid(...pick), v = L[END][sel], T = L[100][first], d = R.per[m], word = T.say[m].map(s => T.ipa[s]).join('');
  const verdict = d < .02 ? 'Exact.' : d < .2 ? 'Right word, small slips in the sounds.' : d < .42 ? 'Recognisably the same word, partly wrong.' : 'Wrong: the old word is gone from too many villages.';
  $('answer').innerHTML = `<div><p>${esc(A.names[sel].n)} today</p>${html(v, m)}<p>${esc(gloss(m))}</p></div><div><p>Reconstructed ancestor</p><span class="ipa">*${esc(R.forms[m])}</span><button type="button" id="b-rec">Hear the reconstruction</button></div><div><p>What they really said, generation 100</p><span class="ipa">${word}</span><button type="button" id="b-tru">Hear the original</button></div><div><p><b>${verdict}</b></p><p>Distance ${d.toFixed(2)}, where 0 is identical and ${R.chance.toFixed(2)} is unrelated. Change the scene at the top of the page to test another.</p></div>`;
  const fx = R.feat[m], sy = []; let c = null; for (const x of fx) if (x[0] === 9) { sy.push([c, [x[1], x[2]]]); c = null; } else { if (c) sy.push([c, [.5, .5]]); c = x; }
  $('b-rec').onclick = () => speak(sy, { f0: 118 }); $('b-tru').onclick = () => speak(syll(T, m), { f0: 118 });
}
function laws() {
  const S = A.stats, t = S.tour; const hue = (p, q) => p === q ? 'transparent' : null;
  $('lawt').innerHTML = `<thead><tr><td></td>${t.map(v => `<th scope="col">${esc(A.names[v].n)}</th>`).join('')}</tr></thead><tbody>${view.laws.map(k => { const r = S.laws[k]; return `<tr><td class="ipa name">${k}</td>${t.map(v => { const [q, sh, n] = r.row[v]; return `<td class="ipa" title="${esc(A.names[v].n)}: ${k} became ${q || 'unknown'} in ${Math.round(sh * 100)}% of ${n} cases"><b style="${q === k || !n ? '' : `background:color-mix(in oklab,var(--sea) ${Math.round(sh * 100)}%,transparent);color:var(--ink)`}">${n ? q : ''}</b></td>`; }).join('')}</tr>`; }).join('')}</tbody>`;
}
function stages() {
  const G_ = view.stages, sc = view.scenes; $('stages').innerHTML = `<thead><tr><th class="name">${esc(A.names[first].n)}</th>${sc.map(m => `<th scope="col">${esc(gloss(m).slice(4))}</th>`).join('')}</tr></thead><tbody>${G_.map(g => `<tr><th scope="row" class="name">Generation ${g}</th>${sc.map(m => `<td>${html(L[g][first], m)}</td>`).join('')}</tr>`).join('')}</tbody>`;
}

// ---- controls
let timer = 0, walking = 0;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const setPick = p => { pick = p; ['who', 'does', 'where'].forEach((q, i) => $('s-' + q).value = p[i]); };
function stop() { clearTimeout(timer); timer = 0; $('b-play').textContent = 'Play history'; clearTimeout(walking); walking = 0; $('b-walk').textContent = 'Hear it travel the coast'; }
function bind() {
  [['who', WHO.map(w => 'the ' + w)], ['does', DOES], ['where', WHERE]].forEach(([q, l], i) => { const e = $('s-' + q); e.innerHTML = l.map((t, j) => `<option value="${j}">${t}</option>`).join(''); e.onchange = () => { pick[i] = +e.value; render(); if (!walking) sayAt(sel); }; });
  $('b-any').onclick = () => { setPick(SIZE.map(n => Math.floor(Math.random() * n))); render(); sayAt(sel); };
  $('gen').oninput = e => { stop(); G = +e.target.value; render(); };
  $('b-play').onclick = () => { if (timer) return stop(); stop(); $('b-play').textContent = 'Pause'; if (G >= END) G = 0; const step = () => { render(); if (G >= END) return stop(); timer = setTimeout(() => { G += 10; step(); }, calm.matches ? 900 : 420); }; step(); };
  $('b-walk').onclick = () => { if (walking) return stop(); stop(); const t = A.stats.tour.filter(v => L[G][v]); let i = 0; $('b-walk').textContent = 'Stop'; const step = () => { if (i >= t.length) return stop(); sel = t[i++]; render(); $('b-walk').textContent = 'Stop'; walking = setTimeout(step, sayAt(sel) * 1000 + 260); }; step(); };
  const choose = (e, talk) => { const g = e.target.closest('.v'); if (!g) return; stop(); sel = +g.dataset.v; render(); if (talk) sayAt(sel); $('svg').querySelector(`[data-v="${sel}"]`)?.focus(); };
  $('svg').addEventListener('click', e => choose(e, true)); $('svg').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(e, true); } });
}
async function start() {
  try {
    [A, L] = await load(); first = A.first; END = G = A.gens[A.gens.length - 1]; $('gen').max = END;
  } catch (e) { $('load').textContent = 'The recordings did not arrive. Reload the page to try again.'; return; }
  $('load').remove(); view = copy(A, L); sel = view.sel; bind(); setPick(view.pick); const h = self.claude?.hot;
  h?.snapshot?.(() => ({ pick, G, sel })); h?.ready?.(d => { if (d?.pick) { G = d.G; sel = d.sel; setPick(d.pick); render(); } });
  render(); charts(); laws(); stages();
  const ro = new ResizeObserver(() => { draw(); charts(); }); ro.observe($('map')); ro.observe($('wug')); document.fonts?.ready.then(draw);
  const mo = new MutationObserver(draw); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', draw);
}
// ---- the text that quotes measurements takes them from the data
function copy(A, L) {
  const S = A.stats, R = S.recon, pc = x => Math.round(x * 100) + '%', avg = f => S.own.reduce((a, o) => a + f(o), 0) / S.own.length, wug = g => S.wug.find(w => w[0] === g), C = S.compare, best = R.curve.reduce((a, c) => c[1] < a[1] ? c : a);
  const P = a => a.map(t => `<p>${t}</p>`).join(''), I = t => `<span class="ipa">${t}</span>`, n = A.names[first].n, mean = a => a.reduce((x, r) => x + r.topsim, 0) / a.length, strong = C.rep.filter(r => r.vow[0] > .6).length;
  $('p-grammar').innerHTML = P([
    `Read down a column and it is mostly the vowels that change. Read along a row and it is mostly the consonants. In ${esc(n)} today, whatever the goat does, ${I(word(L[END][first], mid(3, 0, 3)).replace(/[^aeiouyɛɔœøɨɪʊʌəɑæ]/g, ' ').trim().split(/ +/)[0])} runs through the whole phrase.`,
    `Arabic and Hebrew interleave meaning in a similar way, with a root of consonants and a pattern of vowels laid over it. Across the 32 villages today, ${pc(avg(o => o[1][0]))} of vowels depend on who, and ${pc(avg(o => o[0][1] + o[0][2]))} of consonants on what or where.`,
    `It could have gone otherwise. I started eight more islands from different noise. Vowels came to mark who in ${num(strong)} of them, leaned that way in two, and did not in the other two.`]);
  $('h-birth').textContent = 'Newcomers can say things they have never heard';
  $('p-birth').innerHTML = P([
    `Each newcomer starts blank, hears 400 phrases from its elders, and then has to speak. About a quarter of the 240 scenes never come up. A speaker who only memorised would be stuck on those.`,
    `In generation 5 newcomers matched their peers on ${pc(wug(5)[1])} of unheard scenes. By generation 100 it was ${pc(wug(100)[1])}, and by ${END} it was ${pc(wug(END)[1])}. That is what a grammar buys you: a phrase nobody has said to you can be worked out from its parts.`,
    `I expected those gaps to be the cause, since a phrase you can work out survives being passed on. So I ran four villages where newcomers hear practically every scene. Their languages came out just as structured (${mean(C.ctl).toFixed(2)} against ${mean(C.rep).toFixed(2)} for eight ordinary villages, where 0 means no link between sound and sense). Here, having to fill gaps is not what makes grammar. My best guess is that networks simply find regular patterns easier to learn, so those are what get passed on.`]);
  $('h-laws').textContent = 'Whole villages changed their sounds by rule';
  const ps = {}; S.laws.p.row.forEach(r => ps[r[0]] = (ps[r[0]] || 0) + 1); const top = Object.entries(ps).sort((a, b) => b[1] - a[1]);
  $('p-laws').innerHTML = P([
    `The ancestral ${I('p')} is gone everywhere. It became ${top.slice(0, 4).map(([q, k]) => `${I(q)} in ${k} villages`).join(', ')}. The same sound moved to ${I('f')} on the way from the ancestor of European languages to English, which is why Latin has <em>pater</em> and English has <em>father</em>.`,
    `Rows are consonants of the landing village in generation 100, columns are villages in order around the coast, and each cell shows the usual outcome today. Yellow marks a change, and stronger yellow a more regular one. ${I('∅')} means the sound was lost, and a blank means too few old words survive there to tell. Within a village an old consonant takes its usual outcome ${pc(S.regular)} of the time, counting the ${pc(S.survive)} of phrases still recognisably descended from the old ones.`]);
  $('h-recon').textContent = `I rebuilt the ancestor and landed ${best[0] - R.t0} generations too late`;
  $('p-recon').innerHTML = P([
    `Linguists reconstruct lost languages by comparing living descendants, and can almost never check the answer. Here I can. I gave a comparison program only what the 32 villages say today, with no dates and no family tree, and asked for the common ancestor.`,
    `It scored ${R.score.toFixed(2)} against the real language of generation ${R.t0}, where 0 is perfect and unrelated phrases score ${R.chance.toFixed(2)}. ${cap(num(R.villages.filter(v => v < R.score).length))} living villages are closer to the ancestor than my reconstruction is. What it actually rebuilt looks most like the landing village in generation ${best[0]}.`,
    S.isoText]);
  $('p-made').innerHTML = `<div><h3>Mine</h3><ul><li>The 240 scenes, already divided into who, what and where.</li><li>A mouth that makes up to five syllables, each a vowel with or without a consonant before it, from 12 consonants and 6 vowels. That shape makes interleaving easier.</li><li>How sounds wander: small drift, pull from neighbouring sounds, mergers, and spare sounds recruited for variants.</li><li>What speakers want: to be understood even if one sound is garbled, to be brief, and, from generation 60, to stick to habit.</li><li>The island, who settled where and when, and how often neighbours meet.</li></ul></div>
  <div><h3>Theirs</h3><ul><li>Every word, and which sounds carry which meaning.</li><li>Doubled syllables, which make a phrase survive a garbled sound.</li><li>The dialect borders. How far apart two villages are on foot or by boat predicts how differently they speak (rank correlation ${S.travel.toFixed(2)}), and mostly still does once shared ancestry is accounted for (${S.travel_given_tree.toFixed(2)}). Without contact that link disappears (${S.iso.travel_given_tree.toFixed(2)}).</li></ul><h3 style="margin-top:1.2em">Read it with care</h3><ul><li>I tuned the learning settings on the same random start this island uses, so its grammar is tidier than most. In the eight other landing villages a listener understood the village’s own phrases on ${pc(Math.min(...C.rep.map(r => r.und)))} to ${pc(Math.max(...C.rep.map(r => r.und)))} of scenes, against ${pc(S.mat[first][first])} here.</li><li>This is a toy. Its people can only name three-part scenes. It shows that these patterns can arise from learning and use, not that human languages got them this way.</li></ul></div>`;
  return { sel: first, pick: [0, 0, 3], laws: Object.keys(S.laws).filter(k => !S.laws[k].v), stages: [0, 10, 30, 60, 100, END], scenes: [mid(0, 0, 3), mid(3, 0, 3), mid(5, 0, 3), mid(3, 4, 3), mid(3, 2, 3), mid(3, 2, 2)] };
}
start();
}
