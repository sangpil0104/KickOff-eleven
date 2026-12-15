import * as THREE from 'three';
import type {Club} from '../clubs';
import type {Player} from './engine';
export type Leg={hip:THREE.Group;knee:THREE.Group;ankle:THREE.Group};
export type Arm={shoulder:THREE.Group;elbow:THREE.Group};
export type FootballAvatar={group:THREE.Group;body:THREE.Group;torso:THREE.Group;legs:[Leg,Leg];arms:[Arm,Arm];ring:THREE.Mesh;marker:THREE.Mesh;nextMarker:THREE.Mesh;phase:number};
/** Elliptical torso sections model a shoulder/chest/waist silhouette rather than a tube. */
function torsoGeometry(){
 const sections=[[.87,.151,.112],[.97,.163,.121],[1.14,.188,.137],[1.29,.219,.142],[1.39,.242,.128],[1.44,.218,.117]],segments=18,vertices:number[]=[],uv:number[]=[],indices:number[]=[];
 for(let i=0;i<sections.length;i++){const [y,width,depth]=sections[i];for(let j=0;j<=segments;j++){const theta=j/segments*Math.PI*2;vertices.push(Math.sin(theta)*width,y,Math.cos(theta)*depth);uv.push(j/segments,(y-.87)/.57);}}
 for(let i=0;i<sections.length-1;i++)for(let j=0;j<segments;j++){const a=i*(segments+1)+j,b=a+segments+1;indices.push(a,a+1,b,b,a+1,b+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
// At the broadcast camera distance even the nearest head spans only a few pixels.
// Build one geometry per part and reuse it across the 22 independently posed rigs.
const shapes={
 torso:torsoGeometry,
 neck:()=>new THREE.CylinderGeometry(.069,.075,.11,9),
 collar:()=>new THREE.TorusGeometry(.079,.013,4,12),
 head:()=>new THREE.SphereGeometry(.131,12,8),
 nose:()=>new THREE.SphereGeometry(.025,6,4),
 ear:()=>new THREE.SphereGeometry(.029,6,4),
 hair:()=>new THREE.SphereGeometry(.134,12,6,0,Math.PI*2,0,Math.PI*.49),
 shorts:()=>new THREE.CylinderGeometry(.108,.081,.235,10),
 thigh:()=>new THREE.CylinderGeometry(.078,.067,.405,10),
 calf:()=>new THREE.CylinderGeometry(.073,.048,.405,10),
 sock:()=>new THREE.CylinderGeometry(.072,.047,.295,10),
 boot:()=>new THREE.SphereGeometry(1,10,6),
 sole:()=>new THREE.BoxGeometry(.119,.014,.207),
 sleeve:()=>new THREE.CylinderGeometry(.081,.072,.175,10),
 arm:()=>new THREE.CylinderGeometry(.061,.051,.27,9),
 forearm:()=>new THREE.CylinderGeometry(.052,.041,.25,9),
 hand:()=>new THREE.SphereGeometry(.05,8,5),
};
type Shape=keyof typeof shapes;
type Part={transform:THREE.Object3D;color:string};
type Batch={shape:Shape;shirt?:THREE.MeshStandardMaterial;parts:Part[]};

function createShirt(club:Club,keeper:boolean,alternate:boolean,primary:string,secondary:string){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const ctx=canvas.getContext('2d')!;ctx.fillStyle=primary;ctx.fillRect(0,0,256,256);
 if(!keeper&&!alternate&&['barcelona','atletico','betis'].includes(club.id)){ctx.fillStyle=secondary;for(let x=0;x<256;x+=64)ctx.fillRect(x,0,29,256);}
 if(!keeper&&club.id==='stuttgart'){ctx.fillStyle=secondary;ctx.fillRect(0,100,256,37);}
 ctx.fillStyle='#ffffff05';for(let y=0;y<256;y+=3)ctx.fillRect(0,y,256,1);
 const shirtTexture=new THREE.CanvasTexture(canvas);shirtTexture.colorSpace=THREE.SRGBColorSpace;
 return new THREE.MeshStandardMaterial({map:shirtTexture,roughness:.95,side:THREE.DoubleSide});
}

/** Individual joints animate as usual. Only their world transforms change on the GPU. */
export class AvatarBatch {
 readonly root=new THREE.Group();
 private shirts=new Map<string,THREE.MeshStandardMaterial>();
 private batches=new Map<string,Batch>();
 private draws:{mesh:THREE.InstancedMesh;parts:Part[]}[]=[];

 shirt(club:Club,keeper:boolean,alternate:boolean,primary:string,secondary:string){
  const key=keeper?'keeper':club.id+(alternate?'-away':'');
  let material=this.shirts.get(key);
  if(!material){material=createShirt(club,keeper,alternate,primary,secondary);this.shirts.set(key,material);}
  return material;
 }
 part(parent:THREE.Object3D,shape:Shape,finish:string|THREE.MeshStandardMaterial,x:number,y:number,z:number){
  const shirt=typeof finish==='string'?undefined:finish;
  const key=shirt?shape+shirt.uuid:shape;
  let batch=this.batches.get(key);
  if(!batch){batch={shape,shirt,parts:[]};this.batches.set(key,batch);}
  const transform=new THREE.Object3D();
  transform.position.set(x,y,z);
  parent.add(transform);
  batch.parts.push({transform,color:typeof finish==='string'?finish:'#ffffff'});
  return transform;
 }
 build(){
  const color=new THREE.Color();
  for(const {shape,shirt,parts} of this.batches.values()){
   const material=shirt??new THREE.MeshStandardMaterial({roughness:shape==='boot'?.46:.94});
   const mesh=new THREE.InstancedMesh(shapes[shape](),material,parts.length);
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   // Bounds from the first pose are stale as soon as a player moves.
   mesh.frustumCulled=false;
   mesh.castShadow=shape!=='nose'&&shape!=='ear'&&shape!=='collar';
   mesh.receiveShadow=true;
   for(const [i,part] of parts.entries()){
    part.transform.updateMatrix();
    part.transform.matrixAutoUpdate=false;
    if(!shirt)mesh.setColorAt(i,color.set(part.color));
   }
   this.root.add(mesh);
   this.draws.push({mesh,parts});
  }
 }
 // Called after the scene evaluates all joints, before both shadow and color passes.
 update(){
  if(!this.root.visible)return;
  for(const {mesh,parts} of this.draws){
   for(let i=0;i<parts.length;i++)mesh.setMatrixAt(i,parts[i].transform.matrixWorld);
   mesh.instanceMatrix.needsUpdate=true;
  }
 }
}

export function createAvatar(batch:AvatarBatch,club:Club,index:number,team:number,alternate:boolean):FootballAvatar {
 const group=new THREE.Group(),body=new THREE.Group(),torso=new THREE.Group();group.add(body);body.add(torso);batch.root.add(group);
 const skinColors=['#ba805c','#cf9c7d','#875738','#60402c','#dbb093'],skin=skinColors[(index*3+team)%5];
 const keeper=index===0,primary=keeper?'#edb13c':alternate?'#cbd4ef':club.color,secondary=keeper?'#26323c':alternate?'#24344d':club.secondary;
 const shirt=batch.shirt(club,keeper,alternate,primary,secondary),shorts=keeper?'#26313a':alternate?'#263050':club.shorts;
 batch.part(torso,'torso',shirt,0,0,0);
 batch.part(torso,'neck',skin,0,1.482,0);
 batch.part(torso,'collar',secondary,0,1.455,0).rotation.x=Math.PI/2;
 batch.part(torso,'head',skin,0,1.638,.008).scale.set(.86,1.14,.94);
 batch.part(torso,'nose',skin,0,1.628,.126);
 for(const side of [-1,1])batch.part(torso,'ear',skin,side*.115,1.635,.005).scale.set(.52,1,.75);
 batch.part(torso,'hair',index%4===0?'#795736':'#241e19',0,1.658,.004).scale.set(.88,1.13,1);
 const arms:Arm[]=[],legs:Leg[]=[];const bootColor=index%3===0?'#ee9565':index%3===1?'#e9f0e5':'#242a31';
 for(const sign of [-1,1]){
  const hip=new THREE.Group(),knee=new THREE.Group(),ankle=new THREE.Group();hip.position.set(sign*.097,.9,0);body.add(hip);knee.position.y=-.405;hip.add(knee);ankle.position.y=-.405;knee.add(ankle);
  batch.part(hip,'shorts',shorts,0,-.105,0);batch.part(hip,'thigh',skin,0,-.2025,0);
  batch.part(knee,'calf',skin,0,-.2025,0).scale.z=.9;
  batch.part(knee,'sock',primary,0,-.25,0);
  batch.part(ankle,'boot',bootColor,0,-.021,.046).scale.set(.064,.055,.13);
  batch.part(ankle,'sole','#222a2d',0,-.059,.044).rotation.x=.025;
  legs.push({hip,knee,ankle});
  const shoulder=new THREE.Group(),elbow=new THREE.Group();shoulder.position.set(sign*.23,1.385,0);shoulder.rotation.z=sign*.11;torso.add(shoulder);elbow.position.y=-.27;shoulder.add(elbow);
  batch.part(shoulder,'sleeve',club.id==='arsenal'||club.id==='aston-villa'?secondary:shirt,0,-.0875,0);
  batch.part(shoulder,'arm',skin,0,-.135,0);batch.part(elbow,'forearm',skin,0,-.125,0);
  batch.part(elbow,'hand',keeper?'#e8edde':skin,0,-.275,.007).scale.set(keeper?1.3:1,1.36,.68);
  arms.push({shoulder,elbow});
 }
 const number=document.createElement('canvas');number.width=128;number.height=128;const n=number.getContext('2d')!;n.fillStyle=new THREE.Color(primary).getHSL({h:0,s:0,l:0}).l>.75?'#192b3c':'#f5f4e9';n.font='800 92px Arial';n.textAlign='center';n.fillText(String([1,3,4,5,2,8,6,10,11,9,7][index]),64,102);
 const numberTexture=new THREE.CanvasTexture(number);numberTexture.colorSpace=THREE.SRGBColorSpace;
 const label=new THREE.Mesh(new THREE.PlaneGeometry(.214,.254),new THREE.MeshStandardMaterial({map:numberTexture,transparent:true,roughness:.95,depthWrite:false}));label.position.set(0,1.205,-.142);label.rotation.y=Math.PI;torso.add(label);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.5,.555,40),new THREE.MeshBasicMaterial({color:team===0?'#d9ff6a':'#71baff',transparent:true,opacity:.95,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.023;group.add(ring);
 const marker=new THREE.Mesh(new THREE.ConeGeometry(.14,.19,3),new THREE.MeshBasicMaterial({color:team===0?'#ddff68':'#77bcff'}));marker.rotation.z=Math.PI;marker.position.y=2.12;group.add(marker);
 const nextMarker=new THREE.Mesh(new THREE.RingGeometry(.14,.23,3),new THREE.MeshBasicMaterial({color:team===0?'#e4f5b8':'#b6d9f3',transparent:true,opacity:.9,side:THREE.DoubleSide,depthTest:false,depthWrite:false}));nextMarker.position.y=2.2;nextMarker.renderOrder=10;nextMarker.visible=false;group.add(nextMarker);
 return {group,body,torso,legs:legs as [Leg,Leg],arms:arms as [Arm,Arm],ring,marker,nextMarker,phase:0};
}
function placeFoot(leg:Leg,z:number,height:number,hipHeight:number){
 const vertical=hipHeight-height,length=.405,d=Math.min(length*2-.001,Math.hypot(vertical,z));
 const alpha=Math.acos(THREE.MathUtils.clamp(d/(2*length),-1,1));
 leg.hip.rotation.x=-Math.atan2(z,vertical)-alpha;leg.knee.rotation.x=alpha*2;
 leg.ankle.rotation.x=-(leg.hip.rotation.x+leg.knee.rotation.x);
}
export function animateAvatar(a:FootballAvatar,p:Player,dt:number,time:number,selected:boolean,local:boolean,next=false){
 const speed=Math.hypot(p.vx,p.vz),moving=speed>.15;
 if(moving)a.phase+=dt*(5.5+speed*.88);
 const run=THREE.MathUtils.clamp(speed/7,0,1),stride=Math.min(.54,speed*.071),bob=moving?Math.cos(a.phase*2)*.018*run:0;
 // Height and cross-section vary separately; a tall lean player stays lean.
 const mass=THREE.MathUtils.clamp(Math.sqrt(p.w/77)*(1.8/p.h),.84,1.19);
 a.group.position.set(p.x,0,p.z);a.group.rotation.set(0,p.angle,0);a.group.scale.set(mass,p.h/1.8,mass);a.body.position.y=bob;a.body.rotation.set(0,0,0);a.torso.rotation.x=run*.075;
 for(let i=0;i<2;i++){
  const phase=a.phase+i*Math.PI,swing=Math.sin(phase),z=Math.cos(phase)*stride;
  const lift=moving?Math.max(0,swing)*(.055+run*.14):0;
  const kick=i===1&&p.anim>0;
  const tap=i===1&&p.dribble>0?Math.sin(p.dribble/.16*Math.PI):0;
  placeFoot(a.legs[i],kick?Math.sin(p.anim*Math.PI)*.53:tap>0?z*(1-tap)+.43*tap:z,kick?.17+Math.sin(p.anim*Math.PI)*.37:.072+lift+tap*.045,.9+bob);
  a.arms[i].shoulder.rotation.x=-Math.cos(phase)*run*.48;
  a.arms[i].elbow.rotation.x=-.18-run*.7;
 }
 if(p.slide>0){a.body.position.y=-.42;a.body.rotation.x=-.65;a.legs[1].hip.rotation.x=-.85;a.legs[1].knee.rotation.x=.2;a.arms[0].shoulder.rotation.x=-.8;}
 if(p.save>0&&p.index===0){const motion=Math.sin(Math.min(1,p.save/.7)*Math.PI);a.body.position.y=.1*motion;a.body.rotation.z=p.diveDirection*motion*.9;a.arms[0].shoulder.rotation.x=-1.65;a.arms[1].shoulder.rotation.x=-1.65;a.arms[0].elbow.rotation.x=-.1;a.arms[1].elbow.rotation.x=-.1;}
 if(p.dive>0&&p.index===0){const motion=Math.sin(Math.min(1,p.dive/.65)*Math.PI);a.body.position.y=.12*motion;a.body.rotation.set(1.3*motion,0,0);a.torso.rotation.x=0;for(const arm of a.arms){arm.shoulder.rotation.x=-1.7;arm.elbow.rotation.x=-.15;}for(const leg of a.legs){leg.hip.rotation.x=-.15;leg.knee.rotation.x=.3;}}
 a.ring.visible=selected||next;(a.ring.material as THREE.MeshBasicMaterial).opacity=selected?.95:.4;a.marker.visible=selected&&local;a.marker.position.y=2.1+Math.sin(time*4)*.035;a.nextMarker.visible=next&&local&&!selected;
}
