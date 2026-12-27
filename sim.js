// Metres, seconds, clockwise heading from north. Both players use the same dynamics.
export const R=89, DT=1/90, PI=Math.PI, tau=2*PI, clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), angle=x=>Math.atan2(Math.sin(x),Math.cos(x)), dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const boats=[
 {name:'Kestrel',num:'07',color:0xcdff32,paint:0x253646,type:'Interceptor',speed:25,yaw:2.2,acc:17},
 {name:'Spectre',num:'21',color:0x20edff,paint:0xe2edf0,type:'Twin hull',speed:28,yaw:1.86,acc:15.5},
 {name:'Valkyrie',num:'38',color:0xff5536,paint:0x303440,type:'Hydrojet',speed:23,yaw:2.65,acc:20},
 {name:'Tempest',num:'64',color:0xc693ff,paint:0x48368e,type:'Trimaran',speed:26,yaw:2.05,acc:18}
];
export const timers={bomb:5.8,mine:5.2,boost:5.8,gun:.24};
export const idle=()=>({turn:0,gas:0,gun:false,bomb:false,mine:false,boost:false});
export function helm(i={}){
 return {turn:clamp(+i.turn||0,-1,1),gas:clamp(+i.gas||0,-1,1),gun:!!i.gun,bomb:!!i.bomb,mine:!!i.mine,boost:!!i.boost}
}
function ship(index,i){return {index,x:i?9:-9,z:i?-38:38,a:i?PI+.22:.22,vx:0,vz:0,yaw:0,gas:0,hp:100,heat:0,hot:false,run:0,bomb:0,mine:0,boost:0,gun:0,ram:0,flash:0,hit:0,shots:0,hits:0}}
export function state(a=0,b=1){return {t:-3,winner:null,id:0,ships:[ship(a,0),ship(b,1)],objects:[],events:[]}}
function emit(w,k,x,z,i,v=0){w.events.push([k,x,z,i,v])}
export function drive(b,i,dt){
 const m=boats[b.index],s=Math.sin(b.a),c=Math.cos(b.a),v=b.vx*s-b.vz*c,
  side=b.vx*c+b.vz*s,planing=clamp(Math.abs(v)/m.speed,0,1);
 b.gas+=(i.gas-b.gas)*(1-Math.exp(-dt*7));
 if(i.boost&&b.boost<=0){b.run=1.16;b.boost=timers.boost}
 const jet=b.run>0;
 b.yaw+=(i.turn*m.yaw*(.76+.43*Math.sin(planing*2.35))*(jet?.75:1)-b.yaw)*(1-Math.exp(-dt*7.2));
 b.a=angle(b.a+b.yaw*dt);
 // The hull slips sideways through a turn and bites as the rudder straightens.
 const drag=.095, accel=(jet?m.acc*2.55:m.acc*b.gas*(b.gas<0?.61:1))-v*(drag+Math.abs(v)*(m.acc-drag*m.speed)/(m.speed*m.speed))-(v*b.gas<-.3?v*1.22:0);
 const slip=side*(5.1-1.85*planing);
 b.vx+=(s*accel-c*slip)*dt;b.vz+=(-c*accel-s*slip)*dt;
 b.x+=b.vx*dt;b.z+=b.vz*dt;
 const r=Math.hypot(b.x,b.z);
 if(r>R-3){
  const nx=b.x/r,nz=b.z/r,u=Math.max(0,b.vx*nx+b.vz*nz);
  b.x=nx*(R-3);b.z=nz*(R-3);b.vx-=1.48*nx*u;b.vz-=1.48*nz*u;
  b.a=angle(b.a+Math.sign(angle(Math.atan2(-nx,nz)-b.a)||1)*Math.min(.9,u*.046));
 }
 for(const k of ['run','boost','bomb','mine','gun','ram','flash','hit'])b[k]=Math.max(0,b[k]-dt);
 b.heat=Math.max(0,b.heat-dt*(b.hot?.31:.23));if(b.heat<=.17)b.hot=false;
}
function hurt(w,i,n,k){
 const b=w.ships[i],att=w.ships[1-i];b.hp=Math.max(0,b.hp-n);b.hit=.25;att.hits++;
 emit(w,'hit',b.x,b.z,i,n);
 if(!b.hp)emit(w,'sink',b.x,b.z,i);
}
export function lead(b,e,kind){
 const d=dist(b,e),t=kind==='bomb'?.85+d*.0065:d/131;
 let x=e.x+e.vx*t*(kind==='bomb'?.78:.94),z=e.z+e.vz*t*(kind==='bomb'?.78:.94);
 const f=Math.max(1,Math.hypot(x,z)/(R-1));return {x:x/f,z:z/f,t}
}
function weapons(w,b,e,i,input){
 const d=dist(b,e);
 for(const k of ['gun','bomb','mine']){
  if(!input[k]||b[k]>0||k==='gun'&&(b.hot||d>115))continue;
  const aim=lead(b,e,k),a=Math.atan2(aim.x-b.x,b.z-aim.z),id=++w.id;
  let o={k,id,i,x:b.x,z:b.z,t:0};b[k]=timers[k];b.shots++;
  if(k==='gun'){
   let h=a+(Math.random()-.5)*(.024+b.heat*.073+Math.abs(b.yaw)*.011);
   Object.assign(o,{vx:Math.sin(h)*131,vz:-Math.cos(h)*131,life:.94});
   b.heat=clamp(b.heat+.149,0,1);if(b.heat>.995)b.hot=true;b.flash=.086;
  }else if(k==='bomb'){
   Object.assign(o,{x0:b.x,z0:b.z,tx:aim.x,tz:aim.z,life:aim.t})
  }else{
   o.x-=Math.sin(b.a)*5.6;o.z+=Math.cos(b.a)*5.6;o.life=26
  }
  w.objects.push(o);emit(w,k,o.x,o.z,i);
 }
}
export function animateShot(o,dt){
 o.t+=dt;
 if(o.k==='gun'){o.x+=o.vx*dt;o.z+=o.vz*dt}
 if(o.k==='bomb'){let f=Math.min(1,o.t/o.life);o.x=o.x0+(o.tx-o.x0)*f;o.z=o.z0+(o.tz-o.z0)*f}
}
export function step(w,inputs,dt=DT){
 if(w.winner!==null)return;
 w.t+=dt;if(w.t<0)return;
 let [a,b]=w.ships;
 for(let i=0;i<2;i++){
  let s=w.ships[i],u=inputs[i];
  if(u.boost&&s.boost===0)emit(w,'boost',s.x,s.z,i);
  drive(s,u,dt)
 }
 // Resolve separation and exchange the normal component of momentum.
 let d=dist(a,b);
 if(d<6.9){
  let nx=d?(a.x-b.x)/d:1,nz=d?(a.z-b.z)/d:0,
   push=(6.9-d)/2,closing=Math.max(0,(b.vx-a.vx)*nx+(b.vz-a.vz)*nz);
  for(let i=0;i<2;i++){
   let s=w.ships[i],f=i?-1:1;s.x+=f*nx*push;s.z+=f*nz*push;
   s.vx+=f*nx*closing*.87;s.vz+=f*nz*closing*.87;
   if(!s.ram&&closing>12){hurt(w,i,s.run>0?2:Math.min(13,Math.round(closing*.3)),'ram');s.ram=1.2}
  }
 }
 weapons(w,a,b,0,inputs[0]);weapons(w,b,a,1,inputs[1]);
 for(let j=w.objects.length-1;j>=0;j--){
  const o=w.objects[j],ix=1-o.i,e=w.ships[ix];
  animateShot(o,dt);
  const range=dist(o,e),end=o.t>=o.life;
  let remove=end;
  if(o.k==='gun'){
   // Oriented hull hitbox, including bow and stern.
   const x=o.x-e.x,z=o.z-e.z,c=Math.cos(e.a),s=Math.sin(e.a);
   if(((x*c+z*s)/2.08)**2+((x*s-z*c)/4.75)**2<=1){
    hurt(w,ix,dist(w.ships[o.i],e)<35?2:1,o.k);remove=true
   }else if(end||Math.hypot(o.x,o.z)>R+4){emit(w,'splash',o.x,o.z,ix);remove=true}
  }else if(o.k==='bomb'&&end){
   emit(w,'blast',o.x,o.z,o.i);if(range<13.5)hurt(w,ix,Math.round(21-1.03*range),o.k)
  }else if(o.k==='mine'&&o.t>.62&&range<7.1){
   emit(w,'blast',o.x,o.z,o.i);hurt(w,ix,25,o.k);remove=true
  }
  if(remove)w.objects.splice(j,1)
 }
 if(a.hp<=0||b.hp<=0||w.t>=150)w.winner=a.hp===b.hp?-1:a.hp>b.hp?0:1;
}
export function bot(level){
 let u=idle(),next=-1,course=0,dir=1,cross=0;
 return w=>{
  const b=w.ships[1],e=w.ships[0],d=dist(b,e),t=w.t;
  if(t<next)return u;
  next=t+[.46,.23,.105][level]*(.77+.5*Math.random());
  if(t>cross){cross=t+2+Math.random()*4;dir=Math.random()<.5?-1:1}
  let aim=Math.atan2(e.x-b.x,b.z-e.z);
  course=aim+dir*clamp((65-d)*.062,.16,2.35)+Math.sin(t*2.53)*(.12+.15*level);
  let threat=false;
  for(const o of w.objects)if(o.i===0&&level>0){
   let x=o.tx??o.x,z=o.tz??o.z;
   if(o.k==='mine'&&Math.hypot(x-b.x-b.vx*.55,z-b.z-b.vz*.55)<13||o.k==='bomb'&&Math.hypot(x-b.x,z-b.z)<24&&o.t>.65-.23*level){
    course=Math.atan2(b.x-x,z-b.z);threat=true
   }
  }
  if(Math.hypot(b.x+b.vx*1.05,b.z+b.vz*1.05)>R-11)course=Math.atan2(-b.x,b.z)+dir*.28;
  const turn=angle(course-b.a);
  u={turn:clamp(turn*1.54,-1,1),gas:Math.abs(turn)>1.5?.46:[.65,.85,1][level],boost:threat||d>72&&Math.abs(turn)<.45&&level>0,
   mine:d<38&&Math.abs(angle(aim-b.a))>1.15||Math.random()<.04,
   gun:d<([71,92,114][level])&&Math.random()<[.24,.41,.69][level]&&(!level||b.heat<.81||d<28),
   bomb:t>[2.5,1.4,.6][level]&&Math.random()<[.13,.23,.5][level]};
  return u
 }
}
