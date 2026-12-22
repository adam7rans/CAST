/**
 * Joins the kept pieces of the speech track with short equal-power crossfades
 * instead of fading each side to silence. At every skip, the piece before runs
 * a few milliseconds past its end while the piece after starts a few
 * milliseconds early, and the two overlap. The total length stays exactly the
 * sum of the kept pieces, so sound and video stay in sync, and the room's
 * background never drops out at a join.
 *
 * Everything is placed in whole samples at a fixed rate: pieces alternate
 * between two tracks (only neighbours overlap), each track is a concat of its
 * pieces padded with silence up to the next one, and the two tracks are summed.
 */

export const XF_RATE = 48_000;
/** Total crossfade length at a join, when the skip and both pieces allow it. */
export const XF_SEC = 0.02;

type Segment = { srcStart: number; srcEnd: number };
export type PlannedPiece = {
  /** Source samples to take, including the overlap. */
  from: number;
  to: number;
  /** Output sample where this piece starts. */
  at: number;
  fadeIn: number;
  fadeOut: number;
};

export function crossfadePlan(segments: Segment[], rate = XF_RATE, xfSec = XF_SEC): PlannedPiece[] {
  const start = segments.map((s) => Math.round(s.srcStart * rate));
  const end = segments.map((s, i) => Math.max(start[i] + 1, Math.round(s.srcEnd * rate)));
  const half = Math.round((xfSec * rate) / 2);
  const ext: number[] = [];
  for (let j = 0; j < segments.length - 1; j++) {
    const gap = start[j + 1] - end[j];
    ext.push(gap <= 0 ? 0 : Math.max(0, Math.min(
      half, Math.floor(gap / 2), Math.floor((end[j] - start[j]) / 2), Math.floor((end[j + 1] - start[j + 1]) / 2),
    )));
  }
  let out = 0;
  return segments.map((_, i) => {
    const before = i > 0 ? ext[i - 1] : 0;
    const after = i < segments.length - 1 ? ext[i] : 0;
    const piece = { from: start[i] - before, to: end[i] + after, at: out - before, fadeIn: 2 * before, fadeOut: 2 * after };
    out += end[i] - start[i];
    return piece;
  });
}

/** Total output samples: the sum of the kept pieces. */
export const plannedLength = (plan: PlannedPiece[]) =>
  plan.length ? plan[plan.length - 1].at + (plan[plan.length - 1].to - plan[plan.length - 1].from) : 0;

/**
 * ffmpeg filter text that reads `input` (an audio label such as `[1:a]`) and
 * writes the joined speech to `[output]`. `tag` keeps labels unique.
 */
export function crossfadeFilter(input: string, segments: Segment[], output: string, tag = 'xf'): string {
  const plan = crossfadePlan(segments);
  const n = plan.length;
  if (n === 0) return `${input}anull[${output}];`;
  const src = plan.map((_, i) => `[${tag}_s${i}]`);
  let f = `${input}aresample=${XF_RATE},asplit=${n}${src.join('')};`;
  plan.forEach((p, i) => {
    const len = p.to - p.from;
    const steps = [`atrim=start_sample=${p.from}:end_sample=${p.to}`, 'asetpts=PTS-STARTPTS'];
    if (p.fadeIn > 0) steps.push(`afade=t=in:ss=0:ns=${p.fadeIn}:curve=qsin`);
    if (p.fadeOut > 0) steps.push(`afade=t=out:ss=${len - p.fadeOut}:ns=${p.fadeOut}:curve=qsin`);
    const next = plan[i + 2];
    const pad = next ? next.at - (p.at + len) : 0;
    if (pad > 0) steps.push(`apad=pad_len=${pad}`);
    f += `${src[i]}${steps.join(',')}[${tag}_p${i}];`;
  });
  const track = (parity: number) => plan.map((_, i) => i).filter((i) => i % 2 === parity).map((i) => `[${tag}_p${i}]`);
  const a = track(0);
  if (n === 1) return f + `${a[0]}anull[${output}];`;
  const b = track(1);
  f += a.length > 1 ? `${a.join('')}concat=n=${a.length}:v=0:a=1[${tag}_a];` : `${a[0]}anull[${tag}_a];`;
  f += b.length > 1 ? `${b.join('')}concat=n=${b.length}:v=0:a=1[${tag}_bc];` : `${b[0]}anull[${tag}_bc];`;
  f += `[${tag}_bc]adelay=delays=${plan[1].at}S:all=1[${tag}_b];`;
  f += `[${tag}_a][${tag}_b]amix=inputs=2:normalize=0:duration=longest:dropout_transition=0[${output}];`;
  return f;
}
