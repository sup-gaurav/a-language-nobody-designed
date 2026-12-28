{
const LIKE = { p: 'spin', b: 'bin', m: 'man', f: 'fan', v: 'van', w: 'win', 'ʋ': 'between v and w', 'θ': 'thin', 'ð': 'this', t: 'stop', d: 'dog', n: 'no', s: 'sun', z: 'zoo', 'ɾ': 'tt in American butter', l: 'lip', 'tʃ': 'chin', 'dʒ': 'jam', 'ʃ': 'ship', 'ʒ': 's in measure', 'ɲ': 'ny in canyon', c: 'between t and k', 'ɟ': 'between d and g', 'ç': 'h in huge', j: 'yes', k: 'skin', g: 'go', 'ŋ': 'ng in sing', x: 'ch in Scottish loch', 'ɣ': 'a soft, buzzing g', 'ɰ': 'w without the lips', q: 'k, far back', 'ʁ': 'r in French rue', 'ʔ': 'the catch in uh-oh', h: 'hat', 'ɦ': 'a breathy h', i: 'ee in see', y: 'u in French tu', 'ɨ': 'between ee and oo', u: 'oo in food', 'ɪ': 'i in sit', 'ʊ': 'u in put', e: 'é in French été', 'ø': 'eu in French peu', 'ə': 'a in about', o: 'o in Spanish no', 'ɛ': 'e in bed', 'œ': 'eu in French peur', 'ʌ': 'u in cup', 'ɔ': 'o in British or', 'æ': 'a in cat', a: 'a in Spanish casa', 'ɑ': 'a in father' };
(async () => {
  let A, L; try { [A, L] = await load(); } catch { $('load').textContent = 'The sounds did not arrive. Reload the page to try again.'; return; }
  const used = new Set(L[A.gens[A.gens.length - 1]].flatMap(l => l.say.flat().map(s => l.ipa[s])));
  const key = T => T.filter(t => used.has(t[0])).map(t => `<button type="button" data-t="${t[0]}"><span class="ipa">${t[0]}</span><span>${LIKE[t[0]] || ''}</span></button>`).join('');
  $('k-v').innerHTML = key(VOWS); $('k-c').innerHTML = key(CONS); const a = [.03, .35];
  document.querySelectorAll('.keys button').forEach(b => b.onclick = () => { const v = VOWS.find(t => t[0] === b.dataset.t), c = CONS.find(t => t[0] === b.dataset.t); speak(v ? [[null, v.slice(1)], [null, v.slice(1)]] : [[null, a], [c.slice(1), a]], { f0: 125 }); });
})();
}
