// Software rasterizer for browsers where WebGL is unavailable. Uses the same
// camera, hull triangles, physics, projectile list and particle simulation.
import {Matrix4,Vector3} from './assets/three.js'
import {R,tau,clamp} from './sim.js?v=3'
const sin=Math.sin,cos=Math.cos;
function surface(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
export class Soft{
 constructor(canvas){
  this.domElement=canvas;this.ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});this.bg=surface(1,1);this.low=this.bg.getContext('2d',{alpha:false});
  this.img=new Image();this.img.src='assets/coast.webp';
  this.img.onload=()=>{let sky=surface(2048,1024).getContext('2d');sky.drawImage(this.img,0,0,2048,1024);this.sky=sky.getImageData(0,0,2048,1024).data};
  this.noise=new Float32Array(65536);
  for(let j=0;j<28;j++){
   let f=(j+3)*tau/256,a=j*1.467;
   for(let y=0;y<256;y++)for(let x=0;x<256;x++)this.noise[(y<<8)|x]+=sin(x*Math.round(cos(a)*f*256/tau)*tau/256+y*Math.round(sin(a)*f*256/tau)*tau/256+j)/(j+6)*.41
  }
 }
 setPixelRatio(r){this.r=Math.min(1,Math.max(.76,r))}
 setSize(w,h){
  let r=this.r*Math.min(1,1340/w);
  this.w=this.domElement.width=Math.round(w*r);this.h=this.domElement.height=Math.round(h*r);
  this.bg.width=this.w>>1;this.bg.height=this.h>>1;
  this.px=this.low.createImageData(this.bg.width,this.bg.height);
  this.zbuf=new Float32Array(this.w*this.h)
 }
 project(x,y,z){
  let m=this.m,c=x*m[3]+y*m[7]+z*m[11]+m[15];
  return [(1+(x*m[0]+y*m[4]+z*m[8]+m[12])/c)*this.w*.5,(1-(x*m[1]+y*m[5]+z*m[9]+m[13])/c)*this.h*.5,c]
 }
 background(v,t){
  const c=this.ctx,cam=v.cam,P=cam.position,m=cam.matrixWorld.elements,w=this.bg.width,h=this.bg.height,night=v.night,tex=this.noise,out=this.px.data;
  let f=2/(h*cam.projectionMatrix.elements[5]),clock=t*4,sky=this.sky;
  for(let j=0;j<h;j++){
   let ry=(h*.5-j)*f,y=ry*m[5]-m[9],d=-P.y/y;
   for(let i=0;i<w;i++){
    let rx=(i-w*.5)*f,x=rx*m[0]+ry*m[4]-m[8],z=rx*m[2]+ry*m[6]-m[10],k=(j*w+i)*4;
    let a,b,l;
    if(y>=-.002){
     let u=(Math.atan2(z,x)/tau+.5)*2048,sy=Math.max(.016,Math.atan2(y,Math.hypot(x,z))/Math.PI),index=4*((Math.floor(512-sy*1024)<<11)+(u&2047));
     a=sky?sky[index]:147;b=sky?sky[index+1]:201;l=sky?sky[index+2]:245;
     if(night){let glow=Math.exp(-y*8)*31+(tex[(i*523+j*1025)&65535]>.39?102:0);a=a*.084+glow;b=b*.148+glow;l=l*.265+glow}
    }else{
     let X=P.x+x*d,Z=P.z+z*d,
     q=tex[(((X*4+clock)|0)&255)+((((Z*3-clock)|0)&255)<<8)],
     p=tex[(((Z*11+clock*2)|0)&255)+((((X*9+clock)|0)&255)<<8)],
     n=q+p*.62+tex[(((X+clock)|0)&255)+(((Z|0)&255)<<8)]*.61,
     fres=Math.min(1,Math.pow(Math.max(0,1+y+n*.44),3)),glint=clamp((p+.8*q-.285)*3.5,0,1),
     foam=Math.min(1,Math.abs(n)*2.5),f=(fres+glint*.8)*165;
     a=4+f+foam*6;b=74+f*.76+n*135;l=100+f*.63+n*108;
     if(night){a*=.21;b*=.31;l*=.45}
     let r=Math.hypot(X,Z);
     if(Math.abs(r-R)<.33){a=246;b=175;l=78}
     let blast=v.sea.u.blast.value;
     if(blast.z>.04){let fire=blast.z*Math.max(0,1-Math.hypot(X-blast.x,Z-blast.y)/16)*175;a+=fire;b+=fire*.4}
    }
    out[k]=a;out[k+1]=b;out[k+2]=l;out[k+3]=255
   }
  }
  this.low.putImageData(this.px,0,0);c.drawImage(this.bg,0,0,this.w,this.h);
  let horizon=this.project(P.x-m[8]*9000,0,P.z-m[10]*9000)[1];
  if(horizon>0){
   let yaw=Math.atan2(-m[8],m[10]),focal=this.h*cam.projectionMatrix.elements[5]*.5;
   for(let j=0;j<3;j++){
    c.beginPath();c.moveTo(0,horizon);
    for(let x=0;x<=this.w+2;x+=1){
     let a=yaw+Math.atan2(x-this.w*.5,focal)+j*1.481;
     let peak=(.11+.046*sin(7*a)+.035*sin(22*a)+.01*cos(a*64)+.002*sin(a*412)+.0021*cos(237*a)+.002*sin(a*965))*(1-.26*j);
     let y=horizon-focal*peak;
     c.lineTo(x,y);
     if(j===2)c.lineTo(x+1,y-5-4*sin(a*1199))
    }
    c.lineTo(this.w,horizon+1);c.fillStyle=(night?['#212e4a','#172841','#102330']:['#7797ad','#527b8a','#365b61'])[j];c.fill()
   }
   for(let i=0;i<260;i++){
    let a=i*2.399,p=this.project(170*sin(a),1,-170*cos(a));
    if(p[2]<0||p[0]<0||p[0]>this.w)continue;
    let x=p[0],y=p[1],s=focal/p[2];
    if(i%67===0){
     for(let k=0;k<6;k++){c.fillStyle=k%2?'#d15a39':'#ebecda';c.fillRect(x-1.6*s,y-2.7*s*(k+1),3.2*s,2.7*s)}
     c.fillStyle='#ffdf89';c.fillRect(x-2*s,y-18*s,4*s,2*s)
    }else{
     c.fillStyle=night?'#ffcd7b':'#c4ccc2';c.fillRect(x,y-s*1.2,night?2:3*s,night?2:s*1.2)
    }
   }
  }
  for(let j=0;j<48;j++){
   let a=j*tau/48,[x,y,d]=this.project(R*sin(a),0,R*cos(a));if(d<2)continue;
   let s=.82*this.h/d;c.fillStyle='#ee5426';c.fillRect(x-s*.55,y-1.53*s,s*1.1,1.53*s);c.fillStyle='#fff2ad';c.fillRect(x-s*.5,y-1.32*s,s,.31*s)
  }
 }
 drawHull(group,night){
  group.updateMatrixWorld(true);
  let w=this.w,h=this.h,zbuf=this.zbuf;
  for(let j=0;j<4;j++){
   let m=group.children[j],matrix=new Matrix4().multiplyMatrices(this.vp,m.matrixWorld).elements,
    world=m.matrixWorld.elements,g=m.geometry.attributes,v=g.position.array,n=g.normal.array,c=g.color.array;
   let pts=new Float32Array(v.length);
   for(let i=0;i<v.length;i+=3){
    let x=v[i],y=v[i+1],z=v[i+2],d=matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15];
    pts[i]=(1+(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])/d)*w*.5;
    pts[i+1]=(1-(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])/d)*h*.5;
    pts[i+2]=d
   }
   for(let i=0;i<v.length;i+=9){
    let x=pts[i],y=pts[i+1],d=pts[i+2],x1=pts[i+3],y1=pts[i+4],x2=pts[i+6],y2=pts[i+7];
    let det=(x1-x)*(y2-y)-(x2-x)*(y1-y);if(Math.abs(det)<.025||d<.5)continue;
    let yWorld=world[1]*v[i]+world[5]*v[i+1]+world[9]*v[i+2]+world[13];
    if(yWorld<-.5)continue;
    let nx=world[0]*n[i]+world[4]*n[i+1]+world[8]*n[i+2],ny=world[1]*n[i]+world[5]*n[i+1]+world[9]*n[i+2],nz=world[2]*n[i]+world[6]*n[i+1]+world[10]*n[i+2];
    if(ny<0&&j<=1){nx*=-1;ny*=-1;nz*=-1}
    let l=(.60+.45*Math.max(0,nx*.45+ny*.78-nz*.41)+.19*ny)*(night?.65:1),shine=Math.pow(Math.max(0,.47*nx+.87*ny+.16*nz),12)*58;
    if(j===2){l=1.16;shine=0}
    if(j===1){shine=6+Math.max(0,nz*66+ny*73);l=.81}
    if(j===0&&c[i]>.6&&c[i+1]>.65){l*=.79;shine*=.21}
    let channel=k=>Math.min(255,Math.round(Math.sqrt(c[i+k])*255*l+shine*(night?.45:1)+k*5));
    let color=0xff000000|(channel(2)<<16)|(channel(1)<<8)|channel(0);
    let ax=(y2-y)/det,ay=(x-x2)/det,bx=(y-y1)/det,by=(x1-x)/det;
    let left=Math.max(0,Math.floor(Math.min(x,x1,x2))),right=Math.min(w-1,Math.ceil(Math.max(x,x1,x2))),
      top=Math.max(0,Math.floor(Math.min(y,y1,y2))),bottom=Math.min(h-1,Math.ceil(Math.max(y,y1,y2)));
    for(let Y=top;Y<=bottom;Y++){
     let a=(left-x)*ax+(Y-y)*ay,b=(left-x)*bx+(Y-y)*by;
     for(let X=left;X<=right;X++,a+=ax,b+=bx){
      if(a<0||b<0||a+b>1)continue;
      let depth=d+(pts[i+5]-d)*a+(pts[i+8]-d)*b,index=Y*w+X;
      if(depth<zbuf[index]){zbuf[index]=depth;this.pixels[index]=color}
     }
    }
   }
  }
 }
 draw(v,t){
  const c=this.ctx,cam=v.cam;cam.updateMatrixWorld();this.vp=new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);this.m=this.vp.elements;
  this.background(v,t);let focal=this.h*cam.projectionMatrix.elements[5]*.5;
  const ellipse=(x,y,r,h,col,stroke=false)=>{
   c.beginPath();c.ellipse(x,y,r,h,0,0,tau);c.fillStyle=c.strokeStyle=col;c.lineWidth=2;stroke?c.stroke():c.fill()
  };
  for(let g of v.hulls){
   let [x,y,d]=this.project(g.position.x,0,g.position.z),s=focal/d;
   let grad=c.createRadialGradient(x,y,0,x,y,s*4);grad.addColorStop(0,'#031827d0');grad.addColorStop(1,'#01132800');ellipse(x,y,4*s,4*s,grad)
  }
  let pic=c.getImageData(0,0,this.w,this.h);this.pixels=new Uint32Array(pic.data.buffer);this.zbuf.fill(1e5);
  for(let g of v.hulls)this.drawHull(g,v.night);c.putImageData(pic,0,0);
  for(let [type,list] of Object.entries(v.pool))for(let p of list)if(p.visible){
   let [x,y,d]=this.project(p.position.x,p.position.y,p.position.z),r=focal*p.scale.x/d;if(d<1)continue;
   ellipse(x,y,type==='shot'?3:Math.max(1.5,r),type==='shot'?2:Math.max(1.6,r*(type==='ring'?Math.min(1,cam.position.y/d):1)),p.material.color.getStyle(),type==='ring')
  }
  const {position,tone,radius}=v.spray.geometry.attributes;
  for(let i=0;i<v.spray.geometry.drawRange.count;i++){
   let [x,y,d]=this.project(position.getX(i),position.getY(i),position.getZ(i));if(d<.75)continue;
   let s=Math.max(1,radius.getX(i)*focal*.43/d);
   let rgb=[tone.getX(i),tone.getY(i),tone.getZ(i)].map(k=>Math.round(k*255)).join(',');
   c.globalAlpha=tone.getW(i)*.53;
   if(s>3){
    let grad=c.createRadialGradient(x,y,0,x,y,s);grad.addColorStop(0,'rgb('+rgb+')');grad.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=grad;c.fillRect(x-s,y-s,s*2,s*2)
   }else ellipse(x,y,s,s*.73,'rgb('+rgb+')')
  }
  c.globalAlpha=1
 }
}
