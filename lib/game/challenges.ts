import type {Input,MatchState,Player} from './engine';

/** Ball reach and a clear path matter; strength only helps while actively shielding. */
export function challengeContact(p:Player,s:MatchState,inputs:[Input,Input]):'control'|'poke'|null {
 const b=s.ball;
 if(s.restart||b.held||p.touch>.02||b.y>.85||b.owner===p.id)return null;
 const victim=b.owner>=0?s.players[b.owner]:null;
 if(victim?.team===p.team)return null;
 const dx=b.x-p.x,dz=b.z-p.z,distance=Math.hypot(dx,dz);
 const active=p.challenge>0,sliding=active&&p.slide>0;
 const facing=distance>.001?(Math.sin(p.angle)*dx+Math.cos(p.angle)*dz)/distance:1;
 if(facing<(sliding?.15:-.2))return null;
 // A defender cannot reach straight through the carrier's body to a hidden ball.
 if(victim&&distance>.001){
  const ux=victim.x-p.x,uz=victim.z-p.z,along=(ux*dx+uz*dz)/(distance*distance);
  const shield=inputs[victim.team].protect;
  const width=shield?.46+Math.max(-.03,Math.min(.05,(victim.w-p.w)*.002)):.28;
  if(along>.12&&along<.92&&Math.hypot(ux-along*dx,uz-along*dz)<width)return null;
 }
 if(active){
  if(distance>(sliding?1.95:1.65))return null;
  return sliding||Math.hypot(b.vx-p.vx,b.vz-p.vz)>12?'poke':'control';
 }
 if(!victim||p.index===0||p.challengeCooldown>0)return null;
 const vx=victim.x-p.x,vz=victim.z-p.z,bodyDistance=Math.hypot(vx,vz);
 if(bodyDistance>.9||distance>1.25)return null;
 const input=inputs[p.team],controlled=s.selected[p.team]===p.id;
 const closing=bodyDistance>.001?((p.vx-victim.vx)*vx+(p.vz-victim.vz)*vz)/bodyDistance:0;
 if(!(controlled||input.press)||closing<.65)return null;
 // C helps a carrier hold shoulder contact but does not stop a tackle from the front.
 if(inputs[victim.team].protect&&distance>.8)return null;
 return 'control';
}
