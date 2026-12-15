import type {Input,MatchState,Player} from './engine';
import {predictControlledMovement} from './movement';
import {type PassFlight} from './receiving';
import {ballControlInput} from './ball-control';
import {constrainRestartPlayer} from './restarts';
import {goalkeeperInput,prepareKeeperDive} from './goalkeeper';
import {BALL_RADIUS,GOAL_LINE} from './ball-physics';

const LOCAL_LIMIT=.25,REMOTE_LIMIT=.1;
const within=(n:number,limit:number)=>Math.min(limit,Math.max(-limit,n));

// Move by velocity between updates, smoothing only the difference from the new
// position. Interpolating towards a stationary snapshot makes runners pulse.
function follow(from:number,to:number,velocity:number,advance:number,age:number,blend:number){
 const moved=from+velocity*advance;
 return moved+(to+velocity*age-moved)*blend;
}

/** Guest-side input prediction; authoritative scores, possession and clock stay host-owned. */
export class GuestPrediction {
 private pending:{input:Input;dt:number}[]=[];
 private predicted:Player|null=null;private tick=-1;private display:MatchState|null=null;
 private pass:PassFlight|null=null;
 private snapshotAge=0;private lead=0;

 private move(p:Player,controls:Input,target:MatchState,duration:number){
  let remaining=Math.min(duration,LOCAL_LIMIT-this.lead);
  while(remaining>1e-8){
   const step=Math.min(1/60,remaining);remaining-=step;this.lead+=step;
   prepareKeeperDive(p,target);
   const steering=target.ball.held&&target.ball.owner===p.id&&p.dive>0?{...controls,x:0,z:0}:(goalkeeperInput(p,target,controls)??ballControlInput(p,controls,target,this.pass));
   predictControlledMovement(p,steering,step);
   p.dive=Math.max(0,p.dive-step);p.reaction=Math.max(0,p.reaction-step);
   p.slide=Math.max(0,p.slide-step);p.touch=Math.max(0,p.touch-step);
   constrainRestartPlayer(p,target.restart,target.half);
  }
 }

 frame(target:MatchState,input:Input,dt:number):MatchState {
  const previous=this.display;
  const reset=!previous||target.half!==previous.half||target.restartId!==previous.restartId||
   target.score.some((v,i)=>v!==previous.score[i])||target.freeze>0||target.ended;
  const selected=target.selected[1],ack=target.ack?.[1]??0;
  const switched=this.predicted?.id!==selected,fresh=reset||target.tick!==this.tick;
  const oldAge=this.snapshotAge;
  this.snapshotAge=fresh?0:oldAge+dt;
  if(reset||switched||oldAge>=LOCAL_LIMIT)this.pending.length=0;
  if(!reset&&this.snapshotAge<LOCAL_LIMIT&&input.seq>ack)this.pending.push({input:{...input},dt});
  if(fresh||switched){
   this.predicted={...target.players[selected]};
   this.pass=target.ball.pass?{...target.ball.pass}:null;
   this.tick=target.tick;this.lead=0;
   // Replay only recent unacknowledged inputs. The host also simulates the
   // held input between acknowledgements, so omit time it already covered.
   let total=0,start=this.pending.length;
   while(start>0&&this.pending[start-1].input.seq>ack&&total<LOCAL_LIMIT)total+=this.pending[--start].dt;
   if(start)this.pending.splice(0,start);
   let covered=Math.max(target.ackAge?.[1]??0,total-LOCAL_LIMIT);
   for(const p of this.pending){
    if(p.dt>covered)this.move(this.predicted,p.input,target,p.dt-covered);
    covered=Math.max(0,covered-p.dt);
   }
  }else if(this.predicted){
   this.move(this.predicted,input,target,dt);
  }

  const prior=reset?target:previous;
  const age=Math.min(REMOTE_LIMIT,this.snapshotAge);
  const advance=reset?0:fresh?Math.min(dt,REMOTE_LIMIT):Math.max(0,age-oldAge);
  const t=1-Math.exp(-dt*19);
  const players=target.players.map((p,i)=>{
   if(i===selected&&this.predicted)return {...this.predicted};
   if(reset)return {...p};
   const from=prior.players[i],da=(p.angle-from.angle)%(Math.PI*2);
   const x=follow(from.x,p.x,p.vx,advance,age,t),z=follow(from.z,p.z,p.vz,advance,age,t);
   return {...p,x:within(x,Math.abs(z)<3.35?54:GOAL_LINE),z:within(z,34.5),
    angle:from.angle+(da>Math.PI?da-Math.PI*2:da< -Math.PI?da+Math.PI*2:da)*t};
  });
  for(const p of players)constrainRestartPlayer(p,target.restart,target.half);
  const ball={...target.ball};
  if(!reset&&!target.restart){
   const bt=1-Math.exp(-dt*24);
   if(ball.owner===selected||ball.held&&ball.owner>=0){
    const source=target.players[ball.owner],owner=players[ball.owner];
    let rollX=0,rollZ=0;
    if(!ball.held&&ball.y<.55){
     rollX=(ball.vx-source.vx)*age;rollZ=(ball.vz-source.vz)*age;
     const scale=Math.min(1,.2/(Math.hypot(rollX,rollZ)||1));rollX*=scale;rollZ*=scale;
    }
    ball.x+=owner.x-source.x+rollX;ball.z+=owner.z-source.z+rollZ;
   }else{
    ball.x=follow(prior.ball.x,ball.x,ball.vx,advance,age,bt);
    ball.z=follow(prior.ball.z,ball.z,ball.vz,advance,age,bt);
   }
   // Let the host confirm a goal or throw-in before showing the entire ball out.
   ball.x=within(ball.x,Math.max(GOAL_LINE,Math.abs(target.ball.x)));
   ball.z=within(ball.z,Math.max(34,Math.abs(target.ball.z)));
   ball.y=Math.max(BALL_RADIUS,follow(prior.ball.y,ball.y,ball.vy,advance,age,bt));
  }
  this.display={...target,players,ball};return this.display;
 }
}
