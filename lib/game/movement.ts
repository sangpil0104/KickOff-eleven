import type {Input,Player} from './engine';
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const angleDelta=(target:number,current:number)=>Math.atan2(Math.sin(target-current),Math.cos(target-current));

/** Ground movement shared by manual steering and, optionally, off-ball AI. */
export function movePlayerWithInertia(player:Player,x:number,z:number,targetSpeed:number,dt:number):void {
 const norm=Math.hypot(x,z),hasDirection=norm>.001;
 if(norm>1){x/=norm;z/=norm;}else targetSpeed*=norm;
 const desiredAngle=Math.atan2(x,z),agility=clamp(1-(player.w-76)*.006,.82,1.1);
 // Small substeps keep a changing turn radius consistent at different render rates.
 let remaining=dt;
 while(remaining>1e-8){
  const step=Math.min(1/120,remaining);remaining-=step;
  const oldVx=player.vx,oldVz=player.vz,speed=Math.hypot(oldVx,oldVz);
  let heading=speed>.15?Math.atan2(oldVx,oldVz):desiredAngle;
  let wantedSpeed=hasDirection?targetSpeed:0;
  if(hasDirection){
   const error=angleDelta(desiredAngle,heading);
   // A hard cut needs a braking step; reversing at full speed cannot retain pace.
   const alignment=(1+Math.cos(error))*.5;
   wantedSpeed*=1-(1-alignment)*clamp(speed/7,.25,1);
   const lateralAcceleration=(17+6*(1-clamp(speed/8.4,0,1)))*agility;
   const turnRate=Math.min(9*agility,lateralAcceleration/Math.max(speed,1));
   heading+=clamp(error,-turnRate*step,turnRate*step);
  }
  const acceleration=(wantedSpeed>speed?28:22)*agility;
  const nextSpeed=Math.max(0,speed+clamp(wantedSpeed-speed,-acceleration*step,acceleration*step));
  player.vx=Math.sin(heading)*nextSpeed;player.vz=Math.cos(heading)*nextSpeed;
  const xLimit=Math.abs(player.z)<3.35?54:52.5;
  const nextX=player.x+(oldVx+player.vx)*.5*step,nextZ=player.z+(oldVz+player.vz)*.5*step;
  player.x=clamp(nextX,-xLimit,xLimit);player.z=clamp(nextZ,-34.5,34.5);
  if(nextX!==player.x)player.vx=0;if(nextZ!==player.z)player.vz=0;
  if(nextSpeed>.35){const error=angleDelta(heading,player.angle);player.angle+=clamp(error,-9*agility*step,9*agility*step);}
 }
}

/** Host and guest prediction call the same function, including stamina and sliding. */
export function predictControlledMovement(player:Player,input:Input,dt:number):void {
 let x=input.x,z=input.z;const norm=Math.hypot(x,z);
 let speed=input.sprint?8.4:5.5;if(input.protect)speed=3.2;
 player.stamina=clamp(player.stamina+dt*(input.sprint&&norm>.1?-.036:.024),.18,1);speed*=.7+.3*player.stamina;
 if(player.slide>.25){x=Math.sin(player.angle);z=Math.cos(player.angle);speed=8;}
 movePlayerWithInertia(player,x,z,speed,dt);
}
