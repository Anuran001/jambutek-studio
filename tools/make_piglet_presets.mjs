// The Poly Piglet's room presets (slots 1 to 4): written from the synth's own Init patch, changing only what each sound needs.
//   node tools/make_piglet_presets.mjs        writes vendor/piglet-presets.json (the build puts it in the page as window.JB_PPPRESETS)
// Effect types (fxSlots): 0 Mouse Drive (shown as Swinedrive), 1 ChowCentaur, 2 Daisy Bitcrusher, 3 Analog Delay, 4 Tape Echo,
// 5 Filtered Delay, 6 Ping Pong Delay, 7 Dub Echo, 8 Plate, 9 Hall, 10 Room, 11 Juno Chorus, 12 BYOD Flanger, 13 BYOD Spring,
// 14 Daisy Pitch Shift, 15 Solina Ensemble, 16 Stone Phaser. Effect knobs: key 0 is slot 1, key 2 slot 2, key 3 slot 3;
// rate = Time, amount = Tone, level = Amount. Engines (models): 0 Filtered analog, 6 String ensemble, 8 Virtual analog,
// 10 Two-operator FM, 12 Harmonic, 14 Chords, 19 String (resonator). Matrix routes are "row,column": rows 0 CycEnv, 1 Envelope,
// 2 LFO 1, 3 LFO 2, 4 Velocity, 5 Wheel, 6 Keyboard; columns 0 Pitch, 1 Wave 1, 2 Timbre 1, 3 Cutoff.
import fs from "node:fs";
const dir = new URL("../public/instruments/poly-piglet/", import.meta.url);
const { patch, delayDivisions } = await import(new URL("patch.js", dir));
const { validatePatch } = await import(new URL("studio-validation.js", dir));
const sync = (name) => delayDivisions.findIndex((d) => d[0] === name) / (delayDivisions.length - 1);
function make(name, edit) { const p = patch(); p.name = name; edit(p, p.v); validatePatch(p); return p; }
const presets = [
  // A dub techno stab: the chord engine on a minor 9th, a dark 24 dB low-pass opened by the envelope and breathing on a slow LFO,
  // warm saturation, a dotted-eighth dub echo and a dark hall. M1 opens the filter and pushes the echo.
  make("Dub Chord", (p, v) => {
    p.models = [14, 8]; Object.assign(v, { aH: 0.49, aT: 0.35, aM: 0.22, aLevel: 1, bLevel: 0 });
    p.cascade = 1; Object.assign(v, { cutoff: 0.5, res: 0.34, drive: 0.22, envAmt: 0.67, velAmt: 0.62 });
    Object.assign(v, { attack: 0.02, decay: 0.38, sustain: 0.24, release: 0.44 });
    p.lfoShape = [0, 1]; v.lfo1 = 0.12; p.routes = { "2,3": 0.14 };
    p.fxSlots = [1, 7, 9]; p.fxSlotSync = [false, true, false];
    Object.assign(v, { "0rate": 0.3, "0amount": 0.42, "0level": 0.2, "2rate": sync("1/8D"), "2amount": 0.42, "2level": 0.44, "3rate": 0.62, "3amount": 0.34, "3level": 0.3 });
    p.macros[0].slots = [["cutoff", 0.3], ["2level", 0.25]]; v.master = 0.9;
  }),
  // A round mono bass: filtered analog with its sub, a second oscillator a touch detuned against it, a short filter pluck and a little drive.
  make("Deep Sub", (p, v) => {
    p.voiceMode = 0; p.models = [0, 8];
    Object.assign(v, { aH: 0.2, aT: 0.62, aM: 0.5, aLevel: 0.75, bTune: 0.5, bH: 0.06, bT: 0.5, bM: 0.3, bLevel: 0.42 });
    Object.assign(v, { cutoff: 0.4, res: 0.22, drive: 0.34, envAmt: 0.7, velAmt: 0.55 });
    Object.assign(v, { attack: 0.01, decay: 0.24, sustain: 0.48, release: 0.12 });
    p.fxSlots = [0, 3, 8]; Object.assign(v, { "0rate": 0.38, "0amount": 0.5, "0level": 0.22, "2level": 0, "3level": 0 });
    p.macros[0].slots = [["cutoff", 0.3], ["res", 0.2]]; v.master = 0.7;
  }),
  // A slow warm pad: the string ensemble with a harmonic layer an octave up, a gentle swell, slow timbre movement, a little grain
  // shimmer, Juno chorus, a faint delay and a long hall.
  make("Velvet Pad", (p, v) => {
    p.models = [6, 12]; Object.assign(v, { aH: 0.02, aT: 0.7, aM: 0.5, aLevel: 0.72, bTune: 0.75, bH: 0.35, bT: 0.4, bM: 0.5, bLevel: 0.3 });
    Object.assign(v, { cutoff: 0.64, res: 0.14, drive: 0.08, envAmt: 0.52 });
    Object.assign(v, { attack: 0.55, decay: 0.5, sustain: 0.82, release: 0.6 });
    p.lfoShape = [0, 1]; v.lfo2 = 0.1; p.routes = { "3,2": 0.2 };
    Object.assign(v, { grain: 0.16, size: 0.7, density: 0.6, pos: 0.4 });
    p.fxSlots = [11, 3, 9]; Object.assign(v, { "0rate": 0.3, "0amount": 0.5, "0level": 0.6, "2rate": 0.3, "2amount": 0.35, "2level": 0.12, "3rate": 0.82, "3amount": 0.5, "3level": 0.42 });
    p.macros[0].slots = [["cutoff", 0.25], ["grain", 0.3]]; v.master = 0.66;
  }),
  // A bright bell pluck: two-operator FM with a resonating string under it, a quick filter snap, a ping pong eighth and a plate.
  make("Glass Pluck", (p, v) => {
    p.models = [10, 19]; Object.assign(v, { aH: 0.5, aT: 0.42, aM: 0.5, aLevel: 0.72, bH: 0.5, bT: 0.6, bM: 0.4, bLevel: 0.25 });
    Object.assign(v, { cutoff: 0.7, res: 0.2, envAmt: 0.7, velAmt: 0.65 });
    Object.assign(v, { attack: 0.01, decay: 0.3, sustain: 0, release: 0.32 });
    p.fxSlots = [16, 6, 8]; p.fxSlotSync = [false, true, false];
    Object.assign(v, { "0level": 0, "2rate": sync("1/8"), "2amount": 0.5, "2level": 0.34, "3rate": 0.5, "3amount": 0.6, "3level": 0.24 });
    p.macros[0].slots = [["aT", 0.3], ["2level", 0.2]]; v.master = 0.7;
  }),
];
fs.writeFileSync(new URL("../vendor/piglet-presets.json", import.meta.url), JSON.stringify(presets));
console.log("wrote", presets.map((p) => p.name).join(", "));
