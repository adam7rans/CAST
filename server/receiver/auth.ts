import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Pairing secret shared with CAST for iPhone. It never travels over the
// network: both sides sign requests with it, the Mac proves itself to the
// phone the same way, and every upload is encrypted with a key derived from it,
// so anyone else on the Wi-Fi sees neither the video nor anything usable.
export const supportDir = process.env.CAST_SUPPORT_DIR || path.join(os.homedir(), 'Library/Application Support/CAST');
export const inboxDir = path.join(supportDir, 'PhoneInbox');
const configFile = path.join(supportDir, 'phone-receiver.json');

export type Pairing = { receiverId: string; token: string };

export function loadPairing(): Pairing {
  try {
    const p = JSON.parse(fs.readFileSync(configFile, 'utf8'));
    if (typeof p.receiverId === 'string' && typeof p.token === 'string' && p.token.length >= 40) return p;
  } catch {}
  fs.mkdirSync(supportDir, { recursive: true });
  const fresh = { receiverId: crypto.randomBytes(6).toString('hex'), token: crypto.randomBytes(32).toString('base64') };
  fs.writeFileSync(configFile, JSON.stringify(fresh, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
  return fresh;
}

export const hmac = (token: string, text: string) => crypto.createHmac('sha256', token).update(text).digest('hex');

/** Signed text: method, path with query, millisecond time and the body's SHA-256. */
export const signingText = (method: string, url: string, time: string, bodySha: string) =>
  [method.toUpperCase(), url, time, bodySha].join('\n');

const EMPTY_SHA = crypto.createHash('sha256').digest('hex');
// iOS may hold a background upload for days while the Mac sleeps, so signed
// uploads (PUT) stay valid for a week. An upload is idempotent and its body is
// checked against the signed SHA-256, so a replay can only resend the same
// bytes. Everything else the phone signs fresh, so it gets five minutes.
const UPLOAD_SKEW_MS = 8 * 24 * 3600_000;
const SKEW_MS = 5 * 60_000;

export function checkSignature(token: string, method: string, url: string, headers: Record<string, unknown>) {
  const time = String(headers['x-cast-time'] ?? '');
  const sig = String(headers['x-cast-sig'] ?? '');
  const bodySha = String(headers['x-cast-body'] ?? EMPTY_SHA);
  const skew = method.toUpperCase() === 'PUT' ? UPLOAD_SKEW_MS : SKEW_MS;
  if (!/^\d{13}$/.test(time) || Math.abs(Date.now() - Number(time)) > skew) return { ok: false, bodySha };
  const want = Buffer.from(hmac(token, signingText(method, url, time, bodySha)), 'hex');
  const got = Buffer.from(/^[0-9a-f]{64}$/.test(sig) ? sig : '', 'hex');
  return { ok: got.length === want.length && crypto.timingSafeEqual(got, want), bodySha };
}

/** AES-256-GCM key for uploads: HKDF-SHA256 of the pairing secret. */
const transferKey = (token: string) =>
  Buffer.from(crypto.hkdfSync('sha256', Buffer.from(token, 'utf8'), Buffer.from('cast'), Buffer.from('cast transfer v1'), 32));

/** Encrypts like the phone does: 12-byte nonce, ciphertext, 16-byte tag. */
export function seal(token: string, plain: Buffer): Buffer {
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', transferKey(token), nonce);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([nonce, body, cipher.getAuthTag()]);
}

/** Decrypts an upload, or returns null if it wasn't sealed with the pairing secret. */
export function openSealed(token: string, sealed: Buffer): Buffer | null {
  if (sealed.length < 28) return null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', transferKey(token), sealed.subarray(0, 12));
    decipher.setAuthTag(sealed.subarray(sealed.length - 16));
    return Buffer.concat([decipher.update(sealed.subarray(12, sealed.length - 16)), decipher.final()]);
  } catch {
    return null;
  }
}
