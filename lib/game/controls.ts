import type {Action, MatchState} from './engine';
import {getNextSwitchPlayer} from './selection';
import {approachingPass} from './receiving';

type Charge={at:number;owner:number;restartId:number;aimX:number;aimZ:number;q:boolean;z:boolean};
/** Keyboard charge state, independent of render timing and key-release order. */
export class MatchKeys {
 keys=new Set<string>();
 private charges=new Map<string,Charge>();
 private queued:{action:Action;until:number}|null=null;
 private actionId=Date.now();
 constructor(private role:0|1){}
 get direction(){return {x:Number(this.keys.has('arrowright'))-Number(this.keys.has('arrowleft')),z:Number(this.keys.has('arrowdown'))-Number(this.keys.has('arrowup'))};}
 private playable(state:MatchState|null){return !!state&&!state.freeze&&!state.ended;}
 private capture(){
  const {x,z}=this.direction;
  for(const charge of this.charges.values()){
   if(x||z){charge.aimX=x;charge.aimZ=z;}
   charge.q ||= this.keys.has('q');charge.z ||= this.keys.has('z');
  }
 }
 down(key:string,now:number,state:MatchState|null):Action|null{
  this.keys.add(key);this.capture();
  if(!['s','w','a','d'].includes(key)||!this.playable(state))return null;
  this.queued=null;
  const selected=state!.selected[this.role];
  if(state!.ball.owner!==selected&&!approachingPass(state!,this.role))return key==='w'?null:{id:++this.actionId,key,power:.5,q:this.keys.has('q'),z:this.keys.has('z'),restartId:state!.restartId,...(key==='s'?{switchTarget:getNextSwitchPlayer(state!,this.role)??undefined}:{defender:selected})};
  const {x,z}=this.direction;
  this.charges.set(key,{at:now,owner:selected,restartId:state!.restartId,aimX:x,aimZ:z,q:this.keys.has('q'),z:this.keys.has('z')});return null;
 }
 up(key:string,now:number,state:MatchState|null):Action|null{
  // Key releases must not collapse a diagonal aim one axis at a time.
  const charge=this.charges.get(key);this.keys.delete(key);this.charges.delete(key);
  if(!charge||!state||!this.playable(state)||charge.restartId!==state.restartId||charge.owner!==state.selected[this.role])return null;
  const action={id:++this.actionId,key,power:Math.min(1,(now-charge.at)/850),aimX:charge.aimX,aimZ:charge.aimZ,q:charge.q,z:charge.z,restartId:charge.restartId,kicker:charge.owner};
  if(charge.owner===state.ball.owner)return action;
  if(approachingPass(state,this.role))this.queued={action,until:now+400};
  return null;
 }
 sync(state:MatchState|null,now=performance.now()):Action|null{
  if(!state||!this.playable(state)){this.queued=null;this.charges.clear();return null;}
  const selected=state.selected[this.role],owns=state.ball.owner===selected;
  const ready=owns||approachingPass(state,this.role);
  for(const [key,charge] of this.charges)if(!ready||state.restartId!==charge.restartId||selected!==charge.owner)this.charges.delete(key);
  if(this.queued){
   const {action,until}=this.queued;
   if(!ready||now>until||state.restartId!==action.restartId||action.kicker!==selected)this.queued=null;
   else if(owns){this.queued=null;return action;}
  }
  return null;
 }
 get waitingToKick(){return !!this.queued||this.charges.size>0;}
 charge(now:number){const first=this.charges.values().next().value as Charge|undefined;return first?Math.min(1,(now-first.at)/850):0;}
 clear(){this.keys.clear();this.charges.clear();this.queued=null;}
}
