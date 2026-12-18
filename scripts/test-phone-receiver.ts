process.env.CAST_AUTO_CLIPS = 'off'; // never start the real Claude Code from a test
// Sends a real phone recording folder to a throwaway receiver, then imports it
// into a throwaway CAST data folder. Usage:
//   CAST_SUPPORT_DIR=… CAST_DATA_DIR=… tsx scripts/test-phone-receiver.ts <recording folder>
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { hmac, loadPairing, seal, signingText } from '../server/receiver/auth.js';

const folder = process.argv[2];
const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
const sha = (b: Buffer) => crypto.createHash('sha256').update(b).digest('hex');
const port: number = await new Promise((r) => { const s = net.createServer().listen(0, () => { const p = (s.address() as net.AddressInfo).port; s.close(() => r(p)); }); });
const pairing = loadPairing();
const child = spawn('node_modules/.bin/tsx', ['server/receiver/main.ts'], {
  env: { ...process.env, CAST_RECEIVER_PORT: String(port), CAST_RECEIVER_NO_BONJOUR: '1' }, stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 2500));

async function call(method: string, url: string, plain?: Buffer, token = pairing.token, ageMs = 0, encrypt = true) {
  const time = String(Date.now() - ageMs);
  // Uploads are encrypted with the pairing secret, as the phone does.
  const body = plain && encrypt ? seal(pairing.token, plain) : plain;
  const bodySha = sha(body ?? Buffer.alloc(0));
  const sig = hmac(token, signingText(method, url, time, bodySha));
  const res = await fetch(`http://127.0.0.1:${port}${url}`, { method, body,
    headers: { 'x-cast-time': time, 'x-cast-body': bodySha, 'x-cast-sig': sig } });
  return { code: res.status, json: await res.json(), bodySha, sig };
}
const check = (ok: boolean, what: string) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) process.exitCode = 1; };
try {
  const nonce = crypto.randomBytes(16).toString('hex');
  const hello = await call('GET', '/v1/hello?nonce=' + nonce);
  check(hello.json.proof === hmac(pairing.token, `hello\n${nonce}\n${hello.json.name}\n${hello.json.port}`),
    'receiver proves it holds the pairing secret, covering its name and port');
  check((await call('GET', '/v1/hello?nonce=' + nonce, undefined, 'wrong-secret-wrong-secret-wrong-secret-x')).code === 401, 'unsigned phone is refused');
  const hour = 3600_000;
  check((await call('GET', '/v1/hello?nonce=' + nonce, undefined, pairing.token, hour)).code === 401, 'an hour-old status request is refused');
  const id = manifest.id;
  const first = manifest.segments[1];
  const real = fs.readFileSync(path.join(folder, first.file));
  const time = String(Date.now());
  const url = `/v1/recordings/${id}/files/${first.file}`;
  const forged = await fetch(`http://127.0.0.1:${port}${url}`, { method: 'PUT', body: Buffer.from('tampered'),
    headers: { 'x-cast-time': time, 'x-cast-body': sha(real), 'x-cast-sig': hmac(pairing.token, signingText('PUT', url, time, sha(real))) } });
  check(forged.status === 400, 'segment altered in transit is refused');
  check((await call('PUT', url, real, pairing.token, 0, false)).code === 400, 'an unencrypted upload is refused');
  check((await call('PUT', `/v1/recordings/${id}/files/..%2Fescape`, Buffer.from('x'))).code === 400, 'path escape refused');
  check((await call('POST', `/v1/recordings/${id}/complete`)).code === 409, 'complete refused before the manifest');
  // Manifest first, as a background upload may arrive in any order.
  const early = await call('PUT', `/v1/recordings/${id}/manifest`, fs.readFileSync(path.join(folder, 'manifest.json')));
  check(early.code === 200 && early.json.stored === false, 'manifest accepted before the segments');
  let last: any = null;
  for (const s of manifest.segments) {
    const body = fs.readFileSync(path.join(folder, s.file));
    // Signed two days ago, as iOS may hold a background upload while the Mac sleeps.
    last = await call('PUT', `/v1/recordings/${id}/files/${s.file}`, body, pairing.token, 48 * hour);
    check(last.code === 200 && last.json.proof === hmac(pairing.token, `ok\n${id}/${s.file}\n${last.bodySha}\n${last.json.stored ? 'stored' : 'partial'}`), 'sent encrypted and confirmed ' + s.file);
  }
  check(last.json.stored === true, 'the last segment completes the recording by itself');
  const done = await call('POST', `/v1/recordings/${id}/complete`);
  check(done.code === 200 && done.json.stored, 'recording verified and stored ' + JSON.stringify(done.json).slice(0, 80));
  const again = await call('GET', `/v1/recordings/${id}`);
  check(again.json.stored && !!again.json.project, 'the receiver made the CAST project itself and tidied the segments');
  const proofFor = (sig: string) => hmac(pairing.token, `status\n${id}\nstored\n${sig}`);
  check(again.json.proof === proofFor(again.sig), '"stored" is signed and bound to this request');
  const later = await call('GET', `/v1/recordings/${id}`);
  check(later.json.proof !== proofFor(again.sig) || later.sig === again.sig, 'an old "stored" answer cannot be replayed');
  const { scanPhoneInbox } = await import('../server/phoneImports.js');
  scanPhoneInbox();
  const after = await call('GET', `/v1/recordings/${id}`);
  check(!!after.json.project, 'CAST created project ' + after.json.project);
  const projectFile = path.join(process.env.CAST_DATA_DIR!, after.json.project, 'project.json');
  const project = JSON.parse(fs.readFileSync(projectFile, 'utf8'));
  check(project.phoneRecording?.id === id && project.videoFile === `phone-${id}.mp4`, 'project points at the phone video');
} finally {
  child.kill();
  process.exit();
}
