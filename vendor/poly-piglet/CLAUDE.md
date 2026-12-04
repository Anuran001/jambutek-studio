# Poly Piglet integration handoff

This directory is a completed standalone synth being integrated into Jambutek Studio, not a brief to generate a new synth. Read START_HERE.md, docs/STUDIO_INTEGRATION.md and docs/manifest.md. Inspect the studio codebase before choosing its integration point. Do not assume React, Electron, a particular router or an existing audio engine.

The preferred integration shares the studio's AudioContext, routes one stereo AudioWorkletNode to the selected instrument track bus, and lets the studio own audio activation, transport, MIDI and project persistence. dist/studio-adapter.js is a tested framework-independent adapter. It never creates or closes the host context and never connects itself to speakers. dist/studio-example.html demonstrates the routing. An iframe is a useful preview, but the unchanged standalone UI has its own AudioContext and direct speaker output; it is not already connected to the studio mixer.

Preserve the existing low-resolution hardware look, same-size knobs, both visible engines, central parameter display, dedicated mixer and filter FM, three identical effect slots, matrix/Freak layouts and popup-free macro assignment. There is no arp or sequencer. Do not reintroduce the removed top toolbar. Keep the Jambutek / Poly Piglet nameplate and artwork. Keep Init as the only factory patch. Maintain double-click reset, vertical knob drag, octave buttons and the panic/note-release behaviour.

Preserve original DSP and source-based ports. Do not replace Plaits, Warps, Beads, Lode, OB-Xd or the effects with generic oscillators, filters or placeholder effects. Original compiled sources and adaptations are distinguished in docs/manifest.md. Do not claim all adaptations are bit-identical hardware clones. Keep all license and attribution files.

Patch schema version is 9. Preserve legacy internal keys, processor name silt49 and exported .silt49.json compatibility. Both UI and headless host need to use one authoritative patch state when joined. The adapter validates version 9 only; older patch migrations currently live in src/app.js apply/migrateEffects and must be retained if patch importing is moved into the studio.

The transfer adds src/studio-adapter.js, src/studio-validation.js, a studio-example page, portable build script and integration tests. The only audio-worklet change specific to this transfer is the dispose message and process return-false lifecycle hook. The native sound engine is the same as the completed standalone synth.

After integration, verify actual audio through the studio mixer, track mute/solo/gain and recording if the studio supports it. Verify six-note polyphony, overlapping note IDs, note release on pointer cancel/focus loss, panic, track deletion without closing the shared context, tempo divisions, patch and macro round trips, and more than one instance. Preserve the existing checks and add studio-specific coverage. npm test verifies audio logic; npm run test:browser verifies the original UI; npm run test:integration verifies the adapter in a real browser.

Native note/control events currently use MessagePort delivery, not timestamped sample-accurate scheduling. If the studio needs sample-accurate sequencer playback or offline bounce, implement and test that scheduling at the worklet boundary explicitly. resetTransport resets phase; it does not stop notes or follow host song position. No untested transport behaviour should be presented as finished.

The current standalone uses approximately 32 MiB WASM memory per instance, six oscillator pairs, one shared Warps and one shared filter. Effects are independent per slot. Multi-instance cost must be measured in the actual studio. Do not expose raw internal ABI details in the musician-facing UI.
