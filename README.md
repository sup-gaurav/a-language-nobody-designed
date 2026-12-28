# A language nobody designed

An island of small neural-network speakers that start from random noise, invent a language by learning from
each other, spread along the coasts, and drift into 32 dialects. Everything is recorded, so the results can be
checked against the truth, including something historical linguists almost never get to do: reconstruct an
ancestral language from its living descendants and then look at the answer.

![The atlas](docs/atlas.png)

## Play it

**https://sup-gaurav.github.io/a-language-nobody-designed/**

Free, in any modern browser, on a computer or phone. No account and nothing to install. Turn your sound on.

### Newcomer: learn the language

1. You arrive in a village and get a short list of phrases with their meanings. Press **Hear** to listen.
2. Press **I'm ready**. The list stays on screen.
3. Answer questions about scenes that are *not* on the list: what does this mean, or how do you say that?
4. Three villages, three dialects, 15 questions. Guessing scores about 4.

*Tip:* find two phrases that differ in one thing only. Whatever changed between them is the part that carries that
meaning. In most villages the vowels say who, and the consonants say what and where.

### Lost: work out where you are

1. You wake up in an unknown village and hear three phrases.
2. Tap a village on the map and press **Ask how they talk here** to hear how it says the same three things, and how
   alike it is. You can ask in eight villages each morning.
3. When you think you know, tap the village and press **I woke up here**.
4. The right village scores 1,000. A miss loses a fifth for every village that would have been a closer guess.
   Five mornings, 5,000 points at most. Random guessing scores about 800.

*Tip:* neighbours sound alike. Start far apart, then close in on the most similar village.

### More ways to play

- **Challenge a friend.** "Copy a link to this same game" gives them exactly the same questions.
- **Ears only** hides the spelling, so you have to go by sound.
- **The atlas** is the front page. Pick a scene, hear how all 32 villages say it, and drag the slider through 360
  generations of history.
- **[How to play](https://sup-gaurav.github.io/a-language-nobody-designed/help.html)** has every sound of the island to
  press and hear, with English hints.

The phrases are the real recordings from the simulation. Every Newcomer question is checked when the game is dealt:
a simple reasoning program must be able to pick the answer, with a clear margin, using only the phrases on your list.

## Host or run it yourself

The website is the `docs/` folder: plain files with no build step. To run it on your own computer:

```bash
python3 -m http.server 8000 --directory docs
```

Then open http://localhost:8000. Opening the files by double-clicking won't work, because the pages fetch their data.

To host your own copy, fork the repository, then in **Settings → Pages** choose **Deploy from a branch**, branch
`main`, folder `/docs`, and press **Save**. The site appears at `https://<your-username>.github.io/<repository>/`
after a minute or two. Every push to `main` updates it. In a fork, also change the address in `docs/play.js` (`SITE`)
so that shared links point to your copy.

The two typefaces (Andika and Gentium Book Plus, both made by SIL for minority-language work) come from Google Fonts.

## What happened

**A grammar appeared.** By generation 360 a newcomer says 82% of scenes it has *never heard* the way its peers do
(8% in generation 5). In the landing village the vowels say *who* and the consonants say *what* and *where*:

| by the fire | sleeps | feeds | sings | hides |
|---|---|---|---|---|
| heron | diʋiʋi | iʋi | tʃeʋiʋi | ŋiʋiʋi |
| goat | duʋuʋu | uʋu | tʃeʋuʋu | ŋuʋuʋu |
| old woman | dɔʋɔʋɔ | ɔʋɔ | eʋɔʋɔ | ŋɔʋɔʋɔ |

Across all 32 villages, 83% of vowels depend on *who* and 95% of consonants on *what* or *where*. The interleaving
resembles the root-and-pattern words of Arabic and Hebrew.

**That pattern is a tendency, not a certainty.** Of eight other islands started from different noise, vowels came to
mark *who* in four, leaned that way in two, and did not in two.

**The textbook cause did not hold here.** Iterated-learning theory says grammar arises because learners must fill gaps
in what they hear. In four control villages newcomers heard 99.9% of scenes, and their languages were just as
structured (0.45 against 0.41 on the correlation between difference in meaning and difference in form). My best guess
is that networks find regular patterns easier to learn, which I have not tested.

**Sounds changed by rule.** Ancestral /p/ became v, ʋ, f, ð, θ or l depending on the village. Within a village an old
consonant takes its usual outcome 82% of the time, counting the 56% of phrases still recognisably inherited.

**Neighbours matter more than ancestors.**

| | Island | Same island, no contact |
|---|---|---|
| Speech distance vs travel distance, controlling for ancestry | 0.51 | 0.01 |
| Speech distance vs ancestry, controlling for travel | 0.14 | 0.17 |
| Scenes understood between close neighbours | 71% | 31% |
| Reconstruction error (0 perfect, about 0.68 unrelated) | 0.37 | 0.38 |
| Reconstruction most resembles generation (true split: 100) | **302** | **142** |

**The reconstruction failed, and contact is why it misdated the family.** Given only present-day speech, the program
rebuilt something closest to generation 302. With contact switched off, the date moves to 142, inside the settlement
period of 100 to 200. The recovered words are no more accurate either way, and 4 of the 32 living villages are closer
to the true ancestor than the reconstruction is. Each condition was run once.

## How it works

### The speakers (`sim/sim.cpp`)

- **A scene** is one of 240 combinations: 8 subjects × 6 activities × 5 places.
- **A brain** is a two-hidden-layer network (64 units each) that predicts the next sound from the scene, the
  position in the phrase, and the last three sounds. The same network is used to speak and, by comparing how
  likely a phrase is under rival scenes, to listen.
- **A mouth** gives each of 12 consonant and 6 vowel categories a position in a continuous space (place, openness,
  voicing, nasality; or height, backness). The letters of the phonetic alphabet are only labels for the nearest position.
- **Speaking.** A speaker drafts five candidates, imagines each one heard cleanly and with one sound garbled against
  ten rival scenes, subtracts a cost for length, adds a preference for habit, and says the best.
- **Learning.** Each generation, four newcomers per village start with random weights, hear 400 phrases from their
  elders (about a quarter of the scenes never come up), train for 12 passes, and replace the elders.
- **Sound change.** Heard sounds carry noise and a slight pull from their neighbours. Categories repel weakly, merge
  when they collide, and a disused category can be recruited for a contextual variant of a busy one.

### The island (`sim/island.py`)

Terrain, rivers, 32 village sites, and walking and boating costs. One village exists at generation 0. Daughter
villages are founded between generations 100 and 200, each taught by two elders of the nearest existing village.
After that, a small share of what a newcomer hears comes from other villages, falling off with travel cost.

### The analysis

| File | Does |
|---|---|
| `sim/lang.py` | Mouth position → phonetic letter, and a measure of how structured a language is |
| `sim/metric.py` | Distance between two phrases: edit distance where substituting similar sounds is cheap. 0 is identical |
| `sim/reconstruct.py` | The comparative method: neighbour-joining tree, midpoint root, progressive alignment, weighted consensus. Sees present-day speech only |
| `sim/export.py` | Dialect colours, sound correspondences, tree and distance tests, reconstruction score, page data |
| `sim/compare.py` | Side experiments: eight other islands, and newcomers who hear everything |
| `sim/finish.py` | Folds the side experiments and the two paragraphs in `sim/text.json` into the page data |

### The website (`docs/`)

| File | Does |
|---|---|
| `index.html`, `atlas.js` | The atlas |
| `play.html`, `play.js` | The two games |
| `rules.js` | The rules of the games, separate from the screen so they can be tested |
| `help.html`, `help.js` | How to play, and the sound guide |
| `core.js` | Shared by all pages: decoding the recordings, which sound carries which meaning, the map |
| `voice.js` | A small formant synthesiser driven by the villages' mouth positions, so a half-shifted vowel sounds half-shifted |
| `atlas.json`, `speech.json` | The island, the measurements, and every phrase of every village at every tenth generation |

## Rerun it

You need a C++17 compiler with OpenMP, Python 3.10+ and Node (for the tests).

```bash
pip install numpy scipy numba contourpy pillow
```

To rebuild the page from the recordings in `data/` (under a minute):

```bash
bash rebuild.sh
```

To simulate everything again from scratch (about 40 minutes on 4 cores):

```bash
bash rebuild.sh --simulate
```

The compiler flags include `-march=native` and `-ffast-math`, so a different processor will round differently and
grow a **different** language from the same seed. That is why the original recordings are included.

## Tests

```bash
python3 tests/test_all.py
```

```bash
node tests/games.js
```

```bash
node tests/browser.js
```

```bash
node tests/play.js
```

The first checks the distance measure, the tree builder, the reconstruction on a case with a known answer, the page
data, that Python and JavaScript transcribe every recorded phrase identically, and that synthesised vowels have
realistic resonances. The second deals 300 of each game and checks they are fair, solvable and repeatable. The last two
need Playwright: they drive the atlas, and play both games from start to finish at desktop and phone sizes. Give
`tests/play.js` a web address to test the live site.

## Read it with care

- **Settings were tuned on this seed.** Learning settings were chosen from about 40 short runs, all using the same
  random start as the main island, so its grammar is tidier than most. The eight other islands show the spread.
- **The map was picked by eye** from twelve random ones, before any language was simulated on it.
- **The setup leans towards interleaving.** Phrases are strictly (consonant +) vowel syllables, which makes it easy to
  give consonants and vowels different jobs. The scenes also arrive already divided into three parts.
- **Two forces were added after early runs failed.** Without imagined garbling, languages shrank to one-letter words.
  Without habit, all trace of the past vanished within about 80 generations. Habit switches on from generation 60.
- **The reconstruction method was fixed before the final data existed** and was not adjusted after seeing its score.
  A better method might do better.
- **It is a toy.** It shows that these patterns *can* arise from learning and use, not that human languages got them this way.

## Data

`data/main.bin.gz` and its siblings hold one record per village per generation: the sound positions and all 240
phrases (layout in `sim/lang.py`, `REC`). `main` is the island, `iso` the same island without contact, `rep` the eight
other landing villages, `ctl` the villages whose newcomers hear everything.

## Related work

The central idea, that languages become structured because they must pass through learners who hear only part of
them, is Simon Kirby's iterated learning model. The rest of the setup is in that tradition.

## License

MIT, for the code and the recorded data. See [LICENSE](LICENSE).
