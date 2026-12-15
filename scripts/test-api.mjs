import assert from 'node:assert/strict';
const base=process.env.TEST_ORIGIN||'http://localhost:5173';
let count=0;const pass=name=>{count++;console.log(`PASS ${name}`);};
async function post(action,session,extra={}){const res=await fetch(`${base}/api/rooms`,{method:'POST',headers:{'Content-Type':'application/json',Origin:new URL(base).origin,...(session?{Authorization:`Bearer ${session.token}`}:{})},body:JSON.stringify({action,...(session?{id:session.id}:{}),...extra})});return {status:res.status,data:await res.json()};}
async function get(session,suffix=''){const res=await fetch(`${base}/api/rooms${session?`?id=${session.id}${suffix}`:''}`,{headers:session?{Authorization:`Bearer ${session.token}`}:{}});return {status:res.status,data:await res.json()};}
let host,guest;
try {
 const foreign=await fetch(`${base}/api/rooms`,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://unrelated.example'},body:JSON.stringify({action:'create',name:'Foreign'})});assert.equal(foreign.status,403);pass('foreign-origin browser requests rejected');
 const empty=await post('create',null,{name:''});assert.equal(empty.status,400);pass('empty manager names rejected');
 const made=await post('create',null,{name:'검증 HOME',title:'자동 검증 경기'});assert.equal(made.status,200);host=made.data.session;assert.equal(host.role,0);pass('host creates a real shared room');
 const list=await get();const row=list.data.rooms.find(r=>r.id===host.id);assert(row);assert(!('host_token' in row));assert(!('guest_token' in row));pass('lobby lists room without exposing credentials');
 const early=await post('ready',host);assert.equal(early.status,409);pass('single-player kickoff blocked');
 const joins=await Promise.all([post('join',null,{id:host.id,name:'검증 AWAY A'}),post('join',null,{id:host.id,name:'검증 AWAY B'})]);assert.equal(joins.filter(j=>j.status===200).length,1);assert.equal(joins.filter(j=>j.status===409).length,1);guest=joins.find(j=>j.status===200).data.session;pass('concurrent join race admits exactly one guest');
 const outsider={id:host.id,token:'invalid'};assert.equal((await get(outsider)).status,403);assert.equal((await post('club',outsider,{club:'bayern'})).status,403);pass('outsider cannot inspect or mutate the match');
 assert.equal((await post('club',host,{club:'not-a-club'})).status,400);pass('unknown club IDs rejected');
 for(const club of ['arsenal','man-city','man-utd','aston-villa','liverpool','barcelona','real-madrid','villarreal','atletico','betis','bayern','dortmund','leipzig','stuttgart','hoffenheim'])assert.equal((await post('club',host,{club})).status,200);pass('all fifteen clubs can be selected');
 await post('club',host,{club:'arsenal'});await post('club',guest,{club:'man-city'});await post('ready',host);assert.equal((await get(host)).data.room.status,'selecting');pass('one ready player waits for opponent');
 await post('ready',guest);assert.equal((await get(guest)).data.room.status,'playing');pass('both ready atomically start the match');
 assert.equal((await post('club',guest,{club:'bayern'})).status,409);pass('clubs cannot change during play');
 const state={players:Array.from({length:22},(_,i)=>({id:i})),tick:99,score:[2,1],clock:72,ended:false};const input={x:1,z:0,seq:13};await post('sync',guest,{input});const homeSync=await post('sync',host,{state});assert.deepEqual(homeSync.data.payload,input);const awaySync=await post('sync',guest,{input});assert.deepEqual(awaySync.data.payload,state);pass('two clients exchange actual input and state through relay');
 await post('signal',host,{offer:'{"type":"offer","sdp":"test"}'});await post('signal',guest,{answer:'{"type":"answer","sdp":"test"}'});assert((await get(guest)).data.room.offer.includes('offer'));pass('participant-only WebRTC signaling works');
 assert.equal((await post('finish',guest,{state:{...state,ended:true}})).status,403);pass('guest cannot end host match');
 const final={...state,tick:100,clock:360,ended:true};await post('finish',host,{state:final});const result=await post('sync',guest,{input});assert.equal(result.data.status,'ended');assert.deepEqual(result.data.payload,final);pass('final snapshot stored atomically and delivered to guest');
 const recovery=await get(host,'&recover=1');assert.deepEqual(recovery.data.snapshot,final);pass('authenticated recovery returns score and game state');
 await post('rematch',host);const rematch=await get(host);assert.equal(rematch.data.room.status,'selecting');assert.equal(rematch.data.room.host_ready,0);assert.equal(rematch.data.room.guest_ready,0);pass('rematch clears readiness and old state');
 await post('leave',guest);const left=await get(host);assert.equal(left.data.room.status,'waiting');assert.equal(left.data.room.guest_name,null);pass('guest departure reopens room');guest=null;
 await post('leave',host);assert.equal((await get(host)).status,404);host=null;pass('host departure closes room');
 console.log(`\n${count} multi-client API checks passed.`);
}finally{if(guest)await post('leave',guest);if(host)await post('leave',host);}
