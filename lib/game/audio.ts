/** Original procedural match audio, no sampled EA/Nexon assets or commentary. */
export class MatchAudio {
 private ctx:AudioContext|null=null;private master:GainNode|null=null;private crowd:AudioBufferSourceNode|null=null;private crowdGain:GainNode|null=null;muted=false;
 async start(){
  if(this.ctx){await this.ctx.resume();return;}
  const ctx=this.ctx=new AudioContext();this.master=ctx.createGain();this.master.gain.value=this.muted?0:.48;this.master.connect(ctx.destination);
  const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),d=noise.getChannelData(0);let last=0;for(let i=0;i<d.length;i++){last=(last+Math.random()*.2-.1)/1.02;d[i]=last*3;}
  this.crowd=ctx.createBufferSource();this.crowd.buffer=noise;this.crowd.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=760;this.crowdGain=ctx.createGain();this.crowdGain.gain.value=.11;this.crowd.connect(filter);filter.connect(this.crowdGain);this.crowdGain.connect(this.master);this.crowd.start();await ctx.resume();
 }
 setMuted(muted:boolean){this.muted=muted;if(this.master)this.master.gain.setTargetAtTime(muted?0:.48,this.ctx!.currentTime,.05);}
 play(kind:string){
  if(!this.ctx||!this.master)return;const ctx=this.ctx,t=ctx.currentTime;
  if(kind==='step') {const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.085),ctx.sampleRate),d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2);const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();filter.type='lowpass';filter.frequency.value=530;gain.gain.value=.045;source.buffer=noise;source.connect(filter);filter.connect(gain);gain.connect(this.master);source.start();return;}
  if(kind==='goal'&&this.crowdGain){this.crowdGain.gain.cancelScheduledValues(t);this.crowdGain.gain.setTargetAtTime(.75,t,.25);this.crowdGain.gain.setTargetAtTime(.11,t+2.4,.9);}
  if(['whistle','goal'].includes(kind)){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(2400,t);osc.frequency.linearRampToValueAtTime(2750,t+.15);gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.13,t+.025);gain.gain.setValueAtTime(.13,t+.25);gain.gain.exponentialRampToValueAtTime(.001,t+.42);osc.connect(gain);gain.connect(this.master);osc.start(t);osc.stop(t+.45);return;}
  const duration=kind==='post'?.26:.13,osc=ctx.createOscillator(),g=ctx.createGain();osc.type=kind==='post'?'triangle':'sine';osc.frequency.setValueAtTime(kind==='post'?720:kind==='shot'?145:110,t);osc.frequency.exponentialRampToValueAtTime(kind==='post'?390:45,t+duration);g.gain.setValueAtTime(kind==='shot'?.55:.28,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);osc.connect(g);g.connect(this.master);osc.start();osc.stop(t+duration);
  const buf=ctx.createBuffer(1,ctx.sampleRate*.06,ctx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)*.18;const click=ctx.createBufferSource();click.buffer=buf;click.connect(this.master);click.start();
 }
 dispose(){void this.ctx?.close();this.ctx=null;}
}
