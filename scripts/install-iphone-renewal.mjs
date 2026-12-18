// Keeps CAST for iPhone from expiring on a free Apple account. Copies the
// iPhone project to Application Support (background jobs can't read
// ~/Documents) and installs a LaunchAgent that runs renew-iphone-app.sh at
// login and every 6 hours. The script only rebuilds when the signing has
// less than a day left. Rerun this after changing the iPhone app.
//   node scripts/install-iphone-renewal.mjs          install or update
//   node scripts/install-iphone-renewal.mjs --now    also renew right away
//   node scripts/install-iphone-renewal.mjs --remove stop and remove
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const label = 'com.cast.iphone-renewal';
const home = os.homedir();
const plist = path.join(home, 'Library/LaunchAgents', label + '.plist');
const support = path.join(home, 'Library/Application Support/CAST');
const source = path.join(support, 'ios');
const script = path.join(support, 'renew-iphone-app.sh');
const log = path.join(home, 'Library/Logs/CAST/iphone-renewal.log');
const domain = `gui/${process.getuid()}`;
const quiet = (args) => { try { execFileSync('launchctl', args, { stdio: 'ignore' }); } catch {} };

quiet(['bootout', `${domain}/${label}`]);
if (process.argv.includes('--remove')) {
  fs.rmSync(plist, { force: true });
  console.log('Removed the iPhone app renewal.');
  process.exit(0);
}

const ios = path.join(repo, 'mobile/ios');
if (!fs.existsSync(path.join(ios, 'Local.xcconfig'))) {
  console.error('mobile/ios/Local.xcconfig is missing: it names the signing team.');
  process.exit(1);
}
fs.rmSync(source, { recursive: true, force: true });
fs.cpSync(ios, source, { recursive: true, filter: (p) => !/xcuserdata|\.DS_Store/.test(p) });
fs.copyFileSync(path.join(repo, 'scripts/renew-iphone-app.sh'), script);
fs.chmodSync(script, 0o755);
fs.mkdirSync(path.dirname(log), { recursive: true });

const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
fs.writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>${xml(script)}</string></array>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>21600</integer>
  <key>StandardOutPath</key><string>${xml(log)}</string>
  <key>StandardErrorPath</key><string>${xml(log)}</string>
</dict>
</plist>
`);
execFileSync('launchctl', ['bootstrap', domain, plist], { stdio: 'inherit' });
console.log('iPhone app renewal installed. Log: ' + log);
if (process.argv.includes('--now')) execFileSync('/bin/bash', [script, '--force'], { stdio: 'inherit' });
