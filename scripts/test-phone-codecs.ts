// Exercise the real join and import path with temporary, synthetic phone segments.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-codecs-'));
process.env.CAST_SUPPORT_DIR = path.join(tmp, 'support');
process.env.CAST_DATA_DIR = path.join(tmp, 'projects');
process.env.CAST_PRESETS_DIR = path.join(tmp, 'presets');
process.env.CAST_EDITORIAL_DIR = path.join(tmp, 'editorial');
process.env.CAST_AUTO_CLIPS = 'off';

try {
  const { saveSegment, saveManifest, completeIfReady } = await import('../server/receiver/inbox.js');
  const { readProject } = await import('../server/helpers.js');
  for (const codec of ['hevc', 'h264']) {
    const hevc = codec === 'hevc';
    const id = hevc ? '20261219-120000-aaaa' : '20261219-120000-bbbb';
    const data = execFileSync('ffmpeg', [
      '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=128x72:rate=10:duration=1',
      '-c:v', hevc ? 'libx265' : 'libx264', '-threads', '1',
      ...(hevc ? ['-x265-params', 'log-level=error:pools=none', '-tag:v', 'hvc1'] : []),
      '-movflags', 'empty_moov+frag_keyframe', '-f', 'mp4', 'pipe:1',
    ]);
    const offset = data.indexOf('moof') - 4;
    assert.ok(offset > 0);
    const segments = [data.subarray(0, offset), data.subarray(offset)].map((bytes, i) => {
      const file = i ? 'seg-00001.m4s' : 'init.mp4';
      saveSegment(id, file, bytes);
      return { file, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
    });
    // Older versions reported H.264 even when the device successfully encoded HEVC.
    saveManifest(id, Buffer.from(JSON.stringify({
      format: 'cast.recording.v1', id, segments, video: { codec: 'h264' }, complete: true,
    })));
    const result = await completeIfReady(id);
    assert.ok(result.stored && result.project);
    assert.equal(readProject(result.project)?.videoOptimizationResult?.profile, 'phone-bw-' + codec);
  }
  console.log('Verified HEVC and H.264 phone profiles against actual media.');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
