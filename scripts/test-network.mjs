import assert from 'node:assert/strict';
import {build} from 'esbuild';

// Simulate a pair of unordered RTC channels and packet loss, not a live internet RTT.
const bundle=await build({stdin:{contents:`
 export {FootballEngine,neutral} from './lib/game/engine';
 export {MatchConnection} from './lib/game/network';
 export {GuestPrediction} from './lib/game/prediction';
 export {packFrame,unpackFrame} from './lib/game/wire';
`,resolveDir:process.cwd()},format:'esm',platform:'node',bundle:true,write:false});
const {FootballEngine,neutral,MatchConnection,GuestPrediction,packFrame,unpackFrame}=await import(
 'data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
let count=0;
async function test(name,check){
 await check();count++;console.log('PASS',name);
}

const game=new FootballEngine('arsenal','man-city'),s=game.state;
s.freeze=0;s.tick=1796000000000;
await test('independent frames preserve match data during motion while reducing payload',()=>{
 let raw=0,packed=0,frames=0;
 for(let i=0;i<360;i++){
  const input={...neutral(),x:i<180?1:-1,z:i<60?0:1,sprint:true,seq:s.tick};
  if(i===0)input.action={key:'s',id:1,q:false,z:false,power:.5};
  game.step(1/60,[input,{...neutral(),seq:s.tick}]);
  if(i%3)continue;
  const packet=packFrame(s),copy=unpackFrame(packet);
  const {players:before,...metadata}=s,{players:after,...rest}=copy;
  assert.deepEqual(rest,JSON.parse(JSON.stringify(metadata))); // Compare with the legacy wire format, including signed zeros.
  assert.equal(after.length,22);
  for(const p of before){
   const received=after[p.id];
   for(const key of ['team','index','id','h','w','diveDirection'])assert.equal(received[key],p[key]);
   for(const key of ['x','z','vx','vz','angle','stamina'])assert(Math.abs(received[key]-p[key])<=.001001,key);
   for(const key of ['anim','slide','touch','reaction','save','dive','dribble','challenge','challengeCooldown'])
    assert(Math.abs(received[key]-p[key])<=.002501,key);
  }
  raw+=Buffer.byteLength(JSON.stringify({kind:'state',payload:s,sent:s.tick}));
  packed+=packet.byteLength;frames++;
 }
 console.log('Mean snapshot bytes across',frames,'open-play samples:',Math.round(raw/frames),'→',Math.round(packed/frames));
 assert(packed<raw*.25,'compact snapshots should use under a quarter of legacy bytes');
});
await test('a snapshot stands alone across a kickoff, without any preceding packet',()=>{
 const engine=new FootballEngine('dortmund','bayern');
 Object.assign(engine.state.players[3],{diveDirection:-1,slide:.65,challenge:.5,challengeCooldown:.9,save:.7,angle:-18.437});
 const restored=unpackFrame(packFrame(engine.state));
 assert.deepEqual(restored.restart,engine.state.restart);
 assert.deepEqual(restored.ball,engine.state.ball);
 const p=restored.players[3];
 assert.deepEqual([p.diveDirection,p.slide,p.challenge,p.challengeCooldown,p.save],[-1,.65,.5,.9,.7]);
 assert(Math.abs(p.angle+18.437)<.00001);
 assert.equal(unpackFrame(new ArrayBuffer(3)),null);
});

function runningSnapshot(){
 const {state}=new FootballEngine('arsenal','man-city');
 Object.assign(state,{freeze:0,restart:null,periodStarted:true});
 Object.assign(state.players[20],{x:0,z:-10,vx:5.5,vz:0});
 Object.assign(state.players[3],{x:-18,z:5,vx:6,vz:0});
 Object.assign(state.ball,{owner:-1,x:-15,z:12,vx:14,vz:0});
 return state;
}
await test('running and passing motion is continuous across gaps in a 10Hz stream',()=>{
 const prediction=new GuestPrediction(),dt=1/60;
 let snapshot=runningSnapshot(),display=prediction.frame(snapshot,neutral(),dt);
 let maxPlayerError=0,maxBallError=0;
 for(let i=1;i<=120;i++){
  if(i%6===0){
   snapshot=structuredClone(snapshot);snapshot.tick+=6;
   snapshot.players[3].x+=.6;snapshot.ball.x+=1.4;
  }
  const next=prediction.frame(snapshot,neutral(),dt);
  maxPlayerError=Math.max(maxPlayerError,Math.abs((next.players[3].x-display.players[3].x)/dt-6));
  maxBallError=Math.max(maxBallError,Math.abs((next.ball.x-display.ball.x)/dt-14));
  display=next;
 }
 console.log('Peak frame-to-frame speed error at 10Hz (m/s):',maxPlayerError.toFixed(3),'runner,',maxBallError.toFixed(3),'ball');
 assert(maxPlayerError<.5&&maxBallError<1.5);
});
await test('guest motion stops after 250ms without a snapshot, then recovers without replaying stale keys',()=>{
 for(const fps of [24,60,120]){
  const prediction=new GuestPrediction(),snapshot=runningSnapshot(),before=structuredClone(snapshot);
  const control={...neutral(),x:1},dt=1/fps;
  let display=prediction.frame(snapshot,control,dt);
  for(let i=1;i<=fps*2;i++){
   control.seq=i;display=prediction.frame(snapshot,control,dt);
   if(i>=fps*.25)assert(Math.abs(display.players[20].x-5.5*.25)<.0001);
  }
  assert.deepEqual(snapshot,before);
  const next=structuredClone(snapshot);next.tick++;
  display=prediction.frame(next,{...neutral(),seq:fps*2+1},dt);
  assert(display.players[20].x<=5.5*dt,'old movement should not replay after recovery');
 }
});
await test('a fast pass cannot predict a goal through the line, and final whistle ends extrapolation',()=>{
 const prediction=new GuestPrediction(),snapshot=runningSnapshot(),dt=1/60;
 Object.assign(snapshot.ball,{x:52,z:0,vx:30});
 for(let i=0;i<12;i++){
  const frame=prediction.frame(snapshot,neutral(),dt);
  assert(frame.ball.x<52.61);assert.deepEqual(frame.score,[0,0]);assert.equal(frame.ball.owner,-1);
 }
 const final=structuredClone(snapshot);final.tick++;final.ended=true;
 for(let i=0;i<10;i++){
  const frame=prediction.frame(final,neutral(),dt);
  assert.deepEqual(frame.ball,final.ball);
  assert.deepEqual(frame.players,final.players);
 }
});

// The match loop mutates the current input and the host state in place.
// Use a deterministic clock so the render-rate/send-rate boundary is exercised.
let now=1000;
Date.now=()=>1796000000000+now;
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
globalThis.window={};
const intervals=new Set();
globalThis.setInterval=(fn)=>{intervals.add(fn);return fn;};
globalThis.clearInterval=fn=>intervals.delete(fn);
const requests=[];
globalThis.fetch=async(_url,options)=>{
 const body=JSON.parse(options.body);
 requests.push(body);
 return {ok:true,json:async()=>({payload:null,status:'playing'})};
};
function peer(role){
 const connection=new MatchConnection({id:'test',token:'test',role});
 const sent=[];
 const channel={
  readyState:'open',bufferedAmount:0,
  send(data){sent.push(data);},close(){this.readyState='closed';},
  deliver(packet){this.onmessage({data:packet});},
 };
 connection.attach(channel);channel.onopen();
 return {connection,channel,sent};
}
const host=peer(0),guest=peer(1);
const input={...neutral(),seq:1};
await test('old guests get JSON until support is confirmed by an input packet',()=>{
 host.connection.update(s,neutral());
 assert.equal(JSON.parse(host.sent.pop()).payload.tick,s.tick);
 guest.connection.update(null,input);
 host.channel.deliver(guest.sent.pop());
 s.tick++;now+=34;
 host.connection.update(s,neutral());
 const packet=host.sent.pop();
 assert(packet instanceof ArrayBuffer);
 guest.channel.deliver(packet);
 assert.equal(guest.connection.remoteState.tick,s.tick);
});
await test('direction, release, and action changes are sent on the current frame, not the next heartbeat',()=>{
 for(const change of [{x:1},{x:0},{sprint:true},{action:{id:9,key:'d',power:.3}},{action:null,sprint:false}]){
  now+=5;Object.assign(input,change);input.seq++;
  guest.connection.update(null,input);
  const packet=guest.sent.pop();assert(packet);
  host.channel.deliver(packet);
  assert.deepEqual(host.connection.remoteInput,input);
 }
 input.seq++;now+=5;guest.connection.update(null,input);
 assert.equal(guest.sent.length,0,'no unchanged high-rate resend');
});
await test('lost input recovers on heartbeat and late packets cannot reapply old controls',()=>{
 input.seq++;input.z=-1;now+=5;guest.connection.update(null,input);
 const lost=guest.sent.pop();
 input.seq++;now+=50;guest.connection.update(null,input);
 host.channel.deliver(guest.sent.pop());assert.equal(host.connection.remoteInput.z,-1);
 input.seq++;input.z=0;now+=5;guest.connection.update(null,input);
 host.channel.deliver(guest.sent.pop());host.channel.deliver(lost);
 assert.deepEqual(host.connection.remoteInput,input);
});
await test('host state is limited to ~30Hz at 60fps and sends significant events early',()=>{
 for(let i=0;i<60;i++){now+=1000/60;s.tick++;host.connection.update(s,neutral());}
 assert.equal(host.sent.length,30);
 s.tick++;s.event.id++;now+=5;host.connection.update(s,neutral());
 assert.equal(host.sent.length,31);
 const latest=host.sent.pop();
 guest.channel.deliver(latest);guest.channel.deliver(host.sent.shift());
 assert.equal(guest.connection.remoteState.tick,s.tick);
 host.sent.length=0;
});
await test('congested links skip stale frames and deliver the newest state on recovery',()=>{
 host.channel.bufferedAmount=18000;
 for(let i=0;i<5;i++){s.tick++;now+=50;host.connection.update(s,neutral());}
 assert.equal(host.sent.length,0);
 host.channel.bufferedAmount=0;s.tick++;now+=5;host.connection.update(s,neutral());
 guest.channel.deliver(host.sent.pop());
 assert.equal(guest.connection.remoteState.tick,s.tick);
});
await test('a one-way stall clears held movement and switches both peers to HTTP until RTC recovers',async()=>{
 input.seq++;input.x=1;input.sprint=true;now+=5;guest.connection.update(null,input);
 host.channel.deliver(guest.sent.pop());
 assert.equal(host.connection.remoteInput.x,1);
 now+=600;s.tick++;host.connection.update(s,neutral());guest.channel.deliver(host.sent.pop());
 await host.connection.sync();
 assert.equal(host.connection.mode,'relay');
 assert.deepEqual(host.connection.remoteInput,{...neutral(),seq:input.seq});
 assert.deepEqual(requests.at(-1).state,JSON.parse(JSON.stringify(s)),'HTTP recovery uses the exact full state');
 guest.channel.deliver(host.sent.pop());await guest.connection.sync();
 assert.equal(guest.connection.mode,'relay');
 assert.deepEqual(requests.at(-1).input,input);
 now+=800;input.seq++;guest.connection.update(null,input);host.channel.deliver(guest.sent.pop());
 assert.equal(host.connection.remoteInput.x,1);
 assert.equal(host.connection.mode,'direct');
 s.tick++;host.connection.update(s,neutral());guest.channel.deliver(host.sent.pop());
 assert.equal(guest.connection.mode,'direct');
});
await test('disposing both peers closes the channels and cancels periodic synchronization',()=>{
 host.connection.dispose();guest.connection.dispose();
 assert.equal(intervals.size,0);assert.equal(host.channel.readyState,'closed');assert.equal(guest.channel.readyState,'closed');
});
console.log(count,'network checks passed.');
