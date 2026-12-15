import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.tools',{recursive:true});
await build({entryPoints:['lib/game/movement.ts'],outfile:'.tools/movement-test.mjs',bundle:true,platform:'node',format:'esm'});
const {predictControlledMovement}=await import('../.tools/movement-test.mjs');
const neutral=()=>({x:0,z:0,sprint:false,protect:false,press:false,keeper:false,support:false,action:null,seq:0});
const player=()=>({id:9,team:0,index:9,x:0,z:0,vx:0,vz:0,angle:Math.PI/2,stamina:1,anim:0,slide:0,h:1.8,w:76,touch:0,reaction:0,save:0,diveDirection:0,dive:0});
const speed=p=>Math.hypot(p.vx,p.vz);
const advance=(p,seconds,input,hz=60)=>{for(let i=0;i<Math.round(seconds*hz);i++)predictControlledMovement(p,{...neutral(),...input},1/hz);return p;};
const running=(sprint=true)=>advance(player(),1,{x:1,sprint});
let count=0;
const test=(name,fn)=>{fn();count++;console.log(`PASS ${name}`);};

test('sprint accelerates from rest and covers materially more ground than jogging',()=>{
 const slow=running(false),fast=running(true);
 assert(slow.x>4.5&&slow.x<5.5);assert(fast.x>slow.x*1.35);assert(speed(fast)>8);
 const first=advance(player(),1/60,{x:1,sprint:true});assert(first.vx>0&&first.vx<.6);
});
test('a 90 degree sprint input keeps forward momentum on the first frame',()=>{
 const p=running(),before=speed(p),angle=p.angle;
 advance(p,1/60,{z:1,sprint:true});
 assert(p.vx>7.5);assert(p.vz>0&&p.vz<.5);assert(speed(p)<before);
 assert(Math.abs(p.angle-angle)<.1);
});
test('a sprint corner follows an arc, brakes, then recovers speed on the new heading',()=>{
 const p=running(),x=p.x,pace=speed(p);
 advance(p,.25,{z:1,sprint:true});
 assert(p.x>x+1.2&&p.z>.2);assert(p.vx>1&&p.vz>2);assert(speed(p)<pace-.4);
 advance(p,.5,{z:1,sprint:true});assert(Math.abs(p.vx)<.15&&p.vz>7.5);
});
test('a 180 degree sprint turn brakes before it can run back the other way',()=>{
 const p=running(),x=p.x;
 advance(p,.1,{x:-1,sprint:true});assert(p.x>x+.5&&p.vx>4);
 let lowest=speed(p);
 for(let i=0;i<60;i++){advance(p,1/60,{x:-1,sprint:true});lowest=Math.min(lowest,speed(p));}
 assert(lowest<5);assert(p.vx< -7.5&&Math.abs(p.vz)<.15);
});
test('jogging makes a tighter direction change than sprinting',()=>{
 const jog=running(false),sprint=running();
 advance(jog,.15,{z:1});advance(sprint,.15,{z:1,sprint:true});
 const jogTurn=Math.atan2(jog.vz,jog.vx),sprintTurn=Math.atan2(sprint.vz,sprint.vx);
 assert(jogTurn>sprintTurn+.15);
});
test('releasing movement decelerates without an abrupt stop or long skating',()=>{
 const p=running(),x=p.x;
 advance(p,1/60,{});assert(p.vx>7);
 advance(p,.5,{});assert.equal(speed(p),0);assert(p.x>x+1.3&&p.x<x+2.2);
});
test('shielding limits pace and diagonal input does not exceed straight pace',()=>{
 const protectedPlayer=advance(player(),1,{x:1,sprint:true,protect:true});assert(speed(protectedPlayer)<3.21);
 const straight=running(),diagonal=advance(player(),1,{x:1,z:1,sprint:true});
 assert(Math.abs(speed(straight)-speed(diagonal))<.001);
});
test('lighter players have a modest turning advantage at the same running speed',()=>{
 const light={...running(),w:65},heavy={...running(),w:95};
 advance(light,.15,{z:1,sprint:true});advance(heavy,.15,{z:1,sprint:true});
 assert(Math.atan2(light.vz,light.vx)>Math.atan2(heavy.vz,heavy.vx));
 assert(Math.abs(speed(light)-speed(heavy))<1);
});
test('slide movement stays in the committed body direction',()=>{
 const p={...running(),slide:.5,angle:Math.PI/2};
 advance(p,.1,{z:1,sprint:true});assert(p.vx>7&&Math.abs(p.vz)<.001);
});
test('movement reaches the field boundary without retaining outward velocity',()=>{
 const p={...running(),x:52.49,z:12};
 advance(p,.1,{x:1,sprint:true});assert.equal(p.x,52.5);assert.equal(p.vx,0);
});
test('30, 60, and 120 Hz steering follow comparable complete trajectories',()=>{
 const run=hz=>{const p=player();advance(p,1,{x:1,sprint:true},hz);advance(p,.3,{z:1,sprint:true},hz);advance(p,.4,{},hz);return p;};
 const reference=run(120);
 for(const hz of [30,60]){const p=run(hz);assert(Math.hypot(p.x-reference.x,p.z-reference.z)<.03);assert(Math.abs(speed(p)-speed(reference))<.03);}
});
console.log(`\n${count} movement checks passed.`);
