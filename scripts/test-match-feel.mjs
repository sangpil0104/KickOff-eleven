import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

await build({
  entryPoints: ['lib/game/engine.ts', 'lib/clubs.ts'],
  outdir: '.tools/match-feel',
  bundle: true, platform: 'node', format: 'esm', outExtension: { '.js': '.mjs' },
});
const { FootballEngine, neutral } = await import('../.tools/match-feel/game/engine.mjs');
const { CLUBS } = await import('../.tools/match-feel/clubs.mjs');
const dt = 1 / 60;
const idle = () => [neutral(), neutral()];

// Play the actual 22-player simulation until the first claim. Do not count a
// later recovery after a turnover or an out-of-play restart as a reception.
function firstClaim(engine, context, seconds = 4) {
  const { ball } = engine.state;
  let peak = ball.y;
  for (let frame = 0; frame < seconds * 60 && ball.owner < 0; frame++) {
    engine.step(dt, idle());
    peak = Math.max(peak, ball.y);
  }
  assert.equal(engine.state.restart, null, `${context} ball left the field`);
  assert(ball.owner >= 0, `${context} no claim within ${seconds}s`);
  return { player: engine.state.players[ball.owner], peak };
}

function openPlay() {
  const engine = new FootballEngine('arsenal', 'man-city');
  Object.assign(engine.state, { restart: null, freeze: 0, periodStarted: true });
  engine.state.ball.lock = 0;
  return engine;
}

function isolatedPlay() {
  const engine = openPlay();
  // Keep other teammates behind the passer and clear of the passing lane.
  for (const p of engine.state.players) Object.assign(p, { x: -50 + p.index, z: p.team ? -30 : 30 });
  return engine;
}

for (const [label, key, modifier] of [
  ['S', 's'], ['Z+S', 's', 'z'], ['W', 'w'], ['A', 'a'], ['Q+W', 'w', 'q'],
]) {
  for (const power of [.15, .5, 1]) {
    test(`${label} power ${power} reaches an unmarked receiver at different ranges`, () => {
      for (const range of [4, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40]) {
        const engine = isolatedPlay();
        const { players, ball, selected } = engine.state;
        Object.assign(players[9], { x: -10, z: 0 });
        Object.assign(players[8], { x: -10 + range, z: 0 });
        Object.assign(ball, { x: -10 + .55, z: 0, owner: 9 });
        const action = { id: 1, key, power, aimX: 1, aimZ: 0, q: modifier === 'q', z: modifier === 'z' };
        engine.step(dt, [{ ...neutral(), action }, neutral()]);
        assert.equal(selected[0], 8, `${range}m target selection`);
        const { player, peak } = firstClaim(engine, `${range}m`);
        assert.equal(player.id, 8, `${range}m first receiver`);
        if (key === 'w' && range >= 8) assert(player.x > -10 + range + 1, `${range}m receiver ran into space`);
        if (range >= 15 && (key === 'a' || action.q)) assert(peak > 1.05, `${range}m loft cleared foot height`);
        for (let frame = 0; frame < 30; frame++) engine.step(dt, idle());
        assert.equal(ball.owner, 8, `${range}m first touch did not settle`);
      }
    });
  }
}

for (const q of [false, true]) {
  test(`full-power diagonal ${q ? 'Q+W' : 'W'} leads the runner without outrunning them`, () => {
    const engine = isolatedPlay();
    const { players, ball } = engine.state;
    Object.assign(players[9], { x: -10, z: 0 });
    Object.assign(players[8], { x: 4, z: 14 });
    Object.assign(ball, { x: -10 + .55, z: 0, owner: 9 });
    const action = { id: 1, key: 'w', power: 1, aimX: 1, aimZ: 1, q, z: false };
    engine.step(dt, [{ ...neutral(), action }, neutral()]);
    const { player } = firstClaim(engine, 'diagonal through ball');
    assert.equal(player.id, 8);
    assert(player.x > 5, 'runner advanced beyond starting position');
  });
}

for (const [x, z] of [[0, 33.5], [30, -33.5], [-50, 26], [18, 32], [28, 31.5]]) {
  test(`off-ball players can recover a stationary ball near the boundary at (${x}, ${z})`, () => {
    const engine = openPlay();
    Object.assign(engine.state.ball, { owner: -1, x, z });
    const { player } = firstClaim(engine, 'loose ball', 8);
    assert.equal(engine.state.selected[player.team], player.id);
    assert(Math.hypot(player.x - x, player.z - z) < 1.2, 'winner reached the ball');
  });
}

test('a stationary face-off cannot generate repeated passive tackles', () => {
  const engine = isolatedPlay();
  const { players, ball } = engine.state;
  Object.assign(players[9], { x: -.55, z: 0 });
  Object.assign(players[20], { x: .55, z: 0 });
  const start = engine.state.event.id;
  let changes = 0, lastOwner = ball.owner;
  for (let frame = 0; frame < 240; frame++) {
    engine.step(dt, idle());
    if (ball.owner >= 0 && ball.owner !== lastOwner) {
      lastOwner = ball.owner;
      changes++;
    }
  }
  assert(ball.owner >= 0, 'possession settled');
  assert(changes <= 2, `${changes} changes of owner in four seconds`);
  // Multiple collisions can resolve within a frame, hiding rapid turnovers.
  assert(engine.state.event.id - start <= 2, 'repeat contacts emitted extra events');
});

test('unattended open play after a short kickoff avoids instant return tackles', () => {
  const engine = new FootballEngine('man-utd', 'man-city');
  const state = engine.state;
  state.freeze = 0;
  const action = { id: 1, key: 's', power: .15, q: false, z: false };
  engine.step(dt, [{ ...neutral(), action }, neutral()]);
  firstClaim(engine, 'kickoff');
  let lastTackle = -60;
  for (let frame = 0; frame < 15 * 60; frame++) {
    const previous = state.event.id;
    engine.step(dt, idle());
    if (state.event.id === previous || state.event.kind !== 'tackle') continue;
    assert.equal(state.event.id, previous + 1, 'multiple turnovers during one physics step');
    assert(frame - lastTackle >= 6, 'consecutive passive turnovers within 100ms');
    lastTackle = frame;
  }
});

test('a deliberate standing tackle can still win an exposed ball', () => {
  const engine = isolatedPlay();
  const { players, ball } = engine.state;
  Object.assign(players[9], { x: -.55, z: 0 });
  Object.assign(players[20], { x: 1.2, z: 0 });
  engine.step(dt, [neutral(), { ...neutral(), action: { id: 1, key: 'd', power: .5, q: false, z: false } }]);
  assert.equal(ball.owner, 20);
});

test('a stopped dribbler closes the last step to a ball beyond foot reach',()=>{
  const engine=isolatedPlay(),{players,ball}=engine.state;
  Object.assign(players[9],{x:0,z:0});
  Object.assign(ball,{x:2,z:0,owner:9});
  for(let frame=0;frame<60;frame++)engine.step(dt,idle());
  assert.equal(ball.owner,9);
  assert(players[9].x>.2);
  assert(Math.hypot(players[9].x-ball.x,players[9].z-ball.z)<1);
});

test('re-pressing forward to sprint just before kickoff reception keeps the meeting point',()=>{
  const engine = new FootballEngine('arsenal','man-city');
  const state = engine.state;
  state.freeze=0;
  const controls=idle();
  controls[0].action={id:1,key:'s',aimX:1,aimZ:0,power:.15,q:false,z:false};
  engine.step(dt,controls);
  const receiver=state.selected[0];
  for(let frame=0;frame<150&&state.ball.owner<0;frame++){
    engine.step(dt,[frame<32?neutral():{...neutral(),x:1,sprint:true},neutral()]);
  }
  assert.equal(state.ball.owner,receiver);
  const player=state.players[receiver],x=player.x;
  for(let frame=0;frame<20;frame++)engine.step(dt,[{...neutral(),x:1,sprint:true},neutral()]);
  assert(player.x>x+1,'sprint resumes after first touch');
});

// Exercise each club as both the starting team and the visitors after a goal.
for (const {id: club} of CLUBS) {
  for (const team of [0, 1]) {
    test(`${club} team ${team} kickoff S reaches the selected teammate with or without directional aim`, () => {
      for (const aimX of [-1,0,1]) for (const aimZ of [-1,0,1]) for (const power of [.15,.5,1]) {
        const opponent = club === 'man-city' ? 'arsenal' : 'man-city';
        const engine = team ? new FootballEngine(opponent, club) : new FootballEngine(club, opponent);
        const state = engine.state;
        if (team) {
          Object.assign(state, { freeze: 0, restart: null });
          Object.assign(state.ball, { owner: -1, x: 52.59, vx: 20, y: .3 });
          engine.step(dt, idle());
          assert.equal(state.score[0], 1);
        }
        state.freeze = 0;
        const taker = state.restart.taker;
        const inputs = idle();
        inputs[team].action = { id: 1, key: 's', power, q: false, z: false, aimX, aimZ };
        engine.step(dt, inputs);
        const receiver = state.selected[team];
        assert.notEqual(receiver, taker, `no teammate chosen for aim (${aimX}, ${aimZ})`);
        const { player } = firstClaim(engine, `aim (${aimX}, ${aimZ})`);
        assert.equal(player.team, team);
        assert.equal(player.id, receiver, `aim (${aimX}, ${aimZ}) must reach the intended teammate`);
        assert.equal(state.selected[team], player.id, 'control follows the teammate who takes possession');
      }
    });
  }
}
