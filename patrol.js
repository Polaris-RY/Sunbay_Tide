// Shared coastal map, patrol vehicle and practice-only time trial.
const vehicle={};
const gates=[{x:-22,z:-6,a:0},{x:0,z:23,a:PI/2},{x:22,z:0,a:PI},{x:0,z:-23,a:-PI/2}];
const plates=[{x:-8,z:5},{x:0,z:8},{x:11,z:4},{x:0,z:-11}];
const repairPoints=[{x:-12,z:-23},{x:12,z:23},{x:23,z:-10},{x:-23,z:10}];
const cannon={name:'车载彩弹炮',cap:12,delay:.24,reload:1.55,damage:84,count:1,spread:0,color:0x5bffda};
const repairTime=1.2,rescueTime=3;
let nextGate=0,lapStart=null,bestLap=0,targetsHit=0;
const lapTime=t=>t.toFixed(2)+' s';
function initVehicle(board){
 Object.assign(vehicle,{x:board?-22:-2.4,z:board?-16:-14.5,yaw:0,speed:0,steer:0,orbit:0,pitch:.045,lookTime:0,
  braking:false,hp:100,flat:false,disabled:false,reload:0,cool:0,ammo:cannon.cap,repair:0,roll:0,flipped:false,rescue:0});
 nextGate=targetsHit=0;lapStart=null;
 for(const p of plates)p.down=0;
 if(board){player.inVehicle=true;player.x=vehicle.x;player.z=vehicle.z}
}
function startDrive(){
 state='active';resetSession('free');initVehicle(true);
 try{bestLap=Number(localStorage.getItem('tide-coast-lap'))||0}catch{}
 announce(touch?'推摇杆驾驶，穿过青色门开始计时':'WASD 驾驶  ·  穿过青色门开始计时',3.6);
 beginInput()
}
function nearCar(x,z,r){
 const v=vehicle,s=sin(v.yaw),c=cos(v.yaw),dx=x-v.x,dz=z-v.z;
 return abs(dx*c-dz*s)<.88+r&&abs(dx*s+dz*c)<1.58+r
}
function canBoard(){
 return player.grounded&&!player.slideTime&&player.y<.2&&distance(player,vehicle)<2.65&&clearLine(player,1.2,vehicle,1.2)
}
function toggleVehicle(){
 if(!coastalMap()||state!=='active')return;
 const p=player,v=vehicle;
 if(p.inVehicle){
  let exit=null;
  for(const side of [1,-1,2,0]){
   const a=v.yaw+side*PI/2,d=abs(side)===1?1.56:2.18;
   const o={x:v.x+sin(a)*d,z:v.z+cos(a)*d};
   if(rectFree(o.x,o.z,.4)&&clearLine(v,.5,o,.5)&&(!onEscort()||distance(o,escort)>1.4)&&!bots.some(b=>distance(o,b)<1.3)){exit=o;break}
  }
  if(!exit){announce('车门被挡住，挪一下车再下车');return}
  Object.assign(p,exit,{inVehicle:false,yaw:v.yaw,pitch:.04,swap:.2,oldWeapon:p.weapon});
  v.speed=v.steer=0;v.braking=false;lapStart=null;nextGate=0;
  announce(mode==='free'?'自由练习  ·  黄边坡道通往箱顶':'已下车  ·  '+missionBriefs[missionType],2)
 }else{
  if(!canBoard()){announce('请走近巡逻车');return}
  Object.assign(p,{inVehicle:true,x:v.x,z:v.z,y:0,vy:0,yaw:v.yaw,pitch:0,ads:0,reload:0,swap:0,kick:0,muzzle:0,sprint:0,pace:0});
  p.crouch=false;p.duck=0;v.orbit=v.lookTime=0;v.pitch=.045;announce('已上车  ·  '+(touch?'拖动炮击键瞄准':'移动鼠标瞄准，左键炮击'),2)
 }
 resetInput();play('load',.46,1.28);syncHUD()
}
function chaseView(){
 const v=vehicle,yaw=v.yaw+v.orbit;
 // Lift the camera above nearby walls instead of putting it inside the container.
 const dx=-sin(yaw),dz=-cos(yaw),back=5.6+abs(v.speed)*.05;
 let pitch=.27+v.pitch*.42;
 for(let d=1;d<=back+.2;d+=.4){
  const y=groundAt(v.x+dx*d,v.z+dz*d,.24);
  if(y>0)pitch=max(pitch,atan2(y-.78,d))
 }
 return {x:v.x,y:1.93,z:v.z,yaw,pitch,dist:back,zoom:1.55-abs(v.speed)*.009}
}
function checkGate(oldX,oldZ){
 const g=gates[nextGate],v=vehicle,s=sin(g.a),c=cos(g.a);
 const from=(oldX-g.x)*s+(oldZ-g.z)*c,to=(v.x-g.x)*s+(v.z-g.z)*c;
 if(from>=0||to<0||abs((v.x-g.x)*c-(v.z-g.z)*s)>3.65)return;
 if(nextGate===0){
  if(lapStart!==null){
   const t=clock-lapStart,record=!bestLap||t<bestLap;
   if(record){bestLap=t;try{localStorage.setItem('tide-coast-lap',String(t))}catch{}}
   announce((record?'新纪录':'单圈完成')+'  ·  '+lapTime(t),2.4)
  }else announce('计时开始  ·  沿海岸向右转',1.65);
  lapStart=clock
 }
 nextGate=(nextGate+1)%gates.length;play('bonus',.39,1.25)
}
function carFits(x,z,yaw){
 // Three overlapping footprints keep the nose and rear clear while turning.
 for(const offset of [-.77,0,.77]){
  const px=x+sin(yaw)*offset,pz=z+cos(yaw)*offset;
  if(!rectFree(px,pz,.93)||onEscort()&&hypot(px-escort.x,pz-escort.z)<2.04)return false
 }
 return true
}
// Timers keep running while the player is on foot, but freeze when paused.
function serviceVehicle(dt){
 const v=vehicle;
 v.cool=max(0,v.cool-dt);
 if(v.reload>0){v.reload=max(0,v.reload-dt);if(!v.reload)v.ammo=cannon.cap}
 const repair=repairPoints.some(p=>distance(v,p)<2.3);
 v.repair=repair&&abs(v.speed)<.35&&(v.hp<100||v.flat)?v.repair+dt:0;
 if(v.repair>=repairTime){
  Object.assign(v,{hp:100,flat:false,disabled:false,flipped:false,roll:0,repair:0,rescue:0});
  announce('车身和轮胎已修复',1.6);play('bonus',.55,1.28)
 }
 if(v.disabled){
  v.rescue+=dt;
  if(v.flipped)v.roll=min(PI,v.roll+dt*5);
  if(v.rescue>=rescueTime-1e-8){
   Object.assign(v,{hp:35,flat:true,disabled:false,flipped:false,rescue:0,roll:0});
   announce('应急救援完成 · 到绿色维修点停车修复',2.4)
  }
  return
 }
 v.roll=lerp(v.roll,v.flat?.067:0,min(1,dt*6));
}
function vehicleAdvance(dt){
 const v=vehicle,oldX=v.x,oldZ=v.z;
 if(v.disabled)return;
 const gas=clamp(+held('KeyW')-held('KeyS')+input.z,-1,1);
 const steer=clamp(+held('KeyD')-held('KeyA')+input.x,-1,1);
 v.braking=held('Space')||input.brake||gas*v.speed<0;
 const speed=held('Space')||input.brake?0:gas*(gas<0?3.8:v.flat?6.1:13.5);
 const change=dt*(v.braking?22:gas?9:5);
 v.speed+=clamp(speed-v.speed,-change,change);
 v.steer=lerp(v.steer,steer,min(1,dt*10));
 const turn=v.steer*clamp(v.speed*.5,-1,1)*(1.68+abs(v.speed)*.038)*dt;
 if(carFits(v.x,v.z,v.yaw+turn))v.yaw+=turn;
 const x=v.x+sin(v.yaw)*v.speed*dt,z=v.z+cos(v.yaw)*v.speed*dt;
 if(carFits(x,z,v.yaw)){v.x=x;v.z=z}
 else{
  const impact=abs(v.speed);
  if(impact>3){damageVehicle(impact*1.8,impact>8,impact>11&&abs(v.steer)>.65);play('tap',.46,.68)}
  v.speed=0
 }
 v.lookTime=max(0,v.lookTime-dt);
 if(!v.lookTime&&!input.fire&&!held('KeyJ')&&abs(v.speed)>.45){
  v.orbit+=angle(v.orbit,v.speed<0?PI:0)*dt*6;
  v.pitch=lerp(v.pitch,.045,dt*6)
 }
 player.x=v.x;player.z=v.z;player.yaw=v.yaw;
 if(mode==='free')checkGate(oldX,oldZ)
}
function damageVehicle(amount,flat=false,flip=false){
 const v=vehicle;if(v.disabled)return;
 v.hp=max(0,v.hp-Math.round(amount));v.flat=v.flat||flat||v.hp<30;v.roll=.16;v.repair=0;
 if(!v.hp||flip){
  v.flipped=flip;v.disabled=true;v.speed=0;v.rescue=0;v.hp=0;lapStart=null;nextGate=0;
  announce((flip?'巡逻车翻覆':'巡逻车抛锚')+' · 正在救援',1.6)
 }else if(flat)announce('轮胎受损 · 到绿色维修点停车',1.7)
}
function vehicleReload(){
 if(state!=='active'||!player.inVehicle||vehicle.disabled||vehicle.reload||vehicle.ammo>=cannon.cap)return;
 vehicle.reload=cannon.reload;play('load',.52,.82)
}
function aimCannon(dx,dy){
 const v=vehicle;
 v.orbit=angle(0,v.orbit+dx);v.pitch=clamp(v.pitch+dy,-.19,.54);v.lookTime=2.2
}
function turretView(){
 const v=vehicle;
 return {x:v.x,y:2.01,z:v.z,yaw:v.yaw+v.orbit,pitch:v.pitch}
}
function vehicleFire(){
 const v=vehicle;if(state!=='active'||!player.inVehicle||v.disabled||v.reload||v.cool>0)return;
 if(!v.ammo){vehicleReload();return}
 v.ammo--;v.cool=cannon.delay;shootPaint(turretView(),cannon,true);
 play('pop',.65,.68);if(!v.ammo)vehicleReload()
}
function plateHit(c,dx,dy,dz,limit){
 let target=null;
 for(const plate of plates){
  if(plate.down)continue;
  const x=plate.x-c.x,y=1.48-c.y,z=plate.z-c.z;
  const t=x*dx+y*dy+z*dz;
  if(t<=0||t>=limit||x*x+y*y+z*z-t*t>.48*.48)continue;
  limit=t;target=plate
 }
 return target?{target,t:limit}:null
}
function patrolRadar(g,dot){
 g.strokeStyle='#9ff9ed';g.lineWidth=3;g.strokeRect(-122,-127,244,254);
 if(mode==='free')for(const p of plates)if(!p.down)dot(p.x,p.z,7,'#ffcf50');
 if(!player.inVehicle)dot(vehicle.x,vehicle.z,12,vehicle.disabled?'#ff5367':vehicle.flat?'#ffcf50':'#5bffda');
 else if(mode==='free'){
  const goal=gates[nextGate];dot(goal.x,goal.z,14,'#5bffda');dot(goal.x,goal.z,6,'#17404a')
 }
 for(const r of repairPoints){
  g.fillStyle='#68f5ad';g.fillRect(r.x*5.53-10,-r.z*5.53-10,20,20);g.fillStyle='#173d4a';g.fillRect(r.x*5.53-2,-r.z*5.53-7,4,14);g.fillRect(r.x*5.53-7,-r.z*5.53-2,14,4)
 }
}
function coastRoad(){
 for(let i=0;i<4;i++)group(0,0,0,i*PI/2,()=>{
  const z=i%2?22:23;
  quad(0,-.014,z,2*(i%2?28.3:27.3),9.9,0x394858);
  for(const side of [-1,1])quad(0,.003,z+side*4.07,side===1?52:35,.11,paper);
  for(let j=-5;j<=5;j++)quad(j*3.6,.008,z,1.78,.1,0xffd269);
  for(let k=0;k<4;k++)group(19.5+k*.87,.022,z,.55,()=>quad(0,0,0,.2,3.3,sun))
 });
 for(const r of repairPoints)group(r.x,.03,r.z,0,()=>{
  ring(0,0,0,2.14,.16,0x68f5ad,32);quad(0,.012,0,.52,2.28,0x68f5ad);quad(0,.012,0,2.28,.52,0x68f5ad)
 });
 for(const g of gates)group(g.x,0,g.z,g.a,()=>{
  for(let j=0;j<14;j++)for(let k=0;k<2;k++)quad((j-6.5)*.52,.023,k*.46,.52,.46,(j+k)%2?paper:ink)
 });
 // A waterfront skyline with different heights and lit windows, outside the playable quay.
 for(let i=0;i<28;i++){
  const a=i*TAU/28,d=(currentMap==='district'?87:55)+6*sin(i*3),x=sin(a)*d,z=cos(a)*d,h=6+(i*7%17);
  group(x,0,z,a,()=>{
   box(0,h/2-1,0,6,h,6,i%2?0x506077:0x354b62);
   box(0,h-1,0,4,1.1,4,ink);
   for(let j=2;j<h-1;j+=2.2)box(0,j,-3.02,5,.48,.07,(j+i)%5<1.8?0xffd395:0x8ab2c7)
  })
 }
}
function patrolScene(){
 const v=vehicle;
 group(v.x,v.flipped?.87*(1-cos(v.roll)):0,v.z,v.yaw,()=>{
  const parent=transform,c=cos(v.roll),s=sin(v.roll);
  transform=(x,y,z)=>parent(x*c-y*s,x*s+y*c,z);
  const paint=v.disabled?0x535563:v.hp<50?0x997449:0x15aca7,rubber=0x141e29,glass=0x29485d;
  box(0,.4,0,1.58,.26,2.98,rubber);box(0,.69,0,1.68,.46,3.02,paint);
  box(0,.95,.94,1.65,.16,1.02,paint);box(0,1.22,-.26,1.48,.68,1.62,glass);
  box(0,1.61,-.26,1.62,.14,1.79,paper);box(0,1.72,-.26,.92,.09,.24,ink);
  for(const s of [-1,1]){
   box(.74*s,1.22,-.26,.068,.68,.12,ink);
   box(.34*s,1.8,-.26,.25,.08,.21,sun);
   box(.851*s,.76,0,.025,.09,2.72,paper);
   box(.56*s,.73,-1.53,.36,.166,.06,v.braking?0xff1f31:0xb32047);
   box(.58*s,.74,1.53,.38,.175,.07,0xffeeae);
   box(.86*s,1.14,.47,.21,.124,.12,ink);
   for(const end of [-1,1]){
    box(s*.717,1.25,-.26+end*.787,.09,.7,.11,paint);
    const flat=v.flat&&s===-1&&end===1;
    group(.785*s,flat?.24:.37,1.01*end,end===1?v.steer*.44:0,()=>{
     rod(-.146,0,0,.146,0,0,flat?.24:.37,rubber,14);rod(.144*s,0,0,.16*s,0,0,.207,steel,10);
     rod(.16*s,0,0,.178*s,0,0,.102,paper,8)
    })
   }
  }
  box(0,.37,-1.53,1.71,.14,.14,ink);box(0,.6,-1.532,.46,.127,.05,0xffc63b);
  for(let k=0;k<3;k++)box((k-1)*.124,.6,-1.561,.06,.072,.01,ink);
  box(0,.73,1.527,.68,.2,.07,black)
  cyl(0,1.7,0,.32,.28,navy,10);
  group(0,2.01,0,v.orbit,()=>{
   box(0,0,0,.51,.36,.65,ink);rod(0,0,.25,0,0,1.26,.118,steel,10);
   rod(0,0,1.12,0,0,1.38,.155,aqua,10);box(0,.18,0,.26,.04,.42,sun);
   if(v.cool>.18)ball(0,0,1.48,.19,.19,.19,paper,7,4)
  },-v.pitch)
 });
 if(mode!=='free')return;
 if(player.inVehicle){
  const gate=gates[nextGate];
  group(gate.x,0,gate.z,gate.a,()=>{
   for(const s of [-1,1]){
    box(s*3.68,1.65,0,.14,3.3,.18,aqua);
    box(s*3.68,.42,0,.44,.84,.49,navy);
    rod(s*.61,3.09+.13*sin(clock*4),0,0,2.57+.13*sin(clock*4),0,.115,0x55ffe2,5)
   }
   box(0,3.3,0,7.46,.15,.2,aqua)
  })
 }
 for(const p of plates){
  if(p.down)continue;
  group(p.x,0,p.z,atan2(player.x-p.x,player.z-p.z),()=>{
   cyl(0,0,0,.32,.13,navy);cyl(0,0,0,.06,1.48,steel);
   for(let i=0;i<4;i++)rod(0,1.48,i*.04,0,1.48,i*.04+.04,.48-i*.118,[ink,paper,hot,paper][i],14)
  })
 }
}
