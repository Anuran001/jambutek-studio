# Jambutek Studio: working rules

Asvajit (DJ/producer, not a programmer) owns this project. It is a 3D multiplayer jam room in the browser, hosted on Cloudflare.
Talk to him in plain words: what changed, what to check, what you could not test. No code in replies unless he asks.

## Standing rules (always)

- **Always push. Don't ask.** Every finished change is built, tested, committed and pushed to `main`. Pushing deploys to Cloudflare.
- **Another session may be pushing too.** Before every commit run `git fetch` and check `git log HEAD..origin/main`. If there are new commits, rebase onto them first.
- **Bump the version on every push:** `v0.NNN`, +0.001 each time. It lives in one file, `VERSION` (just the number, e.g. `0.328`); the build
  puts it into the page. Change that file, rebuild, commit both.
- **Never change the MiniFreak's own files, knobs, wheel behaviour or panel picture** unless he explicitly asks. The instrument now
  called the Poly Piglet is the exception he asked for. Other features may wrap MiniFreak functions from outside, never edit them.
- **Never break or change existing songs.** Every jam file in `vendor/jams/` and every saved room must load and sound as before.
  New features read old saves safely (missing fields mean "as before").
- **Keep his email private.** Never send it to an outside service without his say-so.
- **The Discord webhook is a secret.** It lives only as the Cloudflare Worker secret `DISCORD_WEBHOOK`. Never put it in the repo.
- **Don't copy third-party logos or characters.** His own art (skins, faceplates, characters) is fine.
- **The character creator is for development only.** It is not linked from the game.
- **A machine's state belongs to the room.** Whatever one player switches (pattern, page, variation, skin) everyone in the room sees.
- **Revert point:** the branch `good-2026-11-29` holds the last build he marked as good. When he says to mark the current build as good,
  move that branch to it: `git push origin origin/main:refs/heads/good-2026-11-29` (fetch first). Cloud sessions cannot push tags.
  Do this before anything big too.

## Build and test

- **Format after editing `src/`:** `node tools/format_src.js` (needs Prettier: `npm i -g prettier@3.8.1`). It formats the parts as one unit and
  refuses to write if the program would change. `--check` only reports. The build's text searches (creator page, test-room patches) are
  layout-tolerant, so formatted code is fine for them; a test-room patch that stops matching still fails the build loudly.
- **`var` to `const`/`let`:** `node tools/modernize_vars.js` converts only declarations that provably cannot change behaviour (see its header for the
  rules) and proves the program differs only in those keywords. New code should use `const`/`let` from the start. Run `--dry` to see what is left.
- **Never leave a `catch` empty.** Write `catch (e) { swallow(e); }` (defined in `p1_room.js`): silent for players, printed to the console when the
  address has `?debug`.
- **One command for everything:** `npm run check` builds, loads the room headless, runs the room-server guard tests (`tools/worker_test.mjs`) and the **jam test**
  (`tools/jamtest.py`: loads every jam in `vendor/jams/` and compares what every machine holds with `tools/jam_golden.json`, made from the build before the quality pass).
  Only run `python3 tools/jamtest.py --update` when a change to what a jam loads into is INTENDED, and say so in the commit.
  The **sound test** (`tools/soundtest.py`, about 5 minutes) renders every drum voice offline (pitch and loudness over time), counts which audio sources start for
  each pad and keyboard machine, and moves every knob and fader to four positions to see which saved settings change. Golden: `tools/sound_golden.json`
  (from the build before the quality pass). `--only voices` is a 1-minute check of the voices. Same rule for `--update`.
  The same steps run on every push in GitHub Actions (`.github/workflows/check.yml`).
- **Development pages:** `/test` and `/creator` are hidden (404) on the public site. They open on `localhost` (`npx wrangler dev`) or when the Worker has a
  variable `DEV_PAGES` set to `1`.
- **Headers:** `public/_headers` sets security headers. Its Content-Security-Policy is report-only for now: play on a real deploy with the console open,
  and when nothing is reported, rename it to `Content-Security-Policy`.
- **Audio latency trial:** add `?latency=interactive` to the address to try the smallest audio buffer on your own device (default stays `balanced`).
- `python3 build.py` stitches `src/` + `vendor/` into `public/index.html`. Never edit `public/index.html` by hand; commit it with the source change.
- The build runs `tools/check_comments.py`: in `src/` use `/* */` comments mid-line, never `//` after code.
- All `src/p*.js` parts share one wrapping function: function declarations are visible everywhere and can be reassigned.
- Syntax check: pull the last `<script>` out of `public/index.html` into a file and run `node --check` on it.
- Load test after every build: `python3 tools/loadtest.py` must print `load errs []`.
- Two-player tests: `npx wrangler dev --port 8799`, then open two pages on `http://localhost:8799` and join the same room.
- The test room (`/test`) is built from a patched copy of the code. Its patches in `build.py` must each match exactly once,
  so a code change can break the build there: update the patch text when that happens.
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

## Current names

DRUMBU-8 (drum machine, `tr`), Serpent (step sequencers, `sn0`..), Poly Piglet (`mf`), Bass Ghost (`bs`), Hex Mantis (`am`), Brainblip (`mb`),
Chordfrog (`mc`), Skratch Box (`sc`), JBMX-10 (mixer, `mx`), Echo Jelly / Beeverb / Scenester (`ec`). Still to reskin: Kit synth, Shru synth, Tape sampler.
