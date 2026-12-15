import type {Input,MatchState,Player} from './engine';
import {receivingInput,type PassFlight} from './receiving';

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
/** Aim for the reachable path of a rolling/bouncing ball, rather than its old location. */
export function pickupPoint(player:Player,ball:MatchState['ball'],pace:number){
 const speed=Math.hypot(ball.vx,ball.vz),ground=ball.y<.3&&Math.abs(ball.vy)<1;
 const at=(time:number)=>{
  const travel=ground?Math.max(0,speed*Math.min(time,speed/1.65)-.825*Math.min(time,speed/1.65)**2):speed*time;
  return {x:clamp(ball.x+(speed?ball.vx/speed*travel:0),-52.5,52.5),z:clamp(ball.z+(speed?ball.vz/speed*travel:0),-34,34),y:Math.max(.11,ball.y+ball.vy*time-4.905*time*time)};
 };
 let point=at(.12);
 for(let time=.05;time<=1;time+=.05){point=at(time);if(point.y<=1.05&&Math.hypot(point.x-player.x,point.z-player.z)<=pace*time+.55)break;}
 return point;
}

/** Shared host/guest steering assist. An intentional move away always wins. */
export function ballControlInput(player:Player,input:Input,state:MatchState,pass:PassFlight|null=state.ball.pass):Input {
 if(state.restart||state.freeze||state.ended||state.ball.held||player.slide>0)return input;
 const assisted=receivingInput(player,input,pass),receiving=pass?.receiver===player.id;
 if(receiving&&pass.manual)return input;
 const ball=state.ball,distance=Math.hypot(ball.x-player.x,ball.z-player.z);
 // A runner ahead of a through ball must decelerate at the meeting point.
 // Turning back toward the ball mid-run makes them circle past the pass.
 if(receiving&&(distance>6||ball.y>2||(pass.x-ball.x)*ball.vx+(pass.z-ball.z)*ball.vz>0))return assisted;
 if(player.index===0||ball.y>2)return assisted;
 const norm=Math.hypot(input.x,input.z),own=ball.owner===player.id;
 if(own){
  if(norm<.1&&distance>1.7&&distance<=2.3&&Math.hypot(ball.vx,ball.vz)<1){
   const step=(distance-1.35)/distance;
   return {...input,x:(ball.x-player.x)*step,z:(ball.z-player.z)*step,sprint:false};
  }
  // Let an outstretched dribble pull the running path slightly toward the next touch.
  if(norm<.1||distance<1.05||distance>2.3)return input;
  const bx=(ball.x-player.x)/distance,bz=(ball.z-player.z)/distance,alignment=(input.x*bx+input.z*bz)/norm;
  if(alignment<.25)return input;
  const weight=clamp((distance-1.05)*.45,0,.45);
  return {...input,x:input.x/norm*(1-weight)+bx*weight,z:input.z/norm*(1-weight)+bz*weight};
 }
 if(ball.owner>=0)return assisted;
 if(player.touch>.12)return assisted;
 const radius=receiving?6:7;
 if(distance>radius)return assisted;
 const target=pickupPoint(player,ball,input.sprint?8.4:5.5),dx=target.x-player.x,dz=target.z-player.z,d=Math.hypot(dx,dz);
 if(d<.05)return {...assisted,x:0,z:0};
 const tx=dx/d,tz=dz/d;
 if(receiving&&!pass.manual)return {...assisted,x:tx*Math.min(1,d/1.1),z:tz*Math.min(1,d/1.1)};
 if(norm<.1)return {...input,x:tx*Math.min(1,d/1.25),z:tz*Math.min(1,d/1.25),sprint:false};
 const alignment=(input.x*tx+input.z*tz)/norm;
 if(alignment<.2)return input;
 // Correct small aiming errors near the ball, without replacing deliberate directions.
 const weight=.35+.4*(1-clamp(distance/radius,0,1));
 const x=input.x/norm*(1-weight)+tx*weight,z=input.z/norm*(1-weight)+tz*weight;
 const length=Math.hypot(x,z)||1,arrival=distance<1.4?Math.min(1,d/1.1):1;
 return {...input,x:x/length*arrival,z:z/length*arrival};
}
