import type {Input, MatchState, Player} from './engine';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const inPenaltyArea=(x:number,z:number,dir:number)=>x*dir>=-52.5&&x*dir<-36&&Math.abs(z)<20.16;

/** Automatic one-on-one closing, also used when the guest predicts a selected keeper. */
export function goalkeeperInput(p:Player,s:MatchState,input:Input):Input|null{
 if(p.index!==0||s.restart||s.ball.held)return null;
 const b=s.ball,dir=(p.team===0?1:-1)*(s.half===1?1:-1);
 const attacker=b.owner>=0?s.players[b.owner]:null;
 if(p.dive>0){return {...input,x:Math.sin(p.angle),z:Math.cos(p.angle),sprint:true,protect:false};}
 if(!attacker||attacker.team===p.team||b.y>1.2||b.x*dir>-34||Math.abs(b.z)>18||Math.hypot(b.x-p.x,b.z-p.z)>15)return null;
 if(s.selected[p.team]===p.id&&Math.hypot(input.x,input.z)>.1)return null;
 const tx=clamp((b.x+attacker.vx*.16)*dir,-51.8,-36.2)*dir,tz=clamp(b.z+attacker.vz*.16,-19.5,19.5);
 const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz)||1;
 return {...input,x:dx/d,z:dz/d,sprint:true,protect:false};
}

export function prepareKeeperDive(p:Player,s:MatchState){
 if(p.index!==0||s.restart||p.dive>0||p.reaction>0||s.ball.held)return;
 const b=s.ball,owner=b.owner>=0?s.players[b.owner]:null,dir=(p.team===0?1:-1)*(s.half===1?1:-1);
 if(!owner||owner.team===p.team||b.y>.85||!inPenaltyArea(p.x,p.z,dir)||!inPenaltyArea(b.x,b.z,dir)||Math.hypot(b.x-p.x,b.z-p.z)>2.35)return;
 p.dive=.65;p.save=.65;p.reaction=.95;p.angle=Math.atan2(b.x-p.x,b.z-p.z);p.diveDirection=0;
}
