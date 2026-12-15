import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.tools',{recursive:true});
await build({entryPoints:['lib/game/off-ball.ts'],outfile:'.tools/test-off-ball-plan.mjs',bundle:true,platform:'node',format:'esm'});
await build({entryPoints:['lib/game/engine.ts'],outfile:'.tools/test-off-ball-engine.mjs',bundle:true,platform:'node',format:'esm'});
await build({entryPoints:['lib/formations.ts'],outfile:'.tools/test-off-ball-formations.mjs',bundle:true,platform:'node',format:'esm'});
const {buildOffBallPlan}=await import('../.tools/test-off-ball-plan.mjs');
const {FootballEngine,neutral}=await import('../.tools/test-off-ball-engine.mjs');
const {CLUB_FORMATIONS,getFormation}=await import('../.tools/test-off-ball-formations.mjs');
let count=0;
function test(name,fn){fn();count++;console.log(`PASS ${name}`);}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function fixture(home='arsenal',away='bayern'){
 const engine=new FootballEngine(home,away),s=engine.state;
 s.freeze=0;s.restart=null;s.periodStarted=true;s.clock=20;
 for(const p of s.players){const f=getFormation(s.clubs[p.team]).slots[p.index],dir=engine.direction(p.team);Object.assign(p,{x:f.x*dir,z:f.z*dir,vx:0,vz:0});}
 Object.assign(s.players[9],{x:0,z:0});
 Object.assign(s.ball,{owner:9,x:.55,z:0,y:.11,vx:0,vz:0,vy:0,pass:null,held:false,lock:0});
 return engine;
}
const inputs=()=>[neutral(),neutral()];
test('planner is pure and leaves goalkeeper, carrier and human selection to their controllers',()=>{
 const s=fixture().state,before=structuredClone(s),plan=buildOffBallPlan(s,inputs());
 assert.deepEqual(s,before);
 for(const id of [0,9,11,20])assert.equal(plan[id],null);
 assert.equal(plan.filter(Boolean).length,18);
});
test('possession gives midfield passing triangles while retaining defensive cover and width',()=>{
 const s=fixture().state,plan=buildOffBallPlan(s,inputs()),mates=s.players.filter(p=>p.team===0&&plan[p.id]);
 const outlets=mates.filter(p=>distance(plan[p.id],s.ball)<16&&Math.abs(plan[p.id].z-s.ball.z)>4);
 assert(outlets.length>=2,'two reachable passing options');
 assert(outlets.some(p=>plan[p.id].z<0)&&outlets.some(p=>plan[p.id].z>0),'outlets on both sides');
 assert(mates.filter(p=>plan[p.id].x<-20).length>=3,'defenders provide cover');
 assert(mates.some(p=>Math.abs(plan[p.id].z)>20),'width retained');
});
test('unmarked forwards alternate between checking and running while a carrier pauses',()=>{
 const s=fixture().state,a=buildOffBallPlan(s,inputs());s.clock+=4;
 const b=buildOffBallPlan(s,inputs());
 assert([8,10].some(id=>distance(a[id],b[id])>2),'at least one meaningful channel movement');
 assert([8,10].every(id=>Math.abs(b[id].z)>15),'wide forwards keep separate channels');
});
test('friendly passflight keeps support shape instead of attracting every teammate to the loose ball',()=>{
 const s=fixture().state;
 s.ball.owner=-1;s.selected[0]=8;
 s.ball.pass={receiver:8,team:0,x:18,z:-18,aimX:1,aimZ:-1,released:false,manual:false,remaining:3};
 const plan=buildOffBallPlan(s,inputs()),mates=s.players.filter(p=>p.team===0&&plan[p.id]);
 assert(mates.filter(p=>distance(plan[p.id],s.ball)<3).length<=1);
 assert(mates.some(p=>plan[p.id].x>10),'forward support remains active during flight');
 assert.equal(plan[8],null,'manual/assisted receiver remains independently controlled');
});
test('pressing has one ball winner and separate goal-side cover rather than ten chasers',()=>{
 const s=fixture().state;Object.assign(s.players[20],{x:-8,z:3});Object.assign(s.ball,{owner:20,x:-8.55,z:3});
 const plan=buildOffBallPlan(s,inputs()),mates=s.players.filter(p=>p.team===0&&plan[p.id]);
 assert.equal(mates.filter(p=>distance(plan[p.id],s.ball)<2).length,1);
 assert(mates.some(p=>plan[p.id].x<s.ball.x-4&&distance(plan[p.id],s.ball)<9),'cover remains behind presser');
 assert(mates.filter(p=>distance(plan[p.id],s.ball)>9).length>=5,'rest of side retains defensive shape');
});
test('a dangerous unselected attacker is tracked toward the goal instead of ignored',()=>{
 const s=fixture().state;Object.assign(s.players[20],{x:-8,z:3});Object.assign(s.ball,{owner:20,x:-8.55,z:3});
 Object.assign(s.players[19],{x:-34,z:-8});
 const plan=buildOffBallPlan(s,inputs());
 const markers=s.players.filter(p=>p.team===0&&plan[p.id]&&plan[p.id].x<-34&&Math.abs(plan[p.id].z+8)<4);
 assert(markers.length>=1,'goal-side marker follows the runner');
});
test('a keeper holding the ball does not attract opponents into an impossible challenge',()=>{
 const s=fixture().state;s.ball.owner=0;s.ball.held=true;s.ball.x=-48;s.ball.z=0;s.selected[0]=0;
 const plan=buildOffBallPlan(s,inputs());
 assert(s.players.filter(p=>p.team===1&&plan[p.id]).every(p=>distance(plan[p.id],s.ball)>8),'opponents wait in a defensive block until release');
 const midfield=s.players.filter(p=>p.team===0&&['LCM','CDM','RCM'].includes(getFormation('arsenal').slots[p.index].role));
 assert(midfield.every(p=>plan[p.id].x>-46),'midfielders offer distribution ahead of the keeper');
});
test('Q accelerates the additional presser and Z creates a close passing option',()=>{
 const s=fixture().state,normal=buildOffBallPlan(s,inputs()),q=inputs();q[1].press=true;
 const pressing=buildOffBallPlan(s,q);
 const winner=s.players.filter(p=>p.team===1&&normal[p.id]).sort((a,b)=>distance(normal[a.id],s.ball)-distance(normal[b.id],s.ball))[0];
 assert(pressing[winner.id].speed>normal[winner.id].speed);
 const z=inputs();z[0].support=true;const support=buildOffBallPlan(s,z);
 assert(s.players.some(p=>p.team===0&&support[p.id]&&distance(support[p.id],s.ball)<8&&support[p.id].x<s.ball.x));
});
test('every club retains its kickoff shape while waiting for a restart',()=>{
 for(const club of Object.keys(CLUB_FORMATIONS)){
  const s=new FootballEngine(club,club).state,plan=buildOffBallPlan(s,inputs());
  for(const p of s.players){if(!plan[p.id])continue;const slot=getFormation(club).kickoff[p.index],dir=p.team?-1:1;assert.equal(plan[p.id].x,slot.x*dir);assert.equal(plan[p.id].z,slot.z*dir);}
 }
});
test('tactical geometry mirrors exactly when the teams change ends',()=>{
 const s=fixture('dortmund','atletico').state,a=buildOffBallPlan(s,inputs());
 s.half=2;for(const p of s.players){p.x*=-1;p.z*=-1;p.vx*=-1;p.vz*=-1;}s.ball.x*=-1;s.ball.z*=-1;
 const b=buildOffBallPlan(s,inputs());
 for(let id=0;id<a.length;id++){if(!a[id]){assert.equal(b[id],null);continue;}assert(Math.abs(a[id].x+b[id].x)<1e-8);assert(Math.abs(a[id].z+b[id].z)<1e-8);assert.equal(a[id].speed,b[id].speed);}
});
test('all formations keep finite, separated, in-pitch target positions through attack and defense',()=>{
 for(const club of Object.keys(CLUB_FORMATIONS))for(const owner of [9,20,-1]){
  const s=fixture(club,'dortmund').state;s.ball.owner=owner;
  for(const side of [-1,1]){
   s.ball.x=side*43;s.ball.z=side*29;
   const plan=buildOffBallPlan(s,inputs());
   for(const target of plan.filter(Boolean)){assert(Number.isFinite(target.x)&&Number.isFinite(target.z));assert(Math.abs(target.x)<=48&&Math.abs(target.z)<=31);assert(target.speed>0&&target.speed<=7.5);}
   for(const team of [0,1]){
    const targets=s.players.filter(p=>p.team===team&&plan[p.id]).map(p=>plan[p.id]);
    assert(new Set(targets.map(p=>`${Math.round(p.x)},${Math.round(p.z)}`)).size>=targets.length-1,'formation must not collapse into one location');
   }
  }
 }
});
test('actual simulation moves attacking support and defenders without manual teammate commands',()=>{
 const engine=fixture(),s=engine.state,before=s.players.map(p=>({x:p.x,z:p.z}));
 for(let frame=0;frame<90;frame++)engine.step(1/60,inputs());
 for(const team of [0,1]){
  const movers=s.players.filter(p=>p.team===team&&p.index!==0&&p.id!==s.selected[team]&&distance(p,before[p.id])>2);
  assert(movers.length>=6,`team ${team} has at least six independently moving players`);
 }
});
test('actual simulation maintains an active back line after an attacking turnover',()=>{
 const engine=fixture(),s=engine.state;
 Object.assign(s.players[20],{x:-27,z:10,vx:0,vz:0});Object.assign(s.ball,{owner:20,x:-27.55,z:10});
 const before=s.players.slice(1,5).map(p=>({x:p.x,z:p.z}));
 for(let frame=0;frame<45;frame++)engine.step(1/60,inputs());
 assert(s.players.slice(1,5).filter((p,index)=>distance(p,before[index])>1).length>=3,'defenders recover and track threats');
});
test('a deep wing attack leaves a cutback option and an opposite-side runner',()=>{
 for(const side of [-1,1]){
  const s=fixture().state,wing=side===1?10:8,far=side===1?8:10;
  s.selected[0]=s.ball.owner=wing;
  Object.assign(s.ball,{x:47,z:side*22});Object.assign(s.players[wing],{x:46.5,z:side*22});
  const plan=buildOffBallPlan(s,inputs());
  assert(plan[9].x<s.ball.x-2&&plan[9].x>=38&&Math.abs(plan[9].z)<7);
  assert(plan[far].z*side<0&&plan[far].x>=42);
  assert(distance(plan[9],plan[far])>4);
 }
});
console.log(`\n${count} off-ball checks passed.`);
