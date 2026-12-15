// Metres and seconds. Regulation size-5 ball and goal geometry.
export const BALL_RADIUS = 0.11;
export const GOAL_LINE = 52.5;
export const GOAL_HALF_WIDTH = 3.66;
export const GOAL_HEIGHT = 2.44;
export type BallMotion={x:number;y:number;z:number;vx:number;vy:number;vz:number;spin:number};
export type Point={x:number;y:number;z:number};
export type BallContact={t:number;resolve:()=>void};
type Boundary={t:number;side:number;goal:boolean;kind:'goal-line'|'touchline'};
type Collision={t:number;nx:number;ny:number;nz:number};
function circleHit(a:number,b:number,da:number,db:number,r:number):number|null {
 const A=da*da+db*db;if(A<1e-12)return null;
 const B=2*(a*da+b*db),C=a*a+b*b-r*r;
 if(C<0)return a*da+b*db<0?0:null;
 const disc=B*B-4*A*C;if(disc<0)return null;
 const t=(-B-Math.sqrt(disc))/(2*A);return t>=0&&t<=1?t:null;
}
/** Earliest swept-sphere contact with either post or the crossbar. */
export function goalFrameCollision(from:Point,to:Point):Collision|null {
 let hit:Collision|null=null;const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,r=BALL_RADIUS+.06;
 for(const sign of [-1,1]) {
  const gx=sign*GOAL_LINE;
  for(const gz of [-GOAL_HALF_WIDTH,GOAL_HALF_WIDTH]) {
   const t=circleHit(from.x-gx,from.z-gz,dx,dz,r);if(t===null||hit&&hit.t<=t)continue;
   const y=from.y+dy*t;if(y<0||y>GOAL_HEIGHT)continue;
   const nx=from.x+dx*t-gx,nz=from.z+dz*t-gz,len=Math.hypot(nx,nz)||1;
   hit={t,nx:nx/len,ny:0,nz:nz/len};
  }
  const t=circleHit(from.x-gx,from.y-GOAL_HEIGHT,dx,dy,r);
  if(t!==null&&(!hit||t<hit.t)&&Math.abs(from.z+dz*t)<=GOAL_HALF_WIDTH){const nx=from.x+dx*t-gx,ny=from.y+dy*t-GOAL_HEIGHT,len=Math.hypot(nx,ny)||1;hit={t,nx:nx/len,ny:ny/len,nz:0};}
 }
 return hit;
}
export function advanceBall(ball:BallMotion,dt:number,playerContact?:(from:Point,to:Point)=>BallContact|null):{previous:Point;post:boolean;exit:Boundary|null} {
 const previous={x:ball.x,y:ball.y,z:ball.z};
 const vx=ball.vx,vz=ball.vz;ball.vx-=vz*ball.spin*dt*.12;ball.vz+=vx*ball.spin*dt*.12;
 ball.vy-=9.81*dt;
 let remaining=dt,post=false,exit:Boundary|null=null;
 // Resolve events in travel order, then integrate the remaining frame after a rebound.
 for(let iteration=0;iteration<5&&remaining>1e-7;iteration++){
  const from={x:ball.x,y:ball.y,z:ball.z},to={x:ball.x+ball.vx*remaining,y:Math.max(BALL_RADIUS,ball.y+ball.vy*remaining),z:ball.z+ball.vz*remaining};
  const frame=goalFrameCollision(from,to),player=playerContact?.(from,to)??null;
  const goal=goalLineCrossing(from,to);let boundary:Boundary|null=goal?{...goal,kind:'goal-line'}:null;
  for(const side of [-1,1])if(from.z*side<=34+BALL_RADIUS&&to.z*side>34+BALL_RADIUS){const t=(side*(34+BALL_RADIUS)-from.z)/(to.z-from.z);if(!boundary||t<boundary.t)boundary={t,side,goal:false,kind:'touchline'};}
  const collisionT=Math.min(frame?.t??Infinity,player?.t??Infinity);
  if(boundary&&boundary.t<=collisionT){Object.assign(ball,{x:from.x+(to.x-from.x)*boundary.t,y:from.y+(to.y-from.y)*boundary.t,z:from.z+(to.z-from.z)*boundary.t});exit=boundary;break;}
  if(!Number.isFinite(collisionT)){Object.assign(ball,to);break;}
  Object.assign(ball,{x:from.x+(to.x-from.x)*collisionT,y:from.y+(to.y-from.y)*collisionT,z:from.z+(to.z-from.z)*collisionT});remaining*=1-collisionT;
  if(frame&&frame.t<= (player?.t??Infinity)){
   const dot=ball.vx*frame.nx+ball.vy*frame.ny+ball.vz*frame.nz;
   ball.vx-=1.72*dot*frame.nx;ball.vy-=1.72*dot*frame.ny;ball.vz-=1.72*dot*frame.nz;
   // The reflected velocity separates the ball; a position nudge could skip a nearby line.
   post=true;
  }else player!.resolve();
 }
 if(ball.y<=BALL_RADIUS){ball.y=BALL_RADIUS;ball.vy=ball.vy< -1.05?-ball.vy*.53:Math.max(0,ball.vy);const speed=Math.hypot(ball.vx,ball.vz);const reduced=Math.max(0,speed-1.65*dt);if(speed){ball.vx*=reduced/speed;ball.vz*=reduced/speed;}ball.spin*=Math.exp(-dt*.7);}
 else {const drag=Math.exp(-dt*.12);ball.vx*=drag;ball.vz*=drag;}
 return {previous,post,exit};
}
/** Whole-ball crossing, evaluated at the crossing instant rather than frame end. */
export function goalLineCrossing(from:Point,to:Point):{t:number;side:number;goal:boolean}|null {
 const line=GOAL_LINE+BALL_RADIUS;
 for(const side of [-1,1]){
  if(from.x*side>=line||to.x*side<line)continue;
  const t=(side*line-from.x)/(to.x-from.x),z=from.z+(to.z-from.z)*t,y=from.y+(to.y-from.y)*t;
  return {t,side,goal:Math.abs(z)+BALL_RADIUS<GOAL_HALF_WIDTH&&y+BALL_RADIUS<GOAL_HEIGHT&&y>=BALL_RADIUS-.025};
 }
 return null;
}
