import {state,step,bot,DT,angle,dist,lead,boats,clamp,timers,idle,helm,R,tau} from './sim.js?v=3'
import {Arena} from './view.js?v=3'
import {sound} from './audio.js?v=3'
import {Room,Prediction,code} from './net.js?v=3'
const $=id=>document.getElementById(id);
const icons={
 garage:'M2 21V8l10-5 10 5v13M6 21V10h12v11M6 14h12M6 18h12',
 sound:'M11 4 5 9H2v6h3l6 5z M15 9q3 3 0 6 M18 5q7 7 0 14',
 mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
 next:'m9 5 7 7-7 7',back:'m15 5-7 7 7 7',close:'m6 6 12 12M18 6 6 18',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 bot:'M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2zM12 7V3H9M8 12v3m8-3v3M1 12v3m22-3v3',
 users:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0zM2 20c0-7 15-7 15 0M17 4c5 1 5 7 0 8m2 3q4 1 4 5',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 moon:'M21 14A9 9 0 1 1 10 3q-3 12 11 11Z',
 boat:'m2 13 20-3-6 7H5ZM8 12l3-5h4l3 4M3 21l4-1 4 1 4-1 5 1',
 pause:'M6 5h3v14H6zM15 5h3v14h-3z',
 bomb:'M18 15a7 7 0 1 1-14 0 7 7 0 1 1 14 0M14 8l2-2 2 2-2 2m1-3c2-2-1-4 2-5M8 15q0-2 2-3M21 5h1',
 mine:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 2v3m0 14v3M2 12h3m14 0h3M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 boost:'m13 2-9 12h7l-1 8 10-13h-8z',
 gun:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v5m0 10v5M2 12h5m10 0h5M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 copy:'M9 8h12v13H9zM15 5V3H3v12h3',
 link:'M9 14l6-6M9 8l3-3a5 5 0 0 1 7 7l-3 3M15 16l-3 3a5 5 0 1 1-7-7l3-3'
}
const svg=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>',icon=k=>'<i>'+svg(k)+'</i>';
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=svg(i.dataset.icon));
const mobile=()=>matchMedia('(pointer:coarse),(max-width:760px)').matches;
let mode,view,world,me=0,ai,level=1,night=localStorage.wbNight==='1',boat=Number(localStorage.wbBoat)||0,preview=boat,previous,room,other,roomKey='',round=0,remine=false,retheirs=false,pred,ack,remote,paused=false,toastTimer,accum=0,sinceSend=0,lastInput=0,lastTick=performance.now(),ending=0,lastCount=-1,hitUntil=0,latched={},sticks=null;
let now=()=>performance.now(),keys=new Set(),touch=new Map(),join=new URLSearchParams(location.search).get('room')?.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6)||'';
if(!boats[boat])boat=0;
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3300)}
function screen(s){
 mode=s;document.body.dataset.mode=s;$('overlay').hidden=true;$('dock').hidden=s!=='garage';$('hud').hidden=s!=='game';$('toast').hidden=true;
 if(s!=='game')sound.update(null,0,0,false)
}
function home(){
 pending=null;blocked=remoteGate=false;previousGate='';gate.hidden=true;
 if(phone()){try{window.screen.orientation.unlock()}catch{}}

 room?.close();room=null;round=0;paused=false;world=null;reset();screen('home');if(location.search)history.replaceState(null,'',location.pathname);join=''
}
function soundIcon(){
 $('audio').innerHTML=icon(sound.muted?'mute':'sound');$('audio').ariaLabel=sound.muted?'Enable sound':'Mute sound'
}
function audio(){sound.muted=!sound.muted;localStorage.wbMute=+sound.muted;soundIcon();if($('toggle'))$('toggle').innerHTML=sound.muted?'Sound off':'Sound on'}
function full(){if(document.fullscreenElement)document.exitFullscreen();else if(phone())landscape();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('Fullscreen is unavailable in this browser.'));else toast('Use Add to Home Screen for fullscreen.')}
// Request fullscreen from a user gesture. Orientation lock is available only
// on some platforms, so gate both the countdown and the network clock too.
const gate=document.createElement('div');gate.id='orient';gate.hidden=true;document.body.append(gate);
const phone=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1&&Math.min(innerWidth,innerHeight)<920;
const fullscreen=()=>!!(document.fullscreenElement||document.webkitFullscreenElement||navigator.standalone||matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches);
const requestFS=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
let needTap=!!(requestFS&&document.fullscreenEnabled!==false),pending=null,previousGate='',remoteGate=false,blocked=false,trying=false;
async function landscape(){
 if(!phone()||trying)return;
 trying=true;
 if(needTap&&!fullscreen()){
  try{await requestFS.call(document.documentElement)}
  catch(e){if(e.name==='NotSupportedError')needTap=false}
 }
 try{await window.screen.orientation.lock('landscape')}catch{}
 trying=false;checkGate()
}
function enterMatch(action){
 if(!phone()){action();return}
 pending=action;landscape();checkGate()
}
function checkGate(){
 const active=phone()&&(pending||mode==='game'&&!paused||mode==='lobby');
 const fs=active&&needTap&&!fullscreen();
 let reason=fs?'full':active&&innerHeight>innerWidth?'rotate':'';
 if(blocked!==!!reason){blocked=!!reason;reset();room?.send({k:'gate',value:blocked});lastTick=now();if(blocked)sound.update(null,0,0,false)}
 gate.hidden=!blocked;
 if(reason!==previousGate){
  previousGate=reason;
  if(blocked){
   gate.innerHTML='<button id="exitGate" class="square glass" aria-label="Leave">'+icon('close')+'</button><section class="glass">'+(fs?svg('full'):'<svg viewBox="0 0 24 24"><path d="M4 11h16q2 0 2 2v7H2v-7q0-2 2-2zM19 15v1M6 8q5-8 13-2l-1-4m1 4-4 1"/></svg>')+'<h2>'+(fs?'Go fullscreen':'Rotate your phone')+'</h2><p>'+(fs?'Enter fullscreen to play in landscape.':'Turn your phone sideways to play. Enable auto-rotate if the screen stays upright.')+'</p>'+(fs?'<button class="lime" id="enterFS">Enter fullscreen</button>':'')+'</section>';
   $('exitGate').onclick=home;if(fs)$('enterFS').onclick=landscape
  }
 }
 if(!blocked&&pending){let action=pending;pending=null;action()}
}
for(let e of ['resize','orientationchange','fullscreenchange','webkitfullscreenchange'])window.addEventListener(e,checkGate);
document.addEventListener('fullscreenchange',checkGate);
function init(){
 try{if(!view)view=new Arena($('ocean'));return true}catch(e){console.error(e);toast('3D is unavailable. Enable hardware acceleration and reload.');return false}
}
$('audio').onclick=audio;soundIcon();$('full').onclick=full;
document.addEventListener('pointerdown',()=>sound.init(),{once:true});
function panel(title,content,back=home){
 $('overlay').hidden=false;$('panel').innerHTML='<header><h1>'+title+'</h1><button class="square" id="back" aria-label="Close">'+icon('close')+'</button></header>'+content;
 $('back').onclick=back;$('panel').scrollTop=0
}
function shipChoice(){
 let b=boats[boat];
 return '<button class="boat" data-go="garage" style="--paint:#'+b.color.toString(16).padStart(6,'0')+'">'+icon('boat')+'<span>'+b.name+' &nbsp; / &nbsp; '+b.type+'</span>'+icon('next')+'</button>'
}
function options(name,items,i){return '<div class="tabs half">'+items.map((k,j)=>'<button data-'+name+'="'+j+'" class="'+(i==j?'on':'')+'">'+k+'</button>').join('')+'</div>'}
function sky(){return options('sky',[icon('sun')+'Day',icon('moon')+'Night'],+night)}
function tips(){
 return '<div class="tile"><div><strong>'+(mobile()?'Drag the stick':'WASD or arrows')+'</strong> to steer. Hold Fire for the tracking cannon. Bombs lead the target. Drop mines behind you and boost out of red rings.</div></div>'
}
function setup(){
 screen('solo');panel('Play vs AI',shipChoice()+options('level',['Easy','Medium','Hard'],level)+sky()+tips()+'<button class="lime" id="launch">Start duel '+icon('next')+'</button>');
 $('launch').onclick=()=>{if(!init())return;other=(boat+1+Math.floor(Math.random()*3))%4;enterMatch(()=>start([boat,other]))}
}
function friends(){
 remoteGate=false;pending=null;blocked=false;previousGate='';gate.hidden=true;
 room?.close();room=null;screen('friends');panel('Multiplayer',shipChoice()+sky()+'<button id="create" class="lime half">Create room</button><div class="row"><input id="join" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="Room code" aria-label="Room code" value="'+join+'"><button id="enter">Join room</button></div>');
 $('join').oninput=e=>{join=e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'')};
 $('join').onkeydown=e=>{if(e.key==='Enter')$('enter').click()};
 $('enter').onclick=()=>{if(join.length!==6){toast('Enter the six-character room code.');return}enterMatch(()=>connect(false))};
 $('create').onclick=()=>enterMatch(()=>connect(true))
}
async function copy(v){
 try{await navigator.clipboard.writeText(v);toast('Copied to clipboard')}catch{prompt('Copy this invitation',v)}
}
function connect(host){
 if(!init())return;
 round=0;remine=retheirs=false;other=null;screen('lobby');roomKey=host?code():join;
 panel(host?'Private room':'Joining room',host?'<button id="room">'+roomKey+icon('copy')+'</button><button id="invite">'+icon('link')+'Copy invite link</button><div class="tile" id="status">Opening room…</div>':'<div id="status" class="tile">Connecting to '+roomKey+'…</div>',friends);
 if(host){$('room').onclick=()=>copy(roomKey);$('invite').onclick=()=>copy(location.origin+location.pathname+'?room='+roomKey)}
 room=new Room(roomKey,host,boat,receive,s=>{
  if(s==='connected'){$('status').textContent='Connected. Preparing duel…';return}
  if(s==='ready'||s==='local'){$('status').textContent=s==='ready'?'Waiting for your friend to join…':'Signaling unavailable. Only same-device tabs can join.';return}
  room=null;reset();screen('lost');checkGate();panel('Disconnected','<div class="tile">'+s+'</div><button class="lime" data-go="friends">Multiplayer</button>')
 })
}
function ready(){
 panel('Rival connected','<div class="tile">'+icon(night?'moon':'sun')+(night?'Night':'Day')+' &nbsp; / &nbsp; '+boats[boat].name+' vs '+boats[other].name+'</div>'+tips()+(room.host?'<button id="begin" class="lime">Start duel</button>':'<div class="tile">Waiting for the host to start…</div>'),friends);
 if(blocked)room.send({k:'gate',value:true});if(room.host)$('begin').onclick=launchRoom
}
function launchRoom(){if(remoteGate){toast("Waiting for your friend to rotate their phone.");return}let pair=[boat,other];round++;room.send({k:'start',round,pair,night});start(pair)}
function receive(m){
 if(!room)return;
 if(m.k==='gate'){remoteGate=!!m.value;lastTick=now();if(!remoteGate&&retheirs&&remine&&room.host)launchRoom();return}
 if(m.k==='hello'&&room.host&&mode==='lobby'&&Number.isInteger(m.index)&&boats[m.index]){
  other=m.index;room.send({k:'setup',night,index:boat});ready()
 }else if(m.k==='setup'&&!room.host&&mode==='lobby'&&boats[m.index]){
  other=m.index;night=!!m.night;ready()
 }else if(m.k==='start'&&!room.host&&m.round>round&&Array.isArray(m.pair)&&m.pair.length===2&&m.pair.every(i=>Number.isInteger(i)&&boats[i])){
  round=m.round;night=!!m.night;start(m.pair)
 }else if(m.round!==round||mode!=='game')return;
 else if(m.k==='input'&&room.host&&m.seq>ack){
  lastInput=now();remote=helm(m.u);ack=m.seq
 }else if(m.k==='world'&&!room.host&&world.winner===null){
  pred.accept(world,m.w,m.ack,Math.min(.1,(room.ping||0)*.0005));m.fx.forEach(event)
 }else if(m.k==='again'){
  retheirs=true;if($('again'))$('again').textContent=remine?'Starting…':'Accept rematch';
  if(remine&&room.host)launchRoom()
 }
}
function garage(){
 if(!init())return;
 previous=mode;preview=boat;screen('garage');display()
}
function display(){
 let b=boats[preview];world=state(preview);world.ships[0].x=world.ships[0].z=world.ships[0].a=0;
 $('details').innerHTML='<h2><b>'+b.num+'</b> '+b.name+'</h2><small>'+b.type+' &nbsp; / &nbsp; '+Math.round(b.speed*3.6)+' km/h &nbsp; / &nbsp; '+['Balanced','Fast','Agile','Power'][preview]+'</small>';
 $('equip').textContent=preview===boat?'Equipped':'Equip';
 view.set(world,0,night,true)
}
function closeDock(){if(previous==='solo')setup();else if(previous==='friends')friends();else home()}
$('gback').onclick=closeDock;$('prev').onclick=()=>{preview=(preview+3)%4;display()};$('next').onclick=()=>{preview=(preview+1)%4;display()};$('equip').onclick=()=>{boat=preview;localStorage.wbBoat=boat;closeDock()};
let drag=null;$('ocean').onpointerdown=e=>{if(mode==='garage'){drag=e.clientX;$('ocean').setPointerCapture(e.pointerId)}};
$('ocean').onpointermove=e=>{if(drag!==null&&mode==='garage'){view.yaw+=(e.clientX-drag)*.011;drag=e.clientX}};
$('ocean').onlostpointercapture=()=>drag=null;
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b)return;
 if(b.dataset.go)({solo:setup,friends,garage,home})[b.dataset.go]?.();
 if(b.dataset.level!==undefined||b.dataset.sky!==undefined){
  if(b.dataset.level!==undefined)level=+b.dataset.level;
  else {night=!!+b.dataset.sky;localStorage.wbNight=+night}
  for(let t of b.parentElement.children)t.classList.toggle('on',t===b)
 }
})
function start(pair){
 paused=false;reset();screen('game');sound.init();
 checkGate();
 me=room&&!room.host?1:0;remine=retheirs=paused=false;
 world=state(...pair);ai=bot(level);pred=new Prediction();ack=0;remote=idle();accum=ending=sinceSend=0;
 view.set(world,me,night);$('opponent').textContent=room?'Rival':['Easy','Medium','Hard'][level];
 $('damage').hidden=true;hitUntil=0;lastCount=-1;lastTick=now();
}
function finish(){
 paused=true;reset();sound.update(world,me,0,false);
 let s=world.ships[me],v=world.winner;
 panel(v===-1?'Draw':v===me?'Victory':'Defeat','<div class="tile">'+icon('boat')+boats[s.index].name+' &nbsp; / &nbsp; '+Math.round(world.t)+' s &nbsp; / &nbsp; '+s.hits+' hits &nbsp; / &nbsp; '+s.hp+' HP</div><button id="again" class="lime">'+(room?retheirs?'Accept rematch':'Rematch':'Play again')+'</button><button data-go="home">Main menu</button>');
 $('again').onclick=()=>{
  if(!room){start([boat,other]);return}
  remine=true;room.send({k:'again',round});$('again').textContent='Waiting for rival…';$('again').disabled=true;
  if(retheirs&&room.host)launchRoom()
 }
}
function pause(){
 if(mode!=='game'||world.winner!==null)return;
 if(!$('overlay').hidden){$('overlay').hidden=true;paused=false;checkGate();lastTick=now();return}
 reset();paused=!room;
 panel(room?'Match live':'Paused',(room?'<div class="tile">'+(room.local?'Local connection':'Direct connection')+(room.ping?' · '+Math.round(room.ping)+' ms':'')+'</div>':'')+tips()+'<div class="row"><button id="toggle">'+(sound.muted?'Sound off':'Sound on')+'</button><button id="expand">Fullscreen</button></div><button class="lime half" id="resume">Resume</button><button class="half" data-go="home">Leave match</button>',pause);
 $('toggle').onclick=audio;$('expand').onclick=full;$('resume').onclick=pause
}
$('pause').onclick=pause;
const actions={gun:['Fire','Space'],bomb:['Bomb','Q'],mine:['Mine','E'],boost:['Boost','Shift']};
const bindings={Space:'gun',KeyQ:'bomb',KeyE:'mine',ShiftLeft:'boost',ShiftRight:'boost'};
for(let [k,[name,key]] of Object.entries(actions)){
 let b=document.createElement('button');b.className='weapon';b.id=k;b.innerHTML=icon(k)+'<span>'+name+'</span><kbd>'+key+'</kbd>';$('weapons').append(b);
 b.onpointerdown=e=>{e.preventDefault();touch.set(e.pointerId,k);latched[k]=true;b.setPointerCapture(e.pointerId)};
 b.onlostpointercapture=e=>touch.delete(e.pointerId)
}
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!e.repeat){if(mode==='game')pause();else if(mode==='garage')closeDock();else $('back')?.click();return}
 if(mode!=='game'||paused||!$('overlay').hidden)return;
 if(e.code.startsWith('Arrow')||bindings[e.code])e.preventDefault();
 keys.add(e.code);if(!e.repeat&&bindings[e.code])latched[bindings[e.code]]=true
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function joy(e){
 let r=$('stick').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,m=Math.max(Math.hypot(x,y),r.width*.32);
 sticks={x:x/m,y:y/m,id:e.pointerId};$('thumb').style.transform='translate('+x/m*r.width*.31+'px,'+y/m*r.width*.31+'px)'
}
$('stick').onpointerdown=e=>{if(sticks)return;$('stick').setPointerCapture(e.pointerId);joy(e)};
$('stick').onpointermove=e=>{if(sticks?.id===e.pointerId)joy(e)};
$('stick').onlostpointercapture=()=>{sticks=null;$('thumb').style.transform=''};
function reset(){touch.clear();keys.clear();sticks=null;latched={};$('thumb').style.transform=''}
window.addEventListener('blur',reset);
document.addEventListener('visibilitychange',()=>{if(document.hidden){reset();if(!room&&mode==='game'&&!paused)pause()}});
window.addEventListener('contextmenu',e=>e.preventDefault());
function controls(){
 let down=(a,b)=>+(keys.has(a)||keys.has(b)),u=idle();
 u.turn=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');u.gas=down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
 if(sticks){
  let mag=Math.hypot(sticks.x,sticks.y),a=angle(view.yaw+Math.atan2(sticks.x,-sticks.y)-world.ships[me].a);
  if(mag>.09){u.turn=clamp(a*1.81,-1,1);u.gas=mag*(Math.abs(a)>1.6?.36:1)}
 }
 for(let key of keys)if(bindings[key])u[bindings[key]]=true;
 for(let k of touch.values())u[k]=true;
 return Object.assign(u,latched)
}
function event(e){
 let [k,x,z,i,v]=e;view.event(e);
 sound.hit(k,i===me||k==='blast'||k==='sink'?1:.54);
 if(k==='hit'&&i!==me){hitUntil=now()+350;$('damage').textContent='−'+v}
}
function run(dt){
 let u=controls(),events=[],t=now();accum+=dt;sinceSend+=dt;
 if(me===1&&(sinceSend>=.03||Object.keys(latched).length)){
  sinceSend=0;room.send({k:'input',u,seq:pred.record(u,t),round});latched={}
 }
 while(accum>=DT&&world.winner===null){
  if(me===0){
   step(world,[u,room?(t-lastInput<550?remote:idle()):ai(world)]);
   if(world.t>=0)latched={}
  }else pred.advance(world,u,DT);
  accum-=DT
 }
 if(me===0){
  events=world.events.splice(0);events.forEach(event);
  if(room&&(sinceSend>=.033||events.length||world.winner!==null)&&!ending){
   sinceSend=0;room.send({k:'world',w:world,fx:events,round,ack})
  }
 }
 if(world.winner!==null){ending+=dt;if(ending>1.62)finish()}
 updateHUD(u)
}
function radar(b,e){
 let c=$('radar').getContext('2d'),yaw=view.yaw;
 c.clearRect(0,0,204,204);c.save();c.translate(102,102);c.rotate(-yaw);
 function circle(x,z,r,col,fill=true){
  c.beginPath();c.arc(x,z,r,0,tau);c.fillStyle=c.strokeStyle=col;c.lineWidth=2;fill?c.fill():c.stroke()
 }
 circle(0,0,R,'#98d9f61c');circle(0,0,R,'#d6f5ff8f',false);circle(0,0,R*.5,'#d6f5ff30',false);
 for(let o of world.objects)if(o.k==='mine')circle(o.x,o.z,4,o.i===me?'#cfff55':'#ff693f');
 circle(e.x,e.z,9,'#ff605e');c.translate(b.x,b.z);c.rotate(b.a);c.fillStyle='#d6ff44';c.beginPath();c.moveTo(0,-14);c.lineTo(10,10);c.lineTo(0,6);c.lineTo(-10,10);c.fill();c.restore()
}
function place(id,x,y){let el=$(id);el.style.left=x+'px';el.style.top=y+'px'}
function updateHUD(u){
 let b=world.ships[me],e=world.ships[1-me],d=dist(b,e),t=world.t,r=Math.ceil(150-Math.max(0,t));
 $('timer').textContent=Math.floor(r/60)+':'+String(r%60).padStart(2,'0');
 $('speed').textContent=Math.round(Math.hypot(b.vx,b.vz)*3.6)+' km/h';
 for(let [p,s] of [['my',b],['their',e]]){$(p+'Hp').style.width=s.hp+'%';$(p+'Num').textContent=s.hp}
 let count=Math.ceil(-t);
 if(count>=0&&count!==lastCount){sound.hit(count===0?'go':'count');lastCount=count}
 $('callout').textContent=t<0?count:t<.52?'GO':'';
 $('hitflash').style.opacity=view.impact*2.2;
 for(let [k,[name]] of Object.entries(actions)){
  let el=$(k),n=b[k],cool=k==='gun'?b.hot:n>0;
  el.classList.toggle('cool',cool);el.classList.toggle('held',!!u[k]&&!cool);el.classList.toggle('hot',k==='gun'&&cool);
  el.style.setProperty('--level',(k==='gun'?b.heat:n/timers[k])*100+'%');
  el.querySelector('span').textContent=cool?k==='gun'?'Cooling':n.toFixed(1)+'s':k==='gun'&&d>115?'Too far':name
 }
 radar(b,e)
}
function markers(){
 let b=world.ships[me],e=world.ships[1-me],d=dist(b,e),[x,y]=view.screen(e.x,1,e.z);
 $('mark').hidden=!e.hp;place('mark',x,y);$('range').textContent=Math.round(d)+' m';
 let a=lead(b,e,'bomb');place('aim',...view.screen(a.x,.42,a.z));$('aim').hidden=b.bomb>.1||world.winner!==null;
 $('damage').hidden=now()>hitUntil;place('damage',x+53,y-24);
 let [u,v]=view.screen(b.x,1,b.z),[j,k]=view.screen(b.x+Math.sin(b.a)*6.1,.7,b.z-Math.cos(b.a)*6.1);
 place('bow',j-6,k-6);$('bow').style.transform='rotate('+(Math.atan2(k-v,j-u)+Math.PI*.25)+'rad)';$('bow').hidden=!b.hp
}
function loop(ms){
 let dt=clamp((ms-lastTick)*.001,0,.135);lastTick=ms;
 requestAnimationFrame(loop);
 if(mode==='garage'){view.render(world,dt);return}
 if(mode!=='game'||paused||blocked)return;
 if(remoteGate){sound.update(null,0,0,false);$('callout').textContent='Waiting for rival';return}
 run(dt);view.render(world,dt);markers();sound.update(world,me,view.yaw,!paused)
}
// A browser may suspend animation callbacks while the other tab has focus.
setInterval(()=>{
 if(document.hidden&&room?.live&&mode==='game'&&!paused&&!blocked&&!remoteGate){
   let t=now(),delta=Math.min(1.2,(t-lastTick)*.001);lastTick=t;run(delta)
 }
},100);
if(join)friends();else home();requestAnimationFrame(loop)
