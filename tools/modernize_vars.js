#!/usr/bin/env node
/* Turn `var` into `const` / `let` in src/p*.js, but ONLY where it provably cannot change what the program does.

     node tools/modernize_vars.js --dry      count what would change, change nothing
     node tools/modernize_vars.js            change it, then prove the program differs only in those keywords

   `var` is visible in the whole function and starts out as `undefined`; `let`/`const` are visible only in their block and throw if read
   before they are set. So a declaration is changed only when ALL of these hold (anything else is left exactly as it is):
     - it is inside a function that is not the big wrapping function (the wrapping function's variables are shared by all the parts,
       and a function called early can read one before its line runs; that cannot be checked by looking at the text),
     - it sits directly in a block or in a for-loop head, with plain names (no destructuring),
     - every use of the name is inside that same block, after the declaration, and in the same function (not inside a nested function),
     - the name is declared only once in the function (not twice, not also a parameter or function),
     - if it is inside a loop and has no starting value, it is left alone (`var x;` keeps its old value on the next pass, `let x;` does not).
   `const` is used when the name is never set again, otherwise `let`.
   Needs the packages eslint ships with (espree, eslint-scope, estraverse); looked up next to eslint. */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.resolve(__dirname, '..');
function lib(name) {
  const tries = [name];
  for (const base of ['/opt/node-tools/node_modules', cp.execSync('npm root -g').toString().trim()]) tries.push(path.join(base, name));
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('cannot find ' + name + ' (npm i -g eslint, or run where eslint is installed)');
}
const espree = lib('espree'), escope = lib('eslint-scope'), estraverse = lib('estraverse');

const build = fs.readFileSync(path.join(root, 'build.py'), 'utf8');
const parts = [...build.match(/PARTS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const MARK = (f) => '/*@@PART ' + f + '@@*/';
const joined = parts.map((f) => MARK(f) + '\n' + fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('');

function analyse(text) {
  const ast = espree.parse(text, { ecmaVersion: 2022, range: true, sourceType: 'script' });
  estraverse.traverse(ast, { enter(n, parent) { n.parent = parent; }, fallback: 'iteration' });
  return { ast, scopes: escope.analyze(ast, { ecmaVersion: 2022, sourceType: 'script' }) };
}
const isFn = (n) => n && /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n.type);
const isLoop = (n) => n && /^(ForStatement|ForInStatement|ForOfStatement|WhileStatement|DoWhileStatement)$/.test(n.type);
const within = (n, outer) => n.range[0] >= outer.range[0] && n.range[1] <= outer.range[1];

function plan(text) {
  const { ast, scopes } = analyse(text);
  const byDecl = new Map(), why = {};
  const skip = (d, r) => { byDecl.set(d, null); why[r] = (why[r] || 0) + 1; };
  for (const scope of scopes.scopes) for (const v of scope.variables) for (const def of v.defs) {
    if (def.type !== 'Variable' || def.parent.kind !== 'var') continue;
    const d = def.parent; if (!byDecl.has(d)) byDecl.set(d, []);
    if (byDecl.get(d)) byDecl.get(d).push({ v, def });
  }
  const edits = [], counts = { const: 0, let: 0 };
  for (const [d, list] of [...byDecl]) {
    if (!list) continue;
    let fn = d.parent, depth = 0, outerFn = null;
    for (let n = d.parent; n; n = n.parent) if (isFn(n)) { depth++; if (!outerFn) outerFn = n; }
    if (!outerFn || depth < 2) { skip(d, 'in the wrapping function or top level'); continue; }
    if (!d.declarations.every((x) => x.id.type === 'Identifier')) { skip(d, 'destructuring'); continue; }
    const p = d.parent, head = (p.type === 'ForStatement' && p.init === d) || ((p.type === 'ForInStatement' || p.type === 'ForOfStatement') && p.left === d);
    if (!(p.type === 'BlockStatement' || head)) { skip(d, 'not directly in a block or loop head'); continue; }
    const letScope = p, forInOf = head && p.type !== 'ForStatement';
    let inLoop = false; for (let n = d.parent; n && n !== outerFn; n = n.parent) if (isLoop(n)) { inLoop = true; break; }
    let ok = true, allConst = true, reason = '';
    for (const decl of d.declarations) {
      const hasInit = !!decl.init || forInOf;
      if (!hasInit && inLoop) { ok = false; reason = 'no starting value inside a loop'; break; }
      const entry = list.find((e) => e.def.node === decl); if (!entry) { ok = false; reason = 'unresolved'; break; }
      const v = entry.v;
      if (v.defs.length !== 1) { ok = false; reason = 'declared more than once'; break; }
      let writes = 0;
      for (const r of v.references) {
        if (r.isWrite()) writes++;
        if (r.identifier === decl.id) continue;
        if (!within(r.identifier, letScope)) { ok = false; reason = 'used outside its block'; break; }
        if (r.identifier.range[0] < decl.range[1]) { ok = false; reason = 'used before its line'; break; }
        if (r.from.variableScope.block !== outerFn) { ok = false; reason = 'used inside a nested function'; break; }
      }
      if (!ok) break;
      if (!(hasInit && writes <= 1)) allConst = false;
      if (writes === 0 && !hasInit) allConst = false;
    }
    if (!ok) { skip(d, reason); continue; }
    const kind = allConst ? 'const' : 'let'; counts[kind]++;
    edits.push({ at: d.range[0], kind });
  }
  return { edits, counts, why };
}

const { edits, counts, why } = plan(joined);
console.log('would change', edits.length, 'declarations:', counts.const, 'to const,', counts.let, 'to let');
console.log('left as var:', Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, n]) => n + ' ' + k).join('; '));
if (process.argv.includes('--dry')) process.exit(0);

let out = joined;
for (const e of edits.sort((a, b) => b.at - a.at)) { if (out.slice(e.at, e.at + 3) !== 'var') throw new Error('offset drift'); out = out.slice(0, e.at) + e.kind + out.slice(e.at + 3); }

// proof: the two programs are the same tree except for the declaration keyword on the declarations we chose
const strip = (n) => { if (Array.isArray(n)) return n.map(strip); if (n && typeof n === 'object') { const o = {}; for (const k of Object.keys(n)) { if (['range', 'parent', 'start', 'end', 'loc'].includes(k)) continue; o[k] = (k === 'kind' && /^(var|let|const)$/.test(n[k])) ? 'x' : strip(n[k]); } return o; } return n; };
const t = (s) => JSON.stringify(strip(espree.parse(s, { ecmaVersion: 2022, range: true, sourceType: 'script' })));
if (t(joined) !== t(out)) { console.error('STOP: the programs differ in more than declaration keywords; nothing written.'); process.exit(2); }

const re = /^[ \t]*\/\*@@PART ([^@]+)@@\*\/[ \t]*\n/gm, cuts = []; let m;
while ((m = re.exec(out))) cuts.push({ f: m[1], at: m.index, end: re.lastIndex });
if (cuts.map((c) => c.f).join() !== parts.join()) { console.error('STOP: seams lost; nothing written.'); process.exit(3); }
cuts.forEach((c, i) => fs.writeFileSync(path.join(root, 'src', c.f), out.slice(c.end, i + 1 < cuts.length ? cuts[i + 1].at : out.length)));
console.log('written; only declaration keywords changed');
