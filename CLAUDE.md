# Jambutek Studio: working rules

Asvajit (DJ/producer, not a programmer) owns this project. It is a 3D multiplayer jam room in the browser, hosted on Cloudflare.
Talk to him in plain words: what changed, what to check, what you could not test. No code in replies unless he asks.

## Standing rules (always)

- **Always push. Don't ask.** Every finished change is built, tested, committed and pushed to `main`. Pushing deploys to Cloudflare.
- **Another session may be pushing too.** Before every commit run `git fetch` and check `git log HEAD..origin/main`. If there are new commits, rebase onto them first.
- **Bump the version on every push:** `v0.NNN`, +0.001 each time. It appears in `src/head.html` and `src/p5_input.js`:
  `sed -i 's/v0\.327/v0.328/g' src/head.html src/p5_input.js` (use the current number).
- **Never change the MiniFreak's own files, knobs, wheel behaviour or panel picture** unless he explicitly asks. The instrument now
  called the Poly Piglet is the exception he asked for. Other features may wrap MiniFreak functions from outside, never edit them.
- **Never break or change existing songs.** Every jam file in `vendor/jams/` and every saved room must load and sound as before.
  New features read old saves safely (missing fields mean "as before"). The one exception he chose: since v0.332 the Poly Piglet is always
  Nigel's synth, so old jams' Poly Piglet parts play on it from the Init patch (their notes unchanged).
- **Keep his email private.** Never send it to an outside service without his say-so.
- **The Discord webhook is a secret.** It lives only as the Cloudflare Worker secret `DISCORD_WEBHOOK`. Never put it in the repo.
- **Don't copy third-party logos or characters.** His own art (skins, faceplates, characters) is fine.
- **The character creator is for development only.** It is not linked from the game.
- **A machine's state belongs to the room.** Whatever one player switches (pattern, page, variation, skin) everyone in the room sees.
- **Revert points:** the branch `good-2026-11-29` holds v0.326 and `good-2026-12-04` holds v0.327 (the last build before Nigel's Poly Piglet synth), `good-2026-12-05` holds v0.331 (the last build where old jams kept the old Poly Piglet). `good-2026-11-29` is the one that moves:
  it holds the last build he marked as good. When he says to mark the current build as good,
  move that branch to it: `git push origin origin/main:refs/heads/good-2026-11-29` (fetch first). Cloud sessions cannot push tags.
  Do this before anything big too.

## Build and test

- `python3 build.py` stitches `src/` + `vendor/` into `public/index.html`. Never edit `public/index.html` by hand; commit it with the source change.
- The build runs `tools/check_comments.py`: in `src/` use `/* */` comments mid-line, never `//` after code.
- All `src/p*.js` parts share one wrapping function: function declarations are visible everywhere and can be reassigned.
- Syntax check: pull the last `<script>` out of `public/index.html` into a file and run `node --check` on it.
- Load test after every build: `python3 tools/loadtest.py` must print `load errs []`.
- Two-player tests: `npx wrangler dev --port 8799`, then open two pages on `http://localhost:8799` and join the same room.
- The test room (`/test`) is built from a patched copy of the code. Its patches in `build.py` must each match exactly once,
  so a code change can break the build there: update the patch text when that happens.
- The collection (`/collection.html`): a viewer that floats each real instrument model, one at a time, in the empty dark room, with a
  holo foil setting. Built like the test room: patches in `build.py` (each must match exactly once) plus `src/collection/p92_collection.js`.
  It keeps its own saved state (`collection:` keys) and is single player. A new instrument goes in its `ITEMS` list (name, date, words).
- Room-clear defaults: `python3 tools/make_init.py` regenerates `vendor/init.json` (build, then make_init, then build again).
- The page exposes `window.__studio` (scene, camera, controls `CT`, `DEVS`, `SNAKES`, `press`, `setCtl`, `enterTR` and more) for test scripts.
- There is no graphics card here: you can check that things load and work, not real frame rates. Say so when it matters.

## Multiplayer in short

- `MP === Q` (in `src/p16_mp.js`). `store()` keys sync to the room only while this player's hands are on it (`MP.inputAt` within 4 s).
- `MP.applying` is true while another player's change is being applied: don't echo it back.
- Buttons only glow for others; what they change must live in a stored key so it syncs and reaches late joiners.

## Skins and faceplates (his designs)

He sends a PDF (preferred) or a PNG at 8 px per mm. Each instrument has a `tools/make_<name>.py` that turns it into a plate picture in
`public/tr/`: it cuts out the knobs, buttons and screens (listed in that script) so the game draws its own on top, and leaves the
printed lights and labels. Shared helpers: `tools/make_trskins.py` (`render`, cut zones), `trKnob` styles in `src/p2_model.js`,
`spButton` in `src/p9_snake.js`, `vfader` in `src/p7_shared.js`.

- Read the design's fonts and colours from the PDF. He uses **Merchant Copy** for small labels and screens and **Pixel Game** for names (`public/fonts/`).
- If a design leaves out controls, ask whether the function goes too or moves somewhere else, before removing it.
- After building it, look at it in the room (screenshot), run every control of that instrument through a test, and report anything decided that the design did not show.
- Templates for a new design: the PSD/vector/CSV template set built from the instrument's current controls (8 px per mm).

## The Poly Piglet (`mf`): Nigel Perera's synth, for every jam

- **It is the only Poly Piglet (since v0.332, 5 December 2026, his decision).** Every jam, room and scene plays Nigel's synth. One made before it
  (no key `jambutek-studio-piglet-v2`, or that key with `on:0`) starts it from the Init patch: its Serpent notes are unchanged, the old synth's
  sound settings, sequencer and arp do not carry over. The revert point before this change is the branch `good-2026-12-05` (v0.331).
- The old engine and face (`src/p6a_synth_model.js`, `p6b_synth_engine.js`) stay in the code, hidden and silent. Leave them; nothing switches back.
- `src/p6c_piglet.js` holds the synth's 3D face (a child of the old face's group), its controls, sync and saving, and joins the old `mf*`
  functions so the Serpent, the keys and other players reach it.
- **His synth lives in `public/instruments/poly-piglet/`** (his dist, unchanged except `worklet.js`: notes may carry `at`, a time, so the
  Serpent's notes land on the beat; `node tools/test_piglet_timing.mjs` checks it). Never rebuild or replace his sound engine.
  `jambutek-panel.js` there is his panel logic (value texts, patch upgrades) taken out of his app.js. Both stay GPL-3.0-or-later.
  His full package (source, tests, licences) is in `vendor/poly-piglet/`; keep it and the licence files with the synth.
- Its 8 preset slots are the room's (`jambutek-studio-piglet-bank-v2`), never the browser's. Slots 1 to 4 hold his room presets (Dub Chord, Deep Sub,
  Velvet Pad, Glass Pluck) from `tools/make_piglet_presets.mjs` (writes `vendor/piglet-presets.json`); an empty one of those slots always gets its preset back.
  `node tools/render_piglet.mjs <folder>` renders them through his engine to check their sound and levels. The room does tempo, MIDI and stopping:
  his BPM box, MIDI, Stop sound, Enable audio, meter and status text are left out on purpose.
- **Its face** is Asvajit's faceplate (5 December 2026): `python3 tools/make_polypiglet2.py <Poly_Piglet.pdf> <expressions.png> <character.png>
  <delay.png> <reverb.png> <movement.png>` cuts the controls out of the PDF (`public/tr/polypiglet2.jpg`), lists them
  (`vendor/piglet-layout.json`, positions measured from the PDF and written in that script), packs the pig frames (`public/tr/piglet_*.png`)
  and writes the template for a next design (`tools/templates/polypiglet2/`, 8 px per mm).
- **His names on the face:** Hog Matrix (mod matrix), Swine Control (Nigel's Freak Control), Swinedrive (Nigel's Mouse Drive). Only what is
  shown changes; the engine and saved patches keep Nigel's names.
- **Effect slots are colour coded by the effect's group:** Character red, Delay green, Reverb yellow, Movement pink (`PPGROUP` in
  `src/p6c_piglet.js`). The slot's strip, four knobs and screen follow whichever effect is in it. Each effect screen shows a pig: six frames,
  further along the more Amount, the last frame at full. The main screen's pig changes expression on every beat of the room's tempo.
  The banner scrolls the pig facts (`PPFACTS`), three asterisks before each.
- Not in the design, kept as small extra buttons: SHAPE (LFO header, only while an LFO is on Shaper) and HOLD / RETURN (under the matrix,
  only in Swine Control). The MS / SYNC boxes on an effect strip only work when the slot holds a delay.

## Current names

DRUMBU-8 (drum machine, `tr`), Serpent (step sequencers, `sn0`..), Poly Piglet (`mf`, Nigel's synth: see above), Bass Ghost (`bs`), Hex Mantis (`am`), Brainblip (`mb`),
Chordfrog (`mc`), Skratch Box (`sc`), JBMX-10 (mixer, `mx`), Echo Jelly / Beeverb / Scenester (`ec`). Still to reskin: Kit synth, Shru synth, Tape sampler.
