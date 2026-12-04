// Jambutek Studio: the parts of Poly Piglet's own panel logic (app.js) that the room's 3D panel needs, without app.js's page,
// audio, MIDI, keyboard or storage. valueText, title and the patch upgrade in migrate() are Nigel Perera's code from app.js,
// taken out unchanged except that they read the patch they are given instead of app.js's global one.
// Poly Piglet is GPL-3.0-or-later (see LICENSE and licenses/ in this folder); so is this file.
import { patch, models, algorithms, sources, fixed, waves, division, delayDivisions, effectCatalog, effectKeys, effectAt, wave } from "./patch.js";
import { validatePatch } from "./studio-validation.js";
export { patch, models, algorithms, sources, fixed, waves, division, delayDivisions, effectCatalog, effectKeys, effectAt, wave, validatePatch };
export { createPolyPiglet } from "./studio-adapter.js";
export const selection = [1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 17, 18, 19, 20, 21, 22, 23, 24];
export const selectedIds = [...selection.map((n) => (n + 7) % 24), 24];
export const modelNames = selectedIds.map((id, i) => id === 24 ? "Lode" : selection[i] + " · " + models[id][0]);
export const crossNames = ["Fold", "Diode ring", "Digital ring", "XOR", "Comparator", "Vocoder"];
export const freakNames = ["M1 X / M2 Y", "Bipolar · Time Stretch", "Bipolar · Filter Freak", "Vector · Timbre Shape", "Vector · FX Mix"];
export const visualNames = ["Vulcano", "Wave", "Velvet", "Volt", "None"];
export const rowNames = ["CycEnv", "Envelope", "LFO 1", "LFO 2", "Velo / AT", "Wheel", "Keyboard"];
export const timingNames = ["Free", "Sync", "Note", "One shot"];
const labels = {
  pitch: "Pitch", aH: "Engine 1 wave", aT: "Engine 1 timbre", cutoff: "Cutoff", res: "Resonance", fm: "Filter FM", envAmt: "Env amount",
  velAmt: "Velocity amount", cross: "Mix", color: "Timbre", pos: "Position", size: "Size", density: "Density", grain: "Grain mix",
  grainPitch: "Pitch", cycleAmt: "Cycle amount", rCurve: "Rise curve", fCurve: "Fall curve",
};
export function title(k) {
  if (labels[k]) return labels[k];
  if (/^[ab](H|T|M|Tune|Level)$/.test(k))
    return "Engine " + (k[0] === "a" ? 1 : 2) + " " + ({ H: "Wave", T: "Timbre", M: "Shape", Tune: "Tune", Level: "Level" }[k.slice(1)]);
  if (/^\d/.test(k)) return "Effect " + (effectKeys.indexOf(+k[0]) + 1) + " " + ({ rate: "Time", amount: "Tone", level: "Amount" }[k.slice(1)] || k.slice(1));
  return k[0].toUpperCase() + k.slice(1);
}
export function valueText(p, k, v) {
  if (["attack", "decay", "release", "rise", "fall"].includes(k) || (k === "hold" && p.cycleMode !== 0)) return Math.round(2 + 3000 * v * v) + " ms";
  if (/^lfo[12]$/.test(k))
    return p.timing[Number(k[3]) - 1] ? division(v)[0] : (0.03 + 18 * v * v).toFixed(2) + " Hz";
  if (/^[023]rate$/.test(k)) {
    const slot = effectKeys.indexOf(+k[0]), def = effectAt(p, slot);
    if (def.group === 2) return p.fxSlotSync[slot] ? division(v, true)[0] : Math.round(25 + 875 * v) + " ms";
    if (def.group === 3) return (1 + Math.round(v * 7)) + " / 8";
    if (def.group === 4) {
      if (def.mode === 0) return ["I", "I + II", "II"][Math.round(v * 2)];
      if (def.mode === 1) return (.5 * 80 ** v).toFixed(2) + " Hz";
      if (def.mode === 2) return (.5 * 9 ** (.95 * v - .525)).toFixed(2) + " s";
      if (def.mode === 3) return (Math.round(v * 48) - 24) + " st";
      if (def.mode === 4) return (3 + 6 * v).toFixed(1) + " / " + (.3 + .6 * v).toFixed(2) + " Hz";
      if (def.mode === 5) return (.01 * 500 ** v).toFixed(2) + " Hz";
    }
  }
  if (/^[023]amount$/.test(k) && effectAt(p, effectKeys.indexOf(+k[0])).name === "Daisy Pitch Shift") return ((512 + Math.floor(v * 15872)) / 48).toFixed(1) + " ms";
  if (k === "cutoff") return Math.round(28 * 2 ** (9 * v)) + " Hz";
  if (k === "fm") return v === 0.5 ? "Off" : (v < 0.5 ? "E1 " : "E2 ") + Math.round(Math.abs(v - 0.5) * 200) + "%";
  if (k.endsWith("Tune")) return Math.round((v - 0.5) * 48) + " st";
  if (k === "grainPitch" || k === "pitch") return ((v - 0.5) * 48).toFixed(1) + " st";
  if (["envAmt", "velAmt", "cycleAmt"].includes(k)) return Math.round((v - 0.5) * 200) + "%";
  return Math.round(v * 100) + "%";
}
// Older patch files (versions 1 to 8, as Export writes them) are upgraded to version 9, as app.js's apply() and migrateEffects() do.
function migrateEffects(q) {
  const old = { ...q.v };
  const texture = q.bypass[0] && !q.bypass[3];
  const characterSource = texture ? 3 : 0;
  const reverbMode = q.fx[2] >= 2;
  const oldDiffusion = q.fx[2];
  q.fx = [texture ? q.fx[3] + 2 : q.fx[0], q.fx[1], reverbMode ? 0 : oldDiffusion, oldDiffusion === 2 ? 2 : oldDiffusion === 3 ? 1 : 0];
  const copy = (from, to) => { for (const field of ["rate", "amount", "level"]) q.v[to + field] = old[from + field]; };
  copy(characterSource, 0);
  q.v["0level"] = q.bypass[characterSource] ? 0 : Math.min(1, 10 ** ((old[characterSource + "level"] * 30 - 24) / 20));
  if (texture && q.fx[0] === 2) q.v["0rate"] = 1 - old["3rate"];
  if (!texture && q.fx[0] === 1) { q.v["0rate"] = .34; q.v["0amount"] = old["0rate"]; }
  q.v["1level"] = q.bypass[1] ? 0 : Math.min(1, 10 ** ((old["1level"] * 30 - 24) / 20));
  q.v["2level"] = reverbMode || q.bypass[2] ? 0 : old["2level"];
  q.v["3rate"] = reverbMode ? old["2rate"] : .34;
  q.v["3amount"] = .6;
  q.v["3level"] = reverbMode && !q.bypass[2] ? oldDiffusion < 4 ? old["2amount"] : old["2level"] : 0;
  const destination = key => {
    if (!/^[0-3]/.test(key)) return key;
    if (key.endsWith("drift")) return "";
    const group = Number(key[0]);
    if (group === characterSource) return "0" + key.slice(1);
    if (group === 0 || group === 3) return "";
    if (group === 2 && reverbMode) { if (key === "2amount") return "3level"; if (key === "2level") return ""; return "3" + key.slice(1); }
    return key;
  };
  q.assign = q.assign.map(destination);
  q.macros.forEach(m => m.slots = m.slots.map(([key, depth]) => [destination(key), depth]).filter(([key]) => key));
  const order = q.order.map(g => g === characterSource ? 0 : g === 1 ? 1 : g === 2 ? (reverbMode ? 3 : 2) : -1).filter(g => g >= 0);
  q.order = [...new Set([...order, 0, 1, 2, 3])];
  delete q.bypass;
  q.version = 7;
}
export function migrate(q) {
  if (q?.version === 1) {
    const fresh = patch();
    Object.assign(q, { version: 2, curves: fresh.curves, fxSync: fresh.fxSync, timing: q.retrig.map((r, j) => (r === 1 ? 2 : q.sync[j] ? 1 : 0)),
      quality: 0, carrier: 0, grainMode: q.grainMode === 1 ? 1 : 0, cycleMode: q.cycleMode === 2 ? 2 : 0 });
    if (![0, 1, 2, 3, 6].includes(q.filterMode)) { q.filterMode = 0; q.filterSub = 0; }
    Object.assign(q.v, { cycleAmt: 1, feedback: 0, reverb: 0, shape: 0.5 });
  }
  if (q?.version === 2) { if (q.filterMode === 6) { q.cascade = q.filterSub >= 2 ? 1 : 0; q.filterMode = 0; } if (q.filterMode === 3) { q.filterMode = 2; q.cascade = 0; } q.filterSub = 0; q.version = 3; }
  if (q?.crossMode === 0) q.crossMode = 1;
  if (q?.crossMode === 7 || q?.crossMode === 8) q.crossMode = 6;
  if (q?.version === 3 && Array.isArray(q.fx)) { const legacy = [[0, 1, 1, 0, 0], [0, 0, 1, 0, 1], [0, 1, 3, 4, 5], [0, 1, 2, 0, 1]]; q.fx = q.fx.map((mode, group) => legacy[group]?.[mode]); q.version = 4; }
  if (q?.version === 4) {
    delete q.v.fxMix; delete q.v.fxLevel;
    const removed = ["fxMix", "fxLevel", "2drift"];
    q.assign = q.assign.map(key => removed.includes(key) ? "" : key);
    q.macros.forEach(m => m.slots = m.slots.filter(([key]) => !removed.includes(key)));
    q.version = 5;
  }
  if (q?.version === 5) {
    if (q.fxSync[1] && q.fx[2] < 2) { const previous = [.5, 1 / 3, .25, 1 / 6, .125]; const beats = previous[Math.round(q.v["2rate"] * 4)]; q.v["2rate"] = delayDivisions.findIndex(([, value]) => value === beats) / (delayDivisions.length - 1); }
    q.version = 6;
  }
  if (q?.version === 6) migrateEffects(q);
  if (q?.version === 7 && Array.isArray(q.fx)) { const replacement = [0, 1, 2, 0, 1]; if (Number.isInteger(q.fx[0]) && q.fx[0] >= 0 && q.fx[0] < replacement.length) { q.fx[0] = replacement[q.fx[0]]; q.version = 8; } }
  if (q?.version === 8) { q.fxSlots = effectKeys.map(g => effectCatalog.findIndex(d => d.group === g && d.mode === q.fx[g])); q.fxOrder = q.order.filter(g => g !== 1).map(g => effectKeys.indexOf(g)); q.fxSlotSync = [false, !!q.fxSync[1], false]; q.version = 9; }
  q.voiceMode ??= 1; q.freakLayout ??= 0; q.visualMode ??= 0;
  validatePatch(q);
  return q;
}
