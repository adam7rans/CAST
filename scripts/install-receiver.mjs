// Installs CAST's phone receiver as a LaunchAgent so it runs at login, even
// while CAST is closed. The receiver is bundled into Application Support
// because macOS keeps background processes out of ~/Documents.
//   node scripts/install-receiver.mjs          install or update, then (re)start
//   node scripts/install-receiver.mjs --remove stop and remove
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const label = 'com.cast.phone-receiver';
const home = os.homedir();
const plist = path.join(home, 'Library/LaunchAgents', label + '.plist');
const target = path.join(home, 'Library/Application Support/CAST/receiver');
const log = path.join(home, 'Library/Logs/CAST/receiver.log');
const domain = `gui/${process.getuid()}`;
// The stable Homebrew link survives Node upgrades; the versioned path would not.
const node = fs.existsSync('/opt/homebrew/bin/node') ? '/opt/homebrew/bin/node' : process.execPath;
const quiet = (args) => { try { execFileSync('launchctl', args, { stdio: 'ignore' }); } catch {} };

quiet(['bootout', `${domain}/${label}`]);
if (process.argv.includes('--remove')) {
  fs.rmSync(plist, { force: true });
  console.log('Removed the CAST phone receiver.');
  process.exit(0);
}

fs.mkdirSync(target, { recursive: true });
fs.mkdirSync(path.dirname(log), { recursive: true });
execFileSync(path.join(repo, 'node_modules/.bin/esbuild'), [
  path.join(repo, 'server/receiver/main.ts'), '--bundle', '--platform=node', '--format=esm',
  '--outfile=' + path.join(target, 'receiver.mjs'),
], { stdio: 'inherit' });

const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
fs.writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key>
  <array><string>${xml(node)}</string><string>${xml(path.join(target, 'receiver.mjs'))}</string></array>
  <key>WorkingDirectory</key><string>${xml(target)}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
    <key>CAST_DATA_DIR</key><string>${xml(path.join(repo, 'projects'))}</string>
    <key>CAST_PRESETS_DIR</key><string>${xml(path.join(repo, 'presets'))}</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>${xml(log)}</string>
  <key>StandardErrorPath</key><string>${xml(log)}</string>
</dict>
</plist>
`);
execFileSync('launchctl', ['bootstrap', domain, plist], { stdio: 'inherit' });
console.log('CAST phone receiver installed and running. Log: ' + log);
