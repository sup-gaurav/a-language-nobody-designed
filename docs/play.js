{
const box = $('game'), SITE = 'https://sup-gaurav.github.io/a-language-nobody-designed/play.html';
let A, now, T, ears = false, code = '', kind = '';
const keep = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('island-' + k)); localStorage.setItem('island-' + k, JSON.stringify(v)); } catch { return null; } };
const name = v => esc(A.names[v].n), cap1 = t => t[0].toUpperCase() + t.slice(1);
const plain = (v, m) => `<span class="ipa">${esc(letters(now[v], m).join(''))}</span>`;
const hearB = (v, m, t = 'Hear') => `<button type="button" class="hear" data-v="${v}" data-m="${m}" aria-label="Hear it: ${esc(ears ? 'phrase' : letters(now[v], m).join(''))}">${t}</button>`;
const talk = (v, m) => speak(syll(now[v], m), voiceOf(v));
box.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) talk(+b.dataset.v, +b.dataset.m); });
const go = html => { box.innerHTML = html; scrollTo(0, 0); };
const setHash = h => { if (location.hash.slice(1) !== h) history.replaceState(null, '', h ? '#' + h : location.pathname); };

// ---- first screen
function menu() {
  setHash(''); const best = k => { const b = keep('best-' + k); return b == null ? '' : `<p>Your best: <b>${b}</b></p>`; };
  go(`<div class="band"><h1>Can you learn a language nobody designed?</h1><p class="lead">These villagers are neural networks that invented their own language. Two short games let you try it. No reading of phonetic letters needed: press Hear and use your ears.</p>
  <div class="pick"><article><h2>Newcomer</h2><p>You arrive in a village and hear a few phrases with their meanings. Then you have to understand and say things nobody taught you. Three villages, 15 questions, about five minutes.</p>${best('newcomer')}<button type="button" id="g-new">Play Newcomer</button></article>
  <article><h2>Lost</h2><p>You wake up in an unknown village. Listen to how people talk, ask around the island, and work out where you are from the dialect. Five mornings, about five minutes.</p>${best('lost')}<button type="button" id="g-lost">Play Lost</button></article></div>
  <div class="opts"><label><input type="checkbox" id="ears"${ears ? ' checked' : ''}> Ears only: hide the spelling</label><a href="help.html">How to play</a></div></div>`);
  $('g-new').onclick = () => start('newcomer'); $('g-lost').onclick = () => start('lost'); $('ears').onchange = e => { ears = e.target.checked; keep('ears', ears); };
}
function start(k, c = newCode()) { kind = k; code = c; setHash(`${k}-${c}`); k === 'lost' ? lost(lostGame(c, now)) : newcomer(newcomerGame(c, now)); }

function finish(title, score, total, rows, note) {
  const old = keep('best-' + kind), best = old == null || score > old; if (best) keep('best-' + kind, score);
  go(`<div class="band"><p class="big2">${score.toLocaleString('en')} <span style="font-size:.4em">out of ${total.toLocaleString('en')}</span></p><h1>${title}</h1><p class="lead">${note}${best && old != null ? ' That is your best yet.' : ''}</p>
  <ul class="bars">${rows.map(([n, s, t]) => `<li><span>${n}</span><span><b style="width:${Math.max(1, 100 * s / t)}%"></b></span><span>${s}</span></li>`).join('')}</ul>
  <div class="row"><button type="button" id="b-again">Play again</button><button type="button" id="b-same" class="hear">Copy a link to this same game</button><button type="button" id="b-menu" class="hear">Choose another game</button><p id="copied" role="status"></p></div></div>`);
  $('b-again').onclick = () => start(kind); $('b-menu').onclick = menu;
  $('b-same').onclick = async () => { const t = `I scored ${score} out of ${total} in ${kind === 'lost' ? 'Lost' : 'Newcomer'}, a game in a language nobody designed. Same game for you: ${SITE}#${kind}-${code}`; try { await navigator.clipboard.writeText(t); $('copied').textContent = 'Copied. Whoever opens the link gets exactly the same questions.'; } catch { $('copied').textContent = t; } };
}

// ---- Newcomer
function newcomer(levels) {
  const got = levels.map(() => 0); let n = 0, i = -1; const total = levels.reduce((s, l) => s + l.questions.length, 0);
  const show = () => {
    const L = levels[n], q = L.questions[i], v = L.v, line = m => `<li>${hearB(v, m)}<div>${ears ? '' : plain(v, m)}<small>${gloss(m)}</small></div></li>`;
    go(`<div class="band"><div class="top2"><h1>${name(v)}</h1><p>Village ${n + 1} of 3. Score ${got.reduce((a, b) => a + b)} of ${total}.</p></div><div class="play"><section class="sheet"><h2>What you have heard</h2><ul class="notes">${L.lessons.map(line).join('')}</ul></section><section class="sheet${q ? ' now' : ''}" id="q"></section></div></div>`);
    const Q = $('q');
    if (!q) { Q.innerHTML = `<h2>Listen first</h2><p>${n ? 'A new village, and a new dialect. Do not trust what you learned before.' : 'These are the only phrases anyone will teach you here.'} Compare phrases that share a word: what stays the same, and what changes?</p><p>Next come ${L.questions.length} questions about scenes that are not on this list. Every one can be worked out from it.</p><button type="button" id="b-next">I’m ready</button>`; $('b-next').onclick = () => { i = 0; show(); }; return; }
    const say = q.ask === 'phrase';
    Q.innerHTML = `<h2>Question ${i + 1} of ${L.questions.length}</h2><div class="ask">${say ? `How do you say <b>${gloss(q.m)}</b>?` : `Someone says ${ears ? '' : plain(v, q.m)} ${hearB(v, q.m, ears ? 'Hear it' : 'Hear')} <p style="margin:12px 0 0">What do they mean?</p>`}</div>
    <div class="ans">${q.options.map((o, k) => `<div><button type="button" class="o" data-k="${k}">${say ? (ears ? `Phrase ${k + 1}` : plain(v, o)) : cap1(gloss(o))}</button>${say ? hearB(v, o) : ''}</div>`).join('')}</div><div class="said" role="status"></div>`;
    if (!say) talk(v, q.m);
    Q.querySelectorAll('.o').forEach(b => b.onclick = () => {
      const k = +b.dataset.k, ok = q.options[k] === q.m; got[n] += ok; Q.querySelectorAll('.o').forEach(x => { x.disabled = true; if (q.options[x.dataset.k] === q.m) x.classList.add('right'); }); if (!ok) b.classList.add('wrong');
      const last = i === L.questions.length - 1, end = last && n === 2, by = parts(now[v], q.m), of = f => by.filter(p => p[1] === f).map(p => p[0]).join(' … '), w = un(q.m), words = [WHO[w[0]], DOES[w[1]], WHERE[w[2]]];
      Q.querySelector('.said').innerHTML = `<p><b>${ok ? 'Yes.' : 'Not this time.'}</b> ${html(now[v], q.m)} means ${gloss(q.m)}.</p><p>${words.map((x, f) => of(f) ? `<span class="${PART[f]}"><b>${x}</b> ${of(f)}</span>` : '').filter(Boolean).join(', ')}.</p><button type="button" id="b-next">${end ? 'See your score' : last ? 'Walk to the next village' : 'Next question'}</button>`;
      document.querySelector('.top2 p').textContent = `Village ${n + 1} of 3. Score ${got.reduce((a, c) => a + c)} of ${total}.`; talk(v, q.m);
      $('b-next').onclick = () => { if (end) return done(); if (last) { n++; i = -1; } else i++; show(); }; $('b-next').focus({ preventScroll: true });
    });
  };
  const done = () => { const s = got.reduce((a, b) => a + b); finish(s === total ? 'You are one of them now' : s >= 12 ? 'You would fit right in' : s >= 8 ? 'You get by' : 'They smile and speak slowly', s, total, levels.map((l, k) => [name(l.v), got[k], l.questions.length]), `Guessing would get you about 4. You had never been taught a single one of these phrases, so whatever you got beyond that, you worked out from the grammar.`); };
  show();
}

// ---- Lost
function lost(rounds) {
  let r = 0, asked = [], pickd = null, over = null; const pts = [];
  const alike = u => Math.round(100 * (1 - rounds[r].scenes.reduce((a, m) => a + unlike(letters(now[u], m), letters(now[rounds[r].v], m)), 0) / 3));
  const map = () => $('map') && rounds[r] && drawIsland(A, over ? now : [], v => ({ on: v === pickd || (over && v === rounds[r].v), dot: over && v === rounds[r].v ? 'var(--where)' : asked.includes(v) ? 'var(--does)' : '', parts: over ? (v === rounds[r].v || v === over.guess ? [[A.names[v].n, -1]] : null) : asked.includes(v) || v === pickd ? [[A.names[v].n, -1]] : null, label: A.names[v].n + (asked.includes(v) ? `, asked, ${alike(v)}% alike` : '') }),
    at => { if (!over || over.guess === rounds[r].v) return ''; const [a, b] = [at(over.guess), at(rounds[r].v)]; return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="var(--who)" stroke-width="3" stroke-dasharray="4 6"/>`; });
  const cell = (v, m) => `<td><button type="button" class="ipa" data-v="${v}" data-m="${m}" aria-label="Hear ${ears ? 'it' : esc(letters(now[v], m).join(''))}">${ears ? 'Hear' : esc(letters(now[v], m).join(''))}</button></td>`;
  const table = () => { const R = rounds[r], order = [...asked].sort((a, b) => alike(b) - alike(a));
    $('lostt').innerHTML = `<thead><tr><th></th>${R.scenes.map(m => `<th scope="col">${gloss(m)}</th>`).join('')}</tr></thead><tbody><tr class="me"><th scope="row">${over ? name(R.v) : 'Here'}</th>${R.scenes.map(m => cell(R.v, m)).join('')}</tr>${order.map(v => `<tr><th scope="row">${name(v)}<span class="alike">${alike(v)}% alike<b style="width:${alike(v)}%"></b></span></th>${R.scenes.map(m => cell(v, m)).join('')}</tr>`).join('')}</tbody>`; };
  const panel = () => { const R = rounds[r], P = $('act');
    if (over) { P.innerHTML = `<p><b>${over.off === 0 ? `Yes, this is ${name(R.v)}.` : `You were in ${name(R.v)}, not ${name(over.guess)}.`}</b> ${over.off === 0 ? '' : over.off === 1 ? 'One village would have been closer. ' : `${over.off} villages would have been closer. `}${over.points} ${over.points === 1 ? 'point' : 'points'}. The land now shows how alike the villages speak.</p><button type="button" id="b-next">${r === rounds.length - 1 ? 'See your score' : 'Sleep until morning'}</button>`; $('b-next').onclick = () => { if (++r === rounds.length) return done(); asked = []; pickd = null; over = null; show(); }; return; }
    const left = ASKS - asked.length; P.innerHTML = `<p>${pickd == null ? `Tap a village on the map. You can ask in ${left}.` : `<b>${name(pickd)}</b>${asked.includes(pickd) ? `: ${alike(pickd)}% alike.` : '.'} ${left ? `${left} ${left === 1 ? 'question' : 'questions'} left.` : 'No questions left, so make your guess.'}`}</p>${pickd == null ? '' : `${left && !asked.includes(pickd) ? '<button type="button" id="b-ask">Ask how they talk here</button>' : ''}<button type="button" id="b-guess">I woke up here</button>`}`;
    if ($('b-ask')) $('b-ask').onclick = () => { asked.push(pickd); talk(pickd, R.scenes[0]); all(); };
    if ($('b-guess')) $('b-guess').onclick = () => { over = { guess: pickd, ...lostScore(T, R.v, pickd) }; pts.push(over.points); talk(R.v, R.scenes[0]); all(); }; };
  const all = () => { map(); table(); panel(); $('pts').textContent = `Morning ${r + 1} of ${rounds.length}. ${pts.reduce((a, b) => a + b, 0).toLocaleString('en')} points.`; };
  const show = () => {
    go(`<div class="band"><div class="top2"><h1>Where did you wake up?</h1><p id="pts"></p></div><div class="lost"><div id="map"><canvas id="tint" aria-hidden="true"></canvas><svg id="svg" role="group" aria-label="Map of the villages"></svg></div><div class="sheet"><div id="act" class="row" aria-live="polite"></div><div class="scroll"><table id="lostt"></table></div><p style="margin:12px 0 0;font-size:15px">Press any phrase to hear it.</p></div></div></div>`);
    const pick = e => { const g = e.target.closest('.v'); if (!g || over) return; pickd = +g.dataset.v; all(); $('svg').querySelector(`[data-v="${pickd}"]`)?.focus({ preventScroll: true }); };
    $('svg').addEventListener('click', pick); $('svg').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
    const el = $('map'), ro = new ResizeObserver(() => el.isConnected ? map() : ro.disconnect()); ro.observe(el); all();
  };
  const done = () => { const s = pts.reduce((a, b) => a + b, 0), hit = pts.filter(p => p === 1000).length; finish(s >= 4000 ? 'You know this island by ear' : s >= 2500 ? 'You have a good ear' : s >= 1200 ? 'Right coast, wrong village' : 'Thoroughly lost', s, 5000, rounds.map((q, k) => [name(q.v), pts[k], 1000]), `You found ${hit ? num(hit) : 'none'} of the five villages exactly. Random guesses score about 800.`); };
  document.fonts?.ready.then(() => $('map') && kind === 'lost' && map()); show();
}

async function boot() {
  let L; try { [A, L] = await load(); } catch { $('load').textContent = 'The villages did not arrive. Reload the page to try again.'; return; }
  now = L[A.gens[A.gens.length - 1]]; T = A.island.T; ears = !!keep('ears');
  const from = () => { const m = /^(newcomer|lost)-([a-z0-9]{1,12})$/.exec(location.hash.slice(1)); m ? start(m[1], m[2]) : menu(); };
  addEventListener('hashchange', from); from();
}
boot();
}
