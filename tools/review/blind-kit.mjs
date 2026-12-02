// Blind A/B hand-off (R4-fix, blind-ab critic): the agent that BUILDS the pairs must not be the agent that JUDGES
// them. This wraps tools/blind-ab.mjs so the split is mechanical:
//
//   node tools/review/blind-kit.mjs make --a ours.png --b ref.png [--a .. --b ..] --private out/ab/private --judge out/ab/judge [--scale N] [--seed N]
//       builds the pairs into --private (pairs, files.txt, key.json) and copies ONLY the pair images and files.txt
//       into --judge. Hand a second agent the --judge folder and one question; never the private folder, the key
//       or the source paths (file names in --judge are random ids).
//   node tools/review/blind-kit.mjs score --private out/ab/private --answers answers.json|answers.txt
//       scores the judge's answers against the key (blind-ab.mjs score).
//
// A run where one agent did both is not blind (only its side-order check means anything): say so in the report.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, copyFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), cmd = args[0];
const one = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const AB = join(HERE, '..', 'blind-ab.mjs');
const priv = one('--private');
if (!priv || (cmd !== 'make' && cmd !== 'score')) { console.error('usage: blind-kit.mjs make --a A.png --b B.png ... --private DIR --judge DIR | score --private DIR --answers FILE'); process.exit(2); }
if (cmd === 'make') {
  const judge = one('--judge');
  if (!judge) { console.error('make needs --judge DIR (the only folder the judge may see)'); process.exit(2); }
  if (join(judge) === join(priv) || join(judge).startsWith(join(priv) + '/')) { console.error('--judge must not be the private folder or inside it'); process.exit(2); }
  const pass = [];
  for (let i = 1; i < args.length; i++) { if (args[i] === '--private' || args[i] === '--judge') { i++; continue; } pass.push(args[i]); }
  const r = spawnSync(process.execPath, [AB, 'make', ...pass, '--out', priv], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
  mkdirSync(judge, { recursive: true });
  let n = 0;
  for (const f of readdirSync(priv)) if (f.endsWith('.png') || f === 'files.txt') { copyFileSync(join(priv, f), join(judge, f)); n++; }
  if (existsSync(join(judge, 'key.json'))) { console.error('key.json reached the judge folder'); process.exit(1); }
  console.log(`judge kit: ${judge} (${n} files, no key). Keep ${priv} away from the judge.`);
} else {
  const ans = one('--answers');
  const r = spawnSync(process.execPath, [AB, 'score', join(priv, 'key.json'), ans ?? ''], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
