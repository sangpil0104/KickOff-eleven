import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
await mkdir('.tools', { recursive: true });
await build({ entryPoints: ['lib/game/engine.ts'], outfile: '.tools/gameplay-engine.mjs', bundle: true, platform: 'node', format: 'esm' });
await build({ entryPoints: ['lib/game/prediction.ts'], outfile: '.tools/gameplay-prediction.mjs', bundle: true, platform: 'node', format: 'esm' });
await build({ entryPoints: ['lib/game/controls.ts'], outfile: '.tools/gameplay-controls.mjs', bundle: true, platform: 'node', format: 'esm' });
const { FootballEngine, neutral } = await import('../.tools/gameplay-engine.mjs');
const { GuestPrediction } = await import('../.tools/gameplay-prediction.mjs');
const { MatchKeys } = await import('../.tools/gameplay-controls.mjs');
let count = 0, failed = 0;
function test(name, fn) { try { fn(); count++; console.log(`PASS ${name}`); } catch (error) { failed++; console.error(`FAIL ${name}: ${error.message}`); } }
function fixture(x = 15, z = 8) {
  const engine = new FootballEngine('arsenal', 'man-city');
  engine.state.freeze = 0;
  engine.state.restart = null; engine.state.periodStarted = true;
  for (const p of engine.state.players) Object.assign(p, { x: p.team ? 45 : -45, z: 25 + p.index * .7, vx: 0, vz: 0, touch: 0 });
  Object.assign(engine.state.players[9], { x: 0, z: 0 });
  Object.assign(engine.state.players[8], { x, z });
  Object.assign(engine.state.ball, { x: .55, y: .11, z: 0, owner: 9, vx: 0, vy: 0, vz: 0, lock: 0 });
  engine.state.selected = [9, 20];
  return engine;
}
function passAndReceive({ power = .5, held = false, x = 15, z = 8, key = 's', driven = false } = {}) {
  const engine = fixture(x, z), controls = { ...neutral(), x: 1, action: { id: 1, key, power, q: false, z: driven } };
  engine.step(1 / 60, [controls, neutral()]);
  assert.equal(engine.state.selected[0], 8, 'receiver selected');
  let received = false;
  for (let frame = 0; frame < 240; frame++) {
    engine.step(1 / 60, [{ ...neutral(), x: held ? 1 : 0 }, neutral()]);
    if (engine.state.ball.owner === 8) { received = true; break; }
  }
  assert(received, 'pass must reach the intended receiver within four seconds');
  for (let frame = 0; frame < 30; frame++) engine.step(1 / 60, [neutral(), neutral()]);
  assert.equal(engine.state.ball.owner, 8, 'first touch must retain possession');
  const p = engine.state.players[8], b = engine.state.ball;
  assert(Math.hypot(p.x - b.x, p.z - b.z) < 1.6, 'ball settles within playing reach');
}
for (const power of [.15, .5, 1]) for (const held of [false, true]) test(`S pass power ${power}, aim ${held ? 'held' : 'released'} is received and controlled`, () => passAndReceive({ power, held }));
test('driven Z+S pass is cushioned instead of reflected like a shot', () => passAndReceive({ power: 1, driven: true }));
test('diagonal pass is aimed from the ball, including its foot offset', () => passAndReceive({ x: 12, z: 16 }));
test('W through pass reaches the receiver running into space', () => passAndReceive({ key: 'w', held: true }));
test('new directional input immediately overrides reception assistance', () => {
  const engine = fixture();
  engine.step(1 / 60, [{ ...neutral(), x: 1, action: { id: 1, key: 's', power: .5, q: false, z: false } }, neutral()]);
  const p = engine.state.players[8], before = p.z;
  for (let frame = 0; frame < 24; frame++) engine.step(1 / 60, [{ ...neutral(), z: -1 }, neutral()]);
  assert(p.z < before - 1, 'receiver must follow the newly chosen direction');
});
function assertKickoff(engine, team) {
  const { players, ball, selected } = engine.state;
  assert.equal(ball.owner, team * 11 + 9);
  assert.equal(selected[team], ball.owner);
  assert.equal(ball.x, 0); assert.equal(ball.z, 0);
  for (const p of players) {
    assert(p.x * engine.direction(p.team) <= 0, `player ${p.id} must be in own half`);
    if (p.team !== team) assert(Math.hypot(p.x, p.z) >= 9.15, `opponent ${p.id} must be outside centre circle`);
    assert.equal(p.vx, 0); assert.equal(p.vz, 0);
    for (const key of ['anim', 'slide', 'touch', 'reaction', 'save', 'diveDirection']) assert.equal(p[key], 0, `${key} resets for player ${p.id}`);
  }
}
test('initial kickoff puts all 22 players in legal starting positions', () => assertKickoff(new FootballEngine('arsenal', 'man-city'), 0));
for (const half of [1, 2]) for (const scored of [0, 1]) test(`half ${half}, team ${scored} goal resets all positions and animation states`, () => {
  const engine = fixture(); engine.state.half = half;
  for (const p of engine.state.players) Object.assign(p, { anim: .8, slide: .2, touch: .4, reaction: .6, save: .5, diveDirection: 1 });
  const side = engine.direction(scored);
  Object.assign(engine.state.ball, { owner: -1, x: side * 52.59, z: 0, y: .3, vx: side * 20, vy: 0, vz: 0, lock: 1 });
  engine.step(1 / 60, [neutral(), neutral()]);
  assert.equal(engine.state.score[scored], 1);
  assertKickoff(engine, 1 - scored);
});
test('second-half kickoff resets every player after switching sides', () => {
  const engine = fixture(); engine.state.clock = 179.999;
  engine.step(1 / 60, [neutral(), neutral()]);
  assert.equal(engine.state.half, 2); assertKickoff(engine, 1);
});
test('guest snaps to reset positions even when all celebration packets are missed', () => {
  const engine = fixture(), prediction = new GuestPrediction(), before = structuredClone(engine.state);
  before.players[8].x = 40;
  prediction.frame(before, neutral(), 1 / 60);
  Object.assign(engine.state.ball, { owner: -1, x: 52.59, z: 0, y: .3, vx: 20, vy: 0, vz: 0, lock: 1 });
  engine.step(1 / 60, [neutral(), neutral()]);
  const after = structuredClone(engine.state); after.freeze = 0;
  after.event = { id: 123, kind: 'kick', text: 'PASS', team: 1 };
  const display = prediction.frame(after, neutral(), 1 / 60);
  assert.equal(display.players[8].x, after.players[8].x);
  assert.equal(display.players[8].z, after.players[8].z);
});
test('pass pressed during celebration does not fire after the countdown', () => {
  const engine = new FootballEngine('arsenal', 'man-city'); engine.state.freeze = .02;
  const input = { ...neutral(), action: { id: 77, key: 's', power: .5, q: false, z: false } };
  for (let frame = 0; frame < 4; frame++) engine.step(1 / 60, [input, neutral()]);
  assert.equal(engine.state.ball.owner, 9);
});
for(const order of [['arrowright','s'],['s','arrowright']])test(`rapid key releases ${order.join(' then ')} preserve aim without a render frame`,()=>{
  const {state}=fixture(),keys=new MatchKeys(0);keys.down('s',0,state);keys.down('arrowright',20,state);
  const actions=order.map(key=>keys.up(key,200,state)).filter(Boolean);
  assert.equal(actions.length,1);assert.equal(actions[0].aimX,1);assert.equal(actions[0].aimZ,0);assert.deepEqual(keys.direction,{x:0,z:0});
});
test('charge remembers the latest aim and Z modifier after release',()=>{
  const {state}=fixture(),keys=new MatchKeys(0);keys.down('arrowright',0,state);keys.down('s',0,state);keys.up('arrowright',100,state);keys.down('arrowup',100,state);keys.down('z',100,state);keys.up('arrowup',200,state);keys.up('z',200,state);
  const action=keys.up('s',250,state);assert.equal(action.aimX,0);assert.equal(action.aimZ,-1);assert.equal(action.z,true);
});
for(const order of [['arrowup','arrowright','s'],['arrowright','arrowup','s'],['s','arrowup','arrowright']])test(`diagonal aim survives release order ${order.join(', ')}`,()=>{
  const {state}=fixture(),keys=new MatchKeys(0);keys.down('arrowup',0,state);keys.down('arrowright',0,state);keys.down('s',0,state);
  const actions=order.map(key=>keys.up(key,200,state)).filter(Boolean);assert.equal(actions.length,1);assert.equal(actions[0].aimX,1);assert.equal(actions[0].aimZ,-1);
});
test('countdown key presses cannot become charged actions when play resumes',()=>{
  const {state}=fixture(),keys=new MatchKeys(0);state.freeze=3;keys.down('d',0,state);state.freeze=0;assert.equal(keys.up('d',3500,state),null);
  keys.down('s',4000,state);assert.equal(keys.up('s',4100,state).key,'s');assert.equal(keys.up('s',4150,state),null);
});
test('a goal cancels a held charge and delayed actions from the previous restart',()=>{
  const engine=fixture(),keys=new MatchKeys(0),oldRestart=engine.state.restartId;keys.down('d',0,engine.state);
  engine.state.restartId++;keys.sync(engine.state);assert.equal(keys.up('d',4000,engine.state),null);
  engine.step(1/60,[{...neutral(),action:{id:900,key:'d',power:1,q:false,z:false,restartId:oldRestart}},neutral()]);assert.equal(engine.state.ball.owner,9);
});
test('kickoff supports a no-direction S pass back to a teammate',()=>{
  const engine=new FootballEngine('arsenal','man-city');engine.state.freeze=0;engine.step(1/60,[{...neutral(),action:{id:1,key:'s',power:.15,q:false,z:false}},neutral()]);
  const receiver=engine.state.selected[0];assert.notEqual(receiver,9);assert(engine.state.ball.vx<0);
  let caught=false;for(let i=0;i<240;i++){engine.step(1/60,[neutral(),neutral()]);if(engine.state.ball.owner===receiver){caught=true;break;}}assert(caught);
});
test('guest reception prediction matches host steering and leaves the snapshot untouched',()=>{
  const engine=fixture(),s=engine.state;Object.assign(s.players[20],{x:0,z:0});Object.assign(s.players[19],{x:15,z:8});Object.assign(s.ball,{owner:20,x:.55,z:0});s.selected[1]=20;
  engine.step(1/60,[neutral(),{...neutral(),x:1,seq:1,action:{id:1,key:'s',power:.5,q:false,z:false}}]);
  const prediction=new GuestPrediction(),snapshot=structuredClone(s),copy=JSON.stringify(snapshot);prediction.frame(snapshot,{...neutral(),x:1,seq:1},1/60);
  const input={...neutral(),x:1,seq:2};const displayed=prediction.frame(snapshot,input,1/60);engine.step(1/60,[neutral(),input]);
  assert(Math.abs(displayed.players[19].x-s.players[19].x)<1e-8);assert(Math.abs(displayed.players[19].z-s.players[19].z)<1e-8);assert.equal(JSON.stringify(snapshot),copy);
});
console.log(`\n${count} gameplay checks passed, ${failed} failed.`);
if (failed) process.exitCode = 1;
