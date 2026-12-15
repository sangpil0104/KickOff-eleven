import type {Session,Room} from '../room-types';
import {neutral,type Input,type MatchState} from './engine';
import {FRAME_VERSION,packFrame,unpackFrame} from './wire';
type ApiReply={error?:string;session:Session;payload:unknown;status?:string;ok?:boolean};
export async function roomRequest(session:Session|null,body:Record<string,unknown>):Promise<ApiReply>{
 const res=await fetch('/api/rooms',{method:'POST',headers:{'Content-Type':'application/json',...(session?{Authorization:`Bearer ${session.token}`}:{})},body:JSON.stringify({...body,...(session?{id:session.id}:{})}),signal:AbortSignal.timeout(8000)});
 const data=await res.json() as ApiReply;if(!res.ok)throw new Error(data.error||'서버에 연결할 수 없습니다.');return data;
}
const STALE_MS=500;
function controlsChanged(a:Input,b:Input):boolean {
 return a.x!==b.x||a.z!==b.z||a.sprint!==b.sprint||a.protect!==b.protect||
  a.press!==b.press||a.keeper!==b.keeper||a.support!==b.support||a.action?.id!==b.action?.id;
}
export class MatchConnection {
 remoteInput:Input=neutral();remoteState:MatchState|null=null;lastReceived=Date.now();latency=-1;mode:'direct'|'relay'='relay';error='';
 private peer:RTCPeerConnection|null=null;private channel:RTCDataChannel|null=null;private stopped=false;private timer:ReturnType<typeof setInterval>|null=null;private signaling:ReturnType<typeof setInterval>|null=null;private latestState:MatchState|null=null;private localInput:Input=neutral();private busy=false;private signalBusy=false;private hasRemote=false;private lastSeq=-1;private lastTick=-1;private lastSend=0;private checkpointAt=0;
 private compact=false;private sentInput=neutral();private sentEvent=-1;private sentTick=-1;
 private lastDirect=0;private relayUntil=0;private requestRelayAt=0;
 private finishGathering:(()=>void)|null=null;
 constructor(private session:Session){this.timer=setInterval(()=>void this.sync(),100);void this.connect();}
 update(state:MatchState|null,input:Input){
  if(this.stopped)return;
  this.latestState=state;this.localInput=input;
  const now=performance.now(),elapsed=now-this.lastSend;
  if(this.session.role===1){
   // Send edges immediately, including key releases. Repeating held controls and
   // the last action ID repairs drops on the unordered, non-retransmitting channel.
   const changed=controlsChanged(input,this.sentInput);
   if(this.channel?.readyState==='open'&&(changed||elapsed>=45)){
    if(this.send({kind:'input',payload:input,version:FRAME_VERSION})){
     this.lastSend=now;this.sentInput={...input};
    }
   }else if(changed&&this.channel?.readyState!=='open'&&!this.busy){
    this.sentInput={...input};void this.sync();
   }
   return;
  }
  if(!state||this.channel?.readyState!=='open')return;
  const eventChanged=state.event.id!==this.sentEvent;
  if(!eventChanged&&(elapsed<32||(state.tick===this.sentTick&&elapsed<200)))return;
  // Do not queue stale snapshots behind a slow link. Retry only the freshest
  // simulation state on a later render frame. Legacy peers still receive JSON.
  if(this.channel.bufferedAmount>(this.compact?2400:16000))return;
  if(this.send(this.compact?packFrame(state):{kind:'state',payload:state})){
   this.lastSend=now;this.sentEvent=state.event.id;this.sentTick=state.tick;
  }
 }
 private send(data:unknown):boolean {
  const channel=this.channel;
  if(this.stopped||channel?.readyState!=='open'||channel.bufferedAmount>16000)return false;
  try{
   if(data instanceof ArrayBuffer)channel.send(data);else channel.send(JSON.stringify(data));
   return true;
  }catch{this.mode='relay';return false;}
 }
 private receive(payload:unknown){
  if(!payload||typeof payload!=='object')return;
  if(this.session.role===0){const input=payload as Input;if(!Number.isSafeInteger(input.seq)||input.seq<=this.lastSeq||!Number.isFinite(input.x)||!Number.isFinite(input.z))return;this.lastSeq=input.seq;this.remoteInput={...input,x:Math.max(-1,Math.min(1,input.x)),z:Math.max(-1,Math.min(1,input.z))};}
  else {const state=payload as MatchState;if(!Array.isArray(state.players)||state.players.length!==22||!Number.isFinite(state.tick)||state.tick<=this.lastTick)return;this.lastTick=state.tick;this.remoteState=state;}
  this.lastReceived=Date.now();this.error='';
 }
 private attach(channel:RTCDataChannel){
  if(this.stopped){channel.close();return;}
  this.channel=channel;channel.binaryType='arraybuffer';
  channel.onopen=()=>{this.mode='direct';this.error='';this.lastDirect=Date.now();};
  channel.onclose=channel.onerror=()=>{this.mode='relay';};
  channel.onmessage=event=>{
   if(this.stopped)return;
   try{
    const now=Date.now();
    if(event.data instanceof ArrayBuffer){
     if(this.session.role!==1)return;
     const state=unpackFrame(event.data);
     if(!state)return;
     this.receive(state);
    }else{
     const msg=JSON.parse(event.data);
     if(msg.kind==='ping'){this.send({kind:'pong',sent:msg.sent});return;}
     if(msg.kind==='pong'){if(this.mode==='direct')this.latency=now-msg.sent;return;}
     if(msg.kind==='relay'){this.relayUntil=now+700;return;}
     if(msg.kind!==(this.session.role===0?'input':'state'))return;
     if(this.session.role===0)this.compact=msg.version===FRAME_VERSION;
     this.receive(msg.payload);
    }
    this.lastDirect=now;
    if(now>=this.relayUntil)this.mode='direct';
   }catch{/* Malformed datagram. The next frame stands alone. */}
  };
 }
 private async gathered(){
  const p=this.peer;if(!p||this.stopped||p.iceGatheringState==='complete')return;
  await new Promise<void>(resolve=>{
   const done=()=>{clearTimeout(timer);p.removeEventListener('icegatheringstatechange',check);this.finishGathering=null;resolve();};
   const check=()=>{if(p.iceGatheringState==='complete')done();};
   const timer=setTimeout(done,3500);
   this.finishGathering=done;p.addEventListener('icegatheringstatechange',check);
  });
 }
 private async connect(){
  try{
   if(!('RTCPeerConnection' in window))return;
   this.peer=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
   this.peer.onconnectionstatechange=()=>{if(this.peer?.connectionState!=='connected')this.mode='relay';};
   if(this.session.role===0){this.attach(this.peer.createDataChannel('football',{ordered:false,maxRetransmits:0}));await this.peer.setLocalDescription(await this.peer.createOffer());await this.gathered();if(this.stopped)return;await roomRequest(this.session,{action:'signal',offer:JSON.stringify(this.peer.localDescription)});}
   else this.peer.ondatachannel=event=>this.attach(event.channel);
   if(this.stopped)return;
   this.signaling=setInterval(()=>void this.exchangeSignal(),1200);void this.exchangeSignal();
  }catch{this.mode='relay';}
 }
 private async exchangeSignal(){
  if(this.stopped||this.signalBusy)return;if(this.channel?.readyState==='open'){this.send({kind:'ping',sent:Date.now()});return;}if(this.hasRemote)return;this.signalBusy=true;
  try{const res=await fetch(`/api/rooms?id=${this.session.id}`,{headers:{Authorization:`Bearer ${this.session.token}`},signal:AbortSignal.timeout(6000)});if(!res.ok)return;const {room}=await res.json() as {room:Room},value=room?.[this.session.role===0?'answer':'offer'];if(!value||this.stopped||!this.peer)return;await this.peer.setRemoteDescription(JSON.parse(value));this.hasRemote=true;if(this.session.role===1){await this.peer.setLocalDescription(await this.peer.createAnswer());await this.gathered();if(!this.stopped)await roomRequest(this.session,{action:'signal',answer:JSON.stringify(this.peer.localDescription)});}}
  catch{this.mode='relay';}finally{this.signalBusy=false;}
 }
 private async sync(){
  if(this.stopped)return;
  const now=Date.now(),open=this.channel?.readyState==='open';
  const stale=open&&now-this.lastDirect>STALE_MS;
  // An open data channel can stop delivering in only one direction. Tell
  // the other participant to post frequent HTTP updates too, while probing RTC.
  if(stale&&now>=this.requestRelayAt){this.send({kind:'relay'});this.requestRelayAt=now+350;}
  const direct=open&&!stale&&now>=this.relayUntil;
  this.mode=direct?'direct':'relay';
  if(this.session.role===0&&now-this.lastReceived>STALE_MS&&this.remoteInput.seq===this.lastSeq){
   // Never run on the opponent's last key press for the whole disconnect grace period.
   this.remoteInput={...neutral(),seq:this.lastSeq};
  }
  if(this.busy||(direct&&now-this.checkpointAt<2000))return;
  this.checkpointAt=now;this.busy=true;const start=performance.now();
  try{const result=await roomRequest(this.session,{action:'sync',...(this.session.role===0?{state:this.latestState}:{input:this.localInput})});if(this.stopped)return;if(this.mode==='relay')this.latency=Math.round(performance.now()-start);this.receive(result.payload);if(result.status==='waiting')this.error='상대가 방을 나갔습니다.';}
  catch(error){if(!this.stopped&&this.mode==='relay')this.error=error instanceof Error?error.message:'상대와 다시 연결 중…';}
  finally{this.busy=false;}
 }
 dispose(){this.stopped=true;if(this.timer)clearInterval(this.timer);if(this.signaling)clearInterval(this.signaling);this.finishGathering?.();this.channel?.close();this.peer?.close();}
}
