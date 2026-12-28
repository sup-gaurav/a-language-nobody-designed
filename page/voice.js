// A small formant synthesiser. Input: syllables as mouth positions; output: samples.
//   consonant [place 0 lips..1 throat, openness 0 stop..1 glide, voicing 0..1, nasality 0..1] or null
//   vowel     [height 0 open..1 close, backness 0 front..1 back]
function speakSamples(syl, sr, who = {}) {
  const f0 = who.f0 || 140, size = who.size || 1, rate = who.rate || 1;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const vow = ([h, b]) => {
    const f1 = 270 + 500 * Math.pow(1 - h, 1.05), front = lerp(1700, 2300, h), back = lerp(1080, 780, h);
    return [f1 * size, lerp(front, back, b) * size, lerp(2950, 2350, b) * size];
  };
  // where the second and third formants point while the tongue is at a given place
  const locus = (p, v) => {
    const k = [[0, .85 * v[1] - 100, 2250], [.1, 1150, 2350], [.38, 1750, 2700], [.55, 2050, 2650], [.65, 2350, 3000], [.82, v[1] * 1.12 + 60, 2300], [1, v[1], v[2]]];
    let i = 0; while (i < k.length - 2 && p > k[i + 1][0]) i++;
    const t = clamp((p - k[i][0]) / (k[i + 1][0] - k[i][0]), 0, 1);
    return [lerp(k[i][1], k[i + 1][1], t), lerp(k[i][2], k[i + 1][2], t)];
  };
  // hiss: centre frequency, bandwidth, loudness by place
  const hiss = p => {
    const k = [[0, 1500, 3000, .10], [.1, 5200, 6000, .12], [.24, 5800, 5000, .13], [.38, 6300, 1700, .30], [.55, 3100, 1300, .34], [.65, 3500, 1500, .24], [.82, 1700, 900, .24], [1, 1300, 2200, .10]];
    let i = 0; while (i < k.length - 2 && p > k[i + 1][0]) i++;
    const t = clamp((p - k[i][0]) / (k[i + 1][0] - k[i][0]), 0, 1);
    return [1, 2, 3].map(j => lerp(k[i][j], k[i + 1][j], t));
  };
  const fr = []; // frames: [seconds, F1,F2,F3, voice, aspiration, hiss, hissHz, hissBw, nasal]
  const add = (d, F, av, ah, af = 0, hz = 3000, bw = 1500, nz = 0) => fr.push([d / rate, F[0], F[1], F[2], av, ah, af, hz, bw, nz]);
  syl.forEach(([c, v], i) => {
    const V = vow(v), last = i === syl.length - 1, strong = i === 0 ? 1 : .86;
    if (c) {
      const [p, open, vc, nas] = c, L = locus(p, V), [hz, bw, ha] = hiss(p);
      if (nas > .5) add(.085, [260 * size, L[0], L[1]], .42 * strong, 0, 0, hz, bw, 1);
      else if (open < .3) { // stop: silence (or a hum), burst, then breath if voiceless
        const aff = clamp(1 - Math.abs(p - .52) / .07, 0, 1) * clamp(open / .18, 0, 1);
        add(.07, [200, L[0], L[1]], vc > .5 ? .13 : 0, 0);
        add(.012, [300, L[0], L[1]], vc > .5 ? .2 : 0, .05, ha * .6 + .05, hz * .85, bw * 1.5);
        if (aff > .1) add(.05 * aff, [300, L[0], L[1]], vc > .5 ? .2 : 0, 0, ha * aff, hz, bw);
        if (vc <= .5) add(.032, [V[0] * .8, lerp(L[0], V[1], .4), V[2]], .05, .28);
      } else if (open < .68) { // fricative
        const v5 = vc > .5;
        add(v5 ? .075 : .1, [280, L[0], L[1]], v5 ? .28 : 0, p > .93 ? .3 : 0, ha * (v5 ? .55 : 1), hz, bw);
      } else { // tap, liquid, glide: less and less obstruction
        const t = clamp((open - .68) / .3, 0, 1), f1 = lerp(330, 290, t);
        add(lerp(.028, .07, t), [f1, L[0], p > .3 && p < .45 ? 2500 : L[1]], lerp(.3, .5, t) * (vc > .5 ? 1 : .4) * strong, vc > .5 ? 0 : .15);
      }
    }
    add((last ? .2 : .115) * (c ? 1 : 1.05), V, .85 * strong, .015);
  });
  add(.06, [450, 1500, 2500], 0, .01);
  const total = fr.reduce((a, f) => a + f[0], 0), n = Math.ceil((total + .05) * sr), out = new Float32Array(n);
  let seed = 1234567; const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2147483648 - 1);
  const cur = fr[0].slice(1), kF = 1 - Math.exp(-1 / (.016 * sr)), kA = 1 - Math.exp(-1 / (.005 * sr));
  const st = Array.from({ length: 6 }, () => [0, 0]), co = Array.from({ length: 6 }, () => [1, 0, 0]);
  const setR = (i, f, bw) => { f = Math.min(f, sr * .47); const r = Math.exp(-Math.PI * bw / sr), c = -r * r, b = 2 * r * Math.cos(2 * Math.PI * f / sr); co[i][0] = 1 - b - c; co[i][1] = b; co[i][2] = c; };
  const res = (i, x) => { const y = co[i][0] * x + co[i][1] * st[i][0] + co[i][2] * st[i][1]; st[i][1] = st[i][0]; st[i][0] = y; return y; };
  let ph = 0, fi = 0, left = fr[0][0] * sr, pg = 0, peak = 0, jit = 0;
  for (let s = 0; s < n; s++) {
    if (left-- <= 0 && fi < fr.length - 1) { fi++; left += fr[fi][0] * sr; }
    const T = fr[fi], done = s / n;
    for (let k = 0; k < 9; k++) cur[k] += (T[k + 1] - cur[k]) * (k < 3 ? kF : k > 5 && k < 8 ? .02 : kA);
    if (s % 24 === 0) { setR(0, cur[0], 70 + 40 * cur[8]); setR(1, cur[1], 95 + 90 * cur[8]); setR(2, cur[2], 140); setR(3, 3500 * size, 220); setR(4, cur[6], cur[7]); setR(5, 4500 * size, 320); jit += (noise() * .012 - jit) * .2; }
    const pitch = f0 * (1.12 - .30 * done + .07 * Math.sin(Math.PI * Math.min(1, done * 2.2))) * (1 + jit);
    ph += pitch / sr; if (ph >= 1) ph -= 1;
    const g = ph < .4 ? .5 * (1 - Math.cos(Math.PI * ph / .4)) : ph < .56 ? Math.cos(Math.PI * (ph - .4) / .32) : 0; // glottal flow
    const dg = (g - pg) * sr / 4000; pg = g; const nz = noise();
    let x = dg * cur[3] + nz * cur[4] * .35;
    x = res(5, res(3, res(2, res(1, res(0, x))))); if (cur[8] > .05) x *= 1 - .35 * cur[8];
    const y = x * .55 + res(4, nz) * cur[5] * 1.0;
    out[s] = y; peak = Math.max(peak, Math.abs(y));
  }
  for (let s = 0; s < n; s++) out[s] *= .82 / (peak || 1) * Math.min(1, s / (.004 * sr)) * Math.min(1, (n - s) / (.02 * sr));
  return out;
}
