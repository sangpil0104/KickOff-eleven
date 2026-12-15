import type {MatchState,Player} from './engine';

// Each datagram is independent. Scores, ticks, ball physics, acknowledgements and
// restarts stay exact. Only the guest's visual/prediction copy of players is packed.
export const FRAME_VERSION=1;
const PLAYER_BYTES=26,HEADER_BYTES=1+22*PLAYER_BYTES;
const encoder=new TextEncoder(),decoder=new TextDecoder();

export function packFrame(state:MatchState):ArrayBuffer {
 const {players,...metadata}=state;
 const json=encoder.encode(JSON.stringify(metadata));
 const packet=new ArrayBuffer(HEADER_BYTES+json.length),view=new DataView(packet);
 view.setUint8(0,FRAME_VERSION);
 new Uint8Array(packet,HEADER_BYTES).set(json);
 for(let i=0;i<22;i++){
  const p=players[i],offset=1+i*PLAYER_BYTES;
  // Pitch positions at 2 mm intervals, velocity at 1 mm/s. Heading can accumulate turns.
  view.setInt16(offset,Math.round(p.x*500));
  view.setInt16(offset+2,Math.round(p.z*500));
  view.setInt16(offset+4,Math.round(p.vx*1000));
  view.setInt16(offset+6,Math.round(p.vz*1000));
  view.setFloat32(offset+8,p.angle);
  view.setUint16(offset+12,Math.round(p.stamina*65535));
  view.setUint8(offset+14,Math.round(p.h*100));
  view.setUint8(offset+15,p.w);
  // Animation and cooldown values are at most one second. 5 ms is below a physics step.
  view.setUint8(offset+16,Math.round(p.anim*200));
  view.setUint8(offset+17,Math.round(p.slide*200));
  view.setUint8(offset+18,Math.round(p.touch*200));
  view.setUint8(offset+19,Math.round(p.reaction*200));
  view.setUint8(offset+20,Math.round(p.save*200));
  view.setInt8(offset+21,p.diveDirection);
  view.setUint8(offset+22,Math.round(p.dive*200));
  view.setUint8(offset+23,Math.round(p.dribble*200));
  view.setUint8(offset+24,Math.round(p.challenge*200));
  view.setUint8(offset+25,Math.round(p.challengeCooldown*200));
 }
 return packet;
}

export function unpackFrame(packet:ArrayBuffer):MatchState|null {
 if(packet.byteLength<=HEADER_BYTES||packet.byteLength>65536)return null;
 const view=new DataView(packet);
 if(view.getUint8(0)!==FRAME_VERSION)return null;
 const state=JSON.parse(decoder.decode(new Uint8Array(packet,HEADER_BYTES))) as MatchState;
 if(!state?.ball||!state.event||!state.clubs||!state.selected||!state.score||!Number.isFinite(state.tick))return null;
 const players:Player[]=[];
 for(let i=0;i<22;i++){
  const offset=1+i*PLAYER_BYTES;
  players.push({
   id:i,team:i<11?0:1,index:i%11,
   x:view.getInt16(offset)/500,z:view.getInt16(offset+2)/500,
   vx:view.getInt16(offset+4)/1000,vz:view.getInt16(offset+6)/1000,
   angle:view.getFloat32(offset+8),stamina:view.getUint16(offset+12)/65535,
   h:view.getUint8(offset+14)/100,w:view.getUint8(offset+15),
   anim:view.getUint8(offset+16)/200,slide:view.getUint8(offset+17)/200,
   touch:view.getUint8(offset+18)/200,reaction:view.getUint8(offset+19)/200,
   save:view.getUint8(offset+20)/200,diveDirection:view.getInt8(offset+21),
   dive:view.getUint8(offset+22)/200,dribble:view.getUint8(offset+23)/200,
   challenge:view.getUint8(offset+24)/200,challengeCooldown:view.getUint8(offset+25)/200,
  });
 }
 state.players=players;
 return state;
}
