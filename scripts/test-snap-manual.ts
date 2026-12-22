import assert from 'node:assert/strict';
import { SNAP_VERSION, snapManualCut } from '../src/lib/snapManualCut.js';

// 100 bins per second. Words: "one" 1000–1400, "two" 1600–2000, "three" 2300–2800.
const rate = 100;
const peaks = new Uint8Array(400).fill(3);
const loud = (a: number, b: number) => { for (let i = a / 10; i < b / 10; i++) peaks[i] = 120; };
loud(1000, 1400); loud(1600, 2000); loud(2300, 2800);
peaks[148] = 1; // the quietest point between "one" and "two"
const words = [{ start: 1000, end: 1400 }, { start: 1600, end: 2000 }, { start: 2300, end: 2800 }];
const cut = (startMs: number, endMs: number) => snapManualCut({ key: 'editorial:x', startMs, endMs, fitted: 0 }, peaks, rate, words);

// Start placed mid-"two" (nearer its start) moves to the quiet gap before it; end mid-"three" (nearer its end) to after it.
let c = cut(1700, 2700);
assert.ok(c.startMs >= 1415 && c.startMs <= 1600 - 15, 'start leaves "two" whole and stays out of "one": ' + c.startMs);
assert.ok(c.endMs >= 2800 && c.endMs <= 2890, 'end keeps all of "three" inside the skip: ' + c.endMs);
assert.equal(c.fitted, SNAP_VERSION);
// An edge in silence finds the quietest point within reach.
c = cut(1500, 2150);
assert.equal(c.startMs, 1480, 'start goes to the quietest bin');
assert.ok(c.endMs > 2000 && c.endMs < 2300, 'end stays in the gap between "two" and "three"');
// Never shrinks to nothing: a tiny skip inside one word keeps its place.
c = cut(1100, 1120);
assert.ok(c.endMs - c.startMs >= 20);
console.log('PASS manual skip snapping: whole words, quietest point, never into a neighbour');
