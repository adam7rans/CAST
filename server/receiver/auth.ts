import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Pairing secret shared with CAST for iPhone. It never travels over the
// network: both sides sign requests with it, and the Mac proves itself to the
// phone the same way before the phone sends anything.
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
// requests stay valid for a week. Every request is idempotent and its body is
// checked against the signed SHA-256, so a replay can only resend the same bytes.
const SKEW_MS = 8 * 24 * 3600_000;

export function checkSignature(token: string, method: string, url: string, headers: Record<string, unknown>) {
  const time = String(headers['x-cast-time'] ?? '');
  const sig = String(headers['x-cast-sig'] ?? '');
  const bodySha = String(headers['x-cast-body'] ?? EMPTY_SHA);
  if (!/^\d{13}$/.test(time) || Math.abs(Date.now() - Number(time)) > SKEW_MS) return { ok: false, bodySha };
  const want = Buffer.from(hmac(token, signingText(method, url, time, bodySha)), 'hex');
  const got = Buffer.from(/^[0-9a-f]{64}$/.test(sig) ? sig : '', 'hex');
  return { ok: got.length === want.length && crypto.timingSafeEqual(got, want), bodySha };
}
