import type {MatchState,Player} from './engine';

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
/** A foot contact changes velocity; the ball keeps rolling freely between contacts. */
export function dribbleTouch(p:Player,b:MatchState['ball'],protect:boolean):void {
 const speed=Math.hypot(p.vx,p.vz),distance=Math.hypot(b.x-p.x,b.z-p.z);
 const slipping=Math.hypot(b.vx-p.vx,b.vz-p.vz)>2.2;
 // A planted foot can cushion a turn or braking touch before the next running stride.
 if((p.touch>0&&!slipping)||distance>1.7||b.y>.55)return;
 const running=clamp((speed-3)/5,0,1),cadence=protect?.23:.28+running*.12;
 const forwardX=speed>.7?p.vx/speed:Math.sin(p.angle),forwardZ=speed>.7?p.vz/speed:Math.cos(p.angle);
 const travelled=p.x*forwardX+p.z*forwardZ;
 const lead=protect?.38:.48+running*(.58+.27*Math.sin(travelled*.85));
 // Alternate feet with distance travelled; avoid a rigid ball glued to the torso.
 const side=protect?0:Math.sin(travelled*2.8)*(.045+running*.065);
 const targetX=p.x+forwardX*lead+forwardZ*side,targetZ=p.z+forwardZ*lead-forwardX*side;
 const correctionX=clamp((targetX-b.x)/cadence,-4,4),correctionZ=clamp((targetZ-b.z)/cadence,-4,4);
 b.vx=p.vx+correctionX;b.vz=p.vz+correctionZ;b.vy=speed>3?.16+running*.16:0;b.spin=0;
 p.touch=cadence;p.dribble=.16;
}
