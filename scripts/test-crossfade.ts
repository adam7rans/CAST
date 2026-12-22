import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { XF_RATE, crossfadeFilter, crossfadePlan, plannedLength } from '../server/routes/exportRoutes.crossfade.js';

// Joins must keep the exact kept length (sound stays in sync with video) and
// must not dip in level at a join the way fade-to-silence did.
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-xf-'));
const ff = (args: string[]) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);

try {
  // Plan arithmetic, including tiny pieces and tiny gaps.
  const segs = [
    { srcStart: 0, srcEnd: 1 }, { srcStart: 1.3, srcEnd: 2 }, { srcStart: 2.005, srcEnd: 2.5 },
    { srcStart: 3, srcEnd: 3.006 }, { srcStart: 3.5, srcEnd: 5 },
  ];
  const plan = crossfadePlan(segs);
  const kept = segs.reduce((s, x) => s + Math.round(x.srcEnd * XF_RATE) - Math.round(x.srcStart * XF_RATE), 0);
  assert.equal(plannedLength(plan), kept, 'output length equals the kept length');
  assert.equal(plan[0].fadeIn, 0);
  assert.equal(plan[plan.length - 1].fadeOut, 0);
  assert.equal(plan[1].fadeOut, 2 * 120, 'a 5 ms gap allows only 2.5 ms each side');
  assert.equal(plan[3].fadeIn, 2 * 144, 'a 6 ms piece allows only 3 ms each side');
  for (let i = 0; i + 2 < plan.length; i++)
    assert.ok(plan[i].at + (plan[i].to - plan[i].from) <= plan[i + 2].at, 'same-track pieces never overlap');
  for (let i = 0; i + 1 < plan.length; i++)
    assert.equal(plan[i].at + (plan[i].to - plan[i].from) - plan[i + 1].at, plan[i].fadeOut, 'neighbours overlap by the crossfade');

  // Real render: 12 s of steady noise, 20 cuts.
  const src = path.join(temp, 'noise.wav');
  ff(['-f', 'lavfi', '-i', 'anoisesrc=d=12:c=pink:r=44100:a=0.3:s=7', '-ac', '1', src]);
  const keep: { srcStart: number; srcEnd: number }[] = [];
  for (let t = 0; t < 11.5; t += 0.55) keep.push({ srcStart: t, srcEnd: t + 0.4 });
  const render = (graph: string, label: string) => {
    const out = path.join(temp, label + '.wav');
    ff(['-i', src, '-filter_complex', graph, '-map', '[joined]', '-ar', String(XF_RATE), '-c:a', 'pcm_f32le', out]);
    const raw = fs.readFileSync(out);
    const at = raw.indexOf('data') + 8;
    return new Float32Array(raw.buffer.slice(raw.byteOffset + at, raw.byteOffset + raw.length));
  };
  const plan2 = crossfadePlan(keep);
  const joined = render(crossfadeFilter('[0:a]', keep, 'joined'), 'xf');
  assert.equal(joined.length, plannedLength(plan2), 'rendered length is sample-exact');

  // The old way: each piece fades to silence over 20 ms, then the pieces are butted together.
  const old = keep.map((k, i) => `[s${i}]atrim=${k.srcStart}:${k.srcEnd},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${(k.srcEnd - k.srcStart - 0.02).toFixed(3)}:d=0.02[o${i}];`).join('');
  const oldGraph = `[0:a]aresample=${XF_RATE},asplit=${keep.length}${keep.map((_, i) => `[s${i}]`).join('')};${old}${keep.map((_, i) => `[o${i}]`).join('')}concat=n=${keep.length}:v=0:a=1[joined]`;
  const faded = render(oldGraph, 'old');

  // Quietest 5 ms window around each join, relative to the typical level.
  const win = XF_RATE / 200;
  const rms = (a: Float32Array, i: number) => Math.sqrt(a.slice(i, i + win).reduce((s, v) => s + v * v, 0) / win);
  const typical = rms(joined, Math.round(0.2 * XF_RATE));
  const worstNear = (a: Float32Array) => Math.min(...plan2.slice(1).map((p) => {
    const centre = p.at + p.fadeIn / 2;
    let w = Infinity;
    for (let i = centre - win; i <= centre; i += win / 4) w = Math.min(w, rms(a, Math.round(i)));
    return w;
  }));
  const xf = worstNear(joined) / typical;
  const before = worstNear(faded) / typical;
  assert.ok(xf > 0.4, `no dip at joins (worst ${(xf * 100).toFixed(0)}% of typical)`);
  assert.ok(before < 0.1, `the old fade did dip (worst ${(before * 100).toFixed(0)}%)`);
  console.log(`PASS crossfade: exact length; quietest moment at a join ${(xf * 100).toFixed(0)}% of normal level (old fade: ${(before * 100).toFixed(0)}%)`);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
