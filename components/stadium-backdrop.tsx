'use client';
import {useEffect,useRef,useState} from 'react';
export default function StadiumBackdrop(){const canvas=useRef<HTMLCanvasElement>(null);const [failed,setFailed]=useState(false);
 useEffect(()=>{let cleanup=()=>{},cancelled=false;void import('@/lib/game/renderer').then(({StadiumRenderer})=>{if(cancelled||!canvas.current)return;try{const stadium=new StadiumRenderer(canvas.current);let frame=0,last=performance.now();const draw=(now:number)=>{stadium.render(null,Math.min(.05,(now-last)/1000));last=now;frame=requestAnimationFrame(draw);};frame=requestAnimationFrame(draw);cleanup=()=>{cancelAnimationFrame(frame);stadium.dispose();};}catch{setFailed(true);}});return()=>{cancelled=true;cleanup();};},[]);
 return <div className="stadium-backdrop" aria-hidden="true"><canvas ref={canvas}/><div className="stadium-shade"/>{failed&&<div className="webgl-fallback">KICKOFF ARENA</div>}</div>;
}
