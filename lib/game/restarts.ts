import type {Player} from './engine';
export type Restart={kind:'KICK OFF'|'THROW IN'|'CORNER'|'GOAL KICK';team:number;taker:number;x:number;z:number};
export const restartRadius=(restart:Restart)=>restart.kind==='THROW IN'?2:9.15;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));

/** Shared by authority and guest prediction; also applied after body separation. */
export function constrainRestartPlayer(p:Player,restart:Restart|null|undefined,half:number){
 if(!restart)return;
 const dir=(p.team===0?1:-1)*(half===1?1:-1);
 if(p.id===restart.taker){p.x=restart.x-dir*.55;p.z=restart.z;p.vx=p.vz=0;return;}
 if(restart.kind==='KICK OFF'&&p.x*dir>0){p.x=0;p.vx=0;}
 if(p.team===restart.team)return;
 if(restart.kind==='GOAL KICK'){
  const defendingDir=-dir;
  if(p.x*defendingDir<-36&&Math.abs(p.z)<20.5){
   if(-36-p.x*defendingDir<20.5-Math.abs(p.z)){p.x=-35.9*defendingDir;p.vx=0;}
   else {p.z=(p.z<0?-1:1)*20.5;p.vz=0;}
  }
  return;
 }
 const radius=restartRadius(restart);
 let dx=p.x-restart.x,dz=p.z-restart.z,d=Math.hypot(dx,dz);
 if(d>=radius)return;
 if(d<.001){dx=-dir;dz=0;d=1;}
 p.x=clamp(restart.x+dx/d*radius,-52.5,52.5);p.z=clamp(restart.z+dz/d*radius,-34,34);
 if(Math.hypot(p.x-restart.x,p.z-restart.z)<radius-.0001){
  dx=-restart.x;dz=-restart.z;d=Math.hypot(dx,dz)||1;
  p.x=restart.x+dx/d*radius;p.z=restart.z+dz/d*radius;
 }
 dx=(p.x-restart.x)/radius;dz=(p.z-restart.z)/radius;
 const inward=p.vx*dx+p.vz*dz;if(inward<0){p.vx-=inward*dx;p.vz-=inward*dz;}
}
