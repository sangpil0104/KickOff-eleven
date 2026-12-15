import * as THREE from 'three';
import { getClub } from '../clubs';
import { type MatchState } from './engine';
import {BALL_RADIUS} from './ball-physics';
import {AvatarBatch,createAvatar,animateAvatar,type FootballAvatar} from './avatar';
import {restartRadius} from './restarts';
import {getNextSwitchPlayer} from './selection';
type Avatar=FootballAvatar;
const UP=new THREE.Vector3(0,1,0);
export class StadiumRenderer {
 renderer:THREE.WebGLRenderer;scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(43,1,.1,500);avatars:Avatar[]=[];ball:THREE.Mesh;ballShadow:THREE.Mesh;
 private resizeObserver:ResizeObserver;private disposed=false;private time=0;private clubs='';private aim=new THREE.Vector3();private desired=new THREE.Vector3();private restartZone:THREE.Mesh;
 private squad=new AvatarBatch();
 private sun=new THREE.DirectionalLight('#fff8e9',2.4);
 private scale=1;private frameTime=0;private samples=0;private lastLobbyDraw=-1;
 constructor(private canvas:HTMLCanvasElement){
  this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
  this.scene.background=new THREE.Color('#0c1422');this.scene.fog=new THREE.FogExp2('#111d2b',.004);
  this.scene.add(new THREE.HemisphereLight('#d7e7ff','#3d4831',1.4));
  const light=this.sun;light.position.set(-35,65,25);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.camera.left=-70;light.shadow.camera.right=70;light.shadow.camera.top=52;light.shadow.camera.bottom=-52;light.shadow.camera.near=1;light.shadow.camera.far=160;light.shadow.bias=-.00025;light.shadow.normalBias=.025;this.scene.add(light);
  const fill=new THREE.DirectionalLight('#bad4ff',.7);fill.position.set(50,40,-30);this.scene.add(fill);
  this.pitch();this.stadium();
  const crowd=this.spectators(),frustum=new THREE.Frustum(),viewProjection=new THREE.Matrix4();
  this.scene.onBeforeRender=()=>{
   this.squad.update();
   // Each long stand is well approximated by a box. A sphere around the
   // whole crowd overlaps the pitch even when most seats are behind us.
   frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
   for(const stand of crowd)stand.visible=frustum.intersectsBox(stand.boundingBox!);
  };
  const ballTex=this.ballTexture();this.ball=new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS,24,16),new THREE.MeshStandardMaterial({map:ballTex,roughness:.58}));this.ball.castShadow=true;this.scene.add(this.ball);
  this.ballShadow=new THREE.Mesh(new THREE.CircleGeometry(.3,20),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.3,depthWrite:false}));this.ballShadow.rotation.x=-Math.PI/2;this.scene.add(this.ballShadow);
  this.restartZone=new THREE.Mesh(new THREE.RingGeometry(.985,1,96),new THREE.MeshBasicMaterial({color:'#ffd681',transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));this.restartZone.rotation.x=-Math.PI/2;this.restartZone.visible=false;this.scene.add(this.restartZone);
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);this.resize();
 }
 private resize(){
  const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
  const ratio=Math.min(window.devicePixelRatio,1.65,Math.sqrt(2560000/(w*h)));
  this.renderer.setDrawingBufferSize(w,h,ratio*this.scale);
  this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.lastLobbyDraw=-1;
 }
 // Slow frames reduce only the 3D buffer, leaving the DOM HUD and input rate intact.
 // Separate thresholds and a longer recovery window avoid oscillating on brief spikes.
 private adaptResolution(dt:number){
  if(dt<=0||document.hidden)return;
  this.frameTime+=dt;this.samples++;
  if(this.frameTime<2||this.samples<16)return;
  const mean=this.frameTime/this.samples;
  if(mean<.019&&this.scale<1&&this.frameTime<6)return;
  const next=mean>.024?Math.max(.7,this.scale-.15):mean<.019?Math.min(1,this.scale+.15):this.scale;
  this.frameTime=this.samples=0;
  if(next!==this.scale){
   this.scale=next;this.resize();
   const shadow=this.sun.shadow,size=next<1?1024:2048;
   if(shadow.mapSize.x!==size){
    shadow.mapSize.set(size,size);
    shadow.map?.dispose();shadow.map=null;shadow.needsUpdate=true;
   }
  }
 }
 private material(color:THREE.ColorRepresentation,roughness=.8){return new THREE.MeshStandardMaterial({color,roughness});}
 private line(points:number[][],color:THREE.ColorRepresentation=0xe8f0dc){const g=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(p[0],.035,p[1])));const l=new THREE.Line(g,new THREE.LineBasicMaterial({color,transparent:true,opacity:.92}));this.scene.add(l);}
 private pitch(){
  const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d')!;const data=ctx.createImageData(512,512);let seed=171;
  for(let i=0;i<data.data.length;i+=4){seed=(seed*16807)%2147483647;const noise=(seed/2147483647-.5)*26;data.data[i]=53+noise*.55;data.data[i+1]=105+noise;data.data[i+2]=51+noise*.5;data.data[i+3]=255;}ctx.putImageData(data,0,0);
  const texture=new THREE.CanvasTexture(c);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(16,12);texture.anisotropy=4;texture.colorSpace=THREE.SRGBColorSpace;
  // One opaque pitch. Duplicate vertices only at stripe boundaries so the
  // mowing pattern stays sharp without shading every blade of grass twice.
  const positions:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[];
  const patch=(left:number,right:number,top:number,bottom:number,tint=[1,1,1])=>{
   const i=positions.length/3;
   for(const x of [left,right])for(const z of [top,bottom]){
    positions.push(x,0,z);uv.push(.5+x/130,.5-z/92);colors.push(...tint);
   }
   indices.push(i,i+1,i+2,i+2,i+1,i+3);
  };
  patch(-65,65,-46,-34);patch(-65,65,34,46);
  patch(-65,-52.5,-34,34);patch(52.5,65,-34,34);
  for(let i=0;i<20;i++)patch(-52.5+i*5.25,-52.5+(i+1)*5.25,-34,34,i%2?[1.72,1.32,1.45]:[1.1,1.1,1.1]);
  const field=new THREE.BufferGeometry();
  field.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  field.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  field.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  field.setIndex(indices);field.computeVertexNormals();
  const turf=new THREE.Mesh(field,new THREE.MeshStandardMaterial({map:texture,vertexColors:true,roughness:1}));turf.receiveShadow=true;this.scene.add(turf);
  this.line([[-52.5,-34],[52.5,-34],[52.5,34],[-52.5,34],[-52.5,-34]]);this.line([[0,-34],[0,34]]);
  const circle=(x:number,z:number,r:number,start=0,end=Math.PI*2)=>this.line(Array.from({length:97},(_,i)=>[x+Math.cos(start+(end-start)*i/96)*r,z+Math.sin(start+(end-start)*i/96)*r]));circle(0,0,9.15);
  for(const dir of [-1,1]){
   this.line([[dir*52.5,-20.16],[dir*36,-20.16],[dir*36,20.16],[dir*52.5,20.16]]);this.line([[dir*52.5,-9.16],[dir*47,-9.16],[dir*47,9.16],[dir*52.5,9.16]]);
   circle(dir*41.5,0,.13);circle(dir*41.5,0,9.15,dir===1?2.21:-.93,dir===1?4.07:.93);
   this.goal(dir);
   for(const z of [-34,34]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,1.5,6),this.material('#e9e9e2'));pole.position.set(dir*52.5,.75,z);this.scene.add(pole);const flag=new THREE.Mesh(new THREE.PlaneGeometry(.55,.4),new THREE.MeshStandardMaterial({color:'#dfff62',side:THREE.DoubleSide}));flag.position.set(dir*52.5+.27,1.32,z);this.scene.add(flag);}
  }
  circle(0,0,.12);
 }
 private goal(dir:number){
  const white=this.material('#f4f5ed',.4),post=(from:THREE.Vector3,to:THREE.Vector3,r=.065)=>{const delta=to.clone().sub(from),m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),8),white);m.position.copy(from.clone().add(to).multiplyScalar(.5));m.quaternion.setFromUnitVectors(UP,delta.normalize());m.castShadow=true;this.scene.add(m);};
  const x=dir*52.5,back=dir*54.65;
  post(new THREE.Vector3(x,0,-3.66),new THREE.Vector3(x,2.44,-3.66));post(new THREE.Vector3(x,0,3.66),new THREE.Vector3(x,2.44,3.66));post(new THREE.Vector3(x,2.44,-3.66),new THREE.Vector3(x,2.44,3.66));
  const points:THREE.Vector3[]=[];for(let z=-3.66;z<=3.67;z+=.22){points.push(new THREE.Vector3(x,2.44,z),new THREE.Vector3(back,2.44,z),new THREE.Vector3(back,2.44,z),new THREE.Vector3(back,0,z));}for(let y=0;y<=2.45;y+=.22){points.push(new THREE.Vector3(back,y,-3.66),new THREE.Vector3(back,y,3.66),new THREE.Vector3(x,y,-3.66),new THREE.Vector3(back,y,-3.66),new THREE.Vector3(x,y,3.66),new THREE.Vector3(back,y,3.66));}for(let xx=0;xx<2.16;xx+=.22){points.push(new THREE.Vector3(x+dir*xx,2.44,-3.66),new THREE.Vector3(x+dir*xx,2.44,3.66));for(const z of [-3.66,3.66])points.push(new THREE.Vector3(x+dir*xx,0,z),new THREE.Vector3(x+dir*xx,2.44,z));}
  this.scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#e0ebef',transparent:true,opacity:.4})));
 }
 private stadium(){
  const concrete='#303b47',dark='#141e2c',trim='#758190';
  const structures:THREE.Matrix4[]=[],colors:THREE.Color[]=[];
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,color:string,rotation=0)=>{
   const matrix=new THREE.Matrix4().makeRotationX(rotation);
   matrix.scale(new THREE.Vector3(w,h,d));matrix.setPosition(x,y,z);
   structures.push(matrix);colors.push(new THREE.Color(color));
  };
  const ads=[false,true].map(white=>{
   const canvas=document.createElement('canvas');canvas.width=768;canvas.height=96;const ctx=canvas.getContext('2d')!;
   ctx.fillStyle='#102825';ctx.fillRect(0,0,768,96);ctx.fillStyle=white?'#e9f2eb':'#d4ff62';ctx.font='italic 800 52px Arial';ctx.textAlign='center';ctx.fillText(white?'THE BEAUTIFUL GAME':'K I C K O F F',384,67);
   const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
   return new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});
  });
  for(const sign of [-1,1]){
   for(let row=0;row<13;row++){box(136,.6,1.65,0,.4+row*.78,sign*(42+row*1.65),row%3?dark:concrete);box(1.65,.6,82,sign*(62+row*1.65),.4+row*.78,0,row%3?dark:concrete);}
   box(143,.35,18,0,14,sign*65,dark);box(17,.35,88,sign*83,14,0,dark);
   for(let i=-3;i<=3;i++)box(.32,14,.32,i*21,7,sign*70,trim);
   box(122,1.3,.22,0,.7,sign*38,'#122b28');
   box(.22,1.3,74,sign*58,.7,0,'#122b28');
   // Sideline panels are in-world signage, with original branding.
   for(let i=-2;i<=2;i++){const ad=new THREE.Mesh(new THREE.PlaneGeometry(21,1.2),ads[Math.abs(i)%2]);ad.position.set(i*24,.75,sign*37.85);ad.rotation.y=sign===1?Math.PI:0;this.scene.add(ad);}
  }
  for(const x of [-55,55])for(const z of [-39,39]){box(.4,25,.4,x,12.5,z,trim);box(6,1.3,.25,x,25,z,'#dce8ec',.2);for(let i=0;i<5;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(.85,.7),new THREE.MeshBasicMaterial({color:'#fffae9',side:THREE.DoubleSide}));m.position.set(x-2.2+i*1.1,25,z+.2);this.scene.add(m);}}
  const stands=new THREE.InstancedMesh(new THREE.BoxGeometry(),this.material('#ffffff'),structures.length);
  structures.forEach((matrix,i)=>{stands.setMatrixAt(i,matrix);stands.setColorAt(i,colors[i]);});
  this.scene.add(stands);
 }
 private spectators(){
  const seats=1100,material=this.material('#8491aa');
  const crowd=Array.from({length:4},()=>new THREE.InstancedMesh(new THREE.BoxGeometry(.42,.62,.36),material,seats));
  const dummy=new THREE.Object3D(),color=new THREE.Color(),colors=['#c0c3b9','#273547','#42697d','#b7c3cb','#a35c49','#8c9b48'];
  let seed=37;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<seats;i++)for(let side=0;side<crowd.length;side++){
   const row=2+Math.floor(rand()*11),along=(rand()-.5)*(side<2?132:80);
   dummy.position.set(side<2?along:(side===2?1:-1)*(62+row*1.65),1+row*.78,side<2?(side===0?1:-1)*(42+row*1.65):along);
   dummy.scale.setScalar(.8+rand()*.4);dummy.updateMatrix();
   crowd[side].setMatrixAt(i,dummy.matrix);
   crowd[side].setColorAt(i,color.set(colors[Math.floor(rand()*colors.length)]));
  }
  for(const stand of crowd){
   stand.computeBoundingBox();stand.frustumCulled=false;this.scene.add(stand);
  }
  return crowd;
 }
 private ballTexture(){const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d')!;ctx.fillStyle='#f3f5eb';ctx.fillRect(0,0,512,256);ctx.fillStyle='#202b35';for(let y=0;y<3;y++)for(let x=0;x<6;x++){ctx.beginPath();for(let k=0;k<5;k++){const angle=k/5*Math.PI*2;const px=x*90+(y%2?40:0)+Math.cos(angle)*21,py=y*110+20+Math.sin(angle)*21;if(k)ctx.lineTo(px,py);else ctx.moveTo(px,py);}ctx.closePath();ctx.fill();}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
 private setClubs(clubs:[string,string]){
  this.scene.remove(this.squad.root);this.release(this.squad.root);
  this.squad=new AvatarBatch();this.avatars=[];
  const home=getClub(clubs[0]),away=getClub(clubs[1]);
  const hColor=new THREE.Color(home.color),aColor=new THREE.Color(away.color);
  const clash=Math.abs(hColor.r-aColor.r)+Math.abs(hColor.g-aColor.g)+Math.abs(hColor.b-aColor.b)<.6;
  for(let i=0;i<22;i++)this.avatars.push(createAvatar(this.squad,i<11?home:away,i%11,i<11?0:1,i>=11&&clash));
  this.squad.build();this.scene.add(this.squad.root);
 }
 render(state:MatchState|null,dt:number,role:0|1=0){
  if(this.disposed)return;this.time+=dt;
  if(!state&&this.time-this.lastLobbyDraw<1/24)return;
  this.squad.root.visible=!!state;
  this.sun.shadow.autoUpdate=!!state;
  if(state){
   this.adaptResolution(dt);this.lastLobbyDraw=-1;
   const restart=state.restart;this.restartZone.visible=!!restart&&restart.kind!=='GOAL KICK';if(restart){this.restartZone.position.set(restart.x,.045,restart.z);this.restartZone.scale.setScalar(restartRadius(restart));}
   const key=state.clubs.join('|');if(key!==this.clubs){this.clubs=key;this.setClubs(state.clubs);}
   const next=getNextSwitchPlayer(state,role);
   for(const p of state.players){const avatar=this.avatars[p.id];animateAvatar(avatar,p,dt,this.time,state.selected[p.team]===p.id,p.team===role,p.id===next);if(p.id===next){avatar.nextMarker.quaternion.copy(avatar.group.quaternion).invert().multiply(this.camera.quaternion);avatar.nextMarker.rotateZ(-Math.PI/2);}}
   this.ball.position.set(state.ball.x,state.ball.y,state.ball.z);this.ball.rotation.z-=state.ball.vx*dt/BALL_RADIUS;this.ball.rotation.x+=state.ball.vz*dt/BALL_RADIUS;this.ballShadow.position.set(state.ball.x,.022,state.ball.z);this.ballShadow.scale.setScalar(1+state.ball.y*.18);(this.ballShadow.material as THREE.MeshBasicMaterial).opacity=Math.max(.05,.3-state.ball.y*.03);
   const bx=THREE.MathUtils.clamp(state.ball.x*.65,-31,31),bz=THREE.MathUtils.clamp(state.ball.z*.28,-9,9);this.camera.position.lerp(this.desired.set(bx,36,bz+46),1-Math.exp(-dt*2.6));this.aim.lerp(this.desired.set(bx,0,bz),1-Math.exp(-dt*3));this.camera.lookAt(this.aim);
  } else {
   this.restartZone.visible=false;
   this.sun.shadow.needsUpdate=this.lastLobbyDraw<0;this.lastLobbyDraw=this.time;
   this.camera.position.set(39+Math.sin(this.time*.035)*3,24,64);this.camera.lookAt(-8,0,-3);this.ball.position.set(21,BALL_RADIUS,22);this.ballShadow.position.set(21,.026,22);
  }
  this.renderer.render(this.scene,this.camera);
 }
 snapCamera(){this.camera.position.set(0,36,46);this.aim.set(0,0,0);}
 private release(object:THREE.Object3D){
  const materials=new Set<THREE.Material>();
  object.traverse(o=>{
   if(o instanceof THREE.InstancedMesh)o.dispose();
   if(o instanceof THREE.Mesh||o instanceof THREE.Line){
    o.geometry.dispose();
    for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
   }
  });
  for(const material of materials){
   if(material instanceof THREE.MeshStandardMaterial||material instanceof THREE.MeshBasicMaterial)material.map?.dispose();
   material.dispose();
  }
 }
 dispose(){this.disposed=true;this.resizeObserver.disconnect();this.sun.shadow.dispose();this.release(this.scene);this.renderer.dispose();}
}
