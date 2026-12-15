import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.tools',{recursive:true});
await build({entryPoints:['lib/game/selection.ts','lib/game/engine.ts','lib/game/controls.ts'],outdir:'.tools/selection-check',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'}});
const {getNextSwitchPlayer,resolveSwitchPlayer}=await import('../.tools/selection-check/selection.mjs');
const {FootballEngine,neutral}=await import('../.tools/selection-check/engine.mjs');
const {MatchKeys}=await import('../.tools/selection-check/controls.mjs');
let passed=0,failed=0;
function test(name,fn){try{fn();passed++;console.log(`PASS ${name}`);}catch(error){failed++;console.error(`FAIL ${name}: ${error.message}`);}}
function fixture(team=0){
 const engine=new FootballEngine('arsenal','man-city'),s=engine.state;
 s.freeze=0;s.restart=null;s.periodStarted=true;s.ball.owner=-1;s.ball.x=0;s.ball.z=0;s.ball.vx=s.ball.vz=0;s.ball.lock=1;
 for(const p of s.players)Object.assign(p,{x:p.team===team?-40:40,z:25+p.index*.5,vx:0,vz:0});
 s.selected[team]=team*11+9;
 return engine;
}
for(const team of [0,1])test(`team ${team} preview chooses reachable teammate, excluding current player, keeper and opponent`,()=>{
 const {state:s}=fixture(team);Object.assign(s.players[team*11+9],{x:0,z:0});Object.assign(s.players[team*11],{x:.1,z:0});Object.assign(s.players[(1-team)*11+8],{x:.2,z:0});Object.assign(s.players[team*11+6],{x:3,z:0});
 assert.equal(getNextSwitchPlayer(s,team),team*11+6);
});
test('moving ball preview accounts for its approaching interception point',()=>{
 const {state:s}=fixture();s.ball.vx=10;Object.assign(s.players[5],{x:-2,z:0});Object.assign(s.players[6],{x:4,z:0});
 assert.equal(getNextSwitchPlayer(s,0),6);
});
test('equal candidates prefer the player already moving toward the ball',()=>{
 const {state:s}=fixture();Object.assign(s.players[5],{x:-5,z:0,vx:-7});Object.assign(s.players[6],{x:5,z:0,vx:-7});
 assert.equal(getNextSwitchPlayer(s,0),6);
});
test('exactly tied candidates have a stable ID across repeated previews',()=>{
 const {state:s}=fixture();Object.assign(s.players[5],{x:-5,z:0});Object.assign(s.players[6],{x:5,z:0});
 assert.equal(getNextSwitchPlayer(s,0),5);assert.equal(getNextSwitchPlayer(s,0),5);
});
for(const condition of ['freeze','ended','restart','held','owner'])test(`${condition} suppresses a misleading switch preview`,()=>{
 const {state:s}=fixture();if(condition==='freeze')s.freeze=1;if(condition==='ended')s.ended=true;if(condition==='restart')s.restart={kind:'THROW IN',team:1,taker:20,x:0,z:33};if(condition==='held')s.ball.held=true;if(condition==='owner')s.ball.owner=s.selected[0];
 assert.equal(getNextSwitchPlayer(s,0),null);assert.equal(resolveSwitchPlayer(s,0,5),null);
});
test('selection preserves the displayed teammate after nearby players change order',()=>{
 const {state:s}=fixture();Object.assign(s.players[5],{x:3,z:0});Object.assign(s.players[6],{x:4,z:0});const displayed=getNextSwitchPlayer(s,0);
 s.players[5].x=5;s.players[6].x=2;assert.equal(getNextSwitchPlayer(s,0),6);assert.equal(resolveSwitchPlayer(s,0,displayed),5);
});
for(const id of [0,9,11,50,-1,2.5,NaN])test(`invalid or ineligible target ${id} falls back to safe recommendation`,()=>{
 const {state:s}=fixture();Object.assign(s.players[5],{x:3,z:0});assert.equal(resolveSwitchPlayer(s,0,id),5);
});
for(const team of [0,1])test(`team ${team} S action actually selects the preview from keydown`,()=>{
 const engine=fixture(team),s=engine.state;Object.assign(s.players[team*11+5],{x:3,z:0});Object.assign(s.players[team*11+6],{x:4,z:0});
 const keys=new MatchKeys(team),preview=getNextSwitchPlayer(s,team),action=keys.down('s',0,s);assert.equal(action.switchTarget,preview);
 s.players[team*11+5].x=5;s.players[team*11+6].x=2;
 const inputs=[neutral(),neutral()];inputs[team].action=action;engine.step(1/60,inputs);assert.equal(s.selected[team],preview);
});
test('old S inputs without a preview target retain automatic selection',()=>{
 const engine=fixture(),s=engine.state;Object.assign(s.players[5],{x:3,z:0});const preview=getNextSwitchPlayer(s,0);
 engine.step(1/60,[{...neutral(),action:{id:1,key:'s',power:.5,q:false,z:false}},neutral()]);assert.equal(s.selected[0],preview);
});
test('a queued switch cannot become an accidental pass after the player receives the ball',()=>{
 const engine=fixture(),s=engine.state;Object.assign(s.players[5],{x:3,z:0});const keys=new MatchKeys(0),action=keys.down('s',0,s);
 const p=s.players[s.selected[0]];Object.assign(s.ball,{owner:p.id,x:p.x+.55,z:p.z,lock:0});
 engine.step(1/60,[{...neutral(),action},neutral()]);assert.equal(s.ball.owner,p.id);assert.equal(s.ball.pass,null);
});
test('S while owning the ball still charges a normal pass without a switch intent',()=>{
 const engine=fixture(),s=engine.state,p=s.players[s.selected[0]];s.ball.owner=p.id;const keys=new MatchKeys(0);assert.equal(getNextSwitchPlayer(s,0),null);assert.equal(keys.down('s',0,s),null);
 const action=keys.up('s',200,s);assert.equal(action.key,'s');assert.equal(action.switchTarget,undefined);assert(action.power>0);
});
function incoming(team=0){
 const engine=fixture(team),s=engine.state,receiver=s.selected[team];
 Object.assign(s.players[receiver],{x:3,z:0});
 Object.assign(s.players[team*11+8],{x:3,z:12});
 Object.assign(s.ball,{vx:12,pass:{receiver,team,x:3,z:0,aimX:1,aimZ:0,released:true,manual:false,remaining:2}});
 return {engine,s,receiver,keys:new MatchKeys(team)};
}
for(const team of [0,1])for(const key of ['s','w','a','d'])test(`team ${team} buffers ${key} only until first contact`,()=>{
 const {engine,s,receiver,keys}=incoming(team);
 assert.equal(getNextSwitchPlayer(s,team),null);
 keys.down('arrowdown',0,s);
 assert.equal(keys.down(key,0,s),null);
 assert.equal(keys.up(key,40,s),null);
 keys.up('arrowdown',41,s);
 let action=null;
 for(let frame=1;frame<=20&&!action;frame++){
  engine.step(1/60,[neutral(),neutral()]);
  action=keys.sync(s,40+frame*1000/60);
 }
 assert.equal(s.ball.owner,receiver);assert.equal(action?.key,key);
 assert.equal(action.aimZ,1);assert.equal(keys.sync(s,330),null);
 const inputs=[neutral(),neutral()];inputs[team].action=action;
 engine.step(1/60,inputs);
 assert.equal(s.event.kind,key==='d'?'shot':'kick');
 if(key!=='d')assert.equal(s.ball.pass.receiver,team*11+8);
});
for(const reason of ['switch','interception','restart','expired','blur'])test(`queued shot is discarded on ${reason}`,()=>{
 const {keys,s,receiver}=incoming();
 keys.down('d',0,s);keys.up('d',50,s);
 assert(keys.waitingToKick);
 if(reason==='switch')s.selected[0]=8;
 if(reason==='interception')s.ball.owner=20;
 if(reason==='restart')s.restartId++;
 if(reason==='blur')keys.clear();
 assert.equal(keys.sync(s,reason==='expired'?455:80),null);
 s.ball.owner=receiver;s.selected[0]=receiver;
 assert.equal(keys.sync(s,480),null);assert(!keys.waitingToKick);
});
test('early S on a distant pass still switches player',()=>{
 const {keys,s}=incoming();s.ball.x=-11;
 const next=getNextSwitchPlayer(s,0);assert.notEqual(next,null);
 assert.equal(keys.down('s',0,s).switchTarget,next);
});
test('a tackle delayed in transit cannot shoot after possession changes',()=>{
 const {engine,s,receiver,keys}=incoming();s.ball.pass=null;
 const action=keys.down('d',0,s);Object.assign(s.ball,{x:3.5,owner:receiver,vx:0});
 engine.step(1/60,[{...neutral(),action},neutral()]);assert.equal(s.ball.owner,receiver);
});
test('a delayed pass cannot become a tackle after an interception',()=>{
 const {engine,s,receiver,keys}=incoming();Object.assign(s.ball,{owner:receiver,pass:null,vx:0});
 keys.down('a',0,s);const action=keys.up('a',80,s);
 s.ball.owner=20;engine.step(1/60,[{...neutral(),action},neutral()]);
 assert.equal(s.players[receiver].slide,0);
});
console.log(`\n${passed} selection checks passed, ${failed} failed.`);if(failed)process.exitCode=1;
