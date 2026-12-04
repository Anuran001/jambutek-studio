# Source and implementation manifest

| Section | Status | Implementation |
|---|---|---|
| Both oscillator slots | Implemented | Original Mutable Plaits, including the three six-operator banks. Twelve independent engine instances, six voices, two slots per voice. |
| Cross modulation | Implemented | One original Warps modulator, fed by two polyphonic engine buses after per-note velocity and amp envelopes. The selector exposes five cross-modulation modes and one vocoder. |
| Filter | Implemented | One shared OB-Xd filter after cross mix, using SST's unchanged OBXDFilter DSP. LP/HP/BP/Notch at 12 dB; LP also offers 24 dB. Env follows the strongest amp envelope; FM uses the selected engine bus. Drive is host input gain with partial output compensation. |
| Granular | Implemented subset | Original Beads stereo processor, position, size, density, mix, pitch, freeze and continuous or clocked generation on digital media. |
| Articulation / modulation | Implemented | Original SILT ADSR, rise/hold/fall modulation, two nine-wave LFOs with editable Shaper and random waveforms, three assign pages, two editable macros and XY Hold/Return. |
| Effects | Implemented | Three reorderable stereo slots, each offering the same 17 types with independent state. See the DSP sources below. |
| Unavailable / verification limits | Partial | Other hardware media rates, custom Plaits user data and the full Surge catalog are outside this build. Physical MIDI hardware, subjective listening and comparison to the reference video remain unverified. |

The original selection board lists the original sixteen voices followed by the eight firmware additions. Local plaits/dsp/voice.cc registers the eight additions first. The displayed selection numbers below follow the board.

| Display number | Name | Source index |
|---|---|---|
| 1 | Virtual analog | 8 |
| 2 | Waveshaper | 9 |
| 3 | Two-operator FM | 10 |
| 4 | Formants | 11 |
| 5 | Harmonic | 12 |
| 7 | Chords | 14 |
| 9 | Swarm | 16 |
| 10 | Filtered noise | 17 |
| 11 | Particles | 18 |
| 12 | String | 19 |
| 13 | Resonator | 20 |
| 17 | Filtered analog | 0 |
| 18 | Phase distortion | 1 |
| 19 | FM bank A | 2 |
| 20 | FM bank B | 3 |
| 21 | FM bank C | 4 |
| 22 | Wave terrain | 5 |
| 23 | String ensemble | 6 |
| 24 | Chiptune | 7 |

Mutable eurorack snapshot f4cfa7697095a28d292bff758beb51deb49b5a86 supplies Plaits, Warps, Beads, lookup tables and the associated stmlib dependency. Source headers carry their own notices. The selected DSP files generally use MIT. The combined distribution uses GPL-3.0-or-later. Source URLs are https://github.com/pichenettes/eurorack and https://github.com/pichenettes/stmlib.

Odin 2 source revision 265e9e227581357efb87ed7217381f8a40c5e2bf supplies LadderFilter, VAOnePoleFilter and OdinFilterBase verbatim. The build uses Odin’s pinned JUCE FastMathApproximations header (2f980209cc4091a4490bb1bafc5d530f16834e58). Browser-only include shims replace the plugin framework and release assertion. See https://github.com/TheWaveWarden/odin2/tree/265e9e227581357efb87ed7217381f8a40c5e2bf/Source/audio/Filters. Upstream licensing notices are preserved.

Audible Instruments 2.0.0, Valley Rack Free 2.4.5 and DuskPlugins 1.0.0 were inspected as alternative sources. Their wrappers, graphics and effects are excluded. The MiniFreak and CC manuals informed control behavior. The user-supplied screenshots established the section order and model numbering after Figma rate-limited direct access.

The worklet renders at 48 kHz in 12-frame native blocks and adapts to the device clock using linear interpolation. The native module allocates 32 MiB of linear memory. The six-note, six-second offline regression rendered in under two seconds at each tested device rate with a fixed patch. That measures offline throughput, not real-time dropouts or speaker output. The post-output soft limiter bounds sample peaks.

The tests cover nonzero output from every native model in both slots, all effects choices, voice stealing, signed routing, non-accumulating macros, both audio-rate FM sides, audible-order differences, retained frozen audio, panic and finite stereo output. Browser checks cover local module loading, keyboard audio, simulated MIDI, press-then-turn assignment, signed depth, hold state, effect-drop order, local save/load and narrow-screen overflow.
Lode (native model ID 24) ports the oscillator section of Fors poly.monobass.maxpat, MIT, revision 94b55ef18b1bcc5f02bfed96e8d9b9bde3396482. Shape, Detune and Sub retain the source mappings. SILT supplies polyphony, ADSR, pitch handling and the shared filter. The standalone Max device also has its own legato, envelopes and oversampled Sallen-Key filter. This engine adapts the oscillator gain to the SILT bus and uses an interpolated sine table. Source: https://github.com/fors-fm/lode/blob/94b55ef18b1bcc5f02bfed96e8d9b9bde3396482/poly.monobass.maxpat

Effects DSP sources

Airwindows AutoPan uses its original single-precision processing function with the VST host layer removed and the SILT clock. https://github.com/airwindows/airwindows/tree/9ee15bc3f2d6461bdf2d7830c4544c71f300c341

Plate, Hall and Room use the Munt BReverbModel in MT-32 compatibility mode at 32 kHz. SILT supplies sample-rate conversion and adapts its two controls. https://github.com/munt/munt/tree/f5b968c4faf180c7e687346a4e0ad426eee5f2af

Analog Delay uses the ChowMatrix 4096-stage chowdsp_utils BBD delay and filter-bank code, with a four-lane arithmetic adapter, feedback and saturation. https://github.com/Chowdhury-DSP/ChowMatrix

Tape Echo uses a fixed first playback head and tape speed modulation adapted from ziviSpaceEcho. SILT supplies its feedback loop. Both delays expose Type, Time, Tone and Amount; Tone maps to feedback. Amount sets the delay return level. The effect chain feeds the master output directly. https://github.com/vicvalentim/ziviSpaceEchoJS

Frequency Shifter uses the Warps quadrature transform with a stereo oscillator and feedback.

Delay Sync uses the MiniFreak manual time-division list from 1/2D through 1/32, including straight, dotted and triplet values. D multiplies a straight duration by 1.5 and T by 2/3. Values follow the SILT BPM. Tape storage supports 4.5 seconds at 40 BPM.


Effect controls
Every slot has Type, Time, Tone and Amount. Effect 1, Effect 2 and Effect 3 each offer all seventeen active types. Amount is a dry/processed blend for distortion/bitcrushing, and an additive return level for delay/reverb. Zero preserves dry audio. The effect name appears in the central display when selecting or hovering Type. Slot headings support drag reorder and keyboard Left/Right. AutoPan and Frequency Shifter remain only in the legacy native API and are absent from playback and the selector.

| Effect | Time | Tone |
|---|---|---|
| Mouse Drive | Distortion, original fifth-power resistance mapping | Original volume mapping, mute at zero |
| ChowCentaur | Gain | Treble |
| Daisy Bitcrusher | Downsample factor | Bitcrush factor |
| AutoPan | Movement period | Stereo width |
| Frequency Shifter | Signed frequency shift | Feedback |
| Analog Delay / Tape Echo | Repeat interval, ms or synced divisions | Feedback |
| Filtered Delay / Dub Echo | Repeat interval, ms or synced divisions | Repeat filter / tape tone |
| Ping Pong Delay | Repeat interval, ms or synced divisions | Feedback |
| Plate / Hall / Room | Eight native MT-32 decay settings | Return brightness |

Version 7 migrates earlier effects. An enabled Character takes priority when both Character and Texture were enabled. A lone active Texture moves into Character. Earlier Room and Hall move into Reverb; StarChild and Modal Resonator map to Plate. The source patch file is preserved. Effect amounts may require adjustment because the former output-gain controls now set the processed blend.



Character replacement, patch version 8

Mouse Drive compiles BYOD's original MouseDriveWDF.h and OmegaProvider.h with their pinned chowdsp_wdf and math_approx dependencies. The circuit includes its 4.5 V bias, op-amp R-type adaptor and diode pair. The host adapter retains the 25 ms multiplicative resistance ramp, 50 ms volume ramp, 40,000-sample warm-up and 15 Hz first-order DC blocker. Mouse Drive is the BYOD RAT clipping-stage model, not a complete RAT pedal plugin. Its source has Distortion and Volume, not a tone filter. SILT's fixed Tone label therefore controls original Volume, explained on hover. No extra saturation or automatic gain compensation is added.

ChowCentaur uses the Traditional circuit model. The original input, preamp, amplifier, clipping, feed-forward, summing, tone and output source files are compiled unchanged. Original gain-stage wiring, rails, input scaling, Wright Omega low-signal lookup and 2x maximum-quality JUCE polyphase IIR oversampling are retained. Its output Level stays at the upstream plugin's default 0.5; Amount is SILT's dry/wet blend. The neural alternative and plugin UI are not included.

Daisy Bitcrusher compiles DaisySP Decimator.cpp and .h unchanged. Time directly controls SetDownsampleFactor, including its squared mapping to sample-hold intervals. Tone directly controls SetBitcrushFactor across 0 to 16 removed bits. Smooth crushing remains off, as in Init. The bit count is explicitly initialized after Init before processing.

The minimal JUCE host adapter replaces buffers, parameter access and the lookup-table container. The smoother header is original JUCE; the 2x oversampling runtime is adapted from the pinned JUCE implementation with its original design equations and quality settings. DC blocker formulas run in SILT at 48 kHz. These are source-based DSP ports, not verified bit-identical copies of the full desktop plugins or measurements against physical pedals. Bus levels, host processing, dry/wet blend and downstream master limiting affect the result.

Pinned revisions and source URLs are in vendor/character/SOURCES.txt. Copied circuit sources are protected by vendor/character/upstream-sha256.json. License texts are included in licenses/ and vendor/character/. The full source is included in the standalone archive.

Version 7 Character choices map Power Sag to Mouse Drive, Edge to ChowCentaur, DeRez to Daisy Bitcrusher, Circuit Residue to Mouse Drive and Cassette to ChowCentaur. Knob values and routing are retained. The retired sounds are not preserved; the original imported JSON file remains unchanged.

Verification: the scalar Daisy reference matches every WASM sample at endpoints, fractional settings and live parameter changes. Circuit tests cover endpoints, both controls, deterministic reset, and exact stereo isolation against a zero-input baseline. Mouse Drive retains the upstream biased float circuit's small numerical floor; its tested native tail peak settles below 0.0001. Full worklet note-off tests for all three Character models settle below 0.00001; Panic is exact zero. Native tests also cover all engines, all thirteen effects, six voices, delay/reverb tails and reordered effects. Browser tests cover all effect names and four fixed labels, patch migration and round-trip save/load. Physical MIDI and comparison listening against the original plugins remain unverified.


Filtered Delay and Ping Pong Delay use SILT's stereo delay buffer, with a low-pass and high-pass filter in the repeat path. Filtered Delay Tone sweeps both filter edges, with feedback fixed at 0.78. Ping Pong crosses the filtered repeat into the opposite channel's feedback input, and Tone sets feedback from 0.12 to 0.94. Time shares the existing ms and thirteen MiniFreak-style sync divisions. These two modes are original SILT implementations informed by Ableton Filter Delay's filtered repeats, not ports of Ableton or Surge XT code. The first repeat is filtered, and Amount controls the additive delay return.


Dub Echo adapts the tap, filtered medium and feedback topology of Calf Vintage Delay (https://github.com/calf-studio-gear/calf/blob/master/src/modules_delay.cpp). It uses SILT's delay storage and interpolation, fixed 0.80 feedback, an adjustable old-tape-style band filter and soft saturation in the loop. Tone sweeps the low-pass from 600 to 6000 Hz and high-pass from 40 to 320 Hz. It is a source-informed adaptation, not a bit-identical Calf port.

Hardware interface, November 2026
The center layout separates Filter FM and Mixer, with LFO, Cycling Envelope and Amp Envelope below. Engine tuning has −12/+12 semitone buttons. Both engines remain visible. The OLED-style central readout is the only parameter display. Macro assignment uses latched M1/M2 buttons with no popup, preserving the parameter's base value and allowing up to four new assignments per macro. Existing larger legacy macro arrays are retained when imported.

The interaction reference is Arturia's MiniFreak 49 User Manual, sections 8 (Touch Matrix), 10.4 (Cycling Envelope) and 13 (Macros):
https://files.kraftmusic.com/media/ownersmanual/Arturia_MiniFreak_49_User_Manual.pdf
Arturia's product and documentation entry points:
https://www.arturia.com/products/hardware-synths/minifreak-49/overview
https://www.arturia.com/support/downloads-manuals/product/minifreak-49

Matrix selection illuminates the entire row and column. Nonzero routing intensity reflects signed amount; cyan is positive and green negative. Long-press clears a route. Three Shift-selected pages supply nine assignable columns. M1 X / M2 Y, bipolar and vector performance layouts use the same matrix surface. Matrix preset browsing is omitted; the separate patch encoder selects local patch slots. Gate and Spice are omitted with the arp/sequencer. The mouse workflow uses click-to-arm Assign, latched M1/M2 assignment and explicit Hold/Return buttons; Z uses pen pressure, touch contact size or the mouse wheel. These are mouse adaptations, not a claim to reproduce the hardware's multitouch sensor or firmware.

Freak bindings are SILT-specific adaptations to the parameters in this instrument. Time Stretch maps bipolar X to attack/rise, bipolar Y to release/fall and Z to decay/hold. Filter Freak maps X to cutoff, Y to resonance and Z to Drive. Vector Timbre Shape maps vectors A/B/C/D to Engine 1 Wave/Timbre and Engine 2 Wave/Timbre, with Z controlling both Shapes. Vector FX Mix maps A/B/C to each slot's Time/Tone and D to all three Amounts; Z adds return amount. Each vector is a signed radial distance from its corner, neutral at the centre and opposite in sign at the far corner. With simultaneous contacts, the strongest absolute value wins per vector. The manual describes the roles rather than exact firmware transfer functions; SILT does not claim bit-identical performance layouts. Visuals implement original level/wave/rectangle/spark patterns rather than Arturia's proprietary rendering code.

Cycling Env now implements ADSD: Rise attack, Fall decay/release and Hold as sustain level. Early release starts from the current envelope value. Run shares phase across all notes and Loop starts independently for each note. Both use rise-hold-fall order; advanced stage-order and loop-retrigger-source menus are not reproduced. The old curve fields remain in patch JSON for compatibility but are not used by the new linear cycling envelope.

The amp Mode button selects implemented Mono, Poly, Para and Uni. SILT retains its six existing oscillator-pair slots: Para is six-note paraphony with a shared amp envelope, not the hardware's twelve-note mode. Mono and Uni use last-held-note priority. Uni detunes six copies and attenuates the summed voices. Patch version 8 accepts optional voiceMode, freakLayout and visualMode fields; older files default to Poly, Macros and Vulcano. Original Plaits/Warps/Beads/Odin and effect implementations remain in use.

Patch version 9 replaces grouped slots with Effect 1/2/3. The fxSlots array chooses from the seventeen-type catalog, fxOrder stores slot order and fxSlotSync stores independent timing choices. Legacy parameter prefixes 0/2/3 are retained internally so imported knob values, modulation routes and macro destinations preserve their slot mapping. Version 8 imports Character/Delay/Reverb into the corresponding new slots and translates their order and sync state. Movement is skipped even in imported older patches. Its legacy index remains readable. Any delay type receives the selected ms/sync time in any slot.

Verification: the Chrome suite covers actual mouse drags, octave buttons, row/column selection, long-press removal, page selection, popup-free macro capture with unchanged base values and a four-assignment limit, macro removal, all voice mode selectors, Shaper editing, performance layouts, patch migration/save/load/export/import, keyboard and simulated MIDI release, and panic. Native suites cover Env early release, Run/Loop phase distinctions, all four voice modes, last-note return, silent released notes, Freak modulation, engines, routing and effect tails at 44.1/48 kHz. Physical MIDI hardware remains untested. The panel preserves hardware placement and scrolls horizontally below 1560px.

Earlier November 30 revision (Odin was subsequently replaced below): every dial is 38 by 42 CSS pixels, including Cross Mod, Granular and matrix Amount. Chrome checks all visible dials at 1560 and 1800 pixels for identical size and containment. The shared Odin filter's LP/HP/BP tap order and two/four-pole selector match the upstream source. Drive is restored; the native tests cover cutoff, resonance and Drive extremes, silence and repeatable reset. No upstream Odin filter equations were changed.

Each effect slot now owns separate delay, reverb, BBD, circuit and decimator state. Initial WASM memory is 32 MiB. All seventeen models are tested for sample-exact isolation against individual renders, including unrelated input in another slot, independent tails, model-switch resets, serial reordering and panic. The Analog Delay reset reconstructs its BBD state because the upstream prepare/reset leaves the previous BBD output sample intact. Dub Echo Tone now actually changes its band filter instead of using fixed coefficients. Browser tests also cover delay timing controls in every slot and simultaneous touch points with pressure rising/falling. Hardware sensor calibration and comparison listening remain unverified.


Poly Piglet / OB-Xd and six effects revision, November 30, 2026

The top toolbar is removed. The patch display houses Import, Export, Init, Save, Load and a same-size Preset encoder. Init is the only factory sound; eight local user slots are available. Browser JSON keys and the .silt49.json extension remain compatible. The nameplate uses newly recreated pixel artwork based on the supplied Poly Piglet reference, including a Jambutek-style emblem, not an extracted original logo asset. Matrix page buttons and destination headings have separate vertical space.

Filter: vendor/sst-filters/include/sst/filters/OBXDFilter.h is compiled unchanged. It is SST's open-source adaptation of OB-Xd, not a claim to use Oberheim firmware. https://github.com/surge-synthesizer/sst-filters/blob/main/include/sst/filters/OBXDFilter.h
The host sets coefficients at 48 kHz: two-pole R=1-resonance, multimode 0 LP / 1 HP / .5 notch, with the upstream bandpass flag for BP; four-pole uses upstream LP24 processing and R=3.5*resonance. Drive applies 0–20 dB before the nonlinear filter and divides output by the square root of that gain. Thus Drive is not part of a claimed bit-identical OB-Xd preset. No extra clipping is added inside the filter. The host resets/gates the filter when all voice envelopes reach zero, preventing resonance from sustaining indefinitely; downstream granular and effects tails remain audible. Old patches retain settings, but filter timbre changes. Original Odin sources remain archived for provenance and are no longer the audible filter.

All six added effects are available in every slot, retaining fixed Type / Time / Tone / Amount labels. Amount blends dry/processed for modulation and pitch effects, and adds the Spring return for reverb. Delay ms/Sync controls remain delay-only.

Juno Chorus: https://github.com/peterallwin/junologue-chorus . The main stereo bus is ported from Junologue's MIT source: the two triangle LFO rates, delay ranges, input soft limiter and first-order pre/post low-pass filters are retained. Time selects I, I+II or II; Tone controls brightness separately instead of the original combined mode/brightness control. Amount uses the synth's linear blend. This is a Junologue-derived Juno-style chorus, not original Roland firmware or a measured hardware match.

BYOD Flanger: https://github.com/Chowdhury-DSP/BYOD/tree/main/src/processors/modulation . A scalar host port of Clean mode, retaining negative feedback, tanh input, Lagrange interpolation, stereo phase offset, low-pass and feedback DC filtering. Time controls 0.5–40 Hz rate, Tone feedback, while delay Amount/Offset stay at upstream defaults of 2/1 ms. Lo-Fi, external modulation and the plugin's mixing/smoothing infrastructure are not included unchanged.

BYOD Spring: https://github.com/Chowdhury-DSP/BYOD/tree/main/src/processors/other/spring_reverb . A scalar host port retaining the 16 nested all-pass stages per SIMD lane, four-delay reflection network, feedback/decay equations and 24 kHz processing. Size/Spin stay .5, Reflections 1, Chaos 0, Shake off. Time controls Decay and Tone inverse Damping. The host supplies interpolation/filter implementations and rate conversion; it is not a bit-identical compiled BYOD plugin. The reflection shelf uses chowdsp's coefficient equations. The 2 ms plugin rebuffering latency is omitted.

Daisy Pitch Shift: https://github.com/electro-smith/DaisySP/blob/master/Source/Effects/pitchshifter.h . Original DSP header and Phasor implementation compile unchanged. The host initializes otherwise uninitialized arithmetic state before Init. Time spans integer -24 to +24 semitones; Tone sets the 512–16384-sample window; upstream Fun stays zero. Each channel owns a separate processor.

Solina Ensemble: https://github.com/jpcima/string-machine . Original SolinaChorusStereo, Delay3PhaseStereo, generated dual LFO and BBD line/filter sources compile unchanged in analog mode. Time changes paired slow/fast modulation rates (.3–.9 / 3–9 Hz), Tone controls depth. This is the open-source ensemble model, not firmware extracted from a Solina.

Stone Phaser: https://github.com/jpcima/stone-phaser . Original generated StonePhaserDsp compiles unchanged. Time controls .01–5 Hz LFO, Tone feedback 0–99%, wet processor Mix is 100%, stereo phase 90 degrees, and Colour stays at its default. The synth supplies Amount mixing.

Pinned revisions are in vendor/newfx/REVISIONS.json; copied source hashes are in upstream-sha256.json. Upstream copyrights and license files ship in vendor/newfx and licenses. Host parameter mapping, bus levels, mixing and master limiting affect all models. Automated checks establish stability, slot isolation, control response and note release; hardware comparison listening and physical MIDI remain unverified.
