import {patch,algorithms,effectCatalog} from "./patch.js";
const selection=[1,2,3,4,5,7,9,10,11,12,13,17,18,19,20,21,22,23,24];
const selectedIds=[...selection.map(n=>(n+7)%24),24];
export function validatePatch(q) {
  const base = patch(),
    fail = () => {
      throw Error("Invalid SILT 49 patch");
    };
  const check = (v, ref) => {
    if (Array.isArray(ref)) {
      if (!Array.isArray(v) || v.length !== ref.length) fail();
      ref.forEach((x, i) => check(v[i], x));
    } else if (ref && typeof ref === "object") {
      if (!v || typeof v !== "object") fail();
      Object.keys(ref).forEach((k) => {
        if (k !== "slots") check(v[k], ref[k]);
      });
    } else if (
      typeof v !== typeof ref ||
      (typeof v === "number" && !Number.isFinite(v))
    )
      fail();
  };
  check(q, base);
  const ints = (v, max) =>
    v.every((n) => Number.isInteger(n) && n >= 0 && n <= max);
  if (
    q.version !== 9 ||
    !ints(q.fxSlots,effectCatalog.length-1) || !ints(q.fxOrder,2) || new Set(q.fxOrder).size!==3 ||
    !ints(q.timing, 3) ||
    q.curves.flat().some((x) => Math.abs(x) > 1) ||
    !ints([q.quality], 1) ||
    !ints([q.grainMode], 1) ||
    !ints([q.carrier], 3) ||
    !ints([q.cycleMode], 2) ||
    !ints([q.voiceMode],3) || !ints([q.freakLayout,q.visualMode],4) ||
    q.actions.some(action => !["Freeze", "Burst", "Seed"].includes(action)) ||
    !ints(q.retrig, 2) ||
    q.models.some((n) => !selectedIds.includes(n)) ||
    [...q.xy, ...q.home].some((n) => n < 0 || n > 1) ||
    q.bpm < 40 ||
    q.bpm > 240 ||
    !ints(q.models, 24) ||
    q.fx.some((mode, g) => !ints([mode], algorithms[g].length - 1)) ||
    !ints(q.order, 3) ||
    new Set(q.order).size !== 4 ||
    !ints([q.filterMode], 3) ||
    q.filterSub !== 0 ||
    !ints([q.cascade], 1) ||
    !ints([q.crossMode], 6) ||
    !ints(q.lfoShape, 8) ||
    Object.values(q.v).some((v) => !Number.isFinite(v) || v < 0 || v > 1)
  )
    fail();
  for (const m of q.macros)
    if (
      !Array.isArray(m.slots) ||
      m.slots.length > 128 ||
      m.slots.some(
        ([k, d]) => !Object.hasOwn(base.v, k) || !Number.isFinite(d) || Math.abs(d) > 1,
      )
    )
      fail();
  if (
    q.assign.some((k) => k !== "" && !Object.hasOwn(base.v, k)) ||
    Object.entries(q.routes).some(
      ([k, v]) =>
        !/^([0-7]),([0-9]|1[0-2])$/.test(k) ||
        !Number.isFinite(v) ||
        Math.abs(v) > 1,
    )
  )
    fail();
}
