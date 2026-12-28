// The rules of both games, with no drawing or sound, so they can be tested on their own.
// The same game code always gives the same game, so friends can compare scores.
function dice(code) { // a small seeded random number generator
  let h = 2166136261; for (const c of code) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const u = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const int = n => Math.floor(u() * n), shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return { int, shuffle, some: (a, n) => shuffle(a).slice(0, n) };
}
const newCode = () => Math.random().toString(36).slice(2, 7).padEnd(5, 'x');

// How different two phrases sound to someone comparing letters: 0 same, 1 nothing in common
function unlike(a, b) {
  const D = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) { D[i] = [i]; for (let j = 1; j <= b.length; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); }
  return D[a.length][b.length] / Math.max(a.length, b.length, 1);
}
const letters = (l, m) => l.say[m].map(s => l.ipa[s]).filter(Boolean);

// A patient beginner: does this phrase resemble the known phrases just as much as this scene resembles their scenes?
function fit(phrase, scene, lessons, l) {
  const a = un(scene), X = [], Y = []; for (const m of lessons) { const b = un(m); X.push(a.filter((x, i) => x !== b[i]).length); Y.push(unlike(phrase, letters(l, m))); }
  const n = X.length, mx = X.reduce((s, x) => s + x, 0) / n, my = Y.reduce((s, x) => s + x, 0) / n; let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < n; i++) { xy += (X[i] - mx) * (Y[i] - my); xx += (X[i] - mx) ** 2; yy += (Y[i] - my) ** 2; } return xy / Math.sqrt(xx * yy || 1);
}
// which option the beginner would pick, or -1 if two fit about equally well
function beginner(q, lessons, l) {
  const s = q.options.map(o => q.ask === 'meaning' ? fit(letters(l, q.m), o, lessons, l) : fit(letters(l, o), q.m, lessons, l)); const [a, b] = [...s].sort((x, y) => y - x); return a - b < .03 ? -1 : s.indexOf(a);
}

// ---- Newcomer: three villages, each with more to say. Questions are only about scenes that were never taught.
const LEVELS = [{ who: 3, does: 3, where: 1, teach: 5, ask: 4 }, { who: 3, does: 3, where: 2, teach: 7, ask: 5 }, { who: 4, does: 3, where: 2, teach: 9, ask: 6 }];
function newcomerGame(code, now) {
  const R = dice('newcomer ' + code), villages = R.some(now.map((_, v) => v), 3);
  return LEVELS.map((V, n) => {
    for (let tries = 0; ; tries++) {
      const v = tries < 150 ? villages[n] : R.int(now.length), l = now[v]; if (tries >= 150 && villages.includes(v)) continue;
      const W = R.some([0, 1, 2, 3, 4, 5, 6, 7], V.who), D = R.some([0, 1, 2, 3, 4, 5], V.does), P = R.some([0, 1, 2, 3, 4], V.where);
      const all = W.flatMap(a => D.flatMap(b => P.map(c => mid(a, b, c)))), said = all.map(m => letters(l, m).join(''));
      if (new Set(said).size < all.length) continue;                         // two scenes must never sound the same
      const order = R.shuffle(all), lessons = order.slice(0, V.teach).sort((a, b) => a - b), rest = order.slice(V.teach), parts = lessons.map(un);
      if ([W, D, P].some((set, i) => !set.every(x => parts.some(p => p[i] === x)))) continue; // every subject, activity and place is taught at least once
      const questions = R.some(rest, V.ask).map((m, i) => ({ ask: i % 2 ? 'phrase' : 'meaning', m, options: R.shuffle([m, ...R.some(rest.filter(x => x !== m), 3)]) }));
      if (!questions.every(q => q.options[beginner(q, lessons, l)] === q.m)) continue;       // and every answer can be worked out from the lessons
      return { v, lessons, questions };
    }
  });
}

// ---- Lost: five mornings in five unknown villages. Ask up to eight villages how they speak, then say where you are.
const ASKS = 8, MORNINGS = 5;
function lostGame(code, now) {
  const R = dice('lost ' + code), triple = (v, s) => s.map(m => letters(now[v], m).join('')).join(' ');
  return R.some(now.map((_, v) => v), MORNINGS).map(v => {
    for (;;) { const s = R.some(Array.from({ length: 240 }, (_, m) => m), 3), a = s.map(un); if (new Set(a.map(x => x[0])).size < 3 || new Set(a.map(x => x[1])).size < 3) continue;
      if (s.some(m => letters(now[v], m).length < 4)) continue; const t = triple(v, s); if (now.every((_, u) => u === v || triple(u, s) !== t)) return { v, scenes: s }; } // no other village says all three the same way
  });
}
// 1000 points for the right village, a fifth less for every village that would have been a closer guess
function lostScore(T, truth, guess) { const nearer = T[truth].filter((d, u) => u !== guess && d < T[truth][guess]).length; return { off: guess === truth ? 0 : nearer, points: Math.round(1000 * .8 ** (guess === truth ? 0 : nearer)) }; }
