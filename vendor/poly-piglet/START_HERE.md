# Poly Piglet for Jambutek Studio

This is the complete transferable synth project, prepared on 30 November 2026. Give Claude this extracted folder and ask it to read CLAUDE.md and docs/STUDIO_INTEGRATION.md before integrating it into Jambutek Studio. The existing Jambutek Studio project is not included or assumed to use a particular framework.

The instrument is now named Poly Piglet. SILT 49 remains in some internal names, patch filenames and the AudioWorklet processor name for compatibility. It is a browser instrument, not a VST/AU plugin.

## Run it before integrating

Install Node.js 22 or later if needed. No npm packages need installing. On Windows, double-click Open Poly Piglet.cmd. On any supported desktop operating system, open a terminal in this folder and run:

```sh
node scripts/serve.js
```

Open http://127.0.0.1:4949/ in Chrome or Edge, click Enable audio, and play the keys. Keep the terminal running. The Windows launcher can select another port if needed; use the address it prints. Browser audio requires a click or other user gesture.

Open http://127.0.0.1:4949/studio-example.html to test the integration adapter. This small example puts the synth through a track gain and meter in a shared AudioContext. It demonstrates audio routing rather than the final studio layout.

## What to give Claude

Send this entire ZIP, not just an image, HTML page or WASM file. If Claude cannot read a ZIP directly, extract it into the friend's studio repository and point Claude to the extracted Poly-Piglet folder. All required runtime assets, editable source, selected upstream DSP source, licenses, tests and integration documentation are included. The compiler SDK and Node itself are external development tools; the prebuilt synth does not require a compiler or a download of DSP dependencies.

The standalone instrument opens on Init. Your personal browser preset bank is not in this package. The included Init.silt49.json is a clean starting state. Export any personal sounds separately from the synth if you want to share those too.

## Starting prompt for Claude

“Read Poly-Piglet/CLAUDE.md and Poly-Piglet/docs/STUDIO_INTEGRATION.md. Inspect Jambutek Studio's existing audio engine, track model and UI framework. Integrate this working synth as an instrument track using the studio's shared AudioContext and mixer. Preserve its existing DSP, controls, hardware-style appearance, macro/matrix behaviour and patch compatibility. Use the included studio-adapter.js and studio-example.html as the starting point. Connect studio MIDI, tempo and project save/load, handle note release and track disposal, then run the included checks. Do not rebuild the sound engine from scratch or replace it with generic browser oscillators.”

## Contents

| Location | Purpose |
|---|---|
| dist/ | Ready-to-run instrument, WASM, assets, studio adapter and example |
| src/ | Editable UI, audio worklet, adapter and native DSP host code |
| vendor/ | Included upstream source and revision records |
| docs/STUDIO_INTEGRATION.md | Audio/UI integration contract and limitations |
| docs/manifest.md | Detailed DSP provenance and mappings |
| docs/preview.png | Current complete synth interface |
| tests/ | Native audio, worklet, interface and adapter checks |
| scripts/build-portable.py | Rebuild with an activated Emscripten SDK |
| Init.silt49.json | Clean version 9 patch |
| FILES.sha256.json | File-integrity manifest for this transfer |
| LICENSE and licenses/ | Combined GPL-3.0-or-later license and upstream notices |

Keep the source and license notices with redistributed copies. Individual upstream components retain their own licenses, documented in the package.
