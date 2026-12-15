import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Exercise complete match steps: ball touches, movement, contact and ownership.
const bundle = await build({ entryPoints: ['lib/game/engine.ts'], bundle: true, platform: 'node', format: 'esm', write: false });
const { FootballEngine, neutral } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const predictionBundle = await build({ entryPoints: ['lib/game/prediction.ts'], bundle: true, platform: 'node', format: 'esm', write: false });
const { GuestPrediction } = await import(`data:text/javascript;base64,${Buffer.from(predictionBundle.outputFiles[0].text).toString('base64')}`);
const DT = 1 / 60;
let passed = 0, failed = 0, nextAction = 50000;
function test(name, check) {
  try { check(); passed++; console.log(`PASS ${name}`); }
  catch (error) { failed++; console.error(`FAIL ${name}: ${error.message}`); }
}
const action = key => ({ id: ++nextAction, key, power: .5, q: false, z: false });
function fixture() {
  const engine = new FootballEngine('arsenal', 'man-city'), s = engine.state;
  Object.assign(s, { freeze: 0, restart: null, periodStarted: true, clock: 20 });
  for (const p of s.players) Object.assign(p, {
    x: -43 + p.index * .7, z: p.team ? -30 : 30, vx: 0, vz: 0,
    anim: 0, slide: 0, touch: 0, reaction: 0, save: 0, dive: 0,
  });
  const owner = s.players[9], defender = s.players[20];
  Object.assign(owner, { x: -10, z: 0, angle: Math.PI / 2 });
  Object.assign(s.ball, { x: -9.45, z: 0, y: .11, vx: 0, vy: 0, vz: 0, owner: owner.id, lastTeam: 0, held: false, pass: null, lock: 0 });
  s.selected = [owner.id, defender.id];
  return { engine, s, owner, defender };
}
function advance(engine, count, home = neutral(), away = neutral(), inspect = () => {}) {
  for (let frame = 0; frame < count; frame++) {
    engine.step(DT, [home, away]); inspect(frame);
  }
}
function runningTrace(sprint, protect = false) {
  const { engine, s, owner } = fixture(), distances = [], leads = [];
  let previous = { ...s.ball };
  advance(engine, 150, { ...neutral(), x: 1, sprint, protect }, neutral(), frame => {
    assert.equal(s.ball.owner, owner.id, `unopposed dribble lost at frame ${frame}`);
    const d = Math.hypot(s.ball.x - owner.x, s.ball.z - owner.z);
    assert(d < 2.6, `ball escaped playing distance (${d.toFixed(2)}m)`);
    assert(Math.hypot(s.ball.x - previous.x, s.ball.z - previous.z) < .35, 'a foot touch must roll the ball, not teleport it');
    assert(s.ball.y < .5, 'ordinary running touches should stay low');
    if (frame >= 60) { distances.push(d); leads.push(s.ball.x - owner.x); }
    previous = { ...s.ball };
  });
  return { engine, s, owner, distances, leads, mean: leads.reduce((a, b) => a + b, 0) / leads.length };
}

test('walking dribble keeps a continuous, low ball within reach', () => runningTrace(false));
test('sprint dribble visibly rolls ahead between repeated foot touches', () => {
  const trace = runningTrace(true);
  assert(Math.max(...trace.leads) - Math.min(...trace.leads) > .14, 'sprint ball lead should vary between touches instead of remaining fixed');
});
test('sprinting uses longer touches than walking and C keeps the ball closer', () => {
  const walk = runningTrace(false), sprint = runningTrace(true), shield = runningTrace(true, true);
  assert(sprint.mean > walk.mean + .12, `sprint lead ${sprint.mean.toFixed(2)}m must exceed walk lead ${walk.mean.toFixed(2)}m`);
  assert(shield.mean < sprint.mean - .18, 'C should shorten the ball lead');
  assert(shield.owner.x < sprint.owner.x - 3, 'close control must cost running speed');
});
test('a sprinting right-angle turn regathers the rolling ball without snapping it', () => {
  const { engine, s, owner } = runningTrace(true);
  let previous = { ...s.ball }, maxDistance = 0, ownedFrames = 0;
  advance(engine, 90, { ...neutral(), z: 1, sprint: true }, neutral(), () => {
    maxDistance = Math.max(maxDistance, Math.hypot(s.ball.x - owner.x, s.ball.z - owner.z));
    if (s.ball.owner === owner.id) ownedFrames++;
    assert(Math.hypot(s.ball.x - previous.x, s.ball.z - previous.z) < .4, 'turning cannot reposition the ball instantly');
    previous = { ...s.ball };
  });
  assert(maxDistance < 3, `turning ball should remain recoverable (${maxDistance.toFixed(2)}m)`);
  assert(ownedFrames >= 60, 'an uncontested turn must retain or quickly recover control');
  assert.equal(s.ball.owner, owner.id, 'the dribbler must finish the turn in possession');
});
test('a sprinting full reversal brakes and recovers the ball without a teleport', () => {
  const { engine, s, owner } = runningTrace(true), startX = owner.x;
  let previous = { ...s.ball }, maxDistance = 0, regained = false;
  advance(engine, 120, { ...neutral(), x: -1, sprint: true }, neutral(), frame => {
    maxDistance = Math.max(maxDistance, Math.hypot(s.ball.x - owner.x, s.ball.z - owner.z));
    assert(Math.hypot(s.ball.x - previous.x, s.ball.z - previous.z) < .4, 'reversing cannot reposition the ball instantly');
    if (frame >= 60 && s.ball.owner === owner.id) regained = true;
    previous = { ...s.ball };
  });
  assert(owner.x < startX - 3, 'the player must complete the requested reversal');
  assert(maxDistance < 3.2, `the reversing dribbler must keep the ball recoverable (${maxDistance.toFixed(2)}m)`);
  assert(regained, 'a full unopposed reversal must recover possession');
  assert.equal(s.ball.owner, owner.id, 'the player must finish the reversal with the ball');
});
test('releasing sprint and direction settles the ball at the stopping player', () => {
  const { engine, s, owner } = runningTrace(true);
  advance(engine, 90);
  assert.equal(s.ball.owner, owner.id);
  assert(Math.hypot(s.ball.x - owner.x, s.ball.z - owner.z) < 1.15, 'a stopped player must gather the last running touch');
  assert(Math.hypot(s.ball.vx, s.ball.vz) < 1, 'the controlled ball must settle instead of continuously circling the feet');
});

test('a close standing tackle wins the ball and prevents an immediate automatic steal-back', () => {
  const { engine, s, owner, defender } = fixture();
  Object.assign(defender, { x: s.ball.x + 1.25, z: 0, angle: -Math.PI / 2 });
  engine.step(DT, [neutral(), { ...neutral(), action: action('d') }]);
  let won = s.ball.owner === defender.id;
  advance(engine, 10, neutral(), neutral(), () => { won ||= s.ball.owner === defender.id; });
  assert(won, 'a correctly placed standing tackle should secure possession');
  assert.equal(s.ball.owner, defender.id, 'the dispossessed stationary player must not immediately recatch the ball');
  assert.notEqual(s.ball.owner, owner.id);
});
test('a standing tackle remains active while the defender steps into range', () => {
  const { engine, s, defender } = fixture();
  Object.assign(defender, { x: s.ball.x + 2, z: 0, angle: -Math.PI / 2, vx: -5.5 });
  engine.step(DT, [neutral(), { ...neutral(), x: -1, action: action('d') }]);
  let won = s.ball.owner === defender.id;
  advance(engine, 12, neutral(), { ...neutral(), x: -1 }, () => { won ||= s.ball.owner === defender.id; });
  assert(won, 'a tackle started just outside reach must connect during its approach');
});
test('a standing tackle keeps the defender upright while the tackle is active', () => {
  const { engine, s, defender } = fixture();
  Object.assign(defender, { x: s.ball.x + 3, z: 0, angle: -Math.PI / 2 });
  engine.step(DT, [neutral(), { ...neutral(), action: action('d') }]);
  assert(defender.challenge > 0, 'the standing tackle must have an active attempt');
  assert(defender.anim > 0, 'the foot challenge must animate');
  assert.equal(defender.slide, 0, 'standing D must not trigger the renderer\'s ground-sliding pose');
});
test('a front-on sliding tackle reaches and knocks the ball away', () => {
  const { engine, s, owner, defender } = fixture();
  Object.assign(defender, { x: s.ball.x + 2.1, z: 0, angle: -Math.PI / 2, vx: -4 });
  engine.step(DT, [neutral(), { ...neutral(), x: -1, sprint: true, action: action('a') }]);
  let connected = s.event.kind === 'tackle', separated = s.ball.owner !== owner.id;
  advance(engine, 18, neutral(), { ...neutral(), x: -1 }, () => {
    connected ||= s.event.kind === 'tackle'; separated ||= s.ball.owner !== owner.id;
  });
  assert(connected, 'the slide must connect while its forward motion reaches the ball');
  assert(separated, 'the sliding challenge must dispossess the attacker');
});
test('moving shoulder pressure can win a ball exposed beside the dribbler', () => {
  const { engine, s, owner, defender } = fixture();
  Object.assign(defender, { x: owner.x, z: .95, angle: Math.PI, vz: -3 });
  let won = false;
  advance(engine, 18, neutral(), { ...neutral(), z: -1 }, () => { won ||= s.ball.owner === defender.id; });
  assert(won, 'deliberate close side pressure should be able to take an exposed ball');
});
test('standing nearby without pressure does not automatically dispossess a player', () => {
  const { engine, s, owner, defender } = fixture();
  Object.assign(defender, { x: owner.x, z: .8, angle: Math.PI });
  advance(engine, 18);
  assert.equal(s.ball.owner, owner.id, 'an idle shoulder-neighbour is not an active challenge');
});
test('C shielding protects a ball on the far side from a rear shoulder challenge', () => {
  const { engine, s, owner, defender } = fixture();
  Object.assign(defender, { x: owner.x - .8, z: .2, angle: Math.PI / 2, vx: 3 });
  advance(engine, 10, { ...neutral(), protect: true }, { ...neutral(), x: 1 });
  assert.equal(s.ball.owner, owner.id, 'rear body pressure must respect an actively shielded far-side ball');
});
test('a distant standing or sliding tackle cannot steal the ball', () => {
  for (const key of ['d', 'a']) {
    const { engine, s, owner, defender } = fixture();
    Object.assign(defender, { x: s.ball.x + 5, z: 0, angle: -Math.PI / 2 });
    engine.step(DT, [neutral(), { ...neutral(), action: action(key) }]);
    advance(engine, 10);
    assert.equal(s.ball.owner, owner.id, `${key.toUpperCase()} cannot connect several metres away`);
  }
});
test('defensive tackle buttons cannot dispossess a teammate', () => {
  for (const key of ['d', 'a']) {
    const { engine, s, owner } = fixture(), mate = s.players[8];
    Object.assign(mate, { x: s.ball.x + 1.2, z: 0, angle: -Math.PI / 2 });
    s.selected[0] = mate.id;
    engine.step(DT, [{ ...neutral(), action: action(key) }, neutral()]);
    assert.equal(s.ball.owner, owner.id, 'a teammate challenge cannot release an owned ball');
  }
});
test('a rushing diving goalkeeper gathers a low owned dribble even above 19m/s closing speed', () => {
  const { engine, s, defender: attacker } = fixture(), keeper = s.players[0];
  Object.assign(keeper, { x: -46, z: 0, vx: 8.35, vz: 0, angle: Math.PI / 2, dive: .6, reaction: .8 });
  Object.assign(attacker, { x: -42.55, z: 0, vx: -8.35, vz: 0, angle: -Math.PI / 2 });
  s.selected = [keeper.id, attacker.id];
  Object.assign(s.ball, { owner: attacker.id, x: -44.6, z: 0, y: .12, vx: -11.5, vy: 0, vz: 0, lastTeam: 1 });
  assert(Math.hypot(s.ball.vx - keeper.vx, s.ball.vz - keeper.vz) > 19, 'fixture must reproduce the combined closing speed');
  engine.step(DT, [neutral(), { ...neutral(), x: -1, sprint: true }]);
  assert.equal(s.ball.owner, keeper.id, 'the keeper should smother the dribble instead of misclassifying it as a hard shot');
  assert.equal(s.ball.held, true, 'the low controlled ball must be held in the keeper\'s hands');
});
test('a goal clears pending tackles and dribble animations for the next kickoff', () => {
  const { engine, s } = fixture();
  for (const p of s.players) Object.assign(p, { dribble: .16, challenge: .4, challengeCooldown: .8 });
  Object.assign(s.ball, { owner: -1, x: 52.59, z: 0, y: .3, vx: 20, vy: 0, vz: 0, lock: 1 });
  engine.step(DT, [neutral(), neutral()]);
  assert.deepEqual(s.score, [1, 0]);
  assert.equal(s.restart?.kind, 'KICK OFF');
  for (const p of s.players) for (const key of ['dribble', 'challenge', 'challengeCooldown']) assert.equal(p[key], 0, `${key} must reset for player ${p.id}`);
});
test('a match restored from an older snapshot receives safe dribble and challenge defaults', () => {
  const original = fixture(), snapshot = structuredClone(original.s);
  for (const p of snapshot.players) for (const key of ['dribble', 'challenge', 'challengeCooldown']) delete p[key];
  const restored = new FootballEngine('arsenal', 'man-city');
  restored.restore(snapshot, null);
  for (const p of restored.state.players) for (const key of ['dribble', 'challenge', 'challengeCooldown']) assert.equal(p[key], 0, `${key} must default for player ${p.id}`);
  advance(restored, 20, { ...neutral(), x: 1 });
  assert.equal(restored.state.ball.owner, 9, 'restored dribbling must remain playable');
  for (const p of restored.state.players) for (const key of ['x', 'z', 'vx', 'vz', 'dribble', 'challenge', 'challengeCooldown']) assert(Number.isFinite(p[key]), `${key} must remain finite for player ${p.id}`);
});
function guestDribble(relativeSpeed) {
  const { s, defender: owner } = fixture();
  Object.assign(owner, { x: 0, z: 0, vx: 5, vz: 0, angle: Math.PI / 2 });
  Object.assign(s.ball, { owner: owner.id, x: .7, z: 0, vx: 5 + relativeSpeed, vz: 0, lastTeam: 1 });
  return { snapshot: structuredClone(s), ownerId: owner.id, prediction: new GuestPrediction() };
}
test('the guest sees a possessed ball roll ahead between snapshots and obey the next host touch', () => {
  const { snapshot, ownerId, prediction } = guestDribble(2), original = JSON.stringify(snapshot);
  const first = prediction.frame(snapshot, { ...neutral(), x: 1, seq: 1 }, DT);
  const firstLead = first.ball.x - first.players[ownerId].x;
  let display = first;
  for (let frame = 0; frame < 3; frame++) display = prediction.frame(snapshot, { ...neutral(), x: 1, seq: frame + 2 }, DT);
  const rollingLead = display.ball.x - display.players[ownerId].x;
  assert(rollingLead > firstLead + .05, 'the ball must visibly progress relative to the predicted runner');
  assert.equal(display.ball.owner, ownerId, 'visual rolling cannot invent a possession change');
  assert.equal(JSON.stringify(snapshot), original, 'prediction must not mutate the authoritative snapshot');
  const touched = structuredClone(snapshot); touched.tick++;
  touched.ball.x = touched.players[ownerId].x + .45; touched.ball.vx = touched.players[ownerId].vx;
  const corrected = prediction.frame(touched, { ...neutral(), x: 1, seq: 6 }, DT);
  assert(Math.abs(corrected.ball.x - corrected.players[ownerId].x - .45) < 1e-6, 'a fresh host touch must replace the old rolling estimate');
});
test('guest rolling stops extending during packet silence and preserves the host snapshot', () => {
  for (const relativeSpeed of [1, 4]) {
    const { snapshot, ownerId, prediction } = guestDribble(relativeSpeed), original = JSON.stringify(snapshot);
    let display = prediction.frame(snapshot, { ...neutral(), x: 1, seq: 1 }, DT);
    const firstLead = display.ball.x - display.players[ownerId].x;
    for (let frame = 0; frame < 12; frame++) display = prediction.frame(snapshot, { ...neutral(), x: 1, seq: frame + 2 }, DT);
    const cappedLead = display.ball.x - display.players[ownerId].x;
    assert(cappedLead > firstLead + .08, 'a stale packet should still permit a short visible rolling continuation');
    assert(cappedLead - firstLead <= .201, 'the visual roll must stay within 20cm of the host ball offset');
    if (relativeSpeed === 1) assert(cappedLead - firstLead <= .101, 'slow rolling must stop extending after 100ms');
    for (let frame = 0; frame < 90; frame++) {
      display = prediction.frame(snapshot, { ...neutral(), x: 1, seq: frame + 20 }, DT);
      assert(Math.abs(display.ball.x - display.players[ownerId].x - cappedLead) < 1e-6, 'packet silence cannot keep stretching the ball away from its owner');
      assert.equal(display.ball.owner, snapshot.ball.owner);
      assert.deepEqual(display.score, snapshot.score);
    }
    assert.equal(JSON.stringify(snapshot), original, 'long prediction must leave received state unchanged');
  }
});

console.log(`\n${passed} dribbling and challenge checks passed, ${failed} failed.`);
if (failed) process.exitCode = 1;
