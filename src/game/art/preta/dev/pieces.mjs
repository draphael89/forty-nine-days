// node src/game/art/preta/dev/pieces.mjs [--only id,id] [--out out/preta/pieces]
// Bakes every registered 'preta.*' piece and writes <id>.albedo.png / <id>.snapped.png, then puts each one
// beside its locked reference crop with tools/side-by-side.mjs --diff (silhouette IoU + colour dE as a trend,
// not a pass mark). Owner: PRETA environment (R4).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { encodePng } from '../../../../../tools/png.mjs';
import { artIds, getArt, bakeArt, refRectFor } from '../../../../engine/art/registry.js';
import { renderPreview } from '../../../../engine/art/preview.js';
import '../pieces.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('--out', join(ROOT, 'out', 'preta', 'pieces')), only = arg('--only')?.split(',');
mkdirSync(out, { recursive: true });
for (const id of artIds().filter((i) => i.startsWith('preta.') && (!only || only.includes(i)))) {
  const def = getArt(id);
  (def.variants ?? [{}]).forEach((v, vi) => {
    const buf = bakeArt(id, v, 1), name = `${id}${vi ? `.${vi}` : ''}`;
    const files = {};
    for (const mode of ['albedo', 'snapped']) { const f = join(out, `${name}.${mode}.png`); writeFileSync(f, encodePng(buf.w, buf.h, new Uint8Array(renderPreview(buf, mode, { palette: 'preta' }).buffer))); files[mode] = f; }
    const rect = def.ref ? refRectFor(def, v) : null;
    if (!rect) { console.log(`${name}: ${buf.w}x${buf.h} (no reference crop)`); return; }
    const scale = Math.max(2, Math.min(8, Math.floor(360 / Math.max(buf.w, buf.h))));
    const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'side-by-side.mjs'), '--ref', join(ROOT, def.ref), '--rect', rect.join(','), '--piece', files.albedo, '--piece', files.snapped, '--label', 'REF,ALBEDO,SNAPPED', '--scale', String(scale), '--diff', '--out', join(out, `${name}.sbs.png`)], { encoding: 'utf8' });
    console.log(`${name}: ${buf.w}x${buf.h}  ${(r.stdout || r.stderr).trim().split('\n').filter((l) => /IoU|ΔE|wrote/.test(l)).join(' | ')}`);
  });
}
