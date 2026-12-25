// Keep an unfinished objective playable even after the last reinforcement has gone.
let missionType='waves',missionCapture=0,missionBeacon=0,missionTargetHits=0;
const missionBeaconMax=900,breachRange=10,captureSeconds=8,centre={x:0,z:0};
const missionNames={waves:'码头防卫',capture:'占领中央码头',destroy:'摧毁信标',escort:'护送运输车',raid:'搜集撤离'};
const missionBriefs={waves:'击退四波巡逻机，守住码头。',capture:'步行进入中央蓝圈，清除圈内对手，累计占领 8 秒。',destroy:'攻击中央信标，半血后推进到 10 米内击破护盾。',escort:'跟紧橙色运输车，保护它沿滨海公路抵达终点。',raid:'搜索两只橙色物资箱，带着战利品步行进入绿色撤离区。'};
const escortPath=[[-22,-11],[-22,17],[-17,22],[17,22],[22,17],[22,-14]];
const escort={},escortRange=9.5;
const escortSpawns=[[-24,1],[-19,4],[-23,12],[-22,21],[-12,24],[-6,20],[5,24],[14,20],[23,23],[24,12],[20,5],[24,-4],[20,-11],[22,-20],[9,-22],[-11,-21]];
const escortLength=escortPath.slice(1).reduce((n,[x,z],i)=>n+hypot(x-escortPath[i][0],z-escortPath[i][1]),0);
function missionName(){return missionNames[missionType]}
function onEscort(){return mode==='combat'&&missionType==='escort'&&state!=='ready'}
function recordKey(type=missionType){return 'tide-arena-1-'+level+(type==='waves'?'':'-'+type)}
function missionStart(type=missionType){
 missionType=Object.hasOwn(missionNames,type)?type:'waves';missionCapture=0;missionBeacon=missionBeaconMax;missionTargetHits=0;
 Object.assign(escort,{x:escortPath[0][0],z:escortPath[0][1],y:0,yaw:0,step:0,hp:100,travel:0,flash:0,blocked:false});
}
function canCapture(){
 return !player.inVehicle&&distance(player,centre)<=4.32&&player.y<=.7&&!bots.some(b=>distance(b,centre)<4.32)
}
function beaconShielded(){
 return missionBeacon<=missionBeaconMax/2&&distance(player,centre)>breachRange
}
function moveEscort(dt){
 escort.flash=max(0,escort.flash-dt);escort.blocked=false;
 const goal=escortPath[escort.step+1];
 if(!goal||distance(player,escort)>escortRange)return;
 const dx=goal[0]-escort.x,dz=goal[1]-escort.z,d=hypot(dx,dz),delta=min(3.25*dt,d);
 escort.yaw=atan2(dx,dz);
 const x=escort.x+sin(escort.yaw)*delta,z=escort.z+cos(escort.yaw)*delta;
 if(nearCar(x,z,1.15)||hypot(player.x-x,player.z-z)<1.4){escort.blocked=true;return}
 escort.x=x;escort.z=z;escort.travel+=delta;
 if(d<=delta){
  escort.step++;escort.x=goal[0];escort.z=goal[1];play('bonus',.35,1.2);
  if(escort.step===escortPath.length-1)endRun(true)
 }
}
function hurtEscort(damage){
 if(escort.flash>0)return;
 escort.flash=.55;escort.hp=max(0,escort.hp-Math.ceil(damage*.48));
 splatter(escort.x,1.2,escort.z,sun,8);
 if(!escort.hp)endRun(false)
}
function missionAdvance(dt){
 if(mode!=='combat'||state!=='active'||missionType==='waves')return;
 if(isRaid()){updateRaid(dt);return}
 if(missionType==='capture'){
  if(canCapture())missionCapture+=dt;
  if(missionCapture>=captureSeconds-1e-8){missionCapture=captureSeconds;endRun(true)}
 }
 if(missionType==='escort')moveEscort(dt);
 if(missionType==='destroy'&&!missionBeacon)endRun(true)
}
function missionBeaconHit(c,dx,dy,dz,limit){
 if(mode!=='combat'||missionType!=='destroy'||missionBeacon<=0)return null;
 const X=-c.x,Y=1.34-c.y,Z=-c.z,dot=X*dx+Y*dy+Z*dz,det=dot*dot-X*X-Y*Y-Z*Z+.86*.86;
 if(det<0||dot+sqrt(det)<=0)return null;
 const t=max(.01,dot-sqrt(det));return t<limit?{t}:null
}
function missionDamageBeacon(amount){
 if(missionType!=='destroy'||missionBeacon<=0)return;
 const minimum=distance(player,centre)>breachRange?missionBeaconMax/2:0;
 amount=min(max(0,missionBeacon-minimum),amount);missionBeacon-=amount;missionTargetHits++;
 labels=labels.filter(l=>!l.beacon);
 labels.push({beacon:true,x:0,y:2.42,z:0,text:amount?'信标  −'+amount:'护盾格挡',life:.55,color:amount?'#71fff0':'#ffdf54'});
 if(!missionBeacon)splatter(0,1.45,0,aqua,40)
}
function missionObjectiveText(){
 if(missionType==='raid')return '搜箱 '+searched+' · '+(evac>=exitSeconds-1e-8?'已撤离':'目标 2 箱');
 if(missionType==='capture')return '占领进度  '+floor(100*missionCapture/captureSeconds)+'%';
 if(missionType==='destroy')return '信标耐久  '+Math.ceil(100*missionBeacon/missionBeaconMax)+'%';
 if(missionType==='escort')return '护送 '+floor(100*missionObjectiveRatio())+'% · 车队 '+escort.hp+'%';
 return ''
}
function missionObjectiveRatio(){
 if(isRaid())return evac?evac/exitSeconds:min(1,searched/2);
 if(missionType==='capture')return missionCapture/captureSeconds;
 if(missionType==='destroy')return missionBeacon/missionBeaconMax;
 if(missionType==='escort')return escort.step===escortPath.length-1?1:escort.travel/escortLength;
 return 0
}
function missionMesh(time){
 if(mode!=='combat'||state==='ready'||missionType==='waves')return;
 if(isRaid()){raidScene();return}
 if(missionType==='destroy'&&missionBeacon>0){
  const hp=missionBeacon/missionBeaconMax,glow=hp>.5?0x42f5df:0xffcf48;
  if(beaconShielded()){
   ring(0,.04,0,breachRange-.12,.12,sun,64);
   for(let j=0;j<3;j++)ring(0,.7+j*.56+.09*sin(time*4),0,1.12,.075,sun,32)
  }
  group(0,0,0,time*.35,()=>{
   cyl(0,0,0,.66,.16,navy,12);cyl(0,.16,0,.34,1.25,steel,10);
   ball(0,1.34,0,.78,.78,.78,glow,12,8);cyl(0,1.29,0,.84,.1,paper,16);
   for(const s of [-1,1]){rod(s*.17,1.55,0,s*.84,2.28,0,.06,glow,5);box(s*.72,2.1,0,.18,.26,.18,ink)}
   ring(0,.02,0,1.18,.045,glow,28)
  })
 }
 if(missionType==='capture'){
  ring(0,.035,0,4.1,.31,canCapture()?0x68ffb0:0x4ce6ff,48);
  for(let i=0;i<4;i++)group(0,.04,0,PI/2*i,()=>{
   box(0,.35,4.05,.11,.7,.11,missionCapture>captureSeconds*.7?0x68ffb0:0x4ce6ff);
   box(0,.7,4.05,.4,.08,.08,paper)
  })
 }
 if(missionType==='escort'){
  const paint=escort.flash?0xff5745:sun;
  group(escort.x,0,escort.z,escort.yaw,()=>{
   box(0,.48,0,1.55,.46,2.66,ink);box(0,1.05,.8,1.52,.92,1.08,paint);
   box(0,1.21,.81,1.54,.39,1.1,navy);box(0,1.14,-.54,1.54,1.12,1.53,paint);
   for(const s of [-1,1]){
    box(.57*s,1.13,-1.32,.08,1.03,.04,paper);box(.57*s,.52,-1.35,.29,.13,.04,hot);
    for(const e of [-1,1])rod(.61*s,.32,e*.86,.87*s,.32,e*.86,.32,black,10);
    rod(.35*s,2.26+sin(time*4)*.07,0,0,1.98+sin(time*4)*.07,0,.065,aqua)
   }
  })
  const finish=escortPath[escortPath.length-1];ring(finish[0],.04,finish[1],2.1,.18,aqua)
 }
}
