/**
 * Keep the Mac awake while an export runs, and warn when it's on battery.
 *
 * Exports render frame by frame in this window; if the display turns off and
 * the Mac idles to sleep, the export just stops (it can resume later from the
 * last saved frame if the edit hasn't changed). The server runs macOS's
 * `caffeinate` for the length of the export (server/routes/keepAwake.ts), and a
 * browser screen wake lock backs it up while the tab is visible. Nothing can stop
 * macOS sleeping when the battery is nearly empty, so on battery we say so up
 * front and again when it runs low.
 */
type WakeLockSentinelLike = { release: () => Promise<void>; addEventListener: (t: 'release', f: () => void) => void };
type BatteryLike = {
  charging: boolean;
  level: number;
  addEventListener: (t: string, f: () => void) => void;
  removeEventListener: (t: string, f: () => void) => void;
};

const LOW_BATTERY = 0.15;

export async function keepAwakeDuringExport(warn: (message: string) => void): Promise<() => void> {
  let lock: WakeLockSentinelLike | null = null;
  let active = true;
  const nav = navigator as Navigator & {
    wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    getBattery?: () => Promise<BatteryLike>;
  };

  const acquire = async () => {
    if (!active || lock || !nav.wakeLock || document.visibilityState !== 'visible') return;
    try {
      lock = await nav.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch { /* not allowed right now (e.g. window hidden); retried when visible */ }
  };
  // The browser drops the lock when the window is hidden; take it again on return.
  const onVisible = () => { void acquire(); };
  document.addEventListener('visibilitychange', onVisible);
  await acquire();

  // The server also runs macOS's `caffeinate` (holds even when this tab is
  // hidden); it needs a heartbeat, and lets go on its own if they stop.
  const beat = (on: boolean) => fetch('/api/keep-awake', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on }),
  }).catch(() => {});
  void beat(true);
  const heartbeat = window.setInterval(() => { void beat(true); }, 30_000);

  let battery: BatteryLike | null = null;
  let warnedLow = false;
  const checkBattery = () => {
    if (!battery || battery.charging || warnedLow || battery.level > LOW_BATTERY) return;
    warnedLow = true;
    warn(`Battery at ${Math.round(battery.level * 100)}%: plug in now, or the Mac will sleep and the export will stop.`);
  };
  try {
    battery = (await nav.getBattery?.()) ?? null;
    if (battery && !battery.charging) {
      warn(`Exporting on battery (${Math.round(battery.level * 100)}%). Plug in: if the battery runs out the Mac sleeps and the export stops.`);
      checkBattery();
    }
    battery?.addEventListener('levelchange', checkBattery);
    battery?.addEventListener('chargingchange', checkBattery);
  } catch { /* battery status unavailable */ }

  return () => {
    active = false;
    window.clearInterval(heartbeat);
    void beat(false);
    document.removeEventListener('visibilitychange', onVisible);
    battery?.removeEventListener('levelchange', checkBattery);
    battery?.removeEventListener('chargingchange', checkBattery);
    void lock?.release().catch(() => {});
    lock = null;
  };
}
