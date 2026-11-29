import { Router } from 'express';
import { spawn, type ChildProcess } from 'child_process';

/**
 * Keep the Mac awake while the app is exporting, with macOS's own `caffeinate`
 * (no display sleep, no idle sleep). The page also asks the browser for a wake
 * lock, but the browser drops that whenever the tab isn't visible; this holds
 * regardless. The page sends a heartbeat every ~30 s while exporting; if the
 * heartbeats stop (export finished, tab closed, page crashed) it ends after
 * HOLD_MS, and `-w` ends it with the server too, so it can't linger. Nothing
 * prevents macOS sleeping on a nearly empty battery.
 */
export const keepAwakeRoutes = Router();

const HOLD_MS = 90_000;
let child: ChildProcess | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

function stop() {
  if (timer) { clearTimeout(timer); timer = null; }
  child?.kill();
  child = null;
}

function hold() {
  if (!child || child.exitCode !== null) {
    try {
      child = spawn('caffeinate', ['-d', '-i', '-w', String(process.pid)], { stdio: 'ignore' });
      child.on('exit', () => { child = null; });
      child.on('error', () => { child = null; });
    } catch {
      child = null;
    }
  }
  if (timer) clearTimeout(timer);
  timer = setTimeout(stop, HOLD_MS);
}

keepAwakeRoutes.post('/keep-awake', (req, res) => {
  const on = (req.body ?? {}).on !== false;
  if (on) hold(); else stop();
  res.json({ ok: true, awake: !!child });
});
