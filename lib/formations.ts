export type FormationName = '4-3-3' | '4-2-3-1' | '4-4-2' | '3-4-2-1';
export type Position = 'GK' | 'LB' | 'LCB' | 'CB' | 'RCB' | 'RB' | 'LWB' | 'RWB' | 'LCM' | 'CM' | 'RCM' | 'CDM' | 'LDM' | 'RDM' | 'LM' | 'RM' | 'CAM' | 'LAM' | 'RAM' | 'LW' | 'RW' | 'SS' | 'ST';
export type FormationSlot = Readonly<{role:Position;x:number;z:number;attacking:boolean}>;
export type ClubFormation = Readonly<{name:FormationName;slots:readonly FormationSlot[];kickoff:readonly FormationSlot[]}>;
type SlotSpec = readonly [role:Position,x:number,z:number,attacking?:boolean];

// Attack is +X. Array indexes identify players, not universal playing positions.
// Keeping those identities stable also keeps names and body profiles together.
const backFour:SlotSpec[] = [['GK',-48,0],['LB',-30,-24],['LCB',-34,-9],['RCB',-34,9],['RB',-30,24]];
const three:SlotSpec[] = [...backFour,['LCM',-10,-15],['CDM',-19,0],['RCM',-10,15],['LW',12,-25,true],['ST',18,0,true],['RW',12,25,true]];
const doublePivot:SlotSpec[] = [...backFour,['LDM',-19,-9],['RDM',-19,9],['CAM',2,0,true],['LAM',6,-23,true],['ST',19,0,true],['RAM',6,23,true]];
const twoStrikers:SlotSpec[] = [...backFour,['LCM',-14,-8],['RCM',-14,8],['SS',15,-7,true],['LM',-8,-25],['ST',19,7,true],['RM',-8,25]];
const threeBacks:SlotSpec[] = [
 ['GK',-48,0],['LWB',-13,-28],['CB',-35,0],['RCB',-32,15],['RWB',-13,28],['LCB',-32,-15],
 ['LCM',-16,-8],['RCM',-16,8],['LAM',8,-11,true],['ST',20,0,true],['RAM',8,11,true],
];

function formation(name:FormationName,specs:readonly SlotSpec[],order?:readonly number[]):ClubFormation {
 const slots=specs.map((_,index)=>{const [role,x,z,attacking=false]=specs[order?.[index]??index];return Object.freeze({role,x,z,attacking});});
 const kickoff=slots.map((slot,index)=>{
  let x=slot.x>0?-4-slot.x*.15:slot.x;
  if(index===9)return Object.freeze({...slot,x:-10,z:0});
  // The non-kicking side must also remain outside the centre circle. Central
  // attacking midfielders drop behind the designated striker instead of stacking.
  if(Math.abs(slot.z)<8&&x>-18)x=-18;
  if(Math.hypot(x,slot.z)<10)x=-Math.sqrt(100-slot.z*slot.z);
  return Object.freeze({...slot,x});
 });
 return Object.freeze({name,slots:Object.freeze(slots),kickoff:Object.freeze(kickoff)});
}

// Fixed representative 2025/26 shapes, not live tactical or usage statistics.
// Official match/tactical references and the three necessary XI changes: FORMATIONS.md.
export const CLUB_FORMATIONS:Readonly<Record<string,ClubFormation>>=Object.freeze({
 'arsenal':formation('4-3-3',three,[0,1,2,3,4,7,6,5,8,9,10]),
 'man-city':formation('4-3-3',three,[0,1,2,3,4,7,6,5,8,9,10]),
 'man-utd':formation('4-2-3-1',doublePivot,[0,1,2,3,4,7,6,5,8,9,10]),
 'aston-villa':formation('4-2-3-1',doublePivot,[0,1,2,3,4,5,6,10,8,9,7]),
 'liverpool':formation('4-2-3-1',doublePivot,[0,1,2,3,4,7,5,6,8,9,10]),
 'barcelona':formation('4-2-3-1',doublePivot),
 'real-madrid':formation('4-3-3',three),
 'villarreal':formation('4-4-2',twoStrikers),
 'atletico':formation('4-4-2',twoStrikers),
 'betis':formation('4-2-3-1',doublePivot,[0,1,2,3,4,7,6,5,8,9,10]),
 'bayern':formation('4-2-3-1',doublePivot),
 'dortmund':formation('3-4-2-1',threeBacks),
 'leipzig':formation('4-3-3',three),
 'stuttgart':formation('4-2-3-1',doublePivot),
 'hoffenheim':formation('4-4-2',twoStrikers,[0,1,2,3,4,10,5,6,7,9,8]),
});
export function getFormation(clubId:string|null|undefined):ClubFormation {return CLUB_FORMATIONS[clubId??'']??CLUB_FORMATIONS.arsenal;}
export function getPlayerPosition(clubId:string|null|undefined,index:number):Position {return getFormation(clubId).slots[index]?.role??'ST';}
