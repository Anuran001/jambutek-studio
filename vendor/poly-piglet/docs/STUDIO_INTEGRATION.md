# Jambutek Studio integration contract

## Recommended route

Copy dist/ to a same-origin static directory such as public/instruments/poly-piglet/. Keep its directory structure intact. JavaScript modules and the worklet import neighbours relatively; the WASM, CSS and art must remain accessible. Serve over HTTPS, or localhost for development, rather than file://. The standalone works in current Chrome/Edge with WebAssembly SIMD and AudioWorklet. Other browsers and mobile devices are not verified.

Use the studio's AudioContext. Resume it from the existing user gesture that enables studio audio. Import the adapter from the static asset directory, construct the instrument, and connect its node to the studio track input. The output is already stereo and includes the synth's master soft limiter. Avoid an additional direct connection to context.destination or you will hear doubled audio.

```js
import {createPolyPiglet, initPatch} from '/instruments/poly-piglet/studio-adapter.js';

// Inside the studio's existing audio-enable gesture:
await studioAudioContext.resume();
const instrument = await createPolyPiglet(studioAudioContext, {
  baseURL: new URL('/instruments/poly-piglet/', location.href),
  patch: savedTrack.patch ?? initPatch(),
  onMessage: data => updateInstrumentMeter(data.peak),
  onError: () => showTrackAudioError(),
});
instrument.connect(trackInputBus);
instrument.noteOn('keyboard-1', 60, 0.8);
instrument.noteOff('keyboard-1');
instrument.setParameter('cutoff', 0.6);
instrument.setTempo(120);
savedTrack.patch = instrument.getPatch();
// Removing the track:
instrument.dispose(); // Do not close the studioAudioContext.
```

The names studioAudioContext, trackInputBus and the callbacks are placeholders for the actual studio's objects. The runnable studio-example.html contains concrete Web Audio implementations. The adapter caches worklet registration once per context and compiled WASM by URL. Every created node has its own WASM instance and audio state. Import one canonical adapter module URL per studio; mixing different adapter/worklet versions in one context is unsupported because the processor is registered as silt49.

## Public adapter

| Method | Contract |
|---|---|
| createPolyPiglet(context, options) | Async construction. Does not resume, connect, suspend or close the context. baseURL is an absolute URL or URL object for the asset directory, ending in /. |
| connect(audioNode) / disconnect() | Connect or disconnect stereo output. Connect once to the intended bus. |
| noteOn(id, note, velocity) | Unique string or finite numeric ID, integer MIDI note 0–127, velocity 0–1. Velocity zero sends note-off. |
| noteOff(id) | Matches the same ID, not just the pitch. Repeated same-pitch notes need different IDs. |
| panic() | Clears voices, delay/reverb/frozen-grain state and bend/controllers immediately. |
| getPatch() | Returns a deep copy of the current full version 9 patch. |
| setPatch(patch, {releaseNotes:true}) | Validates and replaces the full patch. Default clears held notes/tails. Use false deliberately for continuous structural edits, not preset selection. |
| setParameter(key, value) | Known patch.v key, normalized 0–1. Preserves notes and updates the full snapshot. |
| setTempo(bpm) | Tempo 40–240, updates synced rates without releasing notes. |
| setController(name, value) | bend: −1 to +1 equals ±2 semitones. wheel/pressure: 0–1. |
| resetTransport() | Sends the existing phase-reset message. Not a transport stop or song-position API. |
| dispose() | Idempotent terminal operation. Stops processor work and disconnects; does not close the host context. |
| node | Underlying AudioWorkletNode for host metering/routing or advanced protocol access. |

setPatch validates current version 9 snapshots only. Use the standalone Import UI to migrate older exports, then export again, or refactor the existing migration code into a shared module. Do not send malformed patch objects directly to the audio thread. Version 9 retains retired fields for compatibility, so building a partial patch by hand is not sufficient. Start from initPatch(), change known fields and preserve the rest.

## Parameters and patch persistence

src/patch.js is the parameter/default catalog. The authoritative state is the full JSON patch, including normalized v controls, model choices, FX choices/order/sync, routes, macros, voice mode, LFO/cycle settings and Freak layout. Store that patch in the studio project under each instrument track. Do not rely on the standalone localStorage bank for studio project persistence. The standalone uses silt49.patch and silt49.bank, scoped to browser origin/port; the adapter uses no storage at all.

| Parameter or field | Meaning |
|---|---|
| v.aH / aT / aM | Engine 1 Wave / Timbre / Shape |
| v.bH / bT / bM | Engine 2 Wave / Timbre / Shape |
| v.aTune / bTune | Normalized tuning; semitones = round((value − .5) × 48) |
| v.aLevel / bLevel | Engine mixer levels |
| v.cutoff | Cutoff Hz = 28 × 2^(9 × value) |
| v.res / drive / envAmt / fm | Filter resonance, input drive, envelope amount, bipolar engine FM selector |
| filterMode | 0 LP, 1 HP, 2 BP, 3 Notch |
| cascade | 0 = 12 dB, 1 = 24 dB LP only; other modes remain 12 dB |
| v.attack / decay / release | Seconds = .002 + 3 × value²; sustain is normalized |
| fxSlots | Three indices into exported effectCatalog, currently 0–16 |
| fxOrder | A permutation of slot IDs [0,1,2] |
| fxSlotSync | Per-slot boolean delay timing choices |
| effectKeys | Slot parameter prefixes [0,2,3], retained for old patch compatibility |
| v[prefix+'rate'] | Effect Time |
| v[prefix+'amount'] | Effect Tone; despite the internal name, this is not the Amount knob |
| v[prefix+'level'] | Effect Amount |
| xy / macros / assign / routes | Macro positions, macro bindings, assignable matrix destinations and signed cell depths |

The available effect list is Mouse Drive, ChowCentaur, Daisy Bitcrusher, Analog Delay, Tape Echo, Filtered Delay, Ping Pong Delay, Dub Echo, Plate, Hall, Room, Juno Chorus, BYOD Flanger, BYOD Spring, Daisy Pitch Shift, Solina Ensemble and Stone Phaser. Read effectCatalog rather than hardcoding array indices in studio UI. Every slot has the same catalog. Delay sync divisions are exported as delayDivisions; all other effect control mappings are in docs/manifest.md and src/app.js valueText().

## Connecting the existing full interface

The current UI is vanilla JavaScript with global document IDs. src/app.js owns p, start(), post(), sync(), apply(), draw(), keyboard/MIDI handlers and local preset storage. start() currently creates its own context and connects directly to speakers. Importing app.js into a studio page does not automatically turn it into a component.

For a quick independent preview, serve dist/index.html in an iframe with audio permission. It retains its own audio lifecycle and storage. It does not route through the parent's studio mixer and has no postMessage control bridge. Do not present that preview as completed track integration.

For a full instrument editor, refactor app.js to receive the studio adapter and an element root. Replace its private audio start and node connection with the shared instance. Route parameter changes through the single authoritative patch state, preserve the existing apply/migrate/validate logic, and feed adapter onMessage data into display(). Scope DOM IDs and queries to the editor root, or mount one editor at a time for the selected track. Retain a separate instrument instance per track even when its editor is closed. Scope panel.css/hardware.css under the editor root so global body/main/section rules do not restyle the studio.

The interface preserves a physical-synth layout and horizontally scrolls below about 1560 CSS pixels. The central display follows touched/hovered controls. Do not replace it with a popup-based macro editor or introduce an arp/sequencer. See docs/preview.png for the intended layout.

## MIDI and transport

Have the studio own MIDI access and route events to the selected track. Disable the standalone's competing MIDI and typing-key listeners after joining the UI. Note-on IDs should distinguish input device, MIDI channel and repeated note events. Handle note-on with velocity zero as off. Release held notes on controller disconnect, pointer cancellation and focus changes; use panic on emergency stop or project close. Sustain pedal handling must be implemented by the host if needed; the adapter does not implement CC64 hold logic.

Normalized pitch bend is (14-bit value − 8192) / 8192. Mod wheel is CC1 / 127; channel pressure is value / 127. Polyphonic per-note pressure is not currently implemented. Tempo is a patch value; synced delays and LFOs read it. Call resetTransport at the desired phase reset, but implement host stop/seek policy separately. Current events are asynchronous block-boundary messages, so sample-accurate sequencing and offline rendering are future integration work, not provided capabilities.

## Audio architecture and limits

Each voice has two engine instances, velocity and its own amplitude envelope. Six voices are summed into Engine 1 and Engine 2 buses. One shared Warps processor cross-modulates those buses, then one shared OB-Xd filter processes the chord. Beads and three serial stereo FX slots follow, then master limiting. Do not move to per-voice Warps or filter without explicitly intending to change sound and CPU use.

DSP runs internally at 48 kHz in 12-frame blocks. The worklet adapts to context sample rate using linear interpolation; 44.1/48 kHz are checked. The WASM module requires SIMD, uses roughly 32 MiB linear memory per instance and has no filesystem imports. It is source-based DSP, with several original components compiled unchanged and some host ports; detailed fidelity limits are in the manifest. External live audio input, sample-accurate automation, native plugin hosting and server-side rendering are not implemented.

## Building and tests

Running the included dist build needs Node to serve local files, or the studio's existing static server. No npm install is needed. For native DSP edits install/activate Emscripten separately; this transfer was verified with Emscripten 7.0.1 and its Python. The portable build uses EMSDK or em++ on PATH and all vendored DSP sources:

```sh
python scripts/build-portable.py
npm test
npm run test:browser
npm run test:integration
```

Use python3 where that is the Python command. Browser tests default to the usual Windows Chrome path; set CHROME to your Chromium executable on another system. Run the browser suites sequentially because they share a local test port. They use isolated temporary profiles; they do not use the user's normal Chrome profile. The original build.ps1 remains for historical compatibility, but the portable Python script is the transfer build entry point.

When making UI-only changes, copy the corresponding src assets to dist or use the build script. Do not rebuild WASM for CSS changes alone. The runtime must serve .js as JavaScript and preferably .wasm as application/wasm; the adapter itself uses arrayBuffer compilation and can tolerate generic WASM MIME. If the host uses CSP, allow same-origin modules/worklets and its required WebAssembly compilation policy. Diagnose actual browser errors rather than disabling the studio's security globally.

The delivered checks cover the original standalone UI, DSP stability, all effect slots, filter responses, six-voice note release and panic, plus the integration adapter's shared-context routing, two-instance isolation, patch validation and disposal. Actual Jambutek Studio integration, its recording chain, physical MIDI hardware and subjective comparison listening remain to be tested in that project.
