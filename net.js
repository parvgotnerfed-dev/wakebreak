import {drive,angle,animateShot,DT,clamp} from './sim.js?v=3'
const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function code(){return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>chars[n%32]).join('')}
const id=key=>'wakebreak-v1-'+key;
export class Room{
 constructor(key,host,index,receive,notice){
  this.key=key;this.host=host;this.index=index;this.receive=receive;this.notice=notice;this.token=code()+code();this.last=performance.now();
  if('BroadcastChannel' in window){
   this.channel=new BroadcastChannel(id(key));
   this.channel.onmessage=({data:m})=>{
    if(this.closed||m.host===host||m.to&&m.to!==this.token)return;
    if(m.p.k==='hello'&&host&&!this.live){this.local=m.from;this.attach();this.send({k:'welcome'})}
    if(!host&&m.p.k==='welcome'&&!this.live){this.local=m.from;this.attach()}
    if(m.from===this.local)this.input(m.p)
   }
  }
  this.tryLocal=()=>{
   if(!host&&!this.live&&!this.closed)this.channel?.postMessage({from:this.token,host,p:{k:'hello',index}})
  };
  if(!host)this.delay=setTimeout(this.tryLocal,5200);
  this.connect();
  this.pulse=setInterval(()=>{
   if(!this.live)return;
   if(performance.now()-this.last>16000){this.fail('Connection lost. Create a fresh room to reconnect.');return}
   this.send({k:'ping',stamp:performance.now()})
  },1000)
 }
 connect(){
  if(!window.Peer){this.fail('Network library unavailable. Reload and try again.');return}
  const host=this.host;
  let p=this.peer=new Peer(host?id(this.key):undefined,{secure:true,debug:0,pingInterval:4500});
  this.timer=setTimeout(()=>{if(!this.live&&(!host||!p.open))this.fail('Could not connect. Check the code or switch networks and retry.')},15000);
  let wire=c=>{
   if(this.live||this.closed){c.close();return}
   c.on('open',()=>{
    if(this.live||this.closed){c.close();return}
    this.conn=c;this.attach();
    if(!host)this.send({k:'hello',index:this.index})
   });
   c.on('data',m=>{if(this.conn===c)this.input(m)});
   const lost=()=>{if(this.conn===c&&!this.closed)this.fail('Your rival disconnected.')};
   c.on('close',lost);c.on('error',lost)
  };
  p.on('open',()=>{
   if(this.closed||this.live)return;
   if(host)this.notice('ready');else wire(p.connect(id(this.key),{reliable:true,serialization:'json'}))
  });
  p.on('connection',c=>{if(host)wire(c);else c.close()});
  p.on('disconnected',()=>{if(!this.closed&&!this.live&&!p.destroyed){try{p.reconnect()}catch{this.fail('Room expired. Please try again.')}}});
  p.on('error',e=>{
   if(this.live||this.closed)return;
   if(host&&e.type!=='unavailable-id'&&this.channel){clearTimeout(this.timer);this.notice('local');return}
   if(!host&&this.channel){
    this.tryLocal();
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>{if(!this.live)this.fail(e.type==='peer-unavailable'?'Room not found. Check the code and try again.':'Connection failed. Check your network and retry.')},650);return
   }
   this.fail(e.type==='peer-unavailable'?'Room not found. Check the code and try again.':e.type==='unavailable-id'?'Code taken. Create another room.':'Connection failed. Check your network and retry.')
  })
 }
 attach(){clearTimeout(this.timer);clearTimeout(this.delay);this.last=performance.now();this.live=true;this.notice('connected')}
 input(m){
  if(!m||!this.live||this.closed)return;this.last=performance.now();
  if(m.k==='ping'){this.send({k:'pong',stamp:m.stamp});return}
  if(m.k==='pong'){this.ping=Math.min(999,this.last-m.stamp);return}
  if(m.k==='leave'){this.fail('Your rival left the room.');return}
  this.receive(m)
 }
 send(p){
  if(this.closed||!this.live)return;
  if(this.local)this.channel.postMessage({from:this.token,to:this.local,host:this.host,p});
  else if(this.conn?.open){
   if((p.k==='world'||p.k==='input')&&this.conn.dataChannel?.bufferedAmount>24576)return false;
   this.conn.send(p)
  }
  return true
 }
 fail(message){if(!this.closed){this.close();this.notice(message)}}
 close(){
  if(this.closed)return;
  this.send({k:'leave'});this.closed=true;this.live=false;
  clearTimeout(this.delay);clearTimeout(this.timer);clearInterval(this.pulse);
  this.channel?.close();this.conn?.close();this.peer?.destroy()
 }
}
// Replay only the outstanding steering commands over each acknowledged position.
export class Prediction{
 constructor(){this.pending=[];this.seq=0;this.target=null}
 record(i,t){let seq=++this.seq;this.pending.push({i,t,seq});if(this.pending.length>30)this.pending.shift();return seq}
 accept(w,s,ack,lag){
  this.pending=this.pending.filter(p=>p.seq>ack);let now=performance.now();
  if(s.t>0&&s.winner===null){
   for(let j=0;j<this.pending.length;j++){
    let p=this.pending[j],end=this.pending[j+1]?.t||now;
    let n=Math.round(clamp((end-p.t)/1000,0,.08)/DT);
    for(let k=0;k<n;k++)drive(s.ships[1],p.i,DT)
   }
   let e=s.ships[0];e.x+=e.vx*lag;e.z+=e.vz*lag;
   s.objects.forEach(b=>animateShot(b,lag))
  }
  this.target=s.ships;w.objects=s.objects;w.t=s.t;w.winner=s.winner;this.age=0;
  s.ships.forEach((b,i)=>{
   const c=w.ships[i];for(let k in b)if(!['x','z','vx','vz','a','yaw'].includes(k)||s.winner!==null)c[k]=b[k]
  })
 }
 advance(w,u,dt){
  if(!this.target||w.winner!==null||this.age>.22)return;this.age+=dt;
  w.t+=dt;if(w.t<0)return;
  w.objects.forEach(o=>animateShot(o,dt));
  this.target.forEach((b,i)=>{
   let c=w.ships[i];
   if(i){drive(b,u,dt);drive(c,u,dt)}
   else{for(let h of [b,c]){h.x+=h.vx*dt;h.z+=h.vz*dt;h.a+=h.yaw*dt}}
   let f=1-Math.exp(-dt*(i?12:19));
   for(let k of ['x','z','vx','vz','yaw'])c[k]+=(b[k]-c[k])*f;
   c.a+=angle(b.a-c.a)*f
  })
 }
}
