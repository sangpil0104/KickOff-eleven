import { getClub } from '../clubs';
import { advanceBall, BALL_RADIUS, type BallContact, type Point } from './ball-physics';
import { predictControlledMovement, movePlayerWithInertia } from './movement';
import {getFormation} from '../formations';
import { type PassFlight } from './receiving';
import {ballControlInput} from './ball-control';
import {constrainRestartPlayer, type Restart} from './restarts';
import {goalkeeperInput, inPenaltyArea, prepareKeeperDive} from './goalkeeper';
import {advanceMatchClock} from './match-clock';
import {dribbleTouch} from './dribbling';
import {challengeContact} from './challenges';
import {resolveSwitchPlayer} from './selection';
import {TeamMovement} from './off-ball';
export type Action={id:number;key:string;power:number;q:boolean;z:boolean;aimX?:number;aimZ?:number;restartId?:number;switchTarget?:number;kicker?:number;defender?:number};
export type Input={x:number;z:number;sprint:boolean;protect:boolean;press:boolean;keeper:boolean;support:boolean;action:Action|null;seq:number};
export const neutral=():Input=>({x:0,z:0,sprint:false,protect:false,press:false,keeper:false,support:false,action:null,seq:0});
export type Player={id:number;team:0|1;index:number;x:number;z:number;vx:number;vz:number;angle:number;stamina:number;anim:number;slide:number;h:number;w:number;touch:number;reaction:number;save:number;diveDirection:number;dive:number;dribble:number;challenge:number;challengeCooldown:number};
export type MatchState={players:Player[];ball:{x:number;y:number;z:number;vx:number;vy:number;vz:number;spin:number;owner:number;lock:number;lastTeam:number;pass:PassFlight|null;held:boolean};score:[number,number];selected:[number,number];clock:number;stoppage:[number,number];addedTime:[number,number];periodStarted:boolean;half:number;freeze:number;ended:boolean;event:{id:number;kind:string;text:string;team:number};clubs:[string,string];tick:number;restartId:number;restart:Restart|null;ack:[number,number];ackAge:[number,number]};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const hypot=Math.hypot;
export class FootballEngine {
 private movement=new TeamMovement();
 state:MatchState; private handled=[0,0]; private eventId=1; private ownerTime=0;
 constructor(home:string,away:string) {
  const players:Player[]=[];
  for(let t=0;t<2;t++) for(let i=0;i<11;i++) {const c=getClub(t?away:home), f=getFormation(c.id).slots[i], sign=t?-1:1;players.push({id:t*11+i,team:t as 0|1,index:i,x:f.x*sign,z:f.z*sign,vx:0,vz:0,angle:sign*Math.PI/2,stamina:1,anim:0,slide:0,h:c.heights[i]/100,w:c.weights[i],touch:0,reaction:0,save:0,diveDirection:0,dive:0,dribble:0,challenge:0,challengeCooldown:0});}
  this.state={players,ball:{x:0,y:BALL_RADIUS,z:0,vx:0,vy:0,vz:0,spin:0,owner:9,lock:0,lastTeam:0,pass:null,held:false},score:[0,0],selected:[9,20],clock:0,stoppage:[0,0],addedTime:[0,0],periodStarted:false,half:1,freeze:3,ended:false,event:{id:1,kind:'whistle',text:'KICK OFF',team:0},clubs:[home,away],tick:0,restartId:0,restart:null,ack:[0,0],ackAge:[0,0]};
  this.kickoff(0);this.state.freeze=3;
 }
 direction(team:number){return (team===0?1:-1)*(this.state.half===1?1:-1);}
 restore(state:MatchState,lastInput:Input|null){this.movement=new TeamMovement();this.ownerTime=0;this.state=state;this.state.tick=Math.max(state.tick,Date.now());this.state.restartId??=0;this.state.restart??=null;this.state.stoppage??=[0,0];this.state.addedTime??=[0,0];this.state.periodStarted??=state.clock>0;this.state.ball.pass??=null;this.state.ball.held??=false;this.state.ack??=[0,0];this.state.ackAge??=[0,0];this.eventId=state.event.id;this.handled=[0,lastInput?.action?.id??0];for(const p of state.players){p.touch??=0;p.reaction??=0;p.save??=0;p.diveDirection??=0;p.dive??=0;p.dribble??=0;p.challenge??=0;p.challengeCooldown??=0;}}
 private emit(kind:string,text:string,team=-1){this.state.event={id:++this.eventId,kind,text,team};}
 private kickoff(team:number){
  const s=this.state;
  s.restartId++;this.ownerTime=0;
  for(const p of s.players){const f=getFormation(s.clubs[p.team]).kickoff[p.index],dir=this.direction(p.team);p.x=f.x*dir;p.z=f.z*dir;p.vx=p.vz=0;p.angle=dir*Math.PI/2;p.anim=p.slide=p.touch=p.reaction=p.save=p.diveDirection=p.dive=p.dribble=p.challenge=p.challengeCooldown=0;}
  const striker=s.players[team*11+9];striker.x=-this.direction(team)*.55;striker.z=0;
  Object.assign(s.ball,{x:0,z:0,y:BALL_RADIUS,vx:0,vy:0,vz:0,spin:0,owner:striker.id,lock:.5,lastTeam:team,pass:null,held:false});
  s.restart={kind:'KICK OFF',team,taker:striker.id,x:0,z:0};
  s.selected[team]=striker.id;s.selected[1-team]=(1-team)*11+9;
 }
 private restart(kind:Restart['kind'],team:number,x:number,z:number){
  const s=this.state, candidates=s.players.filter(p=>p.team===team && (kind==='GOAL KICK'?p.index===0:p.index!==0));
  const p=candidates.sort((a,b)=>hypot(a.x-x,a.z-z)-hypot(b.x-x,b.z-z))[0];
  p.x=x-this.direction(team)*.55;p.z=z;p.vx=p.vz=0;p.anim=p.slide=p.touch=p.reaction=p.save=p.dive=0;s.selected[team]=p.id;
  s.restartId++;this.ownerTime=0;
  for(const player of s.players)player.challenge=player.challengeCooldown=player.dribble=0;
  Object.assign(s.ball,{x,z,y:BALL_RADIUS,vx:0,vy:0,vz:0,spin:0,owner:p.id,lock:.4,lastTeam:team,pass:null,held:false});
  s.restart={kind,team,taker:p.id,x,z};for(const player of s.players)constrainRestartPlayer(player,s.restart,s.half);
  s.freeze=1.5;this.emit('whistle',kind,team);
 }
 private kick(p:Player,action:Action,input:Input){
  const s=this.state,b=s.ball,dir=this.direction(p.team);let dx=action.aimX??input.x,dz=action.aimZ??input.z;const directional=hypot(dx,dz)>.1;
  const aimX=dx,aimZ=dz,kickoffPass=s.restart?.kind==='KICK OFF'&&action.key==='s';b.pass=null;
  s.restart=null;b.held=false;p.dive=p.save=p.dribble=p.challenge=0;
  if(!directional){dx=Math.sin(p.angle);dz=Math.cos(p.angle);}
  const power=clamp(action.power,.15,1);let speed=18,lift=.7,spin=0;
  if(action.key==='d'){
   // Assisted goal targeting retains a directional aiming component.
   const goalX=dir*53,goalZ=directional?clamp(p.z+dz*14,-3.25,3.25):clamp(p.z*.10,-2.5,2.5);
   dx=goalX-b.x;dz=goalZ-b.z;speed=22+power*13;lift=1.4+power*3.1;
   if(action.q){speed=18+power*9;lift=9+power*4;}
   if(action.z){speed=22+power*7;lift=2.6;spin=(p.z>0?-1:1)*.95;}
   s.players[(1-p.team)*11].reaction=.18;
   this.emit('shot','SHOT',p.team);
  } else {
   let best:Player|undefined,bestScore=-Infinity,outlet:Player|undefined,outletDistance=Infinity;
   const aimLength=hypot(dx,dz)||1;
   for(const mate of s.players){
    if(mate.team!==p.team||mate.id===p.id)continue;
    const tx=mate.x-p.x,tz=mate.z-p.z,d=hypot(tx,tz);if(d<2)continue;
    if(kickoffPass&&mate.index!==0&&d<outletDistance){outlet=mate;outletDistance=d;}
    const alignment=(tx*dx+tz*dz)/(d*aimLength);if(directional&&alignment<.50)continue;
    const desired=8+power*30;
    const score=alignment*(directional?24:8)-Math.abs(d-desired)*.3+(action.key==='w'?tx*dir*.12:0);
    if(score>bestScore){best=mate;bestScore=score;}
   }
   // At kickoff nobody can be ahead of the taker. Don't pass to the other striker.
   if(kickoffPass&&(!best||!directional)&&outlet)best=outlet;
   if(best){
    let targetX=best.x,targetZ=best.z;
    if(action.key==='w'){
     const lead=Math.min(3+power*6,Math.max(2,.25*hypot(targetX-b.x,targetZ-b.z)));
     targetX+=dir*lead;targetZ+=clamp(best.vz*.35,-1.8,1.8);
    }
    else {targetX+=clamp(best.vx*.25,-1.4,1.4);targetZ+=clamp(best.vz*.25,-1.4,1.4);}
    targetX=clamp(targetX,-51,51);targetZ=clamp(targetZ,-33,33);dx=targetX-b.x;dz=targetZ-b.z;
    b.pass={receiver:best.id,team:p.team,x:targetX,z:targetZ,aimX,aimZ,released:false,manual:false,remaining:5};s.selected[p.team]=best.id;
   }
   else {dx=dx/aimLength*(8+power*32);dz=dz/aimLength*(8+power*32);}
   const dist=hypot(dx,dz);speed=clamp(Math.sqrt(2*1.65*dist)+5+power*7,10,29);lift=.35;
   if(action.key==='a'||(action.key==='w'&&action.q)){
    // Solve both components for the same landing time, using advanceBall's
    // exponential air drag and gravity. Higher power flattens the trajectory.
    const flight=clamp(.5+dist/(17+power*10),.65,3.35);
    speed=dist*.12/-Math.expm1(-.12*flight);
    lift=4.905*flight-(Math.max(b.y,BALL_RADIUS)-BALL_RADIUS)/flight;
   }
   if(action.z && action.key==='s')speed*=1.35;
   if(action.key==='s'&&action.q)p.anim=1;
   this.emit('kick','PASS',p.team);
  }
  const len=hypot(dx,dz)||1;dx/=len;dz/=len;
  b.y=Math.max(BALL_RADIUS+.01,b.y);b.vx=dx*speed;b.vz=dz*speed;b.vy=lift;b.spin=spin;b.owner=-1;b.lock=.15;b.lastTeam=p.team;p.anim=1;p.touch=.25;p.angle=Math.atan2(dx,dz);this.ownerTime=0;
 }
 private action(team:number,input:Input){
  const a=input.action;if(!a||a.id<=this.handled[team])return;this.handled[team]=a.id;
  if(a.restartId!==undefined&&a.restartId!==this.state.restartId)return;
  const s=this.state,p=s.players[s.selected[team]],b=s.ball;
  if(s.restart&&(team!==s.restart.team||p.id!==s.restart.taker))return;
  if(a.kicker!==undefined&&(a.kicker!==p.id||b.owner!==p.id))return;
  if(a.defender!==undefined&&(a.defender!==p.id||b.owner===p.id))return;
  if(b.held&&b.owner!==p.id)return;
  if(a.key==='s'&&a.switchTarget!==undefined&&b.owner===p.id)return;
  if(b.owner===p.id && ['s','w','a','d'].includes(a.key)){this.kick(p,a,input);return;}
  if(a.key==='s'){
   const next=resolveSwitchPlayer(s,team as 0|1,a.switchTarget);if(next!==null)s.selected[team]=next;
  }
  if(a.key==='d'||a.key==='a'){
   if(p.challengeCooldown>0)return;
   p.anim=1;p.slide=a.key==='a'?.65:0;p.challenge=a.key==='a'?.5:.24;p.challengeCooldown=a.key==='a'?.9:.48;
  }
 }
 private challenges(inputs:[Input,Input],restarting:Restart|null){
  const s=this.state,b=s.ball;if(s.restart||b.held)return;
  for(const p of s.players){
   // A pending or same-frame pre-whistle challenge cannot steal a restart kick.
   if(restarting&&p.team!==restarting.team)continue;
   const result=challengeContact(p,s,inputs);if(!result)continue;
   const victim=b.owner>=0?s.players[b.owner]:null;
   if(victim){victim.touch=Math.max(victim.touch,.3);victim.dribble=victim.challenge=0;}
   const dx=b.x-p.x,dz=b.z-p.z,d=hypot(dx,dz)||1;
   b.owner=result==='control'?p.id:-1;b.pass=null;b.lastTeam=p.team;b.spin=0;b.lock=0;
   if(result==='control'){b.vx=p.vx;b.vz=p.vz;b.vy=0;s.selected[p.team]=p.id;p.touch=.08;}
   else {b.vx=dx/d*6+p.vx*.3;b.vz=dz/d*6+p.vz*.3;b.vy=.35;p.touch=.12;}
   p.challenge=0;p.challengeCooldown=Math.max(p.challengeCooldown,.4);this.ownerTime=0;this.emit('tackle','TACKLE',p.team);
   break;
  }
 }
 private firstPlayerContact(from:Point,to:Point):BallContact|null {
  const s=this.state,b=s.ball,dx=to.x-from.x,dz=to.z-from.z,A=dx*dx+dz*dz;
  if(s.restart||b.held)return null;
  const owningTeam=b.owner>=0?s.players[b.owner].team:-1;let first:BallContact|null=null;
  for(const p of s.players){
   const receiving=b.pass?.receiver===p.id;
   if(p.touch>.02||p.id===b.owner||p.team===owningTeam||(b.owner<0&&p.team===b.lastTeam&&b.lock>0&&!receiving))continue;
   // Let a nearby teammate dummy the ball for the designated receiver.
   // A missed, manually redirected or intercepted pass is immediately playable.
   if(!receiving&&b.pass?.team===p.team&&!b.pass.manual&&s.selected[p.team]===b.pass.receiver&&
     (b.pass.x-from.x)*b.vx+(b.pass.z-from.z)*b.vz>0&&hypot(p.x-b.pass.x,p.z-b.pass.z)<4)continue;
   const dir=this.direction(p.team),inArea=(x:number,z:number)=>inPenaltyArea(x,z,dir);
   const hands=p.index===0&&(p.reaction<=0||p.dive>0)&&inArea(p.x,p.z)&&inArea(from.x,from.z);
   // Overlapping feet alone are not a new tackle. An active tackle is resolved
   // separately, while a moving dribble can still be intercepted passively.
   if(owningTeam>=0&&!hands&&(b.lock>0||hypot(b.vx-p.vx,b.vz-p.vz)<.6))continue;
   const reach=hands?(p.dive>0?1.8:1.45):receiving?.85:.65,ox=from.x-p.x,oz=from.z-p.z,C=ox*ox+oz*oz-reach*reach;
   let t=0;if(C>0){if(A<1e-12)continue;const B=2*(ox*dx+oz*dz),disc=B*B-4*A*C;if(disc<0)continue;t=(-B-Math.sqrt(disc))/(2*A);}
   if(t<0||t>1||first&&first.t<=t)continue;
   const y=from.y+(to.y-from.y)*t,x=from.x+dx*t,z=from.z+dz*t;
   if(y>(hands?p.h+.5:1.05)||(hands&&!inArea(x,z)))continue;
   first={t,resolve:()=>{
    if(b.owner>=0){
     const previous=s.players[b.owner];
     previous.touch=Math.max(previous.touch,.3);previous.dribble=previous.challenge=0;
    }
    const speed=hypot(b.vx-p.vx,b.vz-p.vz),controlledPass=!!b.pass&&speed<30&&b.vy<2;this.ownerTime=0;b.pass=null;
    if(hands){
     p.save=.7;p.diveDirection=Math.sign(b.z-p.z||1);
     // A rushing keeper adds closing speed, not shot power, to a controlled dribble.
     const smother=owningTeam>=0&&owningTeam!==p.team&&p.dive>0&&b.y<.85&&hypot(b.vx,b.vz)<15;
     if(!smother&&(speed>19||Math.abs(b.z-p.z)>.85||b.y>p.h*.82)){b.vx=dir*(6+speed*.3);b.vz=p.diveDirection*(7+speed*.18);b.vy=2.5;b.owner=-1;b.lock=.27;p.touch=.3;}
     else {b.owner=p.id;b.held=true;b.lock=.35;b.vx=b.vz=b.vy=0;p.vx=p.vz=0;p.touch=.2;s.selected[p.team]=p.id;}
     b.lastTeam=p.team;this.emit('save','SAVE',p.team);
    }else if(!controlledPass&&(speed>17||y>.7)){
     // Reflect at the first body contact, before the ball passes through the player.
     let nx=b.x-p.x,nz=b.z-p.z,len=hypot(nx,nz);if(len<1e-6){nx=-b.vx;nz=-b.vz;len=hypot(nx,nz)||1;}
     nx/=len;nz/=len;const dot=b.vx*nx+b.vz*nz;
     b.vx=(b.vx-1.5*Math.min(0,dot)*nx)*.47;b.vz=(b.vz-1.5*Math.min(0,dot)*nz)*.47;b.vy=y>.7?1.2:.35;b.owner=-1;b.lastTeam=p.team;b.lock=.13;p.touch=.16;this.emit('touch','',p.team);
    }else {b.owner=p.id;b.lastTeam=p.team;b.lock=.2;b.vx=p.vx+(b.vx-p.vx)*.08;b.vz=p.vz+(b.vz-p.vz)*.08;b.vy=Math.min(0,b.vy);p.touch=.06;s.selected[p.team]=p.id;this.emit(owningTeam>=0?'tackle':'touch',owningTeam>=0?'INTERCEPTION':'',p.team);}
   }};
  }
  return first;
 }
 step(dt:number,inputs:[Input,Input]) {
  const s=this.state;if(s.ended)return;dt=clamp(dt,0,.05);s.tick++;
  if(s.freeze>0){advanceMatchClock(s,dt,true);s.freeze=Math.max(0,s.freeze-dt);if(s.freeze<1e-7)s.freeze=0;for(const p of s.players)constrainRestartPlayer(p,s.restart,s.half);for(let t=0;t<2;t++)this.handled[t]=Math.max(this.handled[t],inputs[t].action?.id??0);s.ack=[inputs[0].seq,inputs[1].seq];s.ackAge=[0,0];return;}
  for(let team=0;team<2;team++){s.ackAge[team]=s.ack[team]===inputs[team].seq?s.ackAge[team]+dt:0;s.ack[team]=inputs[team].seq;}
  s.periodStarted=true;
  for(const p of s.players)constrainRestartPlayer(p,s.restart,s.half);
  const restarting=s.restart;
  for(let t=0;t<2;t++){if(restarting&&t!==restarting.team){this.handled[t]=Math.max(this.handled[t],inputs[t].action?.id??0);continue;}this.action(t,inputs[t]);}
  const interval=advanceMatchClock(s,dt,!!s.restart);
  if(interval==='half'){s.half=2;s.clock=180;s.periodStarted=false;this.kickoff(1);s.freeze=4;this.emit('whistle','SECOND HALF',1);return;}
  if(interval==='full'){s.ended=true;this.emit('whistle','FULL TIME');return;}
  const b=s.ball;b.lock=Math.max(0,b.lock-dt);if(b.pass){b.pass.remaining-=dt;if(b.pass.remaining<=0)b.pass=null;}
  const owningTeam=b.owner<0?-1:s.players[b.owner].team;
  const offBallPlan=this.movement.targets(s,inputs,dt);
  for(const p of s.players){
   const dir=this.direction(p.team),input=inputs[p.team],controlled=p.id===s.selected[p.team];let dx=0,dz=0,speed=5.6;
   prepareKeeperDive(p,s);const closing=goalkeeperInput(p,s,input),usingControls=controlled||!!closing;
   if(usingControls){const heldDive=b.held&&b.owner===p.id&&p.dive>0;predictControlledMovement(p,heldDive?neutral():(closing??ballControlInput(p,input,s)),dt);if(input.press&&b.owner===p.id&&hypot(input.x,input.z)<.1)p.angle=dir*Math.PI/2;}
   else {
    let tx:number,tz:number;
    if(p.index===0){tx=-dir*49+dir*clamp((b.x*dir+52)/30,0,2.8);tz=clamp(b.z*.18,-3.4,3.4);speed=6.1;if(b.owner<0&&b.vx*dir<-2&&p.reaction<=0){const arrival=clamp((p.x-b.x)/b.vx,0,1.2);tz=clamp(b.z+b.vz*arrival,-5,5);}if(input.keeper&&owningTeam!==p.team){tx=b.x;tz=b.z;speed=7;}}
    else {
     const target=offBallPlan[p.id];tx=target?.x??p.x;tz=target?.z??p.z;speed=target?.speed??5.6;
    }
    dx=tx-p.x;dz=tz-p.z;const d=hypot(dx,dz);if(d>.4){dx/=d;dz/=d;speed*=Math.min(1,d/2);}else dx=dz=0;
   }
   if(!usingControls){
   if(p.slide>.25){dx=Math.sin(p.angle);dz=Math.cos(p.angle);speed=8;}
   movePlayerWithInertia(p,dx,dz,speed,dt);}
   p.anim=Math.max(0,p.anim-dt*3);p.slide=Math.max(0,p.slide-dt);p.touch=Math.max(0,p.touch-dt);p.reaction=Math.max(0,p.reaction-dt);p.save=Math.max(0,p.save-dt);p.dive=Math.max(0,p.dive-dt);p.dribble=Math.max(0,p.dribble-dt);p.challenge=Math.max(0,p.challenge-dt);p.challengeCooldown=Math.max(0,p.challengeCooldown-dt);
  }
  // Shoulder separation and body contact preserve each player's mass differences.
  for(let i=0;i<22;i++) for(let j=i+1;j<22;j++){
   const a=s.players[i],c=s.players[j],dx=c.x-a.x,dz=c.z-a.z,d2=dx*dx+dz*dz;
   if(d2>=.58*.58||d2<=.001*.001)continue;
   const d=Math.sqrt(d2),shift=(.58-d)/d,share=c.w/(a.w+c.w);
   a.x-=dx*shift*share;a.z-=dz*shift*share;c.x+=dx*shift*(1-share);c.z+=dz*shift*(1-share);
  }
  for(const p of s.players)constrainRestartPlayer(p,s.restart,s.half);
  if(s.restart)return;
  this.challenges(inputs,restarting);
  if(b.held&&b.owner>=0){
   const keeper=s.players[b.owner];this.ownerTime+=dt;
   if(inPenaltyArea(keeper.x,keeper.z,this.direction(keeper.team))){
    const follow=1-Math.exp(-dt*18);b.x+=(keeper.x+Math.sin(keeper.angle)*.55-b.x)*follow;b.z+=(keeper.z+Math.cos(keeper.angle)*.55-b.z)*follow;b.y+=((keeper.dive>0?.3:1)-b.y)*follow;b.vx=b.vy=b.vz=0;return;
   }
   b.held=false;b.y=BALL_RADIUS;
  }
  if(b.owner>=0){
   const p=s.players[b.owner];this.ownerTime+=dt;const distance=hypot(p.x-b.x,p.z-b.z);
   if(distance>2.3||b.y>1.2)b.owner=-1;
   else dribbleTouch(p,b,inputs[p.team].protect);
   if(p.index===0 && this.ownerTime>1.25 && p.id!==s.selected[p.team])this.kick(p,{id:0,key:'s',power:.5,q:false,z:false},neutral());
  } else this.ownerTime=0;
  const motion=advanceBall(b,dt,(from,to)=>this.firstPlayerContact(from,to));if(motion.post)this.emit('post','POST');
  const crossing=motion.exit;
  if(crossing?.kind==='goal-line'){
   if(crossing.goal){const scored=this.direction(0)===crossing.side?0:1;s.score[scored]++;this.kickoff(1-scored);s.freeze=3.3;this.emit('goal','GOAL',scored);}
   else {const defending=this.direction(0)===crossing.side?1:0;if(b.lastTeam===defending)this.restart('CORNER',1-defending,crossing.side*51.8,Math.sign(b.z||1)*33.5);else this.restart('GOAL KICK',defending,crossing.side*47,0);}
   return;
  }
  if(crossing?.kind==='touchline'||Math.abs(b.z)>34+BALL_RADIUS){this.restart('THROW IN',1-b.lastTeam,clamp(b.x,-49,49),Math.sign(b.z)*33.2);return;}
 }
}
