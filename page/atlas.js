{
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const WHO = ['heron', 'crab', 'seal', 'goat', 'child', 'old woman', 'moon', 'boat'];
const DOES = ['sleeps', 'feeds', 'sings', 'waits', 'hides', 'returns'];
const WHERE = ['on the shore', 'in the reeds', 'on the hill', 'by the fire', 'out at sea'];
const PART = ['who', 'does', 'where'], SIZE = [8, 6, 5];
const mid = (a, b, c) => (a * 6 + b) * 5 + c, un = m => [Math.floor(m / 30), Math.floor(m / 5) % 6, m % 5];
const gloss = m => { const [a, b, c] = un(m); return `the ${WHO[a]} ${DOES[b]} ${WHERE[c]}`; };

// ---- phonetics: nearest letter of the phonetic alphabet to a mouth position [place, openness, voice, nasal] or [height, backness]
const CONS = [['p',.02,0,0,0],['b',.02,0,1,0],['m',.02,.05,1,1],['f',.08,.5,0,0],['v',.08,.5,1,0],['w',.02,1,1,0],['ʋ',.08,.78,1,0],['θ',.24,.5,0,0],['ð',.24,.5,1,0],['t',.36,0,0,0],['d',.36,0,1,0],['n',.36,.05,1,1],['s',.38,.5,0,0],['z',.38,.5,1,0],['ɾ',.36,.72,1,0],['l',.38,.9,1,0],['tʃ',.52,.2,0,0],['dʒ',.52,.2,1,0],['ʃ',.55,.52,0,0],['ʒ',.55,.52,1,0],['ɲ',.6,.05,1,1],['c',.64,0,0,0],['ɟ',.64,0,1,0],['ç',.66,.55,0,0],['j',.62,.95,1,0],['k',.82,0,0,0],['g',.82,0,1,0],['ŋ',.82,.05,1,1],['x',.82,.5,0,0],['ɣ',.82,.5,1,0],['ɰ',.82,.9,1,0],['q',.94,0,0,0],['ʁ',.95,.6,1,0],['ʔ',1,0,0,0],['h',1,.7,0,0],['ɦ',1,.8,1,0]];
const VOWS = [['i',1,.05],['y',.95,.3],['ɨ',.95,.5],['u',1,.97],['ɪ',.8,.15],['ʊ',.8,.85],['e',.66,.05],['ø',.62,.3],['ə',.5,.5],['o',.66,.97],['ɛ',.36,.1],['œ',.36,.32],['ʌ',.36,.72],['ɔ',.36,.95],['æ',.15,.12],['a',.03,.35],['ɑ',.04,.8]];
const near = (T, x, w) => { let b = 0, bd = 9; T.forEach((t, i) => { let d = 0; for (let k = 0; k < w.length; k++) d += ((x[k] - t[k + 1]) * w[k]) ** 2; if (d < bd) { bd = d; b = i; } }); return T[b][0]; };
const letterC = x => near(CONS, x, [1, .8, .5, .8]), letterV = x => near(VOWS, x, [1, 1]);

let A, L, first, END = 360, G = 360, sel, pick = [0, 0, 0], view = {}; // L[g][v] = that village's speech at that generation
function decode(r) {
  const c = r.c.map(a => a.map(x => x / 100)), w = r.w.map(a => a.map(x => x / 100));
  const say = r.s.split(' ').map(t => [...t].map(ch => ch === '-' ? 12 : ch < 'a' ? ch.charCodeAt(0) - 51 : ch.charCodeAt(0) - 97)); // 0-11 consonants, 12 none, 14-19 vowels
  return { v: r.v, c, w, k: r.k, say, ipa: [...c.map(letterC), '', '', ...w.map(letterV)] };
}
// ---- which part of the scene does each sound belong to? Change one part at a time and see which sounds move.
function owners(l, m) {
  const key = m; l.own ??= {}; if (l.own[key]) return l.own[key];
  const S = l.say[m], a = un(m), rate = S.map(() => [0, 0, 0]), T = x => x === 12 ? 2 : x < 12 ? 0 : 1;
  for (let f = 0; f < 3; f++) for (let q = 0; q < SIZE[f]; q++) if (q !== a[f]) {
    const b = [...a]; b[f] = q; const Z = l.say[mid(...b)], n = S.length, k = Z.length, D = [];
    const c = (x, y) => x === y ? 0 : T(x) === T(y) ? 1 : (T(x) === 1) !== (T(y) === 1) ? 3 : 1;
    for (let i = 0; i <= n; i++) { D[i] = [i]; for (let j = 1; j <= k; j++) D[i][j] = i ? Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + c(S[i - 1], Z[j - 1])) : j; }
    let i = n, j = k; const u = 1 / (SIZE[f] - 1);
    while (i) { if (j && D[i][j] === D[i - 1][j - 1] + c(S[i - 1], Z[j - 1])) { i--; j--; if (S[i] !== Z[j]) rate[i][f] += u; } else if (D[i][j] === D[i - 1][j] + 1) { i--; rate[i][f] += u; } else j--; }
  }
  return l.own[key] = rate.map(r => { const x = Math.max(...r); return x < .34 ? -1 : r.indexOf(x); });
}
const parts = (l, m) => { const o = owners(l, m), out = []; l.say[m].forEach((s, i) => { const t = l.ipa[s]; if (!t) return; const p = out[out.length - 1]; if (p && p[1] === o[i]) p[0] += t; else out.push([t, o[i]]); }); return out.length ? out : [['—', -1]]; };
const html = (l, m) => `<span class="ipa">${parts(l, m).map(([t, o]) => `<span class="${PART[o] || ''}">${t}</span>`).join('')}</span>`;

// ---- voice
let ac, stopAt = 0;
const syll = (l, m) => { const s = l.say[m], o = []; for (let i = 0; i < s.length; i += 2) o.push([s[i] < 12 ? l.c[s[i]] : null, l.w[s[i + 1] - 14]]); return o; };
const voiceOf = v => { const r = ((v * 7919 + 13) % 101) / 100, q = ((v * 104729 + 5) % 97) / 96; return { f0: 100 + 110 * r, size: .92 + .2 * r + .05 * (q - .5), rate: .92 + .16 * q }; };
function speak(syl, who) {
  try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const x = speakSamples(syl, 22050, who), b = ac.createBuffer(1, x.length, 22050); b.copyToChannel(x, 0); const n = ac.createBufferSource(); n.buffer = b; n.connect(ac.destination); n.start(); return b.duration; } catch (e) { return 1; }
}
const sayAt = v => speak(syll(L[G][v], mid(...pick)), voiceOf(v));

// ---- map
const X0 = 14, Y0 = 6, VW = 272, VH = 184;
const dark = () => getComputedStyle(document.documentElement).colorScheme === 'dark' || (getComputedStyle(document.documentElement).colorScheme !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches);
function rgb([a, b, c], dk) { // dialect position -> OKLab -> sRGB. Neutral is the middle of today's range.
  const l = dk ? .35 + .04 * c : .87 + .045 * c, A_ = a * (dk ? .085 : .095), B_ = b * (dk ? .085 : .085);
  const x = (l + .3963377774 * A_ + .2158037573 * B_) ** 3, y = (l - .1055613458 * A_ - .0638541728 * B_) ** 3, z = (l - .0894841775 * A_ - 1.291485548 * B_) ** 3;
  return [4.0767416621 * x - 3.3077115913 * y + .2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - .3413193965 * z, -.0041960863 * x - .7034186147 * y + 1.707614701 * z].map(u => Math.round(255 * Math.min(1, Math.max(0, u <= .0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - .055))));
}
function tint(px, py, k) {
  const I = A.island, cv = $('tint'), dpr = Math.min(2, devicePixelRatio || 1), w = $('map').clientWidth, h = $('map').clientHeight; cv.width = w * dpr; cv.height = h * dpr;
  const cx = cv.getContext('2d'), cs = I.cell, gw = Math.floor((I.w - cs / 2 - 1) / cs) + 1, gh = I.travel[0].length / gw, dk = dark(), small = document.createElement('canvas'); small.width = gw; small.height = gh;
  const sx = small.getContext('2d'), im = sx.createImageData(gw, gh), here = L[G], land = getComputedStyle(document.documentElement).getPropertyValue('--land'), base = dk ? [56, 47, 84] : [255, 253, 244];
  const cols = here.map(l => l && rgb(l.k, dk));
  for (let i = 0; i < gw * gh; i++) {
    let s = 0, r = [0, 0, 0], mn = 1e9; for (let v = 0; v < here.length; v++) if (here[v]) { const d = I.travel[v][i], w_ = 1 / (d + 1.5) ** 3.2; s += w_; mn = Math.min(mn, d); for (let q = 0; q < 3; q++) r[q] += w_ * cols[v][q]; }
    const a = Math.min(1, Math.max(0, 1.5 - mn / 38)); for (let q = 0; q < 3; q++) im.data[i * 4 + q] = base[q] * (1 - a) + a * r[q] / s; im.data[i * 4 + 3] = 255;
  }
  sx.putImageData(im, 0, 0); cx.scale(dpr, dpr); cx.save(); cx.beginPath();
  I.contours[0].forEach(l => { l.forEach(([x, y], i) => i ? cx.lineTo(px(x), py(y)) : cx.moveTo(px(x), py(y))); cx.closePath(); });
  cx.clip('evenodd'); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(small, px(0), py(0), gw * cs * k, gh * cs * k);
  // light from the north-west across the hills
  const D = I.dem, sh = document.createElement('canvas'); sh.width = I.w; sh.height = I.h; const hx = sh.getContext('2d'), hi = hx.createImageData(I.w, I.h);
  for (let y = 1; y < I.h - 1; y++) for (let x = 1; x < I.w - 1; x++) { const i = y * I.w + x, g = (D[i + 1] - D[i - 1]) + (D[i + I.w] - D[i - I.w]); const dkk = g < 0; hi.data[i * 4] = hi.data[i * 4 + 1] = dkk ? 30 : 255; hi.data[i * 4 + 2] = dkk ? 80 : 255; hi.data[i * 4 + 3] = Math.min(dk ? 34 : 90, Math.abs(g) * (dkk ? 3.2 : dk ? 1.6 : 4.5)); }
  hx.putImageData(hi, 0, 0); cx.drawImage(sh, px(0), py(0), I.w * k, I.h * k); cx.restore();
}
function draw() {
  if (!A) return; const I = A.island, w = $('map').clientWidth, h = $('map').clientHeight, k = w / VW, px = x => (x - X0 + .5) * k, py = y => (y - Y0 + .5) * k, m = mid(...pick);
  tint(px, py, k); const P = ls => ls.map(l => 'M' + l.map(([x, y]) => px(x).toFixed(1) + ' ' + py(y).toFixed(1)).join('L')).join('');
  let s = I.sea.map((l, i) => `<path d="${P(l)}" fill="none" stroke="var(--sea2)" stroke-width="${1.6 - i * .4}"/>`).join('');
  s += I.contours.slice(1).map(l => `<path d="${P(l)}" fill="none" stroke="var(--ink)" stroke-opacity=".17" stroke-width=".8"/>`).join('') + `<path d="${P(I.rivers)}" fill="none" stroke="var(--does)" stroke-opacity=".45" stroke-width="1.1"/><path d="${P(I.contours[0])}" fill="none" stroke="var(--ink)" stroke-width="1.7"/>`;
  // labels: the selected village first, then the oldest; drop any that would collide
  const fs = Math.max(13, Math.min(21, w / 52)), boxes = [], order = I.sites.map((_, v) => v).filter(v => L[G][v]).sort((a, b) => (b === sel) - (a === sel) || I.found[a] - I.found[b]);
  I.sites.forEach(([x, y], v) => L[G][v] && boxes.push([px(x) - 4, py(y) - 4, px(x) + 4, py(y) + 4, v]));
  const cx = draw.c ??= document.createElement('canvas').getContext('2d'); let t = '';
  for (const v of order) {
    const l = L[G][v], [x, y] = [px(I.sites[v][0]), py(I.sites[v][1])], ps = parts(l, m), on = v === sel, f = on ? fs * 1.35 : fs; cx.font = `${f}px "Gentium Book Plus","Charis SIL",serif`; const tw = cx.measureText(ps.map(p => p[0]).join('')).width;
    let at = null; for (const [ax, ay] of [[8, f * .32], [-8 - tw, f * .32], [-tw / 2, -9], [-tw / 2, f + 3], [6, -5], [6, f], [-tw - 6, -5], [-tw - 6, f]]) { const b = [x + ax - 2, y + ay - f * .78, x + ax + tw + 2, y + ay + f * .24]; if (b[0] < 0 || b[2] > w || b[1] < 0) continue; if (!boxes.some(q => q[4] !== v && b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) { at = [x + ax, y + ay]; boxes.push([...b, -1]); break; } }
    t += `<g class="v" data-v="${v}" tabindex="0" role="button" aria-label="${esc(A.names[v].n)}: ${ps.map(p => p[0]).join('')}"><circle class="hit" cx="${x}" cy="${y}" r="${Math.min(22, w / 28)}" fill="transparent"/><circle cx="${x}" cy="${y}" r="${on ? 6 : 3.2}" fill="${on ? 'var(--who)' : 'var(--ink)'}" stroke="var(--paper)" stroke-width="${on ? 2 : 0}"/>${at ? `<text x="${at[0].toFixed(1)}" y="${at[1].toFixed(1)}" font-size="${f.toFixed(1)}"${on ? ' font-weight="700"' : ''}>${ps.map(([q, o]) => `<tspan class="${PART[o] || ''}">${q}</tspan>`).join('')}</text>` : ''}</g>`;
  }
  $('svg').setAttribute('viewBox', `0 0 ${w} ${h}`); $('svg').innerHTML = s + t;
}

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
async function get(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); }
async function start() {
  try {
    const [a, sp] = await Promise.all([get('atlas.json'), get('speech.json')]); A = a; first = a.first; END = G = a.gens[a.gens.length - 1]; $('gen').max = END; L = {}; a.gens.forEach(g => L[g] = Array(a.names.length).fill(null)); sp.forEach(r => L[r.g][r.v] = decode(r));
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
const word = (l, m) => l.say[m].map(s => l.ipa[s]).join(''), num = k => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][k] ?? String(k), cap = t => t[0].toUpperCase() + t.slice(1);
start();
}
