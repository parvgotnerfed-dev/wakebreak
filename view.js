import {Soft} from './soft.js?v=2'
import * as T from './assets/three.js'
import {sea} from './ocean.js?v=2'
import {V,Col,craft,shores,object} from './models.js?v=2'
import {PI,tau,angle,dist,clamp,lead} from './sim.js?v=2'
const rand=Math.random,sin=Math.sin,cos=Math.cos;
export class Arena{
 constructor(canvas){
  const gpu=this.gpu=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})?new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'}):new Soft(canvas);
  this.cam=new T.PerspectiveCamera(50,1,.3,930);let scene=this.scene=new T.Scene();
  this.sea=gpu instanceof Soft?{u:{blast:{value:new V()},ships:{value:new T.Vector4()}},draw:(_,t)=>gpu.draw(this,t)}:sea(scene,gpu);this.coast=gpu instanceof Soft?()=>{}:shores(scene);
  this.sun=new T.DirectionalLight(0xffefd4,2.55);this.sun.position.set(8,10,-5);
  this.hemi=new T.HemisphereLight(0xdff5ff,0x498399,1.47);
  this.flash=new T.PointLight(0xff7224,0,35,1.65);
  scene.add(this.sun,this.hemi,this.flash);
  scene.fog=new T.FogExp2(0xa8d0ed,.0046);
  this.models=Array.from({length:4},(_,i)=>craft(i));this.hulls=[];this.traces=[];
  this.pool={};this.fx=[];this.paths=[[],[]];this.spray=this.particles();this.phase=0;
  this.scale=1;this.frametime=0;this.size();window.addEventListener('resize',()=>this.size());
 }
 size(){
  let w=innerWidth,h=innerHeight;this.cam.aspect=w/h;this.cam.fov=w<h?61:50;
  let ratio=Math.min(devicePixelRatio,1.85,Math.sqrt(1950000/(w*h)));
  this.gpu.setPixelRatio(ratio*this.scale);this.gpu.setSize(w,h,false);this.cam.updateProjectionMatrix();
 }
 set(w,me,night,show=false){
  this.show=show;this.me=me;this.night=night;this.impact=0;this.kick=0;this.flash.intensity=0;
  this.hemi.intensity=night?.51:1.68;this.sun.intensity=night?.71:2.42;
  this.sun.color.set(night?0x85bcff:0xfff4dd);this.scene.fog.color.set(night?0x18304d:0xa7cadc);
  this.scene.fog.density=night?.0052:.0042;
  this.fx.length=0;this.paths=[[],[]];this.sea.u.blast.value.z=0;
  for(let h of this.hulls)this.scene.remove(h);
  this.hulls=w.ships.slice(0,show?1:2).map((s,i)=>{
   let g=this.models[s.index].clone();this.scene.add(g);
   g.children[0].material=g.children[0].material.clone();g.children[0].material.envMapIntensity=night?.35:1;
   g.children[1].material=g.children[1].material.clone();g.children[1].material.envMapIntensity=night?.36:1.57;
   return g
  });
  let a=w.ships[me],b=w.ships[1-me];this.yaw=show?-.79:Math.atan2(b.x-a.x,a.z-b.z);
  this.orbit=0;this.sink=0;
 }
 particles(){
  const n=2300,gm=new T.BufferGeometry(),set=(name,s)=>gm.setAttribute(name,new T.BufferAttribute(new Float32Array(n*s),s).setUsage(T.DynamicDrawUsage));
  set('position',3);set('tone',4);set('radius',1);
  const p=new T.Points(gm,new T.ShaderMaterial({
   uniforms:{zoom:{value:600}},transparent:true,depthWrite:false,
   vertexShader:`attribute vec4 tone;attribute float radius;varying vec4 col;uniform float zoom;
   void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(zoom*radius/-mv.z,1.,190.);col=tone;}`,
   fragmentShader:`varying vec4 col; void main(){vec2 uv=gl_PointCoord-.5;float r=dot(uv,uv)*4.;if(r>1.)discard;gl_FragColor=vec4(col.rgb,col.a*(1.-smoothstep(.03,1.,r)));}`
  }));p.frustumCulled=false;p.renderOrder=7;this.scene.add(p);return p
 }
 particle(x,y,z,vx,vy,vz,r,life,col,kind){
  if(this.fx.length<2200)this.fx.push({x,y,z,vx,vy,vz,r,life,col,kind,t:0})
 }
 event([k,x,z,i,v]){
  let big=k==='sink'||k==='blast',hit=k==='hit';
  if(!big&&!hit&&k!=='splash'&&k!=='gun')return;
  if(big){
   this.flash.position.set(x,3,z);this.flash.intensity=1700;this.sea.u.blast.value.set(x,z,1.4);
   this.kick=.38
  }
  if(hit&&i===this.me){this.kick=v>5?.41:.12;this.impact=.27}
  for(let j=0;j<(big?155:hit?18:8);j++){
   let a=rand()*tau,vel=(big?18:6)*rand(),fire=big&&j%3||hit&&j%2||k==='gun';
   let smoke=big&&j%7===0;
   this.particle(x,fire?1.46:.21,z,sin(a)*vel*(fire?.48:1),rand()*(big?20:6),cos(a)*vel*(fire?.48:1),
   smoke?5:fire?(big?2.2+rand()*5:.57):rand()*(big?1.4:.77),smoke?2.45:big?.65+rand()*.64:.27+rand()*.31,
   smoke?[.18,.2,.23]:fire?[1,.84,.26]:[.88,.95,1],smoke?3:fire?2:1)
  }
 }
 trail(b,i,t,dt){
  let speed=Math.hypot(b.vx,b.vz),s=sin(b.a),c=cos(b.a),g=Math.min(1,speed/22);
  if(speed<1.3||b.hp<=0)return;
  let path=this.paths[i],x=b.x-s*3.7,z=b.z+c*3.7;
  if(!path.length||dist(path[0],{x,z})>.36)path.unshift({x,z,s,c,t,g});
  while(path.length>93||path.length&&t-path.at(-1).t>2.54)path.pop();
  for(let f=0;f<Math.min(14,Math.floor(410*dt*g+rand()));f++){
   let side=(rand()>.5?1:-1),k=rand()*4-1,q=side*1.53,r=side*rand()*4;
   this.particle(b.x+q*c-s*k,.19,b.z+q*s+c*k,c*r-s*3,rand()*4*g,s*r+c*3,.18+rand()*.72,.29+rand()*.29,[.86,.96,1],1);
  }
  if(b.hp<32) this.particle(b.x-2*s,1.3,b.z+2*c,-s,2.3+rand(),c,1.26,1.4,[.21,.23,.25],3)
 }
 drawParticles(dt,t){
  const {geometry:g,material:m}=this.spray;
  const {position,tone,radius}=g.attributes;let count=0,n=this.night?.58:1;
  function dot(x,y,z,r,c,a){
   if(count>=2300)return;
   position.setXYZ(count,x,y,z);tone.setXYZW(count,c[0],c[1],c[2],a);radius.setX(count,r);count++
  }
  for(let p of this.paths)for(let j=0;j<p.length;j++){
   let b=p[j],age=t-b.t,f=1-age/2.54;
   if(f<0)continue;
   for(let sign of [-1,1]){
    let w=sign*(1.3+age*3.32+.3*sin(b.t*28));
    dot(b.x+b.c*w,.15,b.z+b.s*w,(1.57+age*1.3)*b.g,[.77*n,.92*n,n],f*.46*b.g);
    let u=sign*(.83+age*.6*cos(41*b.t));
    dot(b.x+b.c*u,.18,b.z+b.s*u,2.5+age,[.84*n,.96*n,n],f*f*b.g*.54)
   }
  }
  for(let j=this.fx.length-1;j>=0;j--){
   let b=this.fx[j];b.t+=dt;
   if(b.t>b.life||b.y<-.1){this.fx[j]=this.fx.at(-1);this.fx.pop();continue}
   b.x+=dt*b.vx;b.z+=dt*b.vz;b.y+=dt*b.vy;
   b.vy-=dt*(b.kind===3?4:21);let f=b.t/b.life;
   let c=b.kind===2?[1,.25+.72*(1-f)**3,.054+.4*(1-f)**7]:b.col;
   dot(b.x,b.y,b.z,b.r*(b.kind===3?.45+2*f:1+f*.65),c,(1-f)*(b.kind===3?.6:1))
  }
  for(let a of [position,tone,radius])a.needsUpdate=true;
  g.setDrawRange(0,count);m.uniforms.zoom.value=this.gpu.domElement.height
 }
 use(type,color){
  let pool=this.pool[type]??=[];let o=pool.find(p=>!p.visible);
  if(!o){
   let g=type==='ring'?new T.RingGeometry(.93,1,60):type==='shot'?new T.BoxGeometry(.138,.14,2.4):new T.SphereGeometry(1,12,8);
   o=object(this.scene,g,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide}));
   pool.push(o)
  }
  o.visible=true;o.material.color.set(color);o.material.opacity=1;return o
 }
 ordnance(w,t){
  for(let l of Object.values(this.pool))for(let o of l)o.visible=false;
  for(let b of w.objects){
   let own=b.i===this.me,color=own?0xcaff45:0xff4032;
   let bomb=b.k==='bomb',gun=b.k==='gun',f=b.t/b.life;
   if(!gun){
    let ring=this.use('ring',color);ring.rotation.x=-PI/2;
    ring.position.set(bomb?b.tx:b.x,.33,bomb?b.tz:b.z);ring.scale.setScalar(bomb?13.5:3.26);ring.material.opacity=.79;
    if(bomb){let ring2=this.use('ring',color);ring2.rotation.x=-PI/2;ring2.position.copy(ring.position);ring2.scale.setScalar(13.5*Math.abs(1-f))}
   }
   let m=this.use(gun?'shot':'ball',gun?own?0xfffbbd:0xff8240:bomb?0xff7a21:0x131c26);
   m.position.set(b.x,gun?1.34:bomb?1+f*(1-f)*39:.47+.15*sin(t*4),b.z);
   if(gun)m.rotation.y=Math.atan2(b.vx,b.vz);
   else{
    m.scale.setScalar(bomb?.62:1.06);
    let bulb=this.use('ball',color);bulb.position.copy(m.position);bulb.position.y+=bomb?.37:1;bulb.scale.setScalar(bomb?.35:.27+.105*sin(11*t))
   }
  }
 }
 camera(a,b,dt){
  let d=dist(a,b),cam=this.cam,portrait=cam.aspect<1;
  if(this.show){
   let ang=this.yaw+sin(this.phase*.45)*.25,range=portrait?17:11.2;
   cam.position.set(sin(ang)*range,portrait?5.4:3.42,-cos(ang)*range);
   cam.lookAt(0,portrait?-.62:.52,0);return
  }
  let target=Math.atan2(b.x-a.x,a.z-b.z);
  let delta=angle(target-this.yaw);
  // Slow the orbit during a crossing. Lift the lens until both hulls fit again.
  this.yaw+=clamp(delta*(1-Math.exp(-dt*(d>21?4.9:2.5))),-dt*2.65,dt*2.65);
  let x=sin(this.yaw),z=-cos(this.yaw),f=clamp(1-d/48,0,1),side=Math.abs(sin(delta)),behind=Math.max(0,-cos(delta)),
   arm=(portrait?16:15)+side*d*(portrait?.72:.08)+d*behind*.56+f*1.6,
   alt=7.85+f*7.3+side*d*(portrait?.61:.16)+behind*d*.73;
  const pos=cam.position;
  pos.set(a.x-x*arm,alt,a.z-z*arm);
  let da=new V(a.x,1,a.z).sub(pos).normalize(),db=new V(b.x,1,b.z).sub(pos).normalize();
  const dir=da.add(db).normalize();
  if(this.kick){dir.y+=this.kick*(rand()-.5)*.043;dir.x+=this.kick*(rand()-.5)*.035}
  cam.lookAt(dir.add(pos))
 }
 render(w,dt){
  this.phase+=dt;let t=this.phase,me=this.me,night=this.night;
  const a=w.ships[me],b=w.ships[1-me];
  if(w.winner!==null)this.sink+=dt;
  this.coast(t,night);this.camera(a,b,dt);this.ordnance(w,t);
  this.kick=Math.max(0,this.kick-dt);this.impact=Math.max(0,this.impact-dt);
  this.flash.intensity*=Math.exp(-dt*6);this.sea.u.blast.value.z*=Math.exp(-dt*5);
  this.sea.u.ships.value.set(a.x,a.z,b.x,b.z);
  this.hulls.forEach((g,i)=>{
   let s=w.ships[i],e=w.ships[1-i],v=Math.hypot(s.vx,s.vz),h=s.hp?0:this.sink;
   let y=.17+.114*sin(s.x*.68+s.z*.42+t*2)+.066*sin(s.z*1.17-s.x*.64-t*2.44)+v*.011;
   g.position.set(s.x,y-h*h,s.z);g.rotation.order='YXZ';g.rotation.set(.033*sin(2*t+s.x)+.0027*v-h*.3,-s.a,-s.yaw*.103+.026*cos(t*1.6+s.z)+h*.7);
   let aim=lead(s,e,'gun');
   g.children[3].rotation.y=this.show?-.2:s.a-Math.atan2(aim.x-s.x,s.z-aim.z);
   if(!this.show)this.trail(s,i,t,dt);
  });
  this.drawParticles(dt,t);
  this.sea.draw(this.cam,t,night,this.scale<.95);
  if(dt>0&&dt<.21){
   this.frametime=this.frametime*.963+dt*.037;
   if(this.frametime>.032&&this.scale>.58){this.scale-=.15;this.frametime=.014;this.size()}
  }
 }
 screen(x,y,z){
  let p=new V(x,y,z).project(this.cam);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2,p.z]
 }
}
