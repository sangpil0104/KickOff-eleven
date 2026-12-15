import type {Input, MatchState, Player} from './engine';

export type PassFlight = {
 receiver:number; team:number; x:number; z:number; aimX:number; aimZ:number;
 released:boolean; manual:boolean; remaining:number;
};

/** Reserve offensive keys for an imminent reception only. Until the pass is
 * within reach, S is still available for manually changing the receiver. */
export function approachingPass(state:MatchState,team:0|1){
 const b=state.ball,p=state.players[state.selected[team]];
 if(state.restart||state.ended||state.freeze||b.owner>=0||!b.pass||
    b.pass.team!==team||b.pass.receiver!==p.id||b.y>2.5||b.vy>2)return false;
 const dx=p.x-b.x,dz=p.z-b.z,gap=Math.hypot(dx,dz);
 if(gap>6)return false;
 const closing=((b.vx-p.vx)*dx+(b.vz-p.vz)*dz)/Math.max(.01,gap);
 return gap<=.85||(closing>0&&gap<=.85+.38*closing);
}

/** Keep the original pass aim from steering the newly selected receiver away. */
export function receivingInput(player:Player,input:Input,pass:PassFlight|null|undefined):Input {
 if(!pass||pass.receiver!==player.id)return input;
 const length=Math.hypot(input.x,input.z),aimLength=Math.hypot(pass.aimX,pass.aimZ);
 // Re-pressing the original pass direction anticipates the first touch.
 // An actual change of direction takes manual control until the keys are released.
 if(length>.1&&(pass.manual||aimLength<.1||(input.x*pass.aimX+input.z*pass.aimZ)/(length*aimLength)<.95)){
  pass.manual=true;return input;
 }
 if(length<.1){pass.released=true;pass.manual=false;}
 const dx=pass.x-player.x,dz=pass.z-player.z,distance=Math.hypot(dx,dz);
 // Arrive smoothly instead of running through the reception point.
 const speed=Math.min(1,distance/1.3);
 return {...input,x:distance>.1?dx/distance*speed:0,z:distance>.1?dz/distance*speed:0,sprint:false,protect:false};
}
