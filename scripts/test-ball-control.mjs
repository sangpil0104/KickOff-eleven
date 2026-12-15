import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.tools',{recursive:true});
await build({entryPoints:['lib/game/engine.ts','lib/game/prediction.ts'],outdir:'.tools/ball-control-check',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'}});
const {FootballEngine,neutral}=await import('../.tools/ball-control-check/engine.mjs');
const {GuestPrediction}=await import('../.tools/ball-control-check/prediction.mjs');
const DT=1/60;
let passed=0,failed=0;
function test(name,fn){try{fn();passed++;console.log(`PASS ${name}`);}catch(error){failed++;console.error(`FAIL ${name}: ${error.message}`);}}
function fixture(team=0){
 const engine=new FootballEngine('arsenal','man-city'),s=engine.state;
 Object.assign(s,{freeze:0,restart:null,periodStarted:true,clock:20});
 for(const p of s.players)Object.assign(p,{x:-42+p.index*.8,z:p.team?-29:29,vx:0,vz:0,touch:0,slide:0,reaction:0});
 const player=s.players[team*11+9];Object.assign(player,{x:0,z:0,angle:Math.PI/2});
 Object.assign(s.ball,{owner:-1,x:3,z:0,y:.11,vx:0,vz:0,vy:0,lock:0,held:false,pass:null,lastTeam:1-team});
 return {engine,s,player};
}
function advance(engine,frames,team=0,input=neutral(),inspect=()=>{}){
 for(let i=0;i<frames;i++){const inputs=[neutral(),neutral()];inputs[team]={...input,seq:i+1};engine.step(DT,inputs);inspect(i);}
}
for(const team of [0,1])test(`team ${team} idle selected player gathers a nearby stationary loose ball`,()=>{
 const {engine,s,player}=fixture(team);let gathered=false;
 advance(engine,100,team,neutral(),()=>{gathered ||=s.ball.owner===player.id;});
 assert(gathered,'nearby loose ball must be collected without pixel-perfect direction');assert.equal(s.ball.owner,player.id);assert(Math.hypot(s.ball.x-player.x,s.ball.z-player.z)<1.2,'first touch settles within reach');
});
for(const sign of [-1,1])test(`a slightly off-axis approach gathers a ball ${sign<0?'above':'below'} the run`,()=>{
 const {engine,s,player}=fixture();s.ball.z=sign*1.3;let gathered=false;
 advance(engine,100,0,{...neutral(),x:1},()=>{gathered ||=s.ball.owner===player.id;});
 assert(gathered,'collection assistance must correct a small aiming error');assert(player.z*sign>.5,'player must actually bend their running path toward the ball');assert.equal(s.ball.owner,player.id);
});
test('collection intercepts a rolling ball rather than chasing its previous location',()=>{
 const {engine,s,player}=fixture();Object.assign(s.ball,{x:2,z:3,vx:3,vz:-.5});let gathered=false,maxStep=0,previous={...player};
 advance(engine,180,0,neutral(),()=>{gathered ||=s.ball.owner===player.id;maxStep=Math.max(maxStep,Math.hypot(player.x-previous.x,player.z-previous.z));previous={...player};});
 assert(gathered,'a reachable rolling ball must be intercepted');assert.equal(s.ball.owner,player.id);assert(player.x>3,'player must run ahead to the interception');assert(maxStep<.16,'assistance must run through movement physics, never teleport');
});
test('deliberate movement away from a loose ball overrides collection assistance',()=>{
 const {engine,s,player}=fixture();advance(engine,60,0,{...neutral(),x:-1});
 assert(player.x<-4,'manual retreat must remain possible beside the ball');assert(Math.abs(player.z)<.02);assert.notEqual(s.ball.owner,player.id);
});
test('a distant loose ball does not pull an idle selected player across the field',()=>{
 const {engine,s,player}=fixture();s.ball.x=14;advance(engine,60);
 assert.equal(player.x,0);assert.equal(player.z,0);assert.notEqual(s.ball.owner,player.id);
});
test('a high airborne ball does not tug an idle player before it is controllable',()=>{
 const {engine,s,player}=fixture();s.ball.y=6;s.ball.vy=3;advance(engine,20);
 assert.equal(player.x,0);assert.equal(player.z,0);assert.equal(s.ball.owner,-1);
});
test('the idle defender is not pulled toward a ball owned by an opponent',()=>{
 const {engine,s,player}=fixture(),rival=s.players[20];Object.assign(rival,{x:2.45,z:0,angle:Math.PI/2});s.ball.owner=rival.id;
 advance(engine,30);assert.equal(player.x,0);assert.equal(player.z,0);assert.equal(s.ball.owner,rival.id);
});
test('throw-in protection suppresses ball attraction for a nearby opponent',()=>{
 const {engine,s,player}=fixture(),taker=s.players[20];Object.assign(player,{x:0,z:30});Object.assign(taker,{x:2.45,z:30});Object.assign(s.ball,{x:3,z:30,owner:taker.id});
 s.restart={kind:'THROW IN',team:1,taker:taker.id,x:3,z:30};advance(engine,30);
 assert.equal(player.x,0);assert.equal(player.z,30);assert.equal(s.ball.owner,taker.id);
});
test('a ball held by the keeper does not pull a nearby idle opponent into their hands',()=>{
 const {engine,s,player}=fixture(),keeper=s.players[11];Object.assign(player,{x:43,z:0});Object.assign(keeper,{x:45,z:0,angle:-Math.PI/2});s.selected[1]=keeper.id;
 Object.assign(s.ball,{x:44.45,z:0,owner:keeper.id,held:true});advance(engine,30);
 assert.equal(player.x,43);assert.equal(player.z,0);assert.equal(s.ball.owner,keeper.id);assert(s.ball.held);
});
for(const stopped of ['freeze','ended'])test(`${stopped} keeps the selected player stationary near a loose ball`,()=>{
 const {engine,s,player}=fixture();if(stopped==='freeze')s.freeze=3;else s.ended=true;advance(engine,30);
 assert.equal(player.x,0);assert.equal(player.z,0);assert.equal(s.ball.owner,-1);
});
for(const moving of [false,true])test(`guest and host use identical ${moving?'rolling':'stationary'} ball collection steering`,()=>{
 const {engine,s,player}=fixture(1);Object.assign(s.ball,{x:3,z:1.3,vx:moving?2:0,vz:moving?.5:0});
 s.ack=[0,1];const snapshot=structuredClone(s),original=JSON.stringify(snapshot),prediction=new GuestPrediction();prediction.frame(snapshot,{...neutral(),seq:1},DT);
 const input={...neutral(),seq:2};const display=prediction.frame(snapshot,input,DT);engine.step(DT,[neutral(),input]);
 for(const key of ['x','z','vx','vz','angle'])assert(Math.abs(display.players[player.id][key]-player[key])<1e-9,`${key} prediction must match authoritative steering`);
 assert.equal(JSON.stringify(snapshot),original,'collection prediction must not mutate received snapshots');
});
test('long-pass reception preserves manual direction changes even when the ball is close',()=>{
 const {engine,s,player}=fixture();s.ball.pass={receiver:player.id,team:0,x:3,z:0,aimX:1,aimZ:0,released:false,manual:false,remaining:5};
 advance(engine,30,0,{...neutral(),z:-1});assert(player.z<-2,'new direction must cancel the planned receiving run');assert(Math.abs(player.x)<.1);assert.notEqual(s.ball.owner,player.id);
});
test('an outstretched running dribble bends toward the next touch and remains controllable',()=>{
 const {engine,s,player}=fixture();Object.assign(player,{vx:5,vz:0});Object.assign(s.ball,{owner:player.id,x:1.3,z:1.1,vx:5,vz:0,lastTeam:0});
 let maxDistance=0;advance(engine,60,0,{...neutral(),x:1},()=>{maxDistance=Math.max(maxDistance,Math.hypot(s.ball.x-player.x,s.ball.z-player.z));});
 assert.equal(s.ball.owner,player.id);assert(player.z>.02,'dribbler should take a small corrective step toward the exposed touch');assert(maxDistance<2.4,'corrective movement should keep the ball reachable');
});
console.log(`\n${passed} ball-control checks passed, ${failed} failed.`);if(failed)process.exitCode=1;
