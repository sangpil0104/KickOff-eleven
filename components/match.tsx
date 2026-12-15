'use client';
import {useEffect,useRef,useState} from 'react';
import {Volume2,VolumeX,LogOut,Maximize,Wifi,ArrowRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {FootballEngine,neutral,type Input,type MatchState} from '@/lib/game/engine';
import {MatchConnection,roomRequest} from '@/lib/game/network';
import {MatchAudio} from '@/lib/game/audio';
import {GuestPrediction} from '@/lib/game/prediction';
import {MatchKeys} from '@/lib/game/controls';
import {formatMatchClock} from '@/lib/game/match-clock';
import {getNextSwitchPlayer} from '@/lib/game/selection';
import {getClub,playerName} from '@/lib/clubs';
import {getFormation,getPlayerPosition} from '@/lib/formations';
import type {Session,Room} from '@/lib/room-types';
type Hud={state:MatchState|null;latency:number;mode:string;charge:number;error:string;nextSwitch:number|null};
export default function Match({session,room,audio,onLeave,onRematch,onMuteChange}:{session:Session;room:Room;audio:MatchAudio;onLeave:()=>void;onRematch:()=>void;onMuteChange:(muted:boolean)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),mini=useRef<HTMLCanvasElement>(null),root=useRef<HTMLDivElement>(null);const [hud,setHud]=useState<Hud>({state:null,latency:-1,mode:'relay',charge:0,error:'',nextSwitch:null});const [muted,setMuted]=useState(audio.muted),[menu,setMenu]=useState(false),[fatal,setFatal]=useState('');const menuRef=useRef(false),[actionError,setActionError]=useState('');
 const clearInput=useRef<(()=>void)|null>(null);
 useEffect(()=>{menuRef.current=menu;if(menu)clearInput.current?.();},[menu]);
 useEffect(()=>{
  let stopped=false,cleanup=()=>{};
  void import('@/lib/game/renderer').then(async({StadiumRenderer})=>{
   if(stopped||!canvas.current)return;
   try{
    let recovered:{snapshot:MatchState|null;lastInput:Input|null}|null=null; if(session.role===0){try{const response=await fetch(`/api/rooms?id=${session.id}&recover=1`,{headers:{Authorization:`Bearer ${session.token}`},signal:AbortSignal.timeout(7000)});if(response.ok)recovered=await response.json() as typeof recovered;}catch{}} if(stopped||!canvas.current)return; const renderer=new StadiumRenderer(canvas.current);renderer.snapCamera();const network=new MatchConnection(session);const engine=session.role===0?new FootballEngine(room.host_club!,room.guest_club!):null; if(engine){const saved=recovered as {snapshot:MatchState|null;lastInput:Input|null}|null;if(saved?.snapshot)engine.restore(saved.snapshot,saved.lastInput);else engine.state.tick=Date.now();}
    const prediction=new GuestPrediction(),keyboard=new MatchKeys(session.role),keys=keyboard.keys;let input=neutral(),seq=Date.now(),frame=0,last=performance.now(),lastUI=0,lastEvent=0,lastFootstep=0,finished=false,accumulator=0,display:MatchState|null=null;
    const keyName=(e:KeyboardEvent)=>e.code.replace('Key','').toLowerCase();
    const down=(e:KeyboardEvent)=>{
     const key=keyName(e);if(['arrowup','arrowdown','arrowleft','arrowright','e','s','w','a','d','q','z','c','escape'].includes(key))e.preventDefault();
     if(key==='escape'){if(!e.repeat){clear();setMenu(v=>!v);}return;}if(menuRef.current||e.repeat)return;
     void audio.start().catch(()=>{});const action=keyboard.down(key,performance.now(),display);if(action)input.action=action;
    };
    const up=(e:KeyboardEvent)=>{const action=keyboard.up(keyName(e),performance.now(),menuRef.current?null:display);if(action)input.action=action;};
    const clear=()=>{keyboard.clear();input={...neutral(),seq:++seq};if(session.role===1)network.update(null,input);};
    clearInput.current=clear;
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
    const drawMini=(s:MatchState)=>{const ctx=mini.current?.getContext('2d');if(!ctx)return;ctx.clearRect(0,0,260,168);ctx.strokeStyle='#b5cab064';ctx.lineWidth=1;ctx.strokeRect(6,5,248,158);ctx.beginPath();ctx.moveTo(130,5);ctx.lineTo(130,163);ctx.stroke();ctx.beginPath();ctx.arc(130,84,21,0,Math.PI*2);ctx.stroke();ctx.strokeRect(6,38,39,92);ctx.strokeRect(215,38,39,92);for(const p of s.players){ctx.fillStyle=p.team===0?'#dfff6c':'#72b9ff';const x=130+p.x/105*248,z=84+p.z/68*158;ctx.beginPath();ctx.arc(x,z,s.selected[p.team]===p.id?3.5:2.3,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(130+s.ball.x/105*248,84+s.ball.z/68*158,2.6,0,Math.PI*2);ctx.fill();};
    let lastMini=0;
    // Keep the host's fixed steps and both peers' input packets moving even if
    // the GPU doesn't present a frame. Timer and RAF share one monotonic clock.
    const advance=(now:number)=>{
     if(stopped||now<=last)return;
     const dt=Math.min(.25,(now-last)/1000);last=now;
     // A direction held for a first-time pass aims the kick, not the receiving run.
     const aiming=keyboard.waitingToKick&&display?.ball.pass?.receiver===display?.selected[session.role];
     const moving=!menuRef.current&&!aiming;
     input={...input,x:moving?Number(keys.has('arrowright'))-Number(keys.has('arrowleft')):0,z:moving?Number(keys.has('arrowdown'))-Number(keys.has('arrowup')):0,sprint:keys.has('e'),protect:keys.has('c'),press:keys.has('q'),keeper:keys.has('w'),support:keys.has('z'),seq:++seq};
     const disconnected=!display?.ended&&Date.now()-network.lastReceived>10000;
     if(engine){accumulator+=dt;while(accumulator>=1/60){if(!disconnected)engine.step(1/60,[input,network.remoteInput]);accumulator-=1/60;}display=engine.state;}
     else if(network.remoteState)display=prediction.frame(network.remoteState,input,dt);
     if(display?.freeze||display?.ended||menuRef.current||disconnected){input.action=null;keyboard.sync(null);}
     else {const queued=keyboard.sync(display,now);if(queued)input.action=queued;}
     network.update(engine?.state??null,input);
    };
    const recovery=setInterval(()=>{
     const now=performance.now();
     if(now-last>=24)advance(now);
    },16);
    let lastDraw=last;
    const loop=()=>{
     if(stopped)return;
     const now=performance.now(),dt=Math.min(.12,(now-lastDraw)/1000);
     lastDraw=now;
     advance(now);
     const disconnected=!display?.ended&&Date.now()-network.lastReceived>10000;
     if(display){renderer.render(display,dt,session.role);if(now-lastMini>=1000/30-1){drawMini(display);lastMini=now;}if(display.event.id!==lastEvent){lastEvent=display.event.id;audio.play(display.event.kind);}const runner=display.players[display.selected[session.role]];if(display.freeze===0&&!display.ended&&Math.hypot(runner.vx,runner.vz)>2&&now-lastFootstep>330){lastFootstep=now;audio.play('step');}
      if(display.ended&&!finished&&session.role===0){finished=true;void roomRequest(session,{action:'finish',state:structuredClone(display)}).catch(()=>{finished=false;});}}
     else renderer.render(null,dt,session.role);
     if(now-lastUI>100){lastUI=now;setHud({state:display?{...display,score:[...display.score],selected:[...display.selected]}:null,latency:network.latency,mode:network.mode,charge:keyboard.charge(now),error:display?.ended?'':disconnected?'상대 연결을 기다리는 중 · 경기가 잠시 멈췄습니다.':network.error,nextSwitch:display?getNextSwitchPlayer(display,session.role):null});}
     frame=requestAnimationFrame(loop);
    };frame=requestAnimationFrame(loop);
    cleanup=()=>{clearInput.current=null;clearInterval(recovery);cancelAnimationFrame(frame);network.dispose();renderer.dispose();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);};
   }catch(error){setFatal(error instanceof Error?error.message:'3D 경기장을 열지 못했습니다.');}
  });
  return()=>{stopped=true;cleanup();};
 // The room identity is fixed for this match; ready/heartbeat polling must not reset play.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[session.id,session.role,room.host_club,room.guest_club]);
 const state=hud.state,home=getClub(room.host_club),away=getClub(room.guest_club),selected=state?.players[state.selected[session.role]],club=session.role===0?home:away;const matchClock=formatMatchClock(state);
 const fullscreen=()=>{void root.current?.requestFullscreen().catch(()=>setActionError('이 브라우저에서는 전체화면을 사용할 수 없습니다.'));};
 return <div ref={root} className="match-shell"><canvas ref={canvas} className="match-canvas" aria-label="3D 축구 경기장"/>
  <div className="scoreboard"><span className="match-wordmark">K/</span><span className="score-team" style={{borderColor:home.color}}>{home.short}</span><strong>{state?.score[0]??0}<span>:</span>{state?.score[1]??0}</strong><span className="score-team" style={{borderColor:away.color}}>{away.short}</span><div className="match-clock"><b>{matchClock.time}</b><span>{state?.half===2?'2ND HALF':'1ST HALF'}{matchClock.inAddedTime?` · 추가 +${matchClock.addedMinutes}분`:''}</span></div></div>
  <div className="match-actions"><span className="ping"><Wifi size={14}/>{hud.latency<0?'연결 중':hud.latency===0?'1 ms 미만':`${hud.latency} ms`}</span><button aria-label={muted?'소리 켜기':'소리 끄기'} onClick={()=>{audio.setMuted(!muted);setMuted(!muted);onMuteChange(!muted);}}>{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button><button aria-label="전체화면" onClick={fullscreen}><Maximize size={18}/></button><button aria-label="경기 메뉴" onClick={()=>setMenu(true)}><LogOut size={18}/></button></div>
  {(!state||fatal)&&<div className="match-overlay"><div className="loading-ring"/><h2>{fatal?'3D 그래픽을 사용할 수 없습니다':'경기장 연결 중'}</h2><p>{fatal?'WebGL을 지원하는 데스크톱 브라우저에서 하드웨어 가속을 켜 주세요.':'상대 선수와 경기 정보를 동기화하고 있습니다.'}</p>{fatal&&<Button onClick={onLeave}>로비로 돌아가기</Button>}</div>}
  {state&&state.freeze>0&&!state.ended&&<div className={`match-announcement ${state.event.kind==='goal'?'is-goal':''}`}><span>{state.event.kind==='goal'?(state.event.team===0?home.name:away.name):'KICKOFF ARENA'}</span><h1>{state.event.text}</h1><p>{state.event.text==='KICK OFF'?`${room.host_name} vs ${room.guest_name}`:state.event.text==='SECOND HALF'?'진영이 바뀌었습니다':''}</p></div>}
  {state&&state.freeze===0&&state.restart&&!state.ended&&<div className="restart-hint" role="status">{state.restart.team===session.role?'S · W · A · D로 경기 재개':'상대 팀의 경기 재개를 기다리는 중'}</div>}
  {(hud.error||actionError)&&<div className="connection-notice" role="status">{hud.error||actionError}</div>}
  <div className="player-hud"><span className="player-side" title={`${club.name} · ${getFormation(club.id).name}`}>{session.role===0?'HOME':'AWAY'}</span>{hud.nextSwitch!==null&&state&&<span className="next-switch-hint"><i aria-hidden="true">▽</i><kbd>S</kbd> 전환 · {playerName(club,state.players[hud.nextSwitch].index)}</span>}<span className="player-position">{selected?getPlayerPosition(club.id,selected.index):'ST'}</span><div><strong>{selected?playerName(club,selected.index):club.short}</strong><div className="stamina"><i style={{width:`${(selected?.stamina??1)*100}%`}}/></div></div><span className="attack-direction">공격 {state&&((session.role===0)===(state.half===1))?'→':'←'}</span></div>
  <div className="radar"><canvas ref={mini} width={260} height={168}/></div>
  <div className="match-keyhelp"><span><kbd>↑↓←→</kbd> 이동</span><span><kbd>E</kbd> 질주</span><span><kbd>S</kbd> 패스 / 전환</span><span><kbd>D</kbd> 슛 / 태클</span><span><kbd>ESC</kbd> 메뉴</span></div>
  {hud.charge>0&&<div className="power-meter"><span>POWER</span><i style={{width:`${hud.charge*100}%`,background:hud.charge>.8?'#ffc56a':'#dfff68'}}/></div>}
  {state?.ended&&<div className="result-overlay"><span className="eyebrow">FULL TIME</span><h1>{state.score[0]===state.score[1]?'무승부':(state.score[session.role]>state.score[1-session.role]?'승리':'경기 종료')}</h1><div className="result-score"><span>{home.short}</span><b>{state.score[0]} : {state.score[1]}</b><span>{away.short}</span></div><p>{home.name} <span>vs</span> {away.name}</p><div className="result-buttons">{session.role===0?<Button className="primary-action" onClick={onRematch}>다시 경기 준비 <ArrowRight size={17}/></Button>:<span>방장의 다음 경기 준비를 기다리고 있습니다.</span>}<Button variant="outline" onClick={onLeave}>로비로 돌아가기</Button></div></div>}
  <Dialog open={menu} onOpenChange={setMenu}><DialogContent className="game-dialog"><DialogTitle>경기 메뉴</DialogTitle><DialogDescription>온라인 경기는 메뉴를 열어도 계속 진행됩니다.</DialogDescription><div className="pause-controls"><p><kbd>Q + D</kbd> 칩 슛 <kbd>Z + D</kbd> 감아차기</p><p><kbd>W</kbd> 쓰루패스 <kbd>A</kbd> 크로스 / 슬라이딩</p><p><kbd>C</kbd> 공 보호 <kbd>Q</kbd> 동료 수비 도움</p><p><kbd>Q + W</kbd> 로빙 쓰루패스 <kbd>Z + S</kbd> 강한 패스</p></div><Button className="primary-action" onClick={()=>setMenu(false)}>경기 계속하기</Button><Button variant="outline" onClick={onLeave}>방 나가기</Button></DialogContent></Dialog>
 </div>;
}
