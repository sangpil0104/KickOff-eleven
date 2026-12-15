import {getFormation, type FormationSlot} from '../formations';
import type {Input, MatchState, Player} from './engine';

export type OffBallTarget = {x:number;z:number;speed:number};
type LocalPlayer = {player:Player;x:number;z:number;slot:FormationSlot};
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const isBack=(slot:FormationSlot)=>['LB','LCB','CB','RCB','RB'].includes(slot.role);
const isCentralBack=(slot:FormationSlot)=>['LCB','CB','RCB'].includes(slot.role);
const isWingBack=(slot:FormationSlot)=>slot.role==='LWB'||slot.role==='RWB';

/** Cost of an opponent standing between the carrier and a potential receiver. */
function lanePressure(x:number,z:number,ball:{x:number;z:number},opponents:LocalPlayer[]):number {
 const dx=x-ball.x,dz=z-ball.z,length2=dx*dx+dz*dz;
 if(length2<1)return 10;
 let pressure=0;
 for(const opponent of opponents){
  const projection=((opponent.x-ball.x)*dx+(opponent.z-ball.z)*dz)/length2;
  if(projection<.12||projection>1.12)continue;
  const gap=Math.hypot(opponent.x-ball.x-dx*projection,opponent.z-ball.z-dz*projection);
  pressure+=Math.max(0,3.2-gap)*(projection>.85?1.3:1);
 }
 return pressure;
}

/** Shift a support lane around a marker, without abandoning its formation side. */
function openLane(target:OffBallTarget,ball:{x:number;z:number},opponents:LocalPlayer[]):void {
 let best={x:target.x,z:target.z},bestCost=lanePressure(best.x,best.z,ball,opponents);
 if(bestCost<=.48)return;
 for(const [dx,dz] of [[0,-4],[0,4],[-3,-3],[-3,3],[2,-3],[2,3]]){
  const x=clamp(target.x+dx,-46,47),z=clamp(target.z+dz,-31,31);
  const cost=lanePressure(x,z,ball,opponents)+Math.hypot(dx,dz)*.16;
  if(cost<bestCost){best={x,z};bestCost=cost;}
 }
 target.x=best.x;target.z=best.z;
}

/** When a winger reaches the byline, take up two staggered finishing positions.
 * Keep one player available for a pullback instead of overrunning the pass. */
function supportCross(available:LocalPlayer[],targets:Map<number,OffBallTarget>,ball:{x:number;z:number},opponents:LocalPlayer[]){
 const strength=clamp((ball.x-29)/12,0,1)*clamp((Math.abs(ball.z)-9)/8,0,1);
 if(!strength)return;
 const side=Math.sign(ball.z);
 const forwards=available.filter(p=>p.slot.attacking);
 const centre=forwards.find(p=>p.slot.role==='ST')??forwards.find(p=>p.slot.role==='SS')??forwards[0];
 if(!centre)return;
 const far=forwards.filter(p=>p!==centre).sort((a,b)=>(a.slot.z-b.slot.z)*side)[0];
 for(const runner of [centre,far]){
  if(!runner)continue;
  const target=targets.get(runner.player.id)!;
  const spot={x:Math.min(ball.x-(runner===centre?4:1),runner===centre?42:46),z:side*(runner===centre?2:-6),speed:7.1};
  openLane(spot,ball,opponents);
  target.x+=(spot.x-target.x)*strength;
  target.z+=(spot.z-target.z)*strength;
  target.speed=spot.speed;
 }
}

/**
 * Compute one consistent tactical picture before any player moves. Coordinates
 * below are relative to the team's attacking direction, including after halftime.
 * A pass retains team possession, so every teammate does not chase its flight.
 */
export function buildOffBallPlan(state:MatchState,inputs:[Input,Input]):Array<OffBallTarget|null> {
 const result:Array<OffBallTarget|null>=state.players.map(()=>null);
 if(state.ended)return result;
 const owner=state.ball.owner>=0?state.players[state.ball.owner]:undefined;
 const possession=owner?.team??state.ball.pass?.team??-1;
 for(const team of [0,1] as const){
  const direction=(team===0?1:-1)*(state.half===1?1:-1);
  const formation=getFormation(state.clubs[team]);
  const players=state.players.filter(p=>p.team===team&&p.index!==0).map(player=>({player,x:player.x*direction,z:player.z*direction,slot:formation.slots[player.index]}));
  const opponents=state.players.filter(p=>p.team!==team&&p.index!==0).map(player=>({player,x:player.x*direction,z:player.z*direction,slot:getFormation(state.clubs[player.team]).slots[player.index]}));
  const available=players.filter(p=>p.player.id!==state.selected[team]&&p.player.id!==owner?.id);
  if(state.restart){
   // Waiting for a kickoff must not pull the forwards out of their club's shape.
   // Other dead balls retain a spread shape; the engine enforces legal distances.
   for(const p of available){const slot=state.restart.kind==='KICK OFF'?formation.kickoff[p.player.index]:p.slot;result[p.player.id]={x:slot.x*direction,z:slot.z*direction,speed:4.7};}
   continue;
  }
  const pass=state.ball.pass?.team===team?state.ball.pass:null;
  const ball={x:(pass?pass.x:state.ball.x)*direction,z:(pass?pass.z:state.ball.z)*direction};
  const attacking=possession===team,targets=new Map<number,OffBallTarget>();
  let looseChaser:LocalPlayer|undefined;
  for(const p of available){
   const slot=p.slot;
   if(attacking){
    const advance=isBack(slot)?.34:.44;
    const x=slot.x+ball.x*advance+(isBack(slot)?6:7);
    const z=slot.z*(isBack(slot)?.94:1)+ball.z*.13;
    targets.set(p.player.id,{x,z,speed:5.8});
   }else{
    const x=slot.x*(isBack(slot)?.68:.7)+ball.x*(isBack(slot)?.30:.40)-8;
    const z=slot.z*.82+ball.z*.24;
    targets.set(p.player.id,{x,z,speed:6.2});
   }
  }
  if(attacking){
   const defenders=opponents.map(p=>p.x).sort((a,b)=>b-a);
   const runLimit=Math.max(ball.x,defenders[1]??46)-1.2;
   for(const p of available){
    const target=targets.get(p.player.id)!;
    if(p.slot.attacking){
     // Slow, staggered check-and-go runs make space for the carrier even when
     // they pause. The run follows a channel, then checks back for a pass.
     const run=(1+Math.sin(state.clock*.62+p.player.index*1.7))*.5;
     target.x=Math.min(target.x+run*8,runLimit);
     target.z+=Math.sign(p.slot.z||((p.player.index%2)*2-1))*(2.5-5*run);
     target.speed=run>.45?7.1:5.5;
     openLane(target,ball,opponents);
    }else if(isWingBack(p.slot)){
     target.x+=clamp((ball.x+20)*.12,0,6);target.z=clamp(p.slot.z+ball.z*.06,-30,30);
     target.speed=6.6;
    }
   }
   // Two different midfielders make a near-side triangle. The other players
   // retain width/depth rather than gathering around the ball.
   const support=available.filter(p=>!isBack(p.slot)&&!isWingBack(p.slot)&&p.slot.role!=='ST'&&p.slot.role!=='SS');
   const used=new Set<number>();
   for(const side of [-1,1]){
    const choice=support.filter(p=>!used.has(p.player.id)).sort((a,b)=>{
     const score=(p:LocalPlayer)=>distance(p,ball)+Math.max(0,-p.slot.z*side)*.7+(p.slot.attacking?5:0);
     return score(a)-score(b)||a.player.id-b.player.id;
    })[0];
    if(!choice)continue;
    used.add(choice.player.id);
    const target=targets.get(choice.player.id)!;
    const nearSide=clamp(.5+side*ball.z/6,0,1);
    // Near our own goal the outlet stays ahead of the goal line, giving the
    // keeper a distribution option instead of asking midfielders to run behind.
    target.x=Math.max(ball.x,-35)+3-10*nearSide+Math.sin(state.clock*.48+choice.player.index)*1.5;
    target.z=clamp(ball.z+side*(11-3*nearSide),-29,29);
    target.speed=6.1;openLane(target,ball,opponents);
   }
   supportCross(available,targets,ball,opponents);
   if(inputs[team].support){
    const helper=available.filter(p=>!isCentralBack(p.slot)).sort((a,b)=>distance(a,ball)-distance(b,ball))[0];
    if(helper){
     const target=targets.get(helper.player.id)!;target.x=ball.x-4;target.z=clamp(ball.z+(helper.z>=ball.z?5:-5),-31,31);target.speed=7;openLane(target,ball,opponents);
     const gap=distance(target,ball);if(gap>7.5){target.x=ball.x+(target.x-ball.x)*7.5/gap;target.z=ball.z+(target.z-ball.z)*7.5/gap;}
    }
   }
   // A support run should clear the path of a pass to a more distant teammate.
   if(pass&&!pass.manual){
    const dx=state.ball.x*direction-ball.x,dz=state.ball.z*direction-ball.z,len=Math.hypot(dx,dz);
    if(len>3){
     const nx=-dz/len,nz=dx/len;
     for(const p of available){
      const along=((p.x-ball.x)*dx+(p.z-ball.z)*dz)/len;
      if(along<0||along>len-1)continue;
      const offset=(p.x-ball.x)*nx+(p.z-ball.z)*nz;
      if(Math.abs(offset)>2.5)continue;
      const target=targets.get(p.player.id)!;
      const toSide=(target.x-ball.x)*nx+(target.z-ball.z)*nz;
      const sign=Math.sign(Math.abs(offset)>.25?offset:toSide)||1;
      if(toSide*sign>=2)continue;
      target.x=p.x+nx*(2*sign-offset);
      target.z=p.z+nz*(2*sign-offset);
     }
    }
   }
  }else{
   const ranked=available.slice().sort((a,b)=>{
    const score=(p:LocalPlayer)=>distance(p,ball)+(isCentralBack(p.slot)&&ball.x>-22?3:0);
    return score(a)-score(b)||a.player.id-b.player.id;
   });
   // A keeper holding the ball cannot be challenged. Retain the defensive
   // block until release instead of having attackers run into their hands.
   const presser=state.ball.held?undefined:ranked[0],cover=state.ball.held?undefined:ranked[1];
   if(presser){
    if(state.ball.owner<0)looseChaser=presser;
    const lead=looseChaser?.24:.14;
    targets.set(presser.player.id,{x:ball.x+state.ball.vx*direction*lead-(looseChaser?0:.45),z:ball.z+state.ball.vz*direction*lead,speed:inputs[team].press?7.5:6.5});
   }
   if(cover){
    // The covering player guards the goal-side passing lane, not the presser's
    // feet. Q still sends the closest additional defender toward the carrier.
    targets.set(cover.player.id,{x:ball.x-6,z:ball.z*.72,speed:6.6});
   }
   const markers=available.filter(p=>p!==presser&&p!==cover).sort((a,b)=>a.slot.x-b.slot.x||a.player.id-b.player.id);
   const marked=new Set<number>();
   for(const p of markers){
    const target=targets.get(p.player.id)!;
    let mark:LocalPlayer|undefined,best=Infinity;
    for(const v of opponents){
     if(v.player.id===owner?.id||marked.has(v.player.id)||v.x>=Math.min(25,ball.x+20))continue;
     const score=distance(v,target)+Math.max(0,v.x+15)*.15+(isCentralBack(p.slot)?Math.abs(v.z)*.18:0);
     if(score<best){mark=v;best=score;}
    }
    if(mark&&distance(mark,target)<21){
     marked.add(mark.player.id);
     const danger=mark.x<-28&&Math.abs(mark.z)<22;
     target.x=danger?mark.x-1.8:clamp(mark.x-2,target.x-10,target.x+8);
     target.z=danger?mark.z*.95:clamp(mark.z*.94,target.z-10,target.z+10);
     target.speed=danger?7:6.3;
    }
   }
  }
  for(const p of available){
   const target=targets.get(p.player.id)!;
   const xLimit=p===looseChaser?52.5:48,zLimit=p===looseChaser?34:31;
   result[p.player.id]={x:clamp(target.x,-xLimit,xLimit)*direction,z:clamp(target.z,-zLimit,zLimit)*direction,speed:target.speed};
  }
 }
 return result;
}

/** Re-plan runs at 12 Hz, while physics, tackles and manual controls stay at
 * 60 Hz. Invalidate immediately on a pass, turnover, switch or tactical input. */
export class TeamMovement {
 private plan:ReturnType<typeof buildOffBallPlan>|null=null;
 private refreshIn=0;
 private x=0;private z=0;
 private owner=-1;private receiver=-1;private restart:MatchState['restart']=null;
 private home=-1;private away=-1;private flags=0;
 targets(state:MatchState,inputs:[Input,Input],dt:number){
  const {ball,selected}=state;
  const flags=Number(inputs[0].press)+2*Number(inputs[1].press)+4*Number(inputs[0].support)+
    8*Number(inputs[1].support)+16*Number(ball.held)+32*Number(ball.pass?.manual??false)+64*state.half;
  const receiver=ball.pass?.receiver??-1;
  this.refreshIn-=dt;
  if(!this.plan||this.refreshIn<1e-6||flags!==this.flags||this.owner!==ball.owner||
    this.receiver!==receiver||this.restart!==state.restart||this.home!==selected[0]||
    this.away!==selected[1]||(this.x-ball.x)**2+(this.z-ball.z)**2>.75**2){
   this.plan=buildOffBallPlan(state,inputs);
   this.refreshIn=1/12;this.x=ball.x;this.z=ball.z;this.flags=flags;
   this.owner=ball.owner;this.receiver=receiver;this.restart=state.restart;
   this.home=selected[0];this.away=selected[1];
  }
  return this.plan;
 }
}
