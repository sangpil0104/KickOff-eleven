import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Keep the rules suite isolated from running dev servers and other test bundles.
async function bundle(entry) {
  const result = await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', write: false });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}
const [{ FootballEngine, neutral }, { GuestPrediction }] = await Promise.all([
  bundle('lib/game/engine.ts'), bundle('lib/game/prediction.ts'),
]);
const DT = 1 / 60, EPS = 1e-6;
let passed = 0, failed = 0, actionId = 10000;
function test(name, check) {
  try { check(); passed++; console.log(`PASS ${name}`); }
  catch (error) { failed++; console.error(`FAIL ${name}: ${error.message}`); }
}
function near(actual, expected, message, tolerance = EPS) {
  assert(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`);
}
const direction = (team, half) => (team === 0 ? 1 : -1) * (half === 1 ? 1 : -1);
const inputsFor = (team, input) => team === 0 ? [input, neutral()] : [neutral(), input];
const action = (key, restartId, extra = {}) => ({ id: ++actionId, key, power: .5, q: false, z: false, restartId, ...extra });
function inPlay(half = 1) {
  const engine = new FootballEngine('arsenal', 'man-city');
  Object.assign(engine.state, { half, freeze: 0, restart: null, periodStarted: true, clock: half === 1 ? 20 : 200 });
  for (const p of engine.state.players) Object.assign(p, {
    x: (p.team ? 1 : -1) * (5 + p.index * 1.6), z: p.index % 2 ? 27 : -27,
    vx: 0, vz: 0, slide: 0, touch: 0, reaction: 0, save: 0, dive: 0,
  });
  Object.assign(engine.state.ball, { owner: -1, held: false, pass: null, x: 0, y: .11, z: 0, vx: 0, vy: 0, vz: 0, lock: 0 });
  return engine;
}
function goalkeeperScene(team, half, selected = false) {
  const engine = inPlay(half), s = engine.state, dir = direction(team, half);
  const keeper = s.players[team * 11], attacker = s.players[(1 - team) * 11 + 9];
  Object.assign(keeper, { x: -49 * dir, z: 0, angle: dir * Math.PI / 2 });
  Object.assign(attacker, { x: -40 * dir, z: 0, angle: -dir * Math.PI / 2 });
  s.selected[1 - team] = attacker.id;
  if (selected) s.selected[team] = keeper.id;
  Object.assign(s.ball, { owner: attacker.id, x: attacker.x - dir * .55, z: 0, lastTeam: 1 - team });
  return { engine, keeper, attacker, dir };
}

for (const half of [1, 2]) for (const team of [0, 1]) test(`half ${half} keeper ${team} closes, dives, holds against tackles, and distributes`, () => {
  const { engine, keeper, attacker, dir } = goalkeeperScene(team, half), s = engine.state;
  const start = keeper.x; let dived = false, caught = false;
  for (let frame = 0; frame < 180; frame++) {
    engine.step(DT, inputsFor(1 - team, { ...neutral(), x: -dir, sprint: true, seq: frame + 1 }));
    dived ||= keeper.dive > 0;
    if (s.ball.held && s.ball.owner === keeper.id) { caught = true; break; }
  }
  assert((keeper.x - start) * dir > 1, 'keeper must automatically leave the goal line');
  assert(dived, 'keeper must dive before or when gathering the dribble');
  assert(caught, 'keeper must gather the nearby low dribble within three seconds');
  assert.deepEqual(s.score, [0, 0], 'smothering the dribble must prevent a goal');
  assert.equal(s.selected[team], keeper.id, 'the keeper must be available for distribution');
  // Repeated challenges include the time after the dive animation has ended.
  for (let frame = 0; frame < 65; frame++) {
    Object.assign(attacker, { x: s.ball.x + dir * .45, z: s.ball.z, vx: 0, vz: 0 });
    engine.step(DT, inputsFor(1 - team, { ...neutral(), x: -dir, sprint: true, press: true,
      action: action(frame % 2 ? 'd' : 'a', s.restartId) }));
    assert.equal(s.ball.owner, keeper.id, 'an opponent cannot steal a ball held by the keeper');
    assert.equal(s.ball.held, true, 'hand possession must outlast the diving animation');
  }
  Object.assign(attacker, { x: 0, z: 25, vx: 0, vz: 0 });
  Object.assign(s.players[team * 11 + 6], { x: keeper.x + dir * 13, z: 7, vx: 0, vz: 0 });
  const before = { x: s.ball.x, z: s.ball.z };
  engine.step(DT, inputsFor(team, { ...neutral(), action: action('s', s.restartId, { aimX: dir, aimZ: 0 }) }));
  assert.equal(s.ball.held, false, 'distribution must release hand possession');
  assert.equal(s.ball.owner, -1, 'a distribution must become a travelling ball');
  assert.equal(s.ball.lastTeam, team);
  assert(Math.hypot(s.ball.x - before.x, s.ball.z - before.z) > .05, 'the distributed ball must actually move');
});

test('a selected idle goalkeeper also automatically closes a dribbler', () => {
  const { engine, keeper, dir } = goalkeeperScene(1, 2, true), start = keeper.x;
  for (let frame = 0; frame < 20; frame++) engine.step(DT, [neutral(), neutral()]);
  assert((keeper.x - start) * dir > .5, 'selection alone must not disable automatic closing');
});

test('hard shots are still parried and high balls outside the area are not caught', () => {
  const engine = inPlay(), p = engine.state.players[0], b = engine.state.ball;
  Object.assign(p, { x: -47, z: 0, angle: Math.PI / 2 });
  Object.assign(b, { x: -45.9, z: 0, y: 1.2, vx: -30, vy: 0, vz: 0 });
  engine.step(DT, [neutral(), neutral()]);
  assert(p.save > 0, 'hard shot must trigger a save'); assert.equal(b.held, false); assert(b.vx > 0, 'hard shot must rebound from the keeper');
  const outside = inPlay(), g = outside.state.players[0];
  Object.assign(g, { x: -34, z: 0 });
  Object.assign(outside.state.ball, { x: -33.5, z: 0, y: 2, vx: -2 });
  outside.step(DT, [neutral(), neutral()]);
  assert.equal(outside.state.ball.held, false); assert.notEqual(outside.state.ball.owner, g.id);
});

function makeRestart(kind, team = 0, half = 1) {
  const engine = inPlay(half), s = engine.state;
  if (kind === 'INITIAL') return new FootballEngine('arsenal', 'man-city');
  if (kind === 'GOAL') {
    const side = direction(1 - team, half);
    Object.assign(s.ball, { x: side * 52.59, z: 0, y: .3, vx: side * 20, lastTeam: 1 - team });
  } else if (kind === 'THROW IN') {
    Object.assign(s.ball, { x: 8, z: 34.08, vx: 0, vz: 6, lastTeam: 1 - team });
  } else {
    const side = kind === 'CORNER' ? direction(team, half) : -direction(team, half);
    Object.assign(s.ball, { x: side * 52.59, z: 10, vx: side * 20, lastTeam: 1 - team });
  }
  engine.step(DT, [neutral(), neutral()]);
  assert.equal(s.restart?.kind, kind === 'GOAL' ? 'KICK OFF' : kind, 'fixture must trigger the actual restart');
  assert.equal(s.restart.team, team);
  return engine;
}
function assertLegal(state, label = '') {
  const r = state.restart; assert(r, `${label}: restart must still be pending`);
  for (const p of state.players) {
    const dir = direction(p.team, state.half);
    if (p.id === r.taker) {
      near(p.x, r.x - dir * .55, `${label}: taker x`); near(p.z, r.z, `${label}: taker z`);
      near(p.vx, 0, `${label}: taker vx`); near(p.vz, 0, `${label}: taker vz`); continue;
    }
    if (r.kind === 'KICK OFF') assert(p.x * dir <= EPS, `${label}: player ${p.id} crossed the halfway line`);
    if (p.team === r.team) continue;
    if (r.kind === 'GOAL KICK') {
      const inside = p.x * direction(r.team, state.half) < -36 && Math.abs(p.z) < 20.16;
      assert(!inside, `${label}: opponent ${p.id} entered the penalty area`);
    } else {
      const radius = r.kind === 'THROW IN' ? 2 : 9.15;
      assert(Math.hypot(p.x - r.x, p.z - r.z) >= radius - EPS, `${label}: opponent ${p.id} breached ${radius}m`);
    }
  }
}
function assertBallWaiting(state, expected) {
  for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz']) near(state.ball[key], expected[key], `waiting ball ${key}`);
  assert.equal(state.ball.owner, expected.owner, 'ball remains with the designated taker');
  assert.equal(state.ball.held, false, 'a goal kick is a placed ball, not a keeper catch');
}

const restarts = [{ kind: 'INITIAL', team: 0, half: 1 }];
for (const half of [1, 2]) for (const team of [0, 1]) for (const kind of ['GOAL', 'THROW IN', 'CORNER', 'GOAL KICK']) restarts.push({ kind, team, half });
for (const { kind, team, half } of restarts) test(`${kind}, team ${team}, half ${half}: countdown and waiting prevent movement, pressure, tackles and steals`, () => {
  const engine = makeRestart(kind, team, half), s = engine.state, r = s.restart, ball = { ...s.ball };
  assertLegal(s, 'initial placement');
  const opponent = s.players[(1 - team) * 11 + 9], keeper = s.players[(1 - team) * 11];
  s.selected[1 - team] = opponent.id;
  // Re-project old pre-whistle positions before resolving actions or collisions.
  Object.assign(opponent, { x: r.x + .05, z: r.z, vx: -8, vz: 0, slide: .6 });
  Object.assign(keeper, { x: r.x + .1, z: r.z + .1, vx: -8, vz: 0 });
  const frames = Math.ceil(s.freeze / DT) + 65;
  for (let frame = 0; frame < frames; frame++) {
    const dx = r.x - opponent.x, dz = r.z - opponent.z, distance = Math.hypot(dx, dz) || 1;
    const attacking = { ...neutral(), x: dx / distance, z: dz / distance, sprint: true, press: true, keeper: true,
      action: action(frame % 2 ? 'd' : 'a', s.restartId) };
    const inputs = inputsFor(1 - team, attacking);
    inputs[team] = { ...neutral(), x: direction(team, s.half), z: -.5, sprint: true, press: true, keeper: true };
    engine.step(DT, inputs);
    assertLegal(s, `frame ${frame}`); assertBallWaiting(s, ball);
  }
  assert.equal(s.freeze, 0, 'restriction must remain after the countdown has finished');
});

for (const kind of ['GOAL', 'THROW IN', 'CORNER', 'GOAL KICK']) test(`${kind}: body separation cannot push an opponent through the restriction`, () => {
  const engine = makeRestart(kind), s = engine.state, r = s.restart; s.freeze = 0;
  const a = s.players[20], b = s.players[19]; s.selected[1] = a.id;
  if (r.kind === 'GOAL KICK') {
    Object.assign(a, { x: -35.99, z: 0, vx: 0, vz: 0 });
    Object.assign(b, { x: -35.8, z: 0, vx: 0, vz: 0 });
  } else {
    let x = -r.x, z = -r.z; if (r.kind === 'KICK OFF') { x = 1; z = 0; }
    const length = Math.hypot(x, z) || 1, radius = r.kind === 'THROW IN' ? 2 : 9.15;
    x /= length; z /= length;
    Object.assign(a, { x: r.x + x * (radius + .001), z: r.z + z * (radius + .001), vx: 0, vz: 0 });
    Object.assign(b, { x: r.x + x * (radius + .18), z: r.z + z * (radius + .18), vx: 0, vz: 0 });
  }
  assert(Math.hypot(a.x - b.x, a.z - b.z) < .58, 'fixture must contain a real shoulder overlap');
  engine.step(DT, [neutral(), neutral()]); assertLegal(s);
});

for (const team of [0, 1]) for (const kind of ['GOAL', 'THROW IN', 'CORNER', 'GOAL KICK']) test(`${kind}, team ${team}: kick and opponent slide in the same frame release normally`, () => {
  const engine = makeRestart(kind, team), s = engine.state, r = s.restart; s.freeze = 0;
  let dx = -r.x, dz = -r.z; if (!dx && !dz) dx = direction(team, s.half);
  const length = Math.hypot(dx, dz); dx /= length; dz /= length;
  const opponent = s.players[(1 - team) * 11 + 9]; s.selected[1 - team] = opponent.id;
  // At a throw-in, a legal 2m approach is already within the 2.4m slide reach.
  if (kind === 'THROW IN') Object.assign(opponent, { x: r.x + dx * 2.001, z: r.z + dz * 2.001, vx: 0, vz: 0 });
  const inputs = inputsFor(team, { ...neutral(), action: action('s', s.restartId, { aimX: dx, aimZ: dz }) });
  inputs[1 - team] = { ...neutral(), action: action('a', s.restartId) };
  engine.step(DT, inputs);
  assert.equal(s.restart, null, 'a legal kick must finish the protected restart');
  assert.equal(s.event.kind, 'kick', 'the other side must not replace the kick with a same-frame tackle');
  assert.equal(s.ball.lastTeam, team); assert.equal(s.ball.held, false);
  assert(Math.hypot(s.ball.x - r.x, s.ball.z - r.z) > .05, 'ball must travel after the legal restart');
});

for (const kind of ['GOAL', 'THROW IN', 'CORNER', 'GOAL KICK']) test(`guest ${kind}: held prediction cannot cross a restart restriction`, () => {
  const engine = makeRestart(kind), snapshot = structuredClone(engine.state); snapshot.freeze = 0;
  const r = snapshot.restart, p = snapshot.players[20]; snapshot.selected[1] = p.id;
  if (r.kind === 'GOAL KICK') Object.assign(p, { x: -35.9, z: 0 });
  else {
    let dx = -r.x, dz = -r.z; if (!dx && !dz) dx = 1;
    const d = Math.hypot(dx, dz), radius = r.kind === 'THROW IN' ? 2 : 9.15;
    Object.assign(p, { x: r.x + dx / d * (radius + .01), z: r.z + dz / d * (radius + .01) });
  }
  const unchanged = JSON.stringify(snapshot), prediction = new GuestPrediction();
  for (let frame = 0; frame < 45; frame++) {
    const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz);
    const display = prediction.frame(snapshot, { ...neutral(), x: dx / d, z: dz / d, sprint: true, press: true, keeper: true, seq: frame + 1 }, DT);
    assertLegal(display, `guest frame ${frame}`); assertBallWaiting(display, snapshot.ball);
  }
  assert.equal(JSON.stringify(snapshot), unchanged, 'prediction must never edit the received snapshot');
});

for (const kind of ['GOAL', 'THROW IN', 'CORNER', 'GOAL KICK']) test(`guest ${kind}: interpolating legal remote positions does not enter the forbidden area`, () => {
  const engine = makeRestart(kind), before = structuredClone(engine.state); before.freeze = 0;
  const r = before.restart, remote = before.players[21];
  let first, second;
  if (r.kind === 'KICK OFF') { first = [3, 9]; second = [3, -9]; }
  else if (r.kind === 'THROW IN') { first = [r.x - 1.8, r.z - .9]; second = [r.x + 1.8, r.z - .9]; }
  else if (r.kind === 'CORNER') { first = [r.x - 9.3, r.z]; second = [r.x, r.z - 9.3]; }
  else { first = [-35.9, 19]; second = [-40, 20.5]; }
  Object.assign(remote, { x: first[0], z: first[1] }); assertLegal(before, 'legal first snapshot');
  const prediction = new GuestPrediction(); prediction.frame(before, neutral(), DT);
  const after = structuredClone(before); after.tick++;
  Object.assign(after.players[remote.id], { x: second[0], z: second[1] }); assertLegal(after, 'legal second snapshot');
  const unchanged = JSON.stringify(after);
  for (let frame = 0; frame < 20; frame++) assertLegal(prediction.frame(after, neutral(), DT), `interpolation frame ${frame}`);
  assert.equal(JSON.stringify(after), unchanged);
});

test('guest restart taker and protected ball remain fixed between snapshots', () => {
  const engine = makeRestart('GOAL KICK', 1), snapshot = structuredClone(engine.state); snapshot.freeze = 0;
  const prediction = new GuestPrediction();
  for (let frame = 0; frame < 40; frame++) {
    const display = prediction.frame(snapshot, { ...neutral(), x: 1, z: 1, sprint: true, seq: frame + 1 }, DT);
    assertLegal(display); assertBallWaiting(display, snapshot.ball);
  }
});

test('initial countdown contributes neither played time nor added time', () => {
  const engine = new FootballEngine('arsenal', 'man-city');
  for (let frame = 0; frame < 180; frame++) engine.step(DT, [neutral(), neutral()]);
  near(engine.state.clock, 0, 'initial clock'); assert.deepEqual(engine.state.stoppage, [0, 0]);
  assert.deepEqual(engine.state.addedTime, [0, 0]);
});

test('restart countdown and post-countdown waiting both accumulate lost playing time once', () => {
  const engine = makeRestart('THROW IN'), s = engine.state;
  Object.assign(s, { clock: 30, stoppage: [0, 0], addedTime: [0, 0], periodStarted: true });
  for (let frame = 0; frame < 150; frame++) engine.step(DT, [neutral(), neutral()]);
  near(s.clock, 32.5, 'clock during dead-ball time'); near(s.stoppage[0], 2.5, 'lost time includes countdown and waiting');
  assert(s.restart, 'a countdown alone must not put the ball into play'); assert.equal(s.half, 1);
});

test('a stoppage crossing 45 minutes extends the allowance and the halftime break is excluded', () => {
  const engine = makeRestart('THROW IN'), s = engine.state;
  Object.assign(s, { clock: 179.99, freeze: .04, stoppage: [5.2, 0], addedTime: [0, 0], periodStarted: true });
  engine.step(.05, [neutral(), neutral()]);
  // The whole step is stopped when it begins inside the countdown, including its final partial frame.
  near(s.clock, 180.04, 'crossing clock'); near(s.addedTime[0], 8.04, 'rounded minimum plus loss after announcement');
  assert.equal(s.half, 1, 'the whistle cannot interrupt a pending restart');
  engine.step(.01, [neutral(), neutral()]); near(s.addedTime[0], 8.05, 'continued waiting extends added time exactly');
  engine.step(DT, [{ ...neutral(), action: action('s', s.restartId, { aimX: 0, aimZ: -1 }) }, neutral()]);
  assert.equal(s.restart, null);
  // A stationary central ball isolates the clock from further touchline restarts.
  Object.assign(s.players[9], { x: 0, z: 0, vx: 0, vz: 0 }); s.selected[0] = 9;
  Object.assign(s.ball, { owner: 9, held: false, pass: null, x: .55, z: 0, y: .11, vx: 0, vy: 0, vz: 0 });
  for (let frame = 0; frame < 700 && s.half === 1; frame++) engine.step(DT, [neutral(), neutral()]);
  assert.equal(s.half, 2, 'half must finish after its allowance has actually been played');
  near(s.addedTime[0], 8.05, 'a running added-time clock must not count the loss twice');
  const nextPeriodClock = s.clock;
  for (let frame = 0; frame < 240; frame++) engine.step(DT, [neutral(), neutral()]);
  near(s.clock, nextPeriodClock, 'halftime countdown must not advance second-half clock'); near(s.stoppage[1], 0, 'halftime break is not second-half stoppage');
});

test('full time waits for second-half added time and then ends exactly once', () => {
  const engine = makeRestart('THROW IN', 0, 2), s = engine.state;
  Object.assign(s, { clock: 359.95, freeze: .1, stoppage: [0, 6.1], addedTime: [0, 0], periodStarted: true });
  engine.step(.05, [neutral(), neutral()]); engine.step(.05, [neutral(), neutral()]);
  near(s.clock, 360.05, '90-minute crossing'); near(s.addedTime[1], 8.05, 'second-half allowance'); assert.equal(s.ended, false);
  engine.step(DT, [{ ...neutral(), action: action('s', s.restartId, { aimX: 0, aimZ: -1 }) }, neutral()]);
  assert.equal(s.restart, null);
  const end = 360 + s.addedTime[1]; s.clock = end - .01;
  engine.step(.02, [neutral(), neutral()]); assert.equal(s.ended, true); near(s.clock, end, 'final clock');
  const final = JSON.stringify(s); engine.step(.05, [neutral(), neutral()]); assert.equal(JSON.stringify(s), final, 'full-time state must stop changing');
});

console.log(`\n${passed} match-rules checks passed, ${failed} failed.`);
if (failed) process.exitCode = 1;
