# Changes made for Jambutek Studio

This is Nigel Perera's Poly Piglet package as received on 4 December 2026, kept whole so the synth's source travels with it
(GPL-3.0-or-later; see LICENSE and licenses/). The room serves the dist/ files from public/instruments/poly-piglet/.

Two files differ from the transfer, in src/ and dist/ alike, so FILES.sha256.json no longer matches them:

- worklet.js: a message may carry `at` (AudioContext seconds). It then waits in a queue and is handled at that moment, to the
  nearest 12-frame block, so notes from the room's step sequencers land on the beat. A `flush` message drops whatever is still
  waiting; panic and dispose also clear it. Messages without `at` are handled at once, exactly as before. The sound engine
  itself is untouched. Checked by tools/test_piglet_timing.mjs in the studio, and by this package's own npm test and
  test:integration suites, which still pass.
- jambutek-panel.js (new): the parts of app.js that the room's 3D panel uses (valueText, title, the patch upgrade from
  versions 1 to 8), taken out unchanged so they can run without app.js's page, audio, MIDI and storage.
