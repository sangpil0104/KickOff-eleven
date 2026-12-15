import type {MatchState,Player} from './engine';
import {approachingPass} from './receiving';

function canSwitch(state:MatchState,team:0|1):boolean {
 return !state.ended&&state.freeze===0&&!state.restart&&!state.ball.held&&state.ball.owner!==state.selected[team]&&!approachingPass(state,team);
}
function candidate(state:MatchState,team:0|1,id:number|undefined):Player|undefined {
 if(id===undefined||!Number.isInteger(id))return;
 const player=state.players[id];
 if(player?.id===id&&player.team===team&&player.index!==0&&id!==state.selected[team])return player;
}

/** The same recommendation drives the visible cursor and an unannotated S action. */
export function getNextSwitchPlayer(state:MatchState,team:0|1):number|null {
 if(!canSwitch(state,team))return null;
 const ball=state.ball,speed=Math.hypot(ball.vx,ball.vz),lookAhead=Math.min(.28,3.5/Math.max(speed,1));
 const x=ball.x+ball.vx*lookAhead,z=ball.z+ball.vz*lookAhead;
 let best:number|null=null,bestTime=Infinity;
 for(const player of state.players){
  if(!candidate(state,team,player.id))continue;
  const dx=x-player.x,dz=z-player.z,distance=Math.hypot(dx,dz),pace=Math.hypot(player.vx,player.vz);
  const approach=distance>.01?(player.vx*dx+player.vz*dz)/distance:0;
  // Prefer a defender already running into the interception over one sprinting away.
  const turnCost=pace>.5?(1-approach/pace)*Math.min(.26,pace*.04):0;
  const arrival=distance/6+turnCost;
  if(arrival<bestTime-1e-9||(Math.abs(arrival-bestTime)<1e-9&&(best===null||player.id<best))){best=player.id;bestTime=arrival;}
 }
 return best;
}

/** Preserve the preview seen at keydown even if the remote snapshot moves in flight. */
export function resolveSwitchPlayer(state:MatchState,team:0|1,requested?:number):number|null {
 if(!canSwitch(state,team))return null;
 return candidate(state,team,requested)?.id??getNextSwitchPlayer(state,team);
}
