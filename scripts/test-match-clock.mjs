import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
await mkdir('.tools', { recursive: true });
await build({ entryPoints: ['lib/game/match-clock.ts'], outfile: '.tools/match-clock.mjs', bundle: true, platform: 'node', format: 'esm' });
const { advanceMatchClock, formatMatchClock } = await import('../.tools/match-clock.mjs');
let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`PASS ${name}`); }
const fixture = (half = 1) => ({ clock: half === 2 ? 180 : 0, half, periodStarted: true, stoppage: [0, 0], addedTime: [0, 0] });
const close = (actual, expected) => assert(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);

test('opening and halftime countdowns do not advance time or count as stoppage', () => {
  for (const half of [1, 2]) {
    const s = fixture(half); s.periodStarted = false;
    assert.equal(advanceMatchClock(s, 3, true), null);
    assert.equal(advanceMatchClock(s, 1, false), null);
    assert.equal(s.clock, half === 1 ? 0 : 180);
    assert.deepEqual(s.stoppage, [0, 0]); assert.deepEqual(s.addedTime, [0, 0]);
  }
});
test('uninterrupted halves end exactly at 45 and 90 minutes', () => {
  for (const half of [1, 2]) {
    const s = fixture(half);
    assert.equal(advanceMatchClock(s, 179, false), null);
    assert.equal(advanceMatchClock(s, 1, false), half === 1 ? 'half' : 'full');
    assert.equal(s.clock, half * 180); assert.deepEqual(s.addedTime, [0, 0]);
  }
});
test('dead-ball time advances the regular clock and is restored only once', () => {
  const s = fixture();
  advanceMatchClock(s, 10, false); advanceMatchClock(s, 8, true);
  assert.equal(s.clock, 18); assert.equal(s.stoppage[0], 8);
  assert.equal(advanceMatchClock(s, 162, false), null);
  assert.equal(s.clock, 180); assert.equal(s.addedTime[0], 8);
  assert.equal(advanceMatchClock(s, 8, false), 'half');
  assert.equal(s.clock, 188); // 180 seconds of play + eight seconds stopped.
});
test('stoppage is rounded up to a whole match minute at the regular end', () => {
  for (const [lost, announced] of [[.5, 4], [4, 4], [4.1, 8], [7.99, 8]]) {
    const s = fixture(); advanceMatchClock(s, lost, true);
    assert.equal(advanceMatchClock(s, 180 - lost, false), null);
    assert.equal(s.addedTime[0], announced);
    assert.equal(formatMatchClock(s).addedMinutes, announced / 4);
  }
});
test('a stop crossing 45 minutes is split at the announcement', () => {
  const s = fixture(); s.clock = 179; s.stoppage[0] = 3;
  assert.equal(advanceMatchClock(s, 3, true), null);
  assert.equal(s.clock, 182); assert.equal(s.stoppage[0], 6);
  assert.equal(s.addedTime[0], 6); // Four seconds minimum, plus two after 45:00.
  assert.equal(advanceMatchClock(s, 3, false), null);
  assert.equal(advanceMatchClock(s, 1, false), 'half');
});
test('stoppages during added time preserve all remaining playing time', () => {
  const s = fixture(); advanceMatchClock(s, 5, true); advanceMatchClock(s, 175, false);
  assert.equal(s.addedTime[0], 8);
  advanceMatchClock(s, 3, false);
  const remainingBefore = 180 + s.addedTime[0] - s.clock;
  const previousNotice = formatMatchClock(s).addedMinutes;
  advanceMatchClock(s, 2.5, true);
  close(180 + s.addedTime[0] - s.clock, remainingBefore);
  assert.equal(s.addedTime[0], 10.5);
  assert(formatMatchClock(s).addedMinutes >= previousNotice);
  assert.equal(formatMatchClock(s).addedMinutes, 2, 'minimum allowance must not promise three minutes and end before three');
  assert.equal(advanceMatchClock(s, remainingBefore - .1, false), null);
  assert.equal(advanceMatchClock(s, .1, false), 'half');
});
test('whistle waits until a restart is in play even after the regular end', () => {
  const s = fixture(2); s.clock = 359.5;
  assert.equal(advanceMatchClock(s, 8, true), null);
  const remaining = 360 + s.addedTime[1] - s.clock;
  assert(remaining > 0);
  assert.equal(advanceMatchClock(s, remaining - .01, false), null);
  assert.equal(advanceMatchClock(s, .01, false), 'full');
});
test('second-half allowance is independent of first-half added time', () => {
  const s = fixture(); advanceMatchClock(s, 8, true); advanceMatchClock(s, 180, false);
  assert.equal(s.clock, 188);
  s.half = 2; s.clock = 180; s.periodStarted = false;
  advanceMatchClock(s, 3, true); s.periodStarted = true;
  advanceMatchClock(s, 2, true); advanceMatchClock(s, 178, false);
  assert.deepEqual(s.stoppage, [8, 2]); assert.deepEqual(s.addedTime, [8, 4]);
  assert.equal(advanceMatchClock(s, 4, false), 'full');
});
test('frame-sized intervals do not add a spurious minute through floating-point drift', () => {
  const s = fixture();
  for (let n = 0; n < 240; n++) advanceMatchClock(s, 1 / 60, true);
  for (let n = 0; n < 10561; n++) assert.equal(advanceMatchClock(s, 1 / 60, false), null, 'rounding near 45:00 must not end before added time is assigned');
  close(s.stoppage[0], 4); assert.equal(s.addedTime[0], 4);
});
test('invalid deltas are ignored without corrupting the shared snapshot', () => {
  const s = fixture(), original = structuredClone(s);
  for (const dt of [NaN, Infinity, -1, 0]) assert.equal(advanceMatchClock(s, dt, true), null);
  assert.deepEqual(s, original);
});
test('clock format uses regular and added time with valid seconds in both halves', () => {
  assert.deepEqual(formatMatchClock(null), { time: '00:00', addedMinutes: 0, inAddedTime: false });
  assert.equal(formatMatchClock({ clock: 179, half: 1 }).time, '44:45');
  assert.equal(formatMatchClock({ clock: 180, half: 2 }).time, '45:00');
  assert.deepEqual(formatMatchClock({ clock: 184.4, half: 1, addedTime: [8, 0] }), { time: '45:00 +01:06', addedMinutes: 2, inAddedTime: true });
  assert.deepEqual(formatMatchClock({ clock: 364, half: 2, addedTime: [8, 4] }), { time: '90:00 +01:00', addedMinutes: 1, inAddedTime: true });
});
console.log(`${passed} match-clock checks passed.`);
