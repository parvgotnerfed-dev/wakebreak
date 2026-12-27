import * as T from './assets/three.js'
import {R,tau} from './sim.js?v=2'
import {object,V,Col} from './models.js?v=2'
const skyCode=`
 uniform sampler2D photo;
 uniform float night;
 uniform vec3 sun;
 float hash(vec2 p){return fract(sin(dot(p,vec2(122.32,217.13)))*13573.673);}
 vec3 sky(vec3 d){
   vec2 uv=vec2(atan(d.z,d.x)/6.283185+.5,.5+asin(clamp(d.y,-1.,1.))/.31415926e1);
   vec3 bg=texture2D(photo,vec2(uv.x,max(.519,uv.y))).rgb;
   float star=pow(max(0.,dot(d,sun)),7.);
   if(night>.5){
     vec2 px=uv*vec2(1900.,950.);
     float stars=step(.997,hash(floor(px)))*(1.-smoothstep(.04,.34,length(fract(px)-.5)));
     float m=distance(sun,d);
     return vec3(.012,.034,.093)+bg*vec3(.043,.096,.18)+vec3(.15,.22,.32)*exp(-d.y*9.)+stars*.58+vec3(.62,.85,1.)*(.06*star+.55*exp(-m*26.)+1.-smoothstep(.026,.027,m));
   }
   return mix(vec3(.90,.93,.96),bg,clamp(.31+5.*d.y,0.,1.))+star*vec3(.15,.11,.06);
 }
`;
function normals(){
 // Periodic wave spectrum. Long low swells and shorter, crossed ripples.
 const n=256,arr=new Uint8Array(n*n*4),field=new Float32Array(n*n);
 for(let k=0;k<55;k++){
  let f=3+Math.pow(k/55,1.6)*66,a=Math.sin(k*43)*.81+(k%5===0?1.22:0),u=Math.round(Math.cos(a)*f)*tau/n,v=Math.round(Math.sin(a)*f)*tau/n;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)field[i+n*j]+=Math.sin(u*i+v*j+k*7.4)/(f**1.33)
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  let b=(i+j*n)*4;
  arr[b]=128+Math.tanh((field[(i+1)%n+j*n]-field[(i+n-1)%n+j*n])*4)*127;
  arr[b+1]=128+Math.tanh((field[i+(j+1)%n*n]-field[i+(j+n-1)%n*n])*4)*127;
  arr[b+2]=128+Math.tanh(field[b/4]*1.32)*127;arr[b+3]=255
 }
 const tex=new T.DataTexture(arr,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex
}
export function sea(scene,renderer){
 const texture=new T.TextureLoader().load('assets/coast.webp');
 const env=texture.clone();env.colorSpace=T.SRGBColorSpace;env.mapping=T.EquirectangularReflectionMapping;
 texture.onUpdate=()=>{if(!scene.environment&&texture.image){env.image=texture.image;env.needsUpdate=true;scene.environment=env}};
 let rt=new T.WebGLRenderTarget(512,288,{type:T.UnsignedByteType}),mirror=new T.PerspectiveCamera(),vp=new T.Matrix4();
 const u={photo:{value:texture},sun:{value:new V()},night:{value:0},t:{value:0},norms:{value:normals()},refl:{value:rt.texture},vp:{value:vp},ships:{value:new T.Vector4()},blast:{value:new V(0,0,0)}};
 const dome=object(scene,new T.SphereGeometry(670,36,16),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:skyCode+`varying vec3 d;void main(){gl_FragColor=vec4(sky(normalize(d)),1.);}`}));
 dome.renderOrder=-10;
 let gm=new T.PlaneGeometry(2,2,162,162).rotateX(-Math.PI/2);
 const ps=gm.attributes.position;
 for(let i=0;i<ps.count;i++){
  let x=ps.getX(i),z=ps.getZ(i),s=108+405*Math.pow(Math.max(Math.abs(x),Math.abs(z)),6);ps.setXYZ(i,x*s,0,z*s)
 }
 const ocean=object(scene,gm,new T.ShaderMaterial({uniforms:u,
 vertexShader:`uniform float t;varying vec3 p;void main(){
  p=position;
  p.y=.136*sin(p.x*.68+p.z*.42+t*2.)+.074*sin(p.z*1.17-p.x*.64-t*2.44)+.085*cos(p.z*.46+t*1.65);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:skyCode+`
 varying vec3 p;
 uniform float t; uniform sampler2D norms,refl;uniform mat4 vp;uniform vec4 ships;uniform vec3 blast;
 void main(){
   vec2 q=p.xz;
   vec3 e=normalize(cameraPosition-p);
   float r=distance(p,cameraPosition);
   vec3 a=texture2D(norms,q*.016+vec2(.017,-.008)*t).rgb-.5;
   vec3 b=texture2D(norms,q.yx*.036-vec2(.031,.012)*t).grb-.5;
   vec3 c=texture2D(norms,q*.113+vec2(.035,.011)*t).rgb-.5;
   vec2 s=(a.xy*.26+b.xy*.19+c.xy*.145)*min(1.,90./r);
   s.x-=.09*cos(p.x*.68+p.z*.42+t*2.);
   s.y-=.078*cos(p.z*1.17-p.x*.64-t*2.44);
   vec3 n=normalize(vec3(s.x,1.,s.y));
   vec3 rd=reflect(-e,n);
   float f=pow(1.-max(dot(n,e),0.),3.);
   vec4 rp=vp*vec4(p.x,0.,p.z,1.);
   vec2 uv=rp.xy/rp.w*.5+.5+s*vec2(.08,.135);
   vec3 reflected=texture2D(refl,clamp(uv,.003,.997)).rgb;
   reflected=pow(max(vec3(.0),reflected),vec3(.50));
   vec3 skyColor=sky(vec3(rd.x,abs(rd.y),rd.z));
   vec3 reflection=mix(skyColor,reflected,smoothstep(.0,.05,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)))*.74);
   float glint=pow(max(dot(rd,sun),0.),280.);
   float foam=smoothstep(.30,.57,a.z*.5+b.z*.5+c.z*.34+p.y*.38);
   vec3 deep=mix(vec3(.018,.19,.265),vec3(.015,.48,.53),clamp(.32+.42*p.y+a.z*.47+b.z*.42+.21*sin(q.x*.07+q.y*.075),0.,1.));
   if(night>.5)deep*=vec3(.23,.24,.37);
   vec3 col=mix(deep,reflection,clamp(.11+f*.84+n.z*.15,.03,.92));
   float shadow=min(length(q-ships.xy),length(q-ships.zw));
   col*=.51+.49*smoothstep(1.,5.,shadow);
   col+=mix(vec3(1.,.97,.82),vec3(.35,.6,.95),night)*(glint*1.67+pow(max(dot(rd,sun),.0),32.)*.19+foam*.28);
   col+=vec3(1.,.44,.12)*blast.z*exp(-distance(q,blast.xy)*.14)*(.77+s.y*2.);
   float edge=abs(length(q)-89.);
   if(edge<.29)col=mix(col,vec3(1.,.65,.23),(.48+.28*sin(atan(q.x,q.y)*96.))*(1.-smoothstep(.12,.29,edge)));
   col=mix(col,mix(vec3(.72,.84,.92),vec3(.084,.14,.23),night),smoothstep(80.,540.,r)*.82);
   gl_FragColor=vec4(col,1.);
 }`}));
 let frame=0;
 return {u,draw(cam,t,night,fast){
   u.t.value=t;u.night.value=+night;u.sun.value.set(night?-.33:.63,night?.225:.71,-.7).normalize();
   dome.position.copy(cam.position);cam.updateMatrixWorld();
   if(!fast||frame++%2===0){
    ocean.visible=false;mirror.projectionMatrix.copy(cam.projectionMatrix);
    mirror.position.copy(cam.position);mirror.position.y*=-1;
    let dir=cam.getWorldDirection(new V());dir.y*=-1;
    mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld();
    vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    renderer.setRenderTarget(rt);renderer.render(scene,mirror);renderer.setRenderTarget(null);ocean.visible=true
   }
   renderer.render(scene,cam)
 }}
}
