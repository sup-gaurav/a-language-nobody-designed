// Shared by every page: the island's scenes, sounds, voices and map.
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
// ---- map
const X0 = 14, Y0 = 6, VW = 272, VH = 184;
const dark = () => getComputedStyle(document.documentElement).colorScheme === 'dark' || (getComputedStyle(document.documentElement).colorScheme !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches);
function rgb([a, b, c], dk) { // dialect position -> OKLab -> sRGB. Neutral is the middle of today's range.
  const l = dk ? .35 + .04 * c : .87 + .045 * c, A_ = a * (dk ? .085 : .095), B_ = b * (dk ? .085 : .085);
  const x = (l + .3963377774 * A_ + .2158037573 * B_) ** 3, y = (l - .1055613458 * A_ - .0638541728 * B_) ** 3, z = (l - .0894841775 * A_ - 1.291485548 * B_) ** 3;
  return [4.0767416621 * x - 3.3077115913 * y + .2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - .3413193965 * z, -.0041960863 * x - .7034186147 * y + 1.707614701 * z].map(u => Math.round(255 * Math.min(1, Math.max(0, u <= .0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - .055))));
}
function tint(I, here, px, py, k) { // here: the villages to colour the land by; none leaves it blank
  const cv = $('tint'), dpr = Math.min(2, devicePixelRatio || 1), w = $('map').clientWidth, h = $('map').clientHeight; cv.width = w * dpr; cv.height = h * dpr;
  const cx = cv.getContext('2d'), cs = I.cell, gw = Math.floor((I.w - cs / 2 - 1) / cs) + 1, gh = I.travel[0].length / gw, dk = dark(), small = document.createElement('canvas'); small.width = gw; small.height = gh;
  const sx = small.getContext('2d'), im = sx.createImageData(gw, gh), base = dk ? [56, 47, 84] : [255, 253, 244];
  const cols = here.map(l => l && rgb(l.k, dk));
  for (let i = 0; i < gw * gh; i++) {
    let s = 0, r = [0, 0, 0], mn = 1e9; for (let v = 0; v < here.length; v++) if (here[v]) { const d = I.travel[v][i], w_ = 1 / (d + 1.5) ** 3.2; s += w_; mn = Math.min(mn, d); for (let q = 0; q < 3; q++) r[q] += w_ * cols[v][q]; }
    const a = Math.min(1, Math.max(0, 1.5 - mn / 38)); for (let q = 0; q < 3; q++) im.data[i * 4 + q] = base[q] * (1 - a) + a * r[q] / (s || 1); im.data[i * 4 + 3] = 255;
  }
  sx.putImageData(im, 0, 0); cx.scale(dpr, dpr); cx.save(); cx.beginPath();
  I.contours[0].forEach(l => { l.forEach(([x, y], i) => i ? cx.lineTo(px(x), py(y)) : cx.moveTo(px(x), py(y))); cx.closePath(); });
  cx.clip('evenodd'); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(small, px(0), py(0), gw * cs * k, gh * cs * k);
  // light from the north-west across the hills
  const D = I.dem, sh = document.createElement('canvas'); sh.width = I.w; sh.height = I.h; const hx = sh.getContext('2d'), hi = hx.createImageData(I.w, I.h);
  for (let y = 1; y < I.h - 1; y++) for (let x = 1; x < I.w - 1; x++) { const i = y * I.w + x, g = (D[i + 1] - D[i - 1]) + (D[i + I.w] - D[i - I.w]); const dkk = g < 0; hi.data[i * 4] = hi.data[i * 4 + 1] = dkk ? 30 : 255; hi.data[i * 4 + 2] = dkk ? 80 : 255; hi.data[i * 4 + 3] = Math.min(dk ? 34 : 90, Math.abs(g) * (dkk ? 3.2 : dk ? 1.6 : 4.5)); }
  hx.putImageData(hi, 0, 0); cx.drawImage(sh, px(0), py(0), I.w * k, I.h * k); cx.restore();
}
// Draw the island. show(v) returns null for a village that is not there, or { parts, on, dot, label } for one that is.
function drawIsland(A, here, show, extra) {
  const I = A.island, w = $('map').clientWidth, h = $('map').clientHeight, k = w / VW, px = x => (x - X0 + .5) * k, py = y => (y - Y0 + .5) * k;
  tint(I, here, px, py, k); const P = ls => ls.map(l => 'M' + l.map(([x, y]) => px(x).toFixed(1) + ' ' + py(y).toFixed(1)).join('L')).join('');
  let s = I.sea.map((l, i) => `<path d="${P(l)}" fill="none" stroke="var(--sea2)" stroke-width="${1.6 - i * .4}"/>`).join('');
  s += I.contours.slice(1).map(l => `<path d="${P(l)}" fill="none" stroke="var(--ink)" stroke-opacity=".17" stroke-width=".8"/>`).join('') + `<path d="${P(I.rivers)}" fill="none" stroke="var(--does)" stroke-opacity=".45" stroke-width="1.1"/><path d="${P(I.contours[0])}" fill="none" stroke="var(--ink)" stroke-width="1.7"/>`;
  // labels: the selected village first, then the oldest; drop any that would collide
  const V = I.sites.map((_, v) => show(v)), fs = Math.max(13, Math.min(21, w / 52)), boxes = [], order = V.map((_, v) => v).filter(v => V[v]).sort((a, b) => !!V[b].on - !!V[a].on || I.found[a] - I.found[b]);
  I.sites.forEach(([x, y], v) => V[v] && boxes.push([px(x) - 4, py(y) - 4, px(x) + 4, py(y) + 4, v]));
  const cx = drawIsland.c ??= document.createElement('canvas').getContext('2d'); let t = '';
  for (const v of order) {
    const { parts: ps, on, dot, label } = V[v], [x, y] = [px(I.sites[v][0]), py(I.sites[v][1])], f = on ? fs * 1.35 : fs, col = dot || (on ? 'var(--who)' : 'var(--ink)'); let at = null;
    if (ps) {
      cx.font = `${f}px "Gentium Book Plus","Charis SIL",serif`; const tw = cx.measureText(ps.map(p => p[0]).join('')).width;
      for (const [ax, ay] of [[8, f * .32], [-8 - tw, f * .32], [-tw / 2, -9], [-tw / 2, f + 3], [6, -5], [6, f], [-tw - 6, -5], [-tw - 6, f]]) { const b = [x + ax - 2, y + ay - f * .78, x + ax + tw + 2, y + ay + f * .24]; if (b[0] < 0 || b[2] > w || b[1] < 0) continue; if (!boxes.some(q => q[4] !== v && b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) { at = [x + ax, y + ay]; boxes.push([...b, -1]); break; } }
    }
    t += `<g class="v" data-v="${v}" tabindex="0" role="button" aria-label="${esc(label)}"><circle class="hit" cx="${x}" cy="${y}" r="${Math.min(22, w / 28)}" fill="transparent"/><circle cx="${x}" cy="${y}" r="${on || dot ? 6 : 3.2}" fill="${col}" stroke="var(--paper)" stroke-width="${on || dot ? 2 : 0}"/>${at ? `<text x="${at[0].toFixed(1)}" y="${at[1].toFixed(1)}" font-size="${f.toFixed(1)}"${on ? ' font-weight="700"' : ''}>${ps.map(([q, o]) => `<tspan class="${PART[o] || ''}">${q}</tspan>`).join('')}</text>` : ''}</g>`;
  }
  $('svg').setAttribute('viewBox', `0 0 ${w} ${h}`); $('svg').innerHTML = s + (extra ? extra(v => [px(I.sites[v][0]), py(I.sites[v][1])]) : '') + t;
}
const word = (l, m) => l.say[m].map(s => l.ipa[s]).join(''), num = k => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][k] ?? String(k), cap = t => t[0].toUpperCase() + t.slice(1);
async function get(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); }
async function load() { // -> [atlas, L] where L[g][v] is what village v says in generation g
  const [A, sp] = await Promise.all([get('atlas.json'), get('speech.json')]), L = {};
  A.gens.forEach(g => L[g] = Array(A.names.length).fill(null)); sp.forEach(r => L[r.g][r.v] = decode(r)); return [A, L];
}
