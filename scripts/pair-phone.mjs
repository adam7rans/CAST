// Pairs CAST for iPhone with this Mac's phone receiver over the USB cable: copies
// the receiver id and shared secret into the app's private Library folder.
// The secret never goes over Wi-Fi.   node scripts/pair-phone.mjs [device id]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const config = path.join(os.homedir(), 'Library/Application Support/CAST/phone-receiver.json');
if (!fs.existsSync(config)) throw new Error('Install the receiver first: npm run receiver:install');
const { receiverId, token } = JSON.parse(fs.readFileSync(config, 'utf8'));
const listing = JSON.parse(execFileSync('xcrun', ['devicectl', 'list', 'devices', '--json-output', '/dev/stdout', '-q']).toString());
const phones = listing.result.devices.filter((d) => d.hardwareProperties?.platform === 'iOS' && d.connectionProperties?.pairingState === 'paired');
const device = process.argv[2] ?? phones[0]?.hardwareProperties?.udid;
if (!device) throw new Error('Connect and unlock the iPhone first.');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cast-pair-'));
const file = path.join(dir, 'cast-pairing.json');
try {
  fs.writeFileSync(file, JSON.stringify({ receiverId, token }), { mode: 0o600 });
  execFileSync('xcrun', ['devicectl', 'device', 'copy', 'to', '--device', device, '--domain-type', 'appDataContainer',
    '--domain-identifier', 'com.adam7rans.CASTRecorder', '--source', file, '--destination', 'Library/cast-pairing.json'], { stdio: 'ignore' });
  console.log('Paired the iPhone with receiver ' + receiverId + '.');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
