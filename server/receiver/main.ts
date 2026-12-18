import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import { checkSignature, hmac, loadPairing, openSealed } from './auth.js';
import { complete, completeIfReady, InboxError, MAX_SEGMENT, saveManifest, saveSegment, status } from './inbox.js';

// CAST's phone receiver: a small always-on service, separate from the editor,
// that accepts recordings from the paired iPhone over Wi-Fi and keeps them in
// ~/Library/Application Support/CAST/PhoneInbox until CAST imports them.
// Every request must be signed with the pairing secret. Run by a LaunchAgent
// (scripts/install-receiver.mjs) so it works while CAST is closed.
const PORT = Number(process.env.CAST_RECEIVER_PORT || 4313);
const SERVICE = '_castrec._tcp';
const pairing = loadPairing();

const send = (res: http.ServerResponse, code: number, body: unknown) => {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

async function readBody(req: http.IncomingMessage, limit: number) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new InboxError(413, 'Body too large');
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}

async function handle(req: http.IncomingMessage, res: http.ServerResponse) {
  const url = req.url ?? '/';
  const method = req.method ?? 'GET';
  const signed = checkSignature(pairing.token, method, url, req.headers);
  if (!signed.ok) return send(res, 401, { error: 'Not paired' });
  const { pathname, searchParams } = new URL(url, 'http://receiver');
  const parts = pathname.split('/').filter(Boolean);

  if (method === 'GET' && pathname === '/v1/hello') {
    const nonce = searchParams.get('nonce') ?? '';
    if (!/^[0-9a-f]{32}$/.test(nonce)) return send(res, 400, { error: 'Bad nonce' });
    // The proof covers the name and port too, so nobody on the network can
    // redirect the phone's later background uploads by altering them.
    const name = os.hostname();
    return send(res, 200, { receiverId: pairing.receiverId, name, port: PORT,
      proof: hmac(pairing.token, `hello\n${nonce}\n${name}\n${PORT}`) });
  }
  if (parts[0] !== 'v1' || parts[1] !== 'recordings' || !parts[2]) return send(res, 404, { error: 'Not found' });
  const id = parts[2];
  // The phone frees its copy once the Mac says it has the whole recording, so
  // every answer that says so is signed: the status answer is bound to the
  // phone's own fresh request signature, an upload's answer to its checksum.
  const state = (stored: boolean) => (stored ? 'stored' : 'partial');
  if (method === 'GET' && parts.length === 3) {
    const now = status(id);
    const sig = String(req.headers['x-cast-sig'] ?? '');
    return send(res, 200, { ...now, proof: hmac(pairing.token, `status\n${id}\n${state(now.stored)}\n${sig}`) });
  }
  // Each upload's answer proves the Mac stored it, and says when the whole
  // recording is complete, so the phone can finish without another request.
  const stored = async (name: string) => {
    const done = (await completeIfReady(id)).stored;
    return { ok: true, stored: done, proof: hmac(pairing.token, `ok\n${id}/${name}\n${signed.bodySha}\n${state(done)}`) };
  };
  // Uploads arrive encrypted with the pairing secret (see auth.ts): the signed
  // checksum covers the encrypted body, and decrypting proves it came from the phone.
  const opened = async (limit: number) => {
    const sealed = await readBody(req, limit);
    if (crypto.createHash('sha256').update(sealed).digest('hex') !== signed.bodySha)
      throw new InboxError(400, 'Checksum mismatch');
    const plain = openSealed(pairing.token, sealed);
    if (!plain) throw new InboxError(400, 'Upload is not encrypted for this Mac');
    return plain;
  };
  if (method === 'PUT' && parts[3] === 'files' && parts[4] && parts.length === 5) {
    saveSegment(id, parts[4], await opened(MAX_SEGMENT + 28));
    return send(res, 200, await stored(parts[4]));
  }
  if (method === 'PUT' && parts[3] === 'manifest' && parts.length === 4) {
    saveManifest(id, await opened((1 << 20) + 28));
    return send(res, 200, await stored('manifest'));
  }
  if (method === 'POST' && parts[3] === 'complete' && parts.length === 4) return send(res, 200, await complete(id));
  send(res, 404, { error: 'Not found' });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((error) => {
    const code = error instanceof InboxError ? error.status : 500;
    if (code === 500) console.error('[receiver]', error);
    if (!res.headersSent) send(res, code, { error: error.message ?? 'Failed' });
    else res.destroy();
  });
});
server.requestTimeout = 120_000;

// Bonjour lets the phone find this Mac on the local network without an address.
let advert: ChildProcess | null = null;
function advertise() {
  advert = spawn('/usr/bin/dns-sd', ['-R', 'CAST on ' + os.hostname().replace(/\.local$/, ''), SERVICE, 'local',
    String(PORT), 'id=' + pairing.receiverId], { stdio: 'ignore' });
  advert.on('exit', () => setTimeout(advertise, 5000).unref());
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`CAST phone receiver on port ${PORT}, receiver ${pairing.receiverId}`);
  if (!process.env.CAST_RECEIVER_NO_BONJOUR) advertise();
});
const stop = () => { advert?.removeAllListeners('exit'); advert?.kill(); process.exit(0); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
