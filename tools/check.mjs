// Runs every tools/checks/*.mjs as its own child process (one crash never hides the rest) and
// exits non-zero if any fails. Builders add checks by dropping a file in tools/checks/; never
// edit this runner for that.
//   node tools/check.mjs                 all checks
//   node tools/check.mjs core render     only checks whose file name starts with these words
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'checks');
const only = process.argv.slice(2);
const files = readdirSync(DIR).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).sort()
  .filter((f) => !only.length || only.some((o) => f.startsWith(o)));
if (!files.length) { console.error('no checks found'); process.exit(1); }

const results = [];
for (const f of files) {
  const t0 = Date.now();
  console.log(`\n== ${f}`);
  const r = spawnSync(process.execPath, [join(DIR, f)], { stdio: 'inherit', timeout: 10 * 60 * 1000 });
  const ok = r.status === 0;
  results.push({ f, ok, ms: Date.now() - t0, why: r.error ? String(r.error.message) : r.signal ? `killed by ${r.signal}` : `exit ${r.status}` });
}
console.log('\n== summary');
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.f} (${(r.ms / 1000).toFixed(1)} s)${r.ok ? '' : ` — ${r.why}`}`);
const bad = results.filter((r) => !r.ok).length;
console.log(bad ? `${bad} of ${results.length} check files failed` : `all ${results.length} check files passed`);
process.exit(bad ? 1 : 0);
