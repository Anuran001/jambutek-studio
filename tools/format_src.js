#!/usr/bin/env node
/* Format the src/p*.js parts with Prettier, keeping the part files and their order.

     node tools/format_src.js            format in place, then prove the program is unchanged
     node tools/format_src.js --check    only report whether the parts are already formatted

   The parts are fragments of ONE wrapping function (the first opens it, the last closes it), so Prettier cannot take them one
   at a time. This joins them in build order with a marker comment at each seam, formats the whole, and cuts it back at the markers.
   Safety: before writing anything it compares the syntax tree of the old and new text (positions, quote style and comments ignored).
   If the two differ in any way that could change behaviour, nothing is written.
   Needs Prettier on the path (npm i -g prettier, or npx prettier). */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.resolve(__dirname, '..');
function prettierDir() {
  try { return path.dirname(require.resolve('prettier/package.json')); } catch (e) {}
  const bin = fs.realpathSync(cp.execSync('command -v prettier', { shell: '/bin/sh' }).toString().trim());      // .../prettier/bin/prettier.cjs
  return path.resolve(path.dirname(bin), '..');
}
const PD = prettierDir();
const prettier = require(PD);
const acorn = require(path.join(PD, 'plugins', 'acorn.js'));
const OPTS = { parser: 'acorn', singleQuote: true, printWidth: 140, trailingComma: 'none', arrowParens: 'always', quoteProps: 'preserve', endOfLine: 'lf' };
const MARK = (f) => '/*@@PART ' + f + '@@*/';

const build = fs.readFileSync(path.join(root, 'build.py'), 'utf8');
const parts = [...build.match(/PARTS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const joined = parts.map((f) => MARK(f) + '\n' + fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('');

function strip(n) {                       // the shape of the program, without positions, quote style or comments
  if (Array.isArray(n)) return n.map(strip);
  if (n && typeof n === 'object') {
    const o = {};
    for (const k of Object.keys(n)) {
      if (['start', 'end', 'loc', 'range', 'raw', 'extra', 'comments', 'leadingComments', 'trailingComments', 'tokens'].includes(k)) continue;
      o[k] = strip(n[k]);
    }
    return o;
  }
  return n;
}
const tree = (text) => JSON.stringify(strip(acorn.parsers.acorn.parse(text, {})));

(async () => {
  const out = await prettier.format(joined, OPTS);
  const re = /^[ \t]*\/\*@@PART ([^@]+)@@\*\/[ \t]*\n/gm, cuts = [];
  let m; while ((m = re.exec(out))) cuts.push({ f: m[1], at: m.index, end: re.lastIndex });
  if (cuts.map((c) => c.f).join() !== parts.join()) { console.error('STOP: seams not found in order; nothing written.'); process.exit(3); }
  const pieces = cuts.map((c, i) => ({ f: c.f, text: out.slice(c.end, i + 1 < cuts.length ? cuts[i + 1].at : out.length) }));
  const stale = pieces.filter((x) => fs.readFileSync(path.join(root, 'src', x.f), 'utf8') !== x.text).map((x) => x.f);
  if (process.argv.includes('--check')) {
    if (stale.length) { console.log('needs formatting:', stale.join(', ')); process.exit(1); }
    console.log('already formatted'); process.exit(0);
  }
  if (tree(joined) !== tree(out)) { console.error('STOP: formatting would change the program tree; nothing written.'); process.exit(2); }
  pieces.forEach((x) => fs.writeFileSync(path.join(root, 'src', x.f), x.text));
  console.log('formatted', parts.length, 'parts (' + stale.length + ' changed); syntax tree identical');
})();
