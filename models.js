import * as T from './assets/three.js'
import {boats,tau,R} from './sim.js?v=3'
export const V=T.Vector3,Col=T.Color,Group=T.Group;
export function object(parent,geometry,material,x=0,y=0,z=0){
 let o=new T.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o
}
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,18,12);
const mesh=(parent,g,c,x,y,z)=>object(parent,g,{color:new Col(c)},x,y,z)
function box(p,c,x,y,z,w,h,l){let m=mesh(p,cube,c,x,y,z);m.scale.set(w,h,l);return m}
function oval(p,c,x,y,z,w,h,l){let m=mesh(p,sphere,c,x,y,z);m.scale.set(w,h,l);return m}
function cyl(p,c,x,y,z,r,h,b=r,n=16){return mesh(p,new T.CylinderGeometry(r,b,h,n),c,x,y,z)}
function triangles(points){
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();return g
}
// Collapse rigid assemblies to a single draw call per finish.
function bake(group,params={},lit=true){
 const pos=[],nor=[],rgb=[],p=new V(),n=new V(),nm=new T.Matrix3();
 group.updateMatrixWorld(true);
 group.traverse(o=>{
  if(!o.isMesh)return;
  let {attributes:a,index}=o.geometry;
  let c=o.material.color;nm.getNormalMatrix(o.matrixWorld);
  for(let i=0;i<(index?index.count:a.position.count);i++){
   let j=index?index.getX(i):i;
   p.fromBufferAttribute(a.position,j).applyMatrix4(o.matrixWorld);
   n.fromBufferAttribute(a.normal,j).applyNormalMatrix(nm);
   pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);rgb.push(c.r,c.g,c.b)
  }
 });
 let g=new T.BufferGeometry();
 for(let [name,array] of [['position',pos],['normal',nor],['color',rgb]])g.setAttribute(name,new T.Float32BufferAttribute(array,3));
 return new T.Mesh(g,new (lit?T.MeshStandardMaterial:T.MeshBasicMaterial)({vertexColors:true,side:T.DoubleSide,...params}))
}
// A section is [longitudinal position, half beam, keel, sheer, centre offset].
function hull(p,sections,colors){
 const paths=sections.map(([z,w,b,t,x=0])=>{
   let h=t-b;
   return [[0,b],[.66,b+h*.15],[1,b+h*.6],[.97,b+h*.73],[.91,b+h*.92],[.62,t],[0,t+h*.025],[-.62,t],[-.91,b+h*.92],[-.97,b+h*.73],[-1,b+h*.6],[-.66,b+h*.15]].map(([a,y])=>[x+a*w,y,z])
 });
 colors.forEach((c,j)=>{
  let points=[];
  for(let i=1;i<paths.length;i++)for(let k of [j,11-j]){
   let a=paths[i-1],b=paths[i],l=(k+1)%12;
   points.push(...a[k],...a[l],...b[k],...a[l],...b[l],...b[k])
  }
  mesh(p,triangles(points),c,0,0,0)
 });
 for(let a of [paths[0],paths.at(-1)]){
  let cap=[];for(let i=1;i<11;i++)cap.push(...a[0],...a[i],...a[i+1]);mesh(p,triangles(cap),colors[1],0,0,0)
 }
}
const black=0x0b121a,steel=0x708796,slate=0x27343d;
export function craft(id){
 const {paint,color:c,num}=boats[id],g=new Group(),p=new Group(),glass=new Group(),lit=new Group(),gun=new Group(),cat=id===1,tri=id===3,sport=id===2;
 let w=cat?1.15:tri?1.29:sport?1.75:1.64;
 hull(p,[[-(cat?3.6:5.4),.04,.48,.88],[-3.45,.67*w,-.22,.89],[-1.1,w,cat?-.18:-.66,1.02],[1.95,w,-.68,1.03],[4.1,.87*w,-.45,.91],[4.5,.71*w,-.29,.72]],[black,slate,c,black,paint,paint]);
 for(let s of [-1,1]){
  let offset=cat?1.57:tri?1.75:1.46;
  hull(p,[[cat?-5.4:tri?-3.82:-2.8,.025,.43,.68,offset*s],[cat?-3.45:-1.36,.34,-.2,.82,offset*s],[1.48,.54,-.49,1.04,offset*s],[3.91,.5,-.52,.89,offset*s],[4.72,.27,-.24,.65,offset*s]],[black,paint,c,black,c,paint]);
  let m=box(p,black,s*1.05,1.09,2.36,.67,.14,2.25);
  for(let j=0;j<8;j++)box(p,steel,1.04*s,1.18,1.53+j*.23,.56,.056,.122).rotation.x=.32;
  for(let j=0;j<3;j++)box(p,c,s*1.33,1.07,.45+j*.25,.39,.035,.14).rotation.y=-s*.32;
  box(p,c,s*.23,1.054,-1.87,.12,.03,2.6).rotation.x=-.05;
  // Stepped shrouds, turbines and phosphor tail strips.
  const x=s*(cat?1.44:.91);
  for(let [z,r,col] of [[4.34,.48,black],[4.55,.44,steel],[4.69,.404,black],[4.76,.31,slate],[4.82,.26,black]])
   cyl(p,col,x,.29,z,r,.22,r*.97).rotation.x=Math.PI/2;
  cyl(lit,0x40ceff,x,.29,4.948,.166,.04).rotation.x=Math.PI/2;
  box(lit,0xff3d28,s*.91,.82,4.34,.8,.084,.16);
  box(lit,c,1.91*s,.81,2.48,.063,.05,2);
  box(lit,0xeeffff,s*(cat?1.58:.88),.72,cat?-4.03:-2.97,.42,.09,.23);
  let f=box(p,paint,s*1.38,1.38,3.44,.13,sport?1.4:.76,.97);f.rotation.x=.5;f.rotation.z=-s*.17;
  box(p,c,1.46*s,sport?1.98:1.7,3.72,.195,.093,.8).rotation.x=.18;
  if(sport||tri)box(p,black,s*1.29,1.46,3.12,.1,1.15,.3).rotation.x=.3;
  if(id===0||tri){
   cyl(p,steel,.72*s,2.09,2.62,.017,1.98,.037,6).rotation.x=.125;
   oval(lit,0xff5639,.72*s,3.08,2.75,.043,.049,.043)
  }
 }
 if(sport||tri){box(p,black,0,2.03,3.64,3.12,.12,.64).rotation.x=.13;box(p,c,0,2.087,3.82,3.11,.035,.13)}
 let h=sport?1.76:cat?1.82:2.05;
 hull(glass,[[-1.81,.35,.96,1.06],[-1.22,.82,.99,1.34],[.09,.95,1.01,h-.08],[.91,.91,1,h],[1.76,.79,1,h-.24],[2.37,.59,1,1.19]],[slate,0x123c55,0x244f67,0x183644,0x183446,0x214362]);
 hull(p,[[.04,.53,h-.15,h-.053],[.93,.68,h-.09,h+.05],[1.29,.63,h-.22,h-.034],[2.7,.59,1,1.19],[3.86,.43,.99,1.12]],[black,black,c,paint,paint,paint]);
 for(let s of [-1,1]){
   box(p,black,s*.815,1.39,1.12,.069,h-1,.135).rotation.x=-.28;
   box(p,steel,s*.86,1.112,.53,.09,.035,2.17);
   box(lit,c,s*.64,1.399,1.97,.052,.06,.55).rotation.x=.64;
 }
 cyl(p,black,0,1.06,-2.29,.57,.23,.65);
 cyl(gun,steel,0,.11,0,.45,.24);box(gun,slate,0,.28,0,.74,.4,.83);
 for(let s of [-1,1]){
  cyl(gun,black,s*.19,.33,-.83,.099,1.38,.093,10).rotation.x=Math.PI/2;
  cyl(gun,steel,s*.19,.33,-1.38,.124,.27,.111,10).rotation.x=Math.PI/2
 }
 const turret=bake(gun,{metalness:.72,roughness:.3});turret.position.set(0,1.165,-2.29);
 g.add(bake(p,{roughness:.29,metalness:.53}),bake(glass,{roughness:.095,metalness:.83,envMapIntensity:1.65}),bake(lit,{},false),turret);
 let cv=document.createElement('canvas');cv.width=128;cv.height=92;
 let ctx=cv.getContext('2d');ctx.fillStyle='white';ctx.textAlign='center';ctx.font='italic 900 82px Arial';ctx.fillText(num,63,76);
 let map=new T.CanvasTexture(cv);let mark=object(g,new T.PlaneGeometry(.89,.68),new T.MeshBasicMaterial({transparent:true,map,depthWrite:false}),0,h+.054,.68);mark.rotation.x=-1.46;
 
 return g
}
export function shores(scene){
 let seed=2931;
 function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
 const town=new Group(),lights=new Group(),buoy=new Group(),dots=new Group(),cliffs=new Group(),rotors=[];
 for(let i=0;i<48;i++){
  let a=tau*i/48,x=R*Math.cos(a),z=R*Math.sin(a);
  cyl(buoy,0xff6020,x,.2,z,.49,1.04,.77,8);cyl(buoy,0xf5f4ea,x,.89,z,.28,.42,.48,8);
  cyl(buoy,0xff5221,x,1.29,z,.13,.58,.27,8);cyl(dots,0xffdb74,x,1.64,z,.18,.22,.21,6)
 }
 for(let l=0;l<16;l++){
  let a=(l+.5)*tau/16,r=150+rand()*140,x=r*Math.sin(a),z=-r*Math.cos(a);
  let h=l%4===0?9:8+rand()*39;
  for(let j=0;j<26;j++){
   let dx=(rand()-.5)*100,dz=(rand()-.5)*63,y=(.48+rand()*.68)*h*(1-Math.abs(dx)*.016);
   let m=mesh(cliffs,new T.DodecahedronGeometry(1,0),new Col().setHSL(.55,.11,.24+rand()*.21),x+dx,-1,z+dz);
   m.scale.set(rand()*13+7,y+3,rand()*14+5);m.rotation.y=rand()*3;
   if(j%2&&h>16){
    for(let k=0;k<8;k++){
     let xx=x+dx+rand()*10,zz=z+dz+rand()*10;
     cyl(cliffs,new Col().setHSL(.42,.27,.122+rand()*.132),xx,y-1,zz,.09,rand()*8+5,2+rand()*2.5,5)
    }
   }
  }
  if(l%4===0){
   let xx=x*.746,zz=z*.746;
   cyl(town,slate,xx,.7,zz,5,2.5,6);
   for(let j=0;j<5;j++)cyl(town,j%2?0xcd3521:0xfcebdd,xx,3.6+j*3.3,zz,2.8-.25*j,3.3,3.05-.25*j);
   cyl(town,black,xx,18.73,zz,2.6,.53);cyl(lights,0xffedba,xx,20,zz,1.44,2);
   cyl(town,0xcd3521,xx,22,zz,.23,2,2.45)
  }
  if(l%4===2){
   for(let k=0;k<3;k++){
    let xx=x+(k-1)*49*Math.cos(a),zz=z+(k-1)*49*Math.sin(a);
    cyl(town,0xedeeef,xx,31,zz,.72,62,1.63);
    let rotor=new Group();
    for(let i=0;i<3;i++){
     let f=tau*i/3;box(rotor,0xfcfafa,12*Math.sin(f),12*Math.cos(f),0,1.28,24,.73).rotation.z=-f;
    }
    cyl(rotor,steel,0,0,-.2,1.83,3).rotation.x=Math.PI/2;
    let m=bake(rotor);m.position.set(xx,62,zz);m.rotation.order='YXZ';m.rotation.y=-a;m.rotation.z=rand()*6;rotors.push(m);scene.add(m)
   }
  }
  for(let k=0;k<16;k++){
   let f=a+(rand()-.5)*.42,rr=r*.80+16*rand(),xx=Math.sin(f)*rr,zz=-Math.cos(f)*rr;
   let y=3+rand()*6;
   box(town,rand()<.4?0x968979:0xe0d6c4,xx,y*.5,zz,5,y,5);
   box(town,0x564941,xx,y,zz,5.43,.53,5.43);
   for(let j=0;j<3;j++)box(lights,0xffca71,xx+j-1,y-1.3,zz-Math.sign(zz)*2.52,.59,.85,.12)
  }
 }
 const twinkle=bake(lights,{},false),markers=bake(dots,{},false);
 scene.add(bake(town),bake(cliffs,{flatShading:true}),bake(buoy),markers,twinkle);
 return (t,night)=>{for(let r of rotors)r.rotation.z=t*.32+r.position.x;twinkle.material.color.setScalar(night?1:.24);markers.material.color.setScalar(.78+.22*Math.sin(3*t))}
}
