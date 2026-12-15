import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
await mkdir('.tools', { recursive: true });
await build({ entryPoints: ['lib/formations.ts'], outfile: '.tools/test-formations.mjs', bundle: true, platform: 'node', format: 'esm' });
await build({ entryPoints: ['lib/clubs.ts'], outfile: '.tools/test-formation-clubs.mjs', bundle: true, platform: 'node', format: 'esm' });
await build({ entryPoints: ['lib/game/engine.ts'], outfile: '.tools/test-formation-engine.mjs', bundle: true, platform: 'node', format: 'esm' });
const { CLUB_FORMATIONS, getFormation, getPlayerPosition } = await import('../.tools/test-formations.mjs');
const { CLUBS, playerName } = await import('../.tools/test-formation-clubs.mjs');
const { FootballEngine, neutral } = await import('../.tools/test-formation-engine.mjs');
let count = 0;
function test(name, fn) { fn(); count++; console.log(`PASS ${name}`); }

test('every selectable club has an explicit representative shape', () => {
  assert.equal(CLUBS.length, 15);
  assert.deepEqual(Object.keys(CLUB_FORMATIONS).sort(), CLUBS.map(c => c.id).sort());
  assert.equal(new Set(CLUBS.map(c => getFormation(c.id).name)).size, 4);
});
test('formation labels agree with defenders, midfield lines and attackers', () => {
  const lines = {
    '4-3-3': [['LB','LCB','RCB','RB'],['LCM','CDM','RCM'],['LW','ST','RW']],
    '4-2-3-1': [['LB','LCB','RCB','RB'],['LDM','RDM'],['LAM','CAM','RAM'],['ST']],
    '4-4-2': [['LB','LCB','RCB','RB'],['LM','LCM','RCM','RM'],['SS','ST']],
    '3-4-2-1': [['LCB','CB','RCB'],['LWB','LCM','RCM','RWB'],['LAM','RAM'],['ST']],
  };
  for (const club of CLUBS) {
    const f = getFormation(club.id);
    assert.equal(f.slots.length, 11, club.id);
    assert.equal(f.slots[0].role, 'GK', club.id);
    assert.equal(f.slots[9].role, 'ST', club.id);
    assert.deepEqual(f.slots.slice(1).map(p => p.role).sort(), lines[f.name].flat().sort(), club.id);
    for (const slot of f.slots) assert.ok(Math.abs(slot.x) <= 48 && Math.abs(slot.z) <= 31, club.id);
  }
});
test('all shapes restart legally in either direction without overlapping players', () => {
  for (const club of CLUBS) for (const direction of [1,-1]) {
    const positions = getFormation(club.id).kickoff.map(p => ({ x:p.x*direction, z:p.z*direction }));
    for (let i = 0; i < positions.length; i++) {
      const p = positions[i];
      assert.ok(p.x*direction < 0, `${club.id}: own half`);
      assert.ok(Math.hypot(p.x,p.z) >= 9.15, `${club.id}: opponent circle`);
      for (let j = i+1; j < positions.length; j++) assert.ok(Math.hypot(p.x-positions[j].x,p.z-positions[j].z) > 1, `${club.id}: separated restart slots`);
    }
  }
});
test('playmakers, wing backs and second strikers keep their intended player identity', () => {
  const cases = [
    ['arsenal',5,'ØDEGAARD','RCM'],['arsenal',7,'RICE','LCM'],
    ['man-utd',5,'B. FERNANDES','CAM'],['aston-villa',10,'ROGERS','CAM'],
    ['liverpool',5,'WIRTZ','CAM'],['barcelona',7,'DANI OLMO','CAM'],
    ['bayern',7,'MUSIALA','CAM'],['stuttgart',7,'EL KHANNOUSS','CAM'],
    ['dortmund',1,'SVENSSON','LWB'],['dortmund',4,'RYERSON','RWB'],['dortmund',5,'BENSEBAINI','LCB'],
    ['villarreal',7,'AYOZE','SS'],['atletico',7,'GRIEZMANN','SS'],
    ['hoffenheim',8,'KRAMARIĆ','SS'],['hoffenheim',10,'TOURÉ','LM'],
  ];
  for (const [id,index,name,role] of cases) {
    const club=CLUBS.find(c=>c.id===id);
    assert.equal(playerName(club,index),name);
    assert.equal(getPlayerPosition(id,index),role);
  }
});
test('XI replacements update both the player name and body profile', () => {
  for (const [id,index,height,weight] of [['dortmund',5,187,82],['villarreal',7,178,66],['atletico',7,176,73]]) {
    const club=CLUBS.find(c=>c.id===id);
    assert.equal(club.heights[index],height);
    assert.equal(club.weights[index],weight);
  }
  for (const club of CLUBS) {
    assert.equal(club.players.length,11);
    assert.equal(new Set(club.players).size,11);
  }
});
test('unknown clubs preserve the existing Arsenal fallback', () => {
  assert.equal(getFormation('missing'),getFormation('arsenal'));
  assert.equal(getFormation(null),getFormation('arsenal'));
});
function assertEngineShape(engine) {
  const {state}=engine;
  assert.equal(state.restart?.kind,'KICK OFF');
  for (const player of state.players) {
    const slot=getFormation(state.clubs[player.team]).kickoff[player.index], direction=engine.direction(player.team), taker=player.id===state.restart.taker;
    assert.ok(Math.abs(player.x-(taker?-.55:slot.x)*direction)<1e-6, `${state.clubs[player.team]} slot ${player.index}: reset x`);
    assert.ok(Math.abs(player.z-(taker?0:slot.z)*direction)<1e-6, `${state.clubs[player.team]} slot ${player.index}: reset z`);
    assert.equal(player.vx,0); assert.equal(player.vz,0);
    assert.equal(player.dribble,0); assert.equal(player.challenge,0);
    assert.ok(player.x*direction<=0);
    if (player.team!==state.restart.team) assert.ok(Math.hypot(player.x,player.z)>=9.15);
  }
}
test('all 15 clubs use their own formation at kickoff and after changing ends', () => {
  for (const club of CLUBS) {
    const engine=new FootballEngine(club.id,club.id);
    assertEngineShape(engine);
    engine.state.freeze=0; engine.state.restart=null; engine.state.periodStarted=true; engine.state.clock=179.999;
    engine.step(1/60,[neutral(),neutral()]);
    assert.equal(engine.state.half,2);
    assert.equal(engine.state.restart.team,1);
    assertEngineShape(engine);
  }
});
test('actual goals restore every club shape for either scorer in either half', () => {
  for (const club of CLUBS) for (const half of [1,2]) for (const scoringTeam of [0,1]) {
    const engine=new FootballEngine(club.id,club.id), {state}=engine;
    state.freeze=0; state.restart=null; state.periodStarted=true; state.half=half; state.clock=half===1?10:190;
    for (const p of state.players) Object.assign(p,{x:-20+p.index*3,z:p.team?20:-20,vx:1,vz:1,dribble:.2,challenge:.2});
    const side=engine.direction(scoringTeam);
    Object.assign(state.ball,{owner:-1,x:52.59*side,z:0,y:.3,vx:20*side,vy:0,vz:0,lock:1});
    engine.step(1/60,[neutral(),neutral()]);
    assert.equal(state.score[scoringTeam],1,`${club.id}: physical goal`);
    assert.equal(state.restart.team,1-scoringTeam);
    assertEngineShape(engine);
  }
});
test('AI wing backs advance while full backs recover to the deeper back four', () => {
  function movement(id,half,index,x) {
    const engine=new FootballEngine(id,'arsenal'), {state}=engine;
    state.freeze=0; state.restart=null; state.periodStarted=true; state.half=half; state.clock=half===1?10:190;
    const direction=engine.direction(0), player=state.players[index];
    Object.assign(player,{x:x*direction,z:-24*direction,vx:0,vz:0});
    Object.assign(state.players[9],{x:0,z:0,vx:0,vz:0});
    Object.assign(state.ball,{x:.55*direction,z:0,y:.11,owner:9,vx:0,vy:0,vz:0,lock:1});
    for(let frame=0;frame<12;frame++)engine.step(1/60,[neutral(),neutral()]);
    return (player.x-x*direction)*direction;
  }
  for(const half of [1,2]) {
    assert.ok(movement('dortmund',half,1,-20)>.1,'Svensson overlaps from wing back');
    assert.ok(movement('arsenal',half,1,-20)<-.1,'Calafiori recovers to the back four');
    assert.ok(movement('dortmund',half,5,-15)<-.1,'Bensebaini recovers to the three centre backs');
    assert.ok(movement('man-utd',half,5,-15)>.1,'Bruno supports the striker from CAM');
  }
});
console.log(`\n${count} formation checks passed.`);
