export const models = [
  "Filtered analog|Resonance|Cutoff|Wave / sub",
  "Phase distortion|Ratio|Distortion|Shape",
  "FM bank A|Program|Brightness|Envelope",
  "FM bank B|Program|Brightness|Envelope",
  "FM bank C|Program|Brightness|Envelope",
  "Wave terrain|Terrain|Radius|Offset",
  "String ensemble|Chord|Color / chorus|Registration",
  "Chiptune|Chord|Arpeggio|Pulse width",
  "Virtual analog|Detune|Pulse width|Shape",
  "Waveshaper|Shape|Fold|Symmetry",
  "Two-operator FM|Ratio|Index|Feedback",
  "Formants|Ratio|Formant|Shape",
  "Harmonic|Bump spacing|Peak|Shape",
  "Wavetable|Bank|Table|Position",
  "Chords|Chord|Inversion|Registration",
  "Speech|Bank|Species|Vowel",
  "Swarm|Spread|Density|Duration",
  "Filtered noise|Filter mode|Clock|Resonance",
  "Particles|Spread|Density|Diffusion / Q",
  "String|Material|Excitation|Decay",
  "Resonator|Material|Brightness|Decay",
  "Kick|Attack|Brightness|Decay",
  "Snare|Noise mix|Modes|Decay",
  "Metal hat|Noise mix|Cutoff|Decay",
  "Lode|Shape|Detune|Sub",
].map((s) => s.split("|"));
export const groups = ["Character", "Movement", "Delay", "Reverb"];
export const algorithms = [
  ["Mouse Drive", "ChowCentaur", "Daisy Bitcrusher"],
  ["AutoPan", "Frequency Shifter"],
  ["Analog Delay", "Tape Echo", "Filtered Delay", "Ping Pong Delay", "Dub Echo"],
  ["Plate", "Hall", "Room"],
];
export const effectKeys=[0,2,3];
export const effectCatalog=algorithms.flatMap((names,group)=>group===1?[]:names.map((name,mode)=>({name,group,mode})));
effectCatalog.push(...["Juno Chorus","BYOD Flanger","BYOD Spring","Daisy Pitch Shift","Solina Ensemble","Stone Phaser"].map((name,mode)=>({name,group:4,mode})));
export const effectAt=(p,slot)=>effectCatalog[p.fxSlots[slot]];
export const sources = [
  "Cycle",
  "Envelope",
  "LFO 1",
  "LFO 2",
  "Velocity",
  "Wheel",
  "Keyboard",
];
export const fixed = ["pitch", "aH", "aT", "cutoff"];
export function patch() {
  let v = {
    pitch: 0.5,
    cutoff: 1,
    res: 0.18,
    drive: 0.1,
    fm: 0.5,
    envAmt: 0.58,
    velAmt: 0.5,
    cross: 0,
    color: 0.5,
    pos: 0.3,
    size: 0.5,
    density: 0.72,
    grain: 0,
    grainPitch: 0.5,
    shape: 0.5,
    feedback: 0,
    reverb: 0,
    attack: 0.05,
    decay: 0.28,
    sustain: 0.72,
    release: 0.26,
    rise: 0.24,
    hold: 0.08,
    fall: 0.32,
    rCurve: 0.5,
    fCurve: 0.5,
    cycleAmt: 1,
    lfo1: 0.3,
    lfo2: 0.18,
    random: 0.4,
    smooth: 0.35,
    master: 0.68,

  };
  for (let s of ["a", "b"])
    Object.assign(v, {
      [s + "H"]: 0.4,
      [s + "T"]: 0.45,
      [s + "M"]: 0.48,
      [s + "Tune"]: 0.5,
      [s + "Level"]: s === "a" ? 0.78 : 0,
    });
  for (let n = 0; n < 4; n++)
    for (let [k, x] of Object.entries({
      rate: 0.34,
      amount: 0.3,
      drift: 0.14,
      level: 0,
    }))
      v[n + k] = x;
  return {
    version: 9,
    fxSlots:[0,3,8],
    fxOrder:[0,1,2],
    fxSlotSync:[false,false,false],
    name: "Init",
    v,
    models: [8, 12],
    timing: [0, 0],
    curves: [
      [0, 0.5, 1, 0.5, 0, -0.5, -1, -0.5],
      [0, 0.5, 1, 0.5, 0, -0.5, -1, -0.5],
    ],
    fxSync: [false, false],
    mute: [false, false],
    carrier: 0,
    quality: 0,
    grainMode: 0,
    crossMode: 2,
    crossOff: false,
    filterSub: 0,
    filterMode: 0,
    cascade: 0,
    filterOff: false,
    grainOff: false,
    freeze: false,
    fxOff: false,
    order: [0, 1, 2, 3],
    fx: [0, 0, 0, 0],
    assign: Array(9).fill(""),
    routes: {},
    xy: [0, 0],
    home: [0, 0],
    latch: false,
    macros: [
      { name: "Macro 1", slots: [] },
      { name: "Macro 2", slots: [] },
    ],
    bpm: 110,
    lfoShape: [0, 1],
    sync: [false, false],
    retrig: [0, 0],
    cycleMode: 0,
    voiceMode: 1,
    freakLayout: 0,
    visualMode: 0,
    actions: ["Freeze", "Burst"],
  };
}

export const waves = [
  "Sine",
  "Triangle",
  "Saw",
  "Square",
  "Sample & hold",
  "Slewed sample & hold",
  "Exponential saw",
  "Exponential ramp",
  "Shaper",
];
const divisions = [
  ["1/1", 4],
  ["1/2", 2],
  ["1/4", 1],
  ["1/8", 0.5],
  ["1/8T", 1 / 3],
  ["1/16", 0.25],
  ["1/16T", 1 / 6],
  ["1/32", 0.125],
];
// MiniFreak manual time-division choices, from longest to shortest.
export const delayDivisions = [
  ["1/2D", 3], ["1/2", 2], ["1/4D", 1.5], ["1/4", 1],
  ["1/8D", .75], ["1/4T", 2/3], ["1/8", .5],
  ["1/16D", .375], ["1/8T", 1/3], ["1/16", .25],
  ["1/32D", .1875], ["1/16T", 1/6], ["1/32", .125],
];
export function division(v, delay = false) {
  const choices = delay ? delayDivisions : divisions;
  return choices[Math.round(v * (choices.length - 1))];
}
export function wave(ph, shape, curve, previous = 0, next = 1) {
  switch (shape) {
    case 0:
      return Math.sin(ph * 2 * Math.PI);
    case 1:
      return 1 - 4 * Math.abs(ph - 0.5);
    case 2:
      return 1 - 2 * ph;
    case 3:
      return ph < 0.5 ? 1 : -1;
    case 4:
      return next;
    case 5:
      return previous + (next - previous) * ph;
    case 6:
      return (Math.exp(-5 * ph) - Math.exp(-5)) / (1 - Math.exp(-5));
    case 7:
      return (Math.exp(5 * ph) - 1) / (Math.exp(5) - 1);
    default: {
      let x = ph * curve.length,
        i = Math.floor(x) % curve.length;
      return (
        curve[i] +
        (curve[(i + 1) % curve.length] - curve[i]) * (x - Math.floor(x))
      );
    }
  }
}

