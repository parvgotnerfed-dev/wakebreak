// Individual throttle, wake and positional engines share a soft limiter.
class Sound{
 constructor(){this.muted=localStorage.wbMute==='1';this.samples={};this.loops={}}
 async init(){
  if(this.ctx){this.ctx.resume();return}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  const c=this.ctx=new AC(),master=this.master=c.createGain(),limit=c.createDynamicsCompressor();
  master.connect(limit);limit.connect(c.destination);master.gain.value=0;
  this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
  let data=this.noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  for(let name of ['motor','wash','blast']){
   fetch('assets/'+name+'.mp3').then(r=>r.arrayBuffer()).then(buf=>c.decodeAudioData(buf)).then(s=>{
    this.samples[name]=s;
    if(name==='blast')return;
    let overlap=Math.floor(.18*s.sampleRate);
    for(let i=0;i<s.numberOfChannels;i++){
     let a=s.getChannelData(i);
     for(let j=0;j<overlap;j++){let f=j/overlap;a[a.length-overlap+j]=a[a.length-overlap+j]*(1-f)+a[j]*f}
    }
    for(let id of name==='motor'?['motor','other']:['wash']){
     const src=c.createBufferSource(),g=c.createGain(),pan=c.createStereoPanner();
     src.buffer=s;src.loop=true;src.loopStart=.18;g.gain.value=0;src.connect(g).connect(pan).connect(master);src.start(0,id==='other'?2.3:.22);this.loops[id]={src,g,pan}
    }
   }).catch(()=>{})
  }
 }
 update(w,me,yaw,playing){
  if(!this.ctx)return;
  let t=this.ctx.currentTime;this.master.gain.setTargetAtTime(playing&&!this.muted?.77:0,t,.055);
  if(!playing)return;
  let b=w.ships[me],e=w.ships[1-me];
  for(let id in this.loops){
   let {src,g,pan}=this.loops[id],other=id==='other',s=other?e:b,r=Math.hypot(s.vx,s.vz)/26,u=Math.abs(s.gas);
   let d=Math.hypot(e.x-b.x,e.z-b.z);
   let rate=id==='wash'?.75+r*.31:.52+r*.59+u*.14+(s.run>0?.19:0)+.017*Math.sin(t*5.24);
   let volume=id==='wash'?.14+.37*r:other?.3/(1+d*.046):.22+.23*r+.08*u;
   if(other)pan.pan.setTargetAtTime(Math.sin(Math.atan2(e.x-b.x,b.z-e.z)-yaw)*.8,t,.09);
   src.playbackRate.setTargetAtTime(rate,t,.076);g.gain.setTargetAtTime(s.hp?volume:0,t,.11)
  }
 }
 hit(kind,v=1){
  let c=this.ctx;if(!c||this.muted)return;
  let t=c.currentTime;
  const fx=(type,a,b,len,volume,delay=0)=>{
   let g=c.createGain(),os=type==='noise'?c.createBufferSource():c.createOscillator(),start=t+delay;
   if(type==='noise'){
    os.buffer=this.noise;let f=c.createBiquadFilter();f.type='lowpass';f.Q.value=.8;f.frequency.setValueAtTime(a,start);f.frequency.exponentialRampToValueAtTime(b,start+len);os.connect(f).connect(g)
   }else{os.type=type;os.frequency.setValueAtTime(a,start);os.frequency.exponentialRampToValueAtTime(b,start+len);os.connect(g)}
   g.connect(this.master);g.gain.setValueAtTime(.0001,start);g.gain.linearRampToValueAtTime(volume*v,start+.005);g.gain.exponentialRampToValueAtTime(.0001,start+len);os.start(start);os.stop(start+len)
  }
  if(kind==='blast'||kind==='sink'){
   let s=this.samples.blast;
   if(s){let src=c.createBufferSource(),g=c.createGain();src.buffer=s;src.playbackRate.value=(kind==='sink'?.7:.97)+Math.random()*.15;g.gain.value=.92*v;src.connect(g).connect(this.master);src.start()}
   fx('sine',103,31,.65,.7);fx('noise',830,225,1,.46)
  }else if(kind==='gun'||kind==='bomb'){
   fx('noise',4500,424,.2,.49);fx('sine',166,48,.28,.55);fx('noise',1460,180,.29,.16,.081);
   if(kind==='bomb')fx('triangle',781,85,.71,.129)
  }else if(kind==='hit'){
   fx('noise',3800,350,.31,.42);fx('triangle',440,216,.09,.21);fx('sine',131,44,.17,.31)
  }else if(kind==='boost'){fx('noise',250,3100,1.29,.67);fx('sine',70,159,.65,.141)}
  else if(kind==='mine'){fx('noise',1700,215,.51,.28);fx('sine',670,530,.19,.14)}
  else if(kind==='splash')fx('noise',1700,340,.43,.19)
  else fx('sine',kind==='go'?1040:520,kind==='go'?990:500,.21,.21)
 }
}
export const sound=new Sound()
