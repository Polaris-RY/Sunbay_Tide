const keys=new Set(),held=c=>keys.has(c),input={x:0,z:0,fire:false,tap:false,ads:false,brake:false};
const main=document.querySelector('main');
let touch=matchMedia('(pointer:coarse)').matches,drag=null,firePointer=null,stickPointer=null,locked=false,soundOn=true,context=null,clip=null,previous=0;
const settings=el('settings');
const overlay=el('overlay'),ui=overlay.getContext('2d'),radar=el('radar').getContext('2d');
const show=(id,v)=>{let e=el(id);if(e.hidden===v)e.hidden=!v};
const text=(id,v)=>{let e=el(id);if(e.textContent!==String(v))e.textContent=String(v)};
let sensitivity=1,invertY=false;
try{
 const saved=JSON.parse(localStorage.getItem('tide-controls-1')||'{}');
 if(Number.isFinite(saved.sensitivity))sensitivity=clamp(saved.sensitivity,.5,2);
 invertY=saved.invertY===true
}catch{}
function syncSettings(){
 el('sensitivity').value=String(sensitivity);text('sensitivityValue',sensitivity.toFixed(2)+'×');el('invertY').checked=invertY
}
function saveSettings(){try{localStorage.setItem('tide-controls-1',JSON.stringify({sensitivity,invertY}))}catch{}}
function openSettings(){settings.showModal();el('settingsBtn').setAttribute('aria-expanded','true')}
settings.onclose=()=>el('settingsBtn').setAttribute('aria-expanded','false');
syncSettings();
function initSound(){
 try{
  if(!context){
   context=new (window.AudioContext||window.webkitAudioContext)();
   const data=Uint8Array.from(atob(soundFX),ch=>ch.charCodeAt(0));
   context.decodeAudioData(data.buffer).then(b=>clip=b).catch(()=>{soundOn=false;text('audioBtn','音效关')})
  }
  if(context.state==='suspended')context.resume().catch(()=>{})
 }catch{soundOn=false;text('audioBtn','音效关')}
}
function play(name,volume=1,rate=1){
 if(!soundOn||!clip||!context)return;
 const sounds={pop:[0,.205],tap:[2.23,.25],load:[2.23,.769],bonus:[4,.943]};
 const a=context.createBufferSource(),g=context.createGain();
 a.buffer=clip;a.playbackRate.value=rate;g.gain.value=.69*volume;a.connect(g);g.connect(context.destination);
 a.start(0,sounds[name][0],sounds[name][1])
}
function statLine(){
 record=0;try{record=Number(localStorage.getItem(recordKey()))||0}catch{}
 text('scoreline',state==='ready'&&record===0?'瞄准发光面罩，造成 1.5 倍伤害':levels[level].name+'模式　个人最高 '+record+' 分');
 document.querySelectorAll('[data-level]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.level===level)))
}
function screenState(){
 const active=state==='active',ready=state==='ready',paused=state==='paused';
 main.classList.toggle('coast',mode==='free');
 if(!active){show('interact',false);show('searchBtn',false)}
 show('settingsBtn',!active);
 show('menu',!active);show('status',active);show('touch',active&&touch);show('pause',active&&!locked);show('buttons',!active||!locked);
 if(active){syncHUD();return}
 el('menu').classList.toggle('covered',!ready);
 const practice=paused&&mode==='free',finished=!ready&&!paused;
 show('depot',!paused);show('payout',finished);syncAccount();
 if(finished)text('payout',receipt);
 show('retry',paused);show('select',ready||practice);show('drive',!paused);show('home',!ready);
 show('missions',ready||practice);show('missionBtn',practice);show('missionSummary',finished);
 document.querySelectorAll('[data-mission]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mission===missionType)));
 text('missionBrief',missionBriefs[missionType]);
 if(ready)el('title').innerHTML='码头<em>彩弹战</em>';
 else text('title',paused?'已暂停':state==='win'?'任务完成！':onEscort()&&!escort.hp?'运输车损毁':'本次挑战结束');
 text('startText',ready?'开始对局':paused?'继续对局':'再来一局');
 show('results',!ready&&!paused);
 if(ready)text('sub','选择一项任务，或去自由练习区试车、登高、打靶。');
 else if(practice)text('sub','继续环线练习，或选择任务从集结点出发。');
 else if(paused)text('sub',missionBriefs[missionType]);
 else{
  const seconds=floor(clock);
  text('sub','得分 '+score+'　·　用时 '+floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'));
  text('resultTags',tags);text('resultChain',streak);text('resultWeak',weakHits);
  text('resultAccuracy',attempts?Math.round(100*hits/attempts)+'%':'—');
  text('resultHits',hits+' / '+attempts+' 丸')
 }
 if(touch)text('help','摇杆推到底冲刺，冲刺时点滑铲。按住开火键可拖动瞄准。');
 statLine();
 if(paused&&mode==='free')text('scoreline','晴湾环线　·　'+(bestLap?'最快单圈 '+lapTime(bestLap):'自由练习'))
 if(finished)text('missionSummary',missionName()+' · '+(missionType==='waves'?tags+' / 17 台':missionObjectiveText()));
}
function resetInput(){
 keys.clear();Object.assign(input,{x:0,z:0,fire:false,tap:false,ads:false,brake:false});drag=firePointer=stickPointer=null;
 text('zoom','瞄准');el('stick').firstElementChild.style.transform='none'
}
function finishInput(){
 resetInput();if(document.pointerLockElement===canvas)document.exitPointerLock();locked=false
}
function beginInput(){
 resetInput();previous=0;initSound();screenState();
 if(!touch&&document.pointerLockElement!==canvas&&canvas.requestPointerLock){
  try{const q=canvas.requestPointerLock();if(q?.catch)q.catch(()=>{})}catch{}
 }
}
function go(){
 if(state==='active')return;
 if(state==='paused'){state='active';beginInput()}else startRun()
}
function pause(){
 if(state!=='active')return;
 state='paused';finishInput();screenState()
}
document.addEventListener('pointerlockchange',()=>{
 const before=locked;locked=document.pointerLockElement===canvas;
 if(locked&&state!=='active'){document.exitPointerLock();return}
 if(!locked&&before&&state==='active'){pause();return}
 screenState()
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('blur',()=>pause());
function look(dx,dy){
 const factor=(touch?.0041:.00262)*sensitivity*(1-player.ads*.46),vertical=invertY?-dy:dy;
 if(player.inVehicle){
  aimCannon(dx*factor,vertical*factor*.68);return
 }
 player.sway=clamp(player.sway-dx*factor*.095,-.022,.022);
 player.tilt=clamp(player.tilt+vertical*factor*.082,-.017,.017);
 player.yaw+=dx*factor;player.pitch=clamp(player.pitch+vertical*factor,-1.1,1.14)
}
document.addEventListener('mousemove',e=>{if(locked&&state==='active')look(e.movementX,e.movementY)});
function startDrag(e){
 if(locked||state!=='active')return;
 if(e.pointerType==='touch')e.preventDefault();
 e.currentTarget.setPointerCapture(e.pointerId);
 if(!drag)drag={x:e.clientX,y:e.clientY,id:e.pointerId}
}
canvas.addEventListener('pointerdown',startDrag);
document.addEventListener('pointermove',e=>{
 if(!locked&&drag?.id===e.pointerId&&state==='active'){look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY}
});
function release(e){
 if(drag?.id===e.pointerId)drag=null;
 if(firePointer===e.pointerId){firePointer=null;input.fire=false}
 if(e.pointerType==='mouse'&&e.type!=='pointerup')input.fire=input.ads=false
}
document.addEventListener('pointerup',release);
document.addEventListener('pointercancel',release);
canvas.addEventListener('lostpointercapture',release);
// Mouse down/up fire for each button, including when the other one is held.
document.addEventListener('mousedown',e=>{
 if(state!=='active'||(!locked&&e.target!==canvas))return;
 e.preventDefault();
 if(e.button===2&&!player.inVehicle)input.ads=true;
 if(e.button===0){input.tap=true;input.fire=true}
});
document.addEventListener('mouseup',e=>{
 if(e.button===0&&firePointer===null)input.fire=false;
 if(e.button===2)input.ads=false
});
document.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{if(state==='active'){e.preventDefault();switchGun()}},{passive:false});
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||settings.open)return;
 if(locker.open){if(e.code==='KeyB'&&!e.repeat)closeLocker();return}
 if(state!=='active'){
  if(e.code==='Enter'&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();go()}return
 }
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.code))e.preventDefault();
 keys.add(e.code);if(e.repeat)return;
 if(e.code==='KeyE')toggleVehicle();
 if(e.code==='KeyV')toggleView();
 if(e.code==='KeyC')lowerStance();
 if(e.code==='KeyB'&&isRaid())openLocker('bag');
 if(e.code==='KeyF')searchCache();
 if(e.code==='KeyJ')input.tap=true;
 if(e.code==='KeyR')refillWeapon();
 if(e.code==='KeyQ')switchGun();
 if(/^Digit[1-5]$/.test(e.code))switchGun(+e.code.slice(-1)-1);
 if(e.code==='Space')jump();
 if(e.code==='Escape'||e.code==='KeyP')pause();
 if(e.code==='KeyM')toggleAudio()
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function toggleAudio(){soundOn=!soundOn;text('audioBtn',soundOn?'音效开':'音效关');if(soundOn)initSound()}
el('start').onclick=go;el('pause').onclick=pause;el('audioBtn').onclick=toggleAudio;
el('drive').onclick=startDrive;el('home').onclick=backToMenu;
el('missionBtn').onclick=()=>startRun(missionType);
el('retry').onclick=()=>mode==='free'?startDrive():startRun();
el('interact').onclick=toggleVehicle;
el('perspective').onclick=toggleView;el('posture').onpointerdown=lowerStance;
el('searchBtn').onclick=searchCache;
const brake=el('brake');
brake.onpointerdown=e=>{brake.setPointerCapture(e.pointerId);input.brake=true};
brake.onpointerup=brake.onpointercancel=brake.onlostpointercapture=()=>input.brake=false;
el('settingsBtn').onclick=openSettings;el('closeSettings').onclick=()=>settings.close();
el('sensitivity').oninput=e=>{sensitivity=clamp(Number(e.target.value),.5,2);syncSettings();saveSettings()};
el('invertY').onchange=e=>{invertY=e.target.checked;saveSettings()};
el('resetSettings').onclick=()=>{sensitivity=1;invertY=false;syncSettings();saveSettings()};
document.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{level=+b.dataset.level;statLine()});
document.querySelectorAll('[data-mission]').forEach(b=>b.onclick=()=>{missionType=b.dataset.mission;screenState()});
const stick=el('stick');
function pull(e){
 const rect=stick.getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2,n=max(hypot(x,y),rect.width*.31);
 input.x=x/n;input.z=-y/n;stick.firstElementChild.style.transform='translate('+input.x*33+'px,'+(-input.z*33)+'px)'
}
stick.onpointerdown=e=>{
 if(stickPointer!==null)return;
 stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);pull(e)
};
stick.onpointermove=e=>{if(stickPointer===e.pointerId)pull(e)};
stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=e=>{
 if(stickPointer!==e.pointerId)return;
 stickPointer=null;input.x=input.z=0;stick.firstElementChild.style.transform='none'
};
el('fire').onpointerdown=e=>{
 if(firePointer!==null)return;
 firePointer=e.pointerId;startDrag(e);input.fire=input.tap=true
};
el('fire').onlostpointercapture=release;
function refillWeapon(){if(player.inVehicle)vehicleReload();else reload()}
el('hop').onpointerdown=jump;el('refill').onpointerdown=refillWeapon;el('swap').onpointerdown=()=>switchGun();
el('zoom').onpointerdown=()=>{input.ads=!input.ads;text('zoom',input.ads?'松开':'瞄准')};
function bossHUD(boss){
 const bar=el('bossBar'),zone=boss?.strike,danger=!!zone&&inStrike(zone);
 show('bossBar',!!boss);
 el('status').classList.toggle('alert',danger);
 if(!boss)return;
 bar.classList.toggle('alert',danger);bar.classList.toggle('safe',!!zone&&!danger);
 const name=enraged(boss)?'港口守卫 · 过载':'港口守卫';
 const warning=zone&&(danger?'快离开红圈':'已避开红圈')+'  ·  '+(Math.ceil(zone.left*10)/10).toFixed(1)+' s';
 text('bossText',warning||name+'  ·  '+Math.ceil(100*boss.hp/boss.max)+'%');
 el('bossHP').style.transform='scaleX('+boss.hp/boss.max+')'
}
function missionHUD(){
 let title=missionName(),detail=missionObjectiveText();
 if(missionType==='capture'){
  if(player.inVehicle)title='下车占领';
  else if(distance(player,centre)>4.32||player.y>.7)title='进入中央蓝圈';
  else title=canCapture()?'占领中':'清除圈内敌人'
 }
 if(missionType==='destroy'&&beaconShielded())title='推进至 10 m 内 · '+Math.ceil(distance(player,centre))+' m';
 if(onEscort()){
  if(escort.blocked)title='让开运输车路线';
  else if(distance(player,escort)>escortRange)title='靠近运输车 · '+Math.round(distance(player,escort))+' m'
 }
 if(isRaid())title=raidInstruction();
 text('patrolTitle',title);text('patrolStats',detail);
 el('patrol').classList.toggle('blocked',missionType==='destroy'&&beaconShielded()||onEscort()&&(escort.blocked||escort.hp<=30));
 el('objectiveFill').style.width=100*missionObjectiveRatio()+'%'
}
function vehicleStatus(){
 const v=vehicle;
 if(v.repair)return '维修中 '+Math.ceil(100*v.repair/repairTime)+'%';
 if(v.disabled)return '救援 '+(rescueTime-v.rescue).toFixed(1)+' s';
 return (v.flat?'爆胎 · ':v.speed<0?'倒车 · ':'')+Math.round(abs(v.speed)*3.6)+' km/h'
}
function syncHUD(){
 if(state!=='active')return;
 const p=player,free=mode==='free',driving=p.inVehicle;
 const g=driving?cannon:guns[p.weapon],left=driving?vehicle.ammo:p.ammo[p.weapon];
 const loading=driving?vehicle.reload:p.reload,health=driving?vehicle.hp:p.hp;
 main.classList.toggle('driving',driving);
 main.classList.toggle('raiding',isRaid());
 show('bagBtn',isRaid());show('district',isRaid());
 const cache=isRaid()?nearCache():null;
 show('searchBtn',!!cache);
 if(isRaid()){
  text('district',zoneName());text('bagBtn',(touch?'':'B · ')+'背包 '+bag.length+'/'+packLimit);
  if(cache)text('searchBtn',(touch?'':'F · ')+(cache.open?'拾取 '+itemName(cache.items[0]):'搜索物资箱'))
 }
 text('posture',p.crouch?'起身':p.sprint>.48?'滑铲':'蹲伏');
 text('perspective',thirdPerson?'第一':'第三');
 show('waves',!free&&missionType==='waves');show('patrol',free||missionType!=='waves');show('brake',driving);
 show('objectiveTrack',!free&&missionType!=='waves');
 show('interact',coastalMap()&&!cache&&(driving||canBoard()));
 text('interact',(touch?'':'E  ·  ')+(driving?'下车':'上车'));
 text('fire',driving?'炮击':'开火');show('speed',driving);
 if(driving)text('speed',vehicleStatus());
 if(free){
  el('patrol').classList.remove('blocked');
  text('patrolTitle',driving?'晴湾环线  /  '+(lapStart===null?'起点':(nextGate||4)+' · 4'):'自由练习  /  '+targetsHit+' 靶');
  const goal=gates[nextGate],turn=angle(p.yaw,atan2(goal.x-p.x,goal.z-p.z));
  const arrow=abs(turn)<.3?'↑':abs(turn)>2.6?'↓':turn<0?'←':'→';
  text('patrolStats',driving?arrow+' '+Math.round(distance(p,goal))+' m　'+(lapStart===null?'等待发车':lapTime(clock-lapStart)):'巡逻车  '+Math.round(distance(p,vehicle))+' m')
 }else if(missionType!=='waves')missionHUD();
 text('hpLabel',driving?'车况':p.armor?'护甲 '+p.armor:p.crouch?'蹲伏':'＋ 生命');text('hptext',health);
 text('ammo',left);text('cap',' / '+g.cap);text('gun',g.name);
 text('wave',(wave+1)+' / '+waves.length);text('score',score);text('count',bots.length);
 el('hp').style.width=health+'%';el('hp').style.background=health<=30?'#ff5471':driving&&vehicle.flat?'#ffcf50':'#4ef8bc';
 el('mm').style.width=(loading?100*(1-loading/g.reload):100*left/g.cap)+'%';
 el('mm').style.background=loading?'#83eaea':'#ffdb49';
 show('combo',chain>1&&chainTime>0);
 if(chain>1&&chainTime>0){text('comboCount',chain+' 连击');el('comboTime').style.transform='scaleX('+chainTime/comboWindow+')'}
 text('reloading',loading?'换弹中 '+loading.toFixed(1)+' s':left<=g.cap/5&&!touch?'R 换弹':'');
 const boss=bots.find(b=>b.boss);
 bossHUD(boss);
 show('notice',!boss&&infoTime>0);if(!boss&&infoTime>0)text('notice',info);
 show('pointer',!touch);text('pointer',driving?'WASD 驾驶 · 空格刹车 · 左键炮击 · R 换弹 · P 暂停':locked?'V 视角 · C 蹲伏 / 冲刺滑铲 · 空格翻越 · P 暂停':'按住鼠标拖动转向　·　方向键瞄准　·　J 开火');
 el('danger').style.opacity=clamp(flash*3+(p.hp<=30?.25:0),0,1);
}
function mapDraw(){
 const g=radar,sz=152;
 g.clearRect(0,0,304,304);g.save();g.translate(sz,sz);
 function dot(x,z,r,c){g.fillStyle=c;g.beginPath();g.arc(x*5.53,-z*5.53,r,0,TAU);g.fill()}
 if(currentMap==='district')g.scale(.35,.35);
 else if(coastalMap())g.scale(.66,.66);
 g.fillStyle='#315662';g.fillRect(-bounds.x*5.53,-bounds.z*5.53,bounds.x*11.06,bounds.z*11.06);
 for(let a of cover){
  g.fillStyle=a.rise?'#ffce52':'#829da2';g.fillRect((a.x-a.w)*5.53,-(a.z+a.d)*5.53,a.w*11.06,a.d*11.06)
 }
 if(coastalMap())patrolRadar(g,dot);
 if(isRaid())raidRadar(g,dot);
 else if(onEscort()){
  g.beginPath();g.moveTo(escort.x*5.53,-escort.z*5.53);
  for(const [x,z] of escortPath.slice(escort.step+1))g.lineTo(x*5.53,-z*5.53);
  g.strokeStyle='#ffce52';g.lineWidth=4;g.stroke();dot(escort.x,escort.z,14,'#ffbb32')
 }else if(mode==='combat'&&missionType!=='waves'){
  dot(0,0,missionType==='capture'?24:12,'#5bffda66');g.strokeStyle='#5bffda';g.lineWidth=4;g.stroke()
 }
 for(let a of aids){g.fillStyle='#68f5ad';g.fillRect(a.x*5.53-9,-a.z*5.53-3,18,6);g.fillRect(a.x*5.53-3,-a.z*5.53-9,6,18)}
 for(let b of bots){
  if(b.strike){
   const z=b.strike;
   dot(z.x,z.z,strikeRadius*5.53,'#ff255884');g.strokeStyle='#ff7086';g.lineWidth=3;g.stroke()
  }
  if(b.dash){
   const d=b.dash;g.strokeStyle='#ff94dc';g.lineWidth=5;g.beginPath();
   g.moveTo(b.x*5.53,-b.z*5.53);g.lineTo((d.x+d.dx)*5.53,-(d.z+d.dz)*5.53);g.stroke()
  }
  dot(b.x,b.z,b.boss?14:10,'#42172d');dot(b.x,b.z,b.boss?11:7,b.tell?'#ffdc59':b.quick?'#ff77be':b.boss?'#ce85ff':'#ff545f')
 }
 for(let b of blobs)dot(b.x,b.z,3.3,'#ffbe3b');
 g.fillStyle='#b8d8dc';g.font='bold 21px system-ui';g.textAlign='center';g.fillText('N',0,-bounds.z*5.53-13);
 g.translate(player.x*5.53,-player.z*5.53);g.rotate(player.yaw);
 if(currentMap==='district')g.scale(2.35,2.35);
 g.fillStyle='#56eeff47';g.beginPath();g.moveTo(0,0);g.lineTo(-61,-79);g.lineTo(61,-79);g.closePath();g.fill();
 g.fillStyle='#fff';g.strokeStyle='#082939';g.lineWidth=3;g.beginPath();g.moveTo(0,-16);g.lineTo(12,13);g.lineTo(0,8);g.lineTo(-12,13);g.closePath();g.stroke();g.fill();g.restore()
}
function reticle(g,viewHeight,zoom){
 const p=player,gun=p.inVehicle?cannon:guns[p.weapon];
 g.lineCap='round';
 // Draw the scatter footprint in screen space, including the change in focal length when aiming.
 const radius=gun.spread?viewHeight*.5*zoom*tan(spreadAngle(gun,p.ads)*sqrt((gun.count-1)/gun.count)):7+p.kick*6-p.ads*3;
 g.beginPath();
 for(let i=0;i<4;i++){
  if(p.inVehicle){g.moveTo(12,5);g.lineTo(12,12);g.lineTo(5,12)}
  else if(gun.spread){g.moveTo(cos(.21)*radius,-sin(.21)*radius);g.arc(0,0,radius,-.21,.21)}
  else{g.moveTo(0,radius);g.lineTo(0,radius+6)}
  g.rotate(PI/2)
 }
 g.globalAlpha=(1-p.sprint*.85)*(gun.spread?1-p.ads*.65:1-p.ads);
 g.strokeStyle='#0b223caa';g.lineWidth=4;g.stroke();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();
 g.globalAlpha=1;
 if(p.ads>.75){g.fillStyle='#ff402f52';g.beginPath();g.arc(0,0,5,0,TAU);g.fill()}
 g.beginPath();g.arc(0,0,p.ads>.75?2.4:2,0,TAU);g.strokeStyle='#0b223cce';g.stroke();g.fillStyle=p.ads>.75?'#ff3628':'white';g.fill();
 if(!lastHit)return;
 const {kill,weak,life,duration}=lastHit,open=life/duration;
 const gap=5+open*3,len=kill?10:weak?8:5;
 g.globalAlpha=min(1,open*3);
 g.beginPath();
 for(let i=0;i<4;i++){
  g.moveTo(gap,gap);g.lineTo(gap+len,gap+len);
  if(kill){g.moveTo(gap+len-5,gap+len);g.lineTo(gap+len,gap+len);g.lineTo(gap+len,gap+len-5)}
  g.rotate(PI/2)
 }
 g.strokeStyle='#0b223cc9';g.lineWidth=kill?5:4;g.stroke();
 g.strokeStyle=weak?'#ffdc38':kill?'#69ffe2':'#fff';g.lineWidth=kill?3:2;g.stroke()
}
function layer(){
 if(overlay.width!==canvas.width||overlay.height!==canvas.height){overlay.width=canvas.width;overlay.height=canvas.height}
 let W=innerWidth,H=innerHeight,g=ui,c=view();g.setTransform(overlay.width/W,0,0,overlay.height/H,0,0);g.clearRect(0,0,W,H);
 if(state!=='active'){el('danger').style.opacity=0;return}
 const a=sin(c.yaw),b=cos(c.yaw),s=sin(c.pitch),k=cos(c.pitch);
 function screen(x,y,z){
  x-=c.x;y-=c.y;z-=c.z;
  let t=x*a+z*b,d=t*k-y*s+c.dist;if(d<=.1)return null;
  let f=H*c.zoom*.5/d;return [W/2+(x*b-z*a)*f,H/2-(y*k+t*s)*f,f]
 }
 g.save();g.textAlign='center';g.font='900 18px system-ui';g.lineWidth=3;
 for(let h of bots){
  if(h.boss||h.max===h.hp||!clearLine(c,c.y,h,h.y))continue;
  const v=screen(h.x,h.y+h.size*(h.tell?1.82:1.23),h.z);if(!v)continue;
  let [x,y,f]=v,w=clamp(f*1.36*h.size,31,102);
  g.fillStyle='#0a1d34bc';g.fillRect(x-w/2-2,y-2,w+4,9);g.fillStyle='#ff6150';g.fillRect(x-w/2,y,w*h.hp/h.max,5)
 }
 g.font='900 '+clamp(H*.023,14,21)+'px system-ui';
 for(let l of labels){
  let v=screen(l.x,l.y,l.z);if(!v)continue;
  const x=v[0],y=min(v[1],H*.5-32);
  g.globalAlpha=min(1,l.life*4);g.fillStyle=l.color;g.strokeStyle='#12344d';
  g.strokeText(l.text,x,y);g.fillText(l.text,x,y)
 }
 g.restore();g.save();g.translate(W/2,H/2);
 for(const h of bots){
  if(!h.dash)continue;
  const v=screen(h.x,h.y,h.z);
  if(v&&v[0]>0&&v[0]<W&&v[1]>0&&v[1]<H)continue;
  const dir=atan2(h.x-c.x,h.z-c.z)-c.yaw;
  g.save();g.rotate(dir);g.translate(0,-min(W,H)*.2);
  g.beginPath();g.moveTo(0,-10);g.lineTo(10,7);g.lineTo(0,3);g.lineTo(-10,7);g.closePath();
  g.strokeStyle='#45193c';g.lineWidth=4;g.stroke();g.fillStyle='#ff77be';g.fill();g.restore()
 }
 for(let o of shotsFrom){g.save();g.globalAlpha=min(1,o.ttl*2);g.rotate(o.a-c.yaw);g.strokeStyle='#ff2758';g.lineWidth=7;g.beginPath();g.arc(0,0,min(W,H)*.16,-1.88,-1.26);g.stroke();g.restore()}
 if(player.inVehicle&&!vehicle.disabled){
  const origin=turretView(),dx=a*cos(origin.pitch),dy=-sin(origin.pitch),dz=b*cos(origin.pitch);
  const {t}=paintTarget(origin,dx,dy,dz),point=screen(origin.x+dx*t,origin.y+dy*t,origin.z+dz*t);
  if(point)g.translate(point[0]-W/2,point[1]-H/2)
 }
 if(!player.inVehicle||!vehicle.disabled)reticle(g,H,c.zoom);
 g.restore();mapDraw()
}
function frame(t){
 const dt=previous?clamp((t-previous)/1000,0,.105):0;previous=t;
 if(state==='active'){
  let remain=dt;
  while(remain>0&&state==='active'){let d=min(remain,.016);advance(d);remain-=d}
  syncHUD()
 }else if(state==='ready'){
  clock+=dt;for(let b of bots)b.y=1.4+.097*sin(clock*2.82+b.id);
 }else if(!repaint){requestAnimationFrame(frame);return}
 gameScene();layer();repaint=false;requestAnimationFrame(frame)
}
let repaint=true;
window.addEventListener('resize',()=>{repaint=true});
stage();buildNav();initPlayer();spawn();screenState();requestAnimationFrame(frame);
