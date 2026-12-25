// Combat is local. Enemies navigate a walkable grid and test the same cover as the player.
const blueprints=[
 {name:'潮汐连发器',role:'均衡',price:0,cap:24,delay:.124,damage:36,count:1,spread:0,reload:1.12,color:0x12d2eb,body:0xff6426,zoom:.47,kick:.82},
 {name:'珊瑚散射器',role:'散射',price:0,cap:7,delay:.59,damage:24,count:8,spread:.14,falloff:[7,16],reload:1.4,color:0xd15cff,body:0x9244e6,zoom:.47,kick:1.37},
 {name:'飞沫冲锋器',role:'冲锋',price:240,cap:34,delay:.067,damage:23,count:1,spread:0,falloff:[10,24],reload:.91,color:0x67ffbe,body:0x009875,zoom:.35,kick:.55},
 {name:'远帆精确器',role:'精确',price:420,cap:6,delay:.76,damage:112,count:1,spread:0,reload:1.78,color:0xffdb62,body:0x976243,zoom:1.75,kick:1.55},
 {name:'破浪重型器',role:'重型',price:580,cap:60,delay:.158,damage:53,count:1,spread:0,reload:2.62,color:0xff706c,body:0x8c3746,zoom:.4,kick:1.42}
];
let guns=blueprints;
// Front plane of the luminous strip, in bot-local coordinates. Also used by botMesh.
const visor={y:.24,z:.59,w:.82,h:.23};
const spreadAngle=(gun,ads)=>gun.spread*(1-.22*ads);
const levels=[
 {name:'轻松',damage:6,speed:6.1,pace:2.98,aim:.078},
 {name:'标准',damage:10,speed:8.4,pace:2.32,aim:.042},
 {name:'挑战',damage:14,speed:11.6,pace:1.94,aim:.019}
];
const waves=[['basic','basic','basic'],['quick','basic','basic','basic'],['quick','basic','basic','quick','basic'],['boss','quick','basic','basic','quick']];
const starts=[[0,-4.26],[-5.84,-3.55],[5.84,-3.55],[10,4],[-9.75,6],[1,7.6],[-12.5,-4.4],[12.5,-4.4],[0,16.65],[15.86,6.54],[-15.86,6.54],[-6.1,-15.26],[7.2,-15.3],[.2,-14]];
const flankStarts=[[-9.8,-14.7],[9.8,-14.7],[-6.6,8],[6.6,8]];
const dashTime=.42,strikeRadius=3.1,comboWindow=3.25;
const player={};
let mode='combat';
let state='ready',level=1,clock=0,wave=0,score=0,tags=0,hits=0,attempts=0,weakHits=0,streak=0,record=0,chain=0,chainTime=0,waiting=0,leave=0;
let bots=[],aids=[],bits=[],blobs=[],rays=[],marks=[],labels=[],shotsFrom=[],lastHit=null,flash=0,info='',infoTime=0;
const distance=(a,b)=>hypot(b.x-a.x,b.z-a.z);
function initPlayer(){
 Object.assign(player,{x:0,y:0,z:-14.55,yaw:0,pitch:.018,hp:100,vy:0,weapon:profile.primary,ammo:guns.map(g=>g.cap),
  cool:0,swap:0,ads:0,kick:0,muzzle:0,reload:0,reloadMax:0,stride:0,pace:0,shield:0,
  inVehicle:false,grounded:true,sprint:0,land:0,sway:0,tilt:0,oldWeapon:0,
  crouch:false,duck:0,slideTime:0,slideLock:0,slideYaw:0,vault:null,armor:0})
}
function view(){return player.inVehicle?chaseView():shoulderView(eyeView())}
function eyeView(){
 const p=player;
 return {x:p.x,y:p.y+eyeHeight(p)+sin(p.stride*2)*.022*p.pace*(1-p.ads*.8)-.045*p.land,z:p.z,yaw:p.yaw,
  pitch:p.pitch-.012*p.kick*(1-p.ads*.48),dist:0,zoom:(innerWidth<innerHeight?1.13:1.54)*(1+p.ads*guns[p.weapon].zoom-p.sprint*.046)}
}
function rectFree(x,z,r){
 if(abs(x)>bounds.x-r||abs(z)>bounds.z-r)return false;
 for(const a of cover)if(abs(x-a.x)<a.w+r&&abs(z-a.z)<a.d+r)return false;
 return true
}
function slide(o,dx,dz,r,isPlayer=false){
 const valid=(x,z)=>{
  if(isPlayer){
   if(abs(x)>bounds.x-r||abs(z)>bounds.z-r||groundAt(x,z,r)>o.y+.28)return false;
   if(coastalMap()&&nearCar(x,z,r))return false;
   if(onEscort()&&hypot(escort.x-x,escort.z-z)<1.3)return false;
   for(let b of bots)if(o.y<b.y+.8*b.size&&hypot(x-b.x,z-b.z)<.42+b.size*.52)return false
  }else if(!rectFree(x,z,r)||hypot(x-player.x,z-player.z)<1.36)return false;
  return true
 };
 if(valid(o.x+dx,o.z))o.x+=dx;
 if(valid(o.x,o.z+dz))o.z+=dz
}
// A horizontal margin sweeps the bot's footprint along its whole dash, including crate corners.
function trace(x,y,z,dx,dy,dz,limit=88,margin=0){
 let t=limit,axis=-1,normal=0;
 function bound(q,a,n){if(q>=0&&q<t){t=q;axis=a;normal=n}}
 const edgeX=bounds.x+(margin?-margin:.5),edgeZ=bounds.z+(margin?-margin:.55);
 if(dx>0)bound((edgeX-x)/dx,0,-1);else if(dx<0)bound((-edgeX-x)/dx,0,1);
 if(dz>0)bound((edgeZ-z)/dz,2,-1);else if(dz<0)bound((-edgeZ-z)/dz,2,1);
 if(dy<0)bound(-y/dy,1,1);
 let ix=1/(dx||1e-10),iy=1/(dy||1e-10),iz=1/(dz||1e-10);
 for(let a of cover){
  let tx=(a.x-x)*ix,ty=(a.h*.5-y)*iy,tz=(a.z-z)*iz,
   u=(a.w+margin)*abs(ix),v=a.h*.5*abs(iy),w=(a.d+margin)*abs(iz);
  let l=max(tx-u,ty-v,tz-w),r=min(tx+u,ty+v,tz+w);
  if(l>r||l>=t||r<0)continue;
  let k=l===tx-u?0:l===ty-v?1:2;
  // Clip the box against the sloped top. Bots and vehicles reserve the entire lane.
  if(a.rise&&!margin){
   const slope=a.rise*a.h/(2*a.d),offset=y-a.h*.5-slope*(z-a.z),rate=dy-dz*slope;
   if(rate<0){
    if(-offset/rate>l){l=-offset/rate;k=1}
   }else if(offset+rate*l>0)continue;
   if(l>r)continue
  }
  bound(l,k,[dx,dy,dz][k]>0?-1:1)
 }
 return {t,axis,normal}
}
function clearLine(a,y,b,h){
 const dx=b.x-a.x,dz=b.z-a.z;
 return trace(a.x,y,a.z,dx,h-y,dz,1.001).t>=1
}
const gridW=103,gridH=103,walkable=new Uint8Array(gridW*gridH),cost=new Int16Array(gridW*gridH);
const gridX=(gridW-1)/2,gridZ=(gridH-1)/2;
function buildNav(){
 for(let i=0;i<cost.length;i++)walkable[i]=rectFree(i%gridW-gridX,floor(i/gridW)-gridZ,1.02)?1:0
}
function cell(o){return (Math.round(o.z)+gridZ)*gridW+Math.round(o.x)+gridX}
function route(){
 let start=cell(player),best=Infinity;
 if(!walkable[start])for(let i=0;i<cost.length;i++)if(walkable[i]){
  let d=hypot(i%gridW-gridX-player.x,floor(i/gridW)-gridZ-player.z);if(d<best){best=d;start=i}
 }
 cost.fill(9999);cost[start]=0;
 let line=[start];
 for(let i=0;i<line.length;i++)for(let off of [-1,1,-gridW,gridW]){
  let n=line[i]+off;
  if(walkable[n]&&cost[n]===9999){cost[n]=cost[line[i]]+1;line.push(n)}
 }
}
function seek(b){
 let c=cell(b),choice=-1,d=Infinity;
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
  let n=c+i+j*gridW;if(!walkable[n])continue;
  let x=n%gridW-gridX,z=floor(n/gridW)-gridZ;
  if(abs(x-b.x)>2.6||abs(z-b.z)>2.6||!rectFree((x+b.x)*.5,(z+b.z)*.5,b.size*.54))continue;
  let v=cost[n]+hypot(x-b.x,z-b.z)*.23;
  if(v<d){choice=n;d=v}
 }
 if(choice===-1)return player;
 return {x:choice%gridW-gridX,z:floor(choice/gridW)-gridZ}
}
// Aim the guard at the centre and runners at opposite flanks relative to the player's view.
function approachPoint(available,side){
 const p=player;
 let best=Infinity,index=0;
 for(let i=0;i<available.length;i++){
  const o=available[i],bearing=angle(p.yaw,atan2(o.x-p.x,o.z-p.z));
  const rank=abs(distance(p,o)-11)+abs(angle(bearing,side*1.28))*6+(clearLine(o,1.4,p,p.y+1.23)?0:6);
  if(rank<best){best=rank;index=i}
 }
 return index
}
function spawn(){
 bots=[];blobs=[];waiting=0;route();
 let flank=wave%2?1:-1;
 const locations=isRaid()?raidSpawns:onEscort()?escortSpawns:starts.concat(flankStarts);
 let available=locations.map(([x,z])=>({x,z})).filter(o=>distance(o,player)>7.25&&rectFree(o.x,o.z,.9)&&(!coastalMap()||!nearCar(o.x,o.z,1))&&(!onEscort()||distance(o,escort)>5));
 const focus=onEscort()?escort:player;
 if(wave>0||onEscort()||isRaid())available.sort((a,b)=>distance(a,focus)-distance(b,focus));
 for(let [id,type] of waves[wave].entries()){
  const boss=type==='boss',quick=type==='quick',size=boss?1.51:quick?.9:1.04,hp=boss?650:quick?64:wave<2?90:106;
  const index=boss||quick?approachPoint(available,boss?0:flank):min(available.length-1,id%3);
  const loc=wave===0&&!onEscort()&&!isRaid()?{x:starts[id][0],z:starts[id][1]}:available[index];
  available=available.filter(o=>distance(o,loc)>2.5);
  bots.push({...loc,id,boss,quick,size,hp,max:hp,face:atan2(player.x-loc.x,player.z-loc.z),
   attacksConvoy:onEscort()&&!boss&&id%2===0,dash:null,strike:null,specialDelay:boss?.38:.48+id*.18,
   y:boss?1.73:1.381,flash:0,tell:0,delay:1.33+id*.47,strafe:id%2?1:-1,turn:1.45+Math.random()*1.2})
  if(quick)flank*=-1
 }
 if(state==='active'){
  announce(isRaid()&&!wave?'橙点搜箱 · 绿圈撤离 · 失败丢失背包':wave===1?'第 2 波  ·  留意粉色突进路线':wave===3?'港口守卫出动':'第 '+(wave+1)+' 波  ·  '+bots.length+' 台巡逻机',1.75);
  player.shield=.91
 }
}
function announce(t,seconds=1.25){info=t;infoTime=seconds}
function coastalMap(){return mode==='free'||(state!=='ready'&&missionType!=='waves')}
function resetSession(next){
 mode=next;
 if(currentMap!==mapName()){stage();buildNav()}
 initPlayer();score=tags=hits=attempts=weakHits=streak=chain=chainTime=wave=clock=flash=leave=waiting=infoTime=0;
 resetPack();
 lastHit=null;bots=[];blobs=[];aids=[];rays=[];marks=[];bits=[];labels=[];shotsFrom=[]
}
function startRun(type=missionType){
 state='active';missionStart(type);resetSession('combat');
 if(coastalMap())initVehicle(onEscort());
 if(isRaid())startRaid();
 spawn();beginInput()
}
function backToMenu(){
 state='ready';finishInput();resetSession('combat');spawn();screenState()
}
function endRun(win){
 if(state!=='active')return;
 state=win?'win':'lose';if(win)score+=500+player.hp*3;
 settleRun(win);
 if(score>record){record=score;try{localStorage.setItem(recordKey(),String(record))}catch{}}
 finishInput();screenState()
}
function jump(){
 const p=player;
 if(state!=='active'||p.inVehicle||!p.grounded||p.vault)return;
 p.crouch=false;p.slideTime=0;p.vault=vaultAhead();p.grounded=false;p.vy=p.vault?0:5.6;
 if(p.vault){p.sprint=0;play('tap',.3,.8)}
}
function reload(){
 let p=player,g=guns[p.weapon];
 if(state!=='active'||p.inVehicle||p.reload||p.ammo[p.weapon]>=g.cap||p.swap>0)return;
 p.reloadMax=p.reload=g.reload;play('load',.64)
}
function switchGun(n){
 let p=player;
 if(n===undefined){
  n=p.weapon;
  do{n=(n+1)%guns.length}while(!ownsWeapon(n))
 }
 if(state!=='active'||p.inVehicle||n===p.weapon||p.swap>.08)return;
 if(!ownsWeapon(n)){announce('未解锁 · 在武器库购买或带出战利品');return}
 p.reload=0;p.oldWeapon=p.weapon;p.weapon=n;p.swap=.26;p.cool=.21;p.kick=0;p.muzzle=0;play('tap',.33)
}
function splatter(x,y,z,c,n=8){
 for(let i=0;i<n;i++){
  const a=TAU*Math.random(),v=.87+Math.random()*3.28;
  bits.push({x,y,z,dx:sin(a)*v,dz:cos(a)*v,dy:Math.random()*5.21-.06,s:.039+Math.random()*.102,ttl:.19+Math.random()*.35,c})
 }
 if(bits.length>200)bits.splice(0,bits.length-200)
}
function stamp(x,y,z,h,c,r){
 if(h.axis<0||y>5.84||abs(x)>bounds.x+.33||abs(z)>bounds.z+.45)return;
 const ramp=h.axis===1&&ramps.find(a=>abs(x-a.x)<=a.w&&abs(z-a.z)<=a.d&&abs(rampHeight(a,z)-y)<.01);
 marks.push({x:x+(h.axis===0?h.normal*.085:0),y:h.axis===1?y+.036:y,z:z+(h.axis===2?h.normal*.085:0),axis:h.axis,c,r,slope:ramp?ramp.rise*ramp.h/(2*ramp.d):0});
 if(marks.length>100)marks.shift()
}
function down(b,weak){
 const i=bots.indexOf(b);if(i<0)return;
 bots.splice(i,1);tags++;chain=chainTime>0?chain+1:1;chainTime=comboWindow;
 streak=max(streak,chain);const add=(b.boss?450:100)+min(chain-1,5)*25;
 score+=add;labels.push({x:b.x,y:b.y+.56*b.size,z:b.z,text:(weak?'精准击退':'击退')+'  +'+add,life:.88,color:weak?'#ffdd50':'#69ffe2'});
 splatter(b.x,b.y,b.z,b.boss?0x9d73fd:0xff9e29,26);marks.push({x:b.x,y:.026,z:b.z,axis:1,r:.83,c:seafoam});
 const color=b.boss?0x9847ee:b.quick?0xf43872:hot;
 for(let j=0;j<7;j++){
  const a=j*TAU/7+b.face;
  bits.push({panel:true,x:b.x+sin(a)*.25,y:b.y,z:b.z+cos(a)*.25,dx:sin(a)*2.4,dy:1.4+j*.45,dz:cos(a)*2.4,
   ttl:.68+j*.036,s:.26*b.size,c:j%3?color:ink,spin:a})
 }
 if(tags%3===0||player.hp<54&&aids.length<2)aids.push({x:b.x,z:b.z});
 if(b.boss&&bots.length)announce('港口守卫已击退',1.3);
 if(!bots.length){
  blobs=[];
  if(missionType!=='waves'){
   if(wave<waves.length-1){waiting=2.05;announce('下一批巡逻机即将抵达',1.6)}
   else announce('区域安全，继续完成目标',2);
   return
  }
  waiting=2.33;player.reload=0;
  if(wave===waves.length-1){leave=.87;announce('码头安全',.87)}
  else {player.hp=min(100,player.hp+22);player.ammo=guns.map(g=>g.cap);announce('本波完成 · 生命与弹药已补给',2.2)}
 }
}
function intersect(b,c,dx,dy,dz){
 const X=b.x-c.x,Y=b.y-c.y,Z=b.z-c.z;
 let best=100;
 for(let [offset,r] of [[.179,.688],[-.365,.506]]){
  let y=Y+offset*b.size,R=r*b.size+(touch?.12:level===0?.055:0);
  let dot=X*dx+y*dy+Z*dz,det=dot*dot-X*X-y*y-Z*Z+R*R;
  if(det>=0&&dot>0)best=min(best,dot-sqrt(det))
 }
 return best
}
function hitsVisor(b,c,dx,dy,dz,limit){
 const s=sin(b.face),co=cos(b.face),forward=dx*s+dz*co;
 if(forward>=0)return false;
 const x=c.x-b.x,z=c.z-b.z,t=(visor.z*b.size-x*s-z*co)/forward;
 if(t<0||t>=limit)return false;
 const lateral=(x+dx*t)*co-(z+dz*t)*s,vertical=c.y+dy*t-b.y-visor.y*b.size;
 const margin=touch?.045:0;
 return abs(lateral)<=visor.w*.5*b.size+margin&&abs(vertical)<=visor.h*.5*b.size+margin
}
function pelletDamage(g,t,weak){
 let damage=g.damage*(weak?1.5:1);
 if(g.falloff){
  const [near,far]=g.falloff;
  damage*=1-.6*clamp((t-near)/(far-near),0,1)
 }
 return Math.round(damage)
}
function fire(){
 let p=player,w=p.weapon,g=guns[w];
 if(state!=='active'||p.inVehicle||p.cool>0||p.reload>0||p.swap>0||waiting>0&&missionType==='waves'||leave>0)return;
 if(!p.ammo[w]){reload();return}
 p.ammo[w]--;p.cool=g.delay;
 shootPaint(firingView(),g,false);
 p.kick=g.kick;p.muzzle=.084;play('pop',.58,[1,.76,1.25,.65,.8][w]);
 if(!p.ammo[w]&&(!waiting||missionType!=='waves'))reload()
}
// Both the roof turret and hand-held markers use the same nearest-hit and scoring rules.
function paintTarget(c,dx,dy,dz){
 const h=trace(c.x,c.y,c.z,dx,dy,dz);
 let t=h.t,victim=null;
 for(const b of bots){
  const d=intersect(b,c,dx,dy,dz);
  if(d<t){victim=b;t=d}
 }
 const plate=mode==='free'?plateHit(c,dx,dy,dz,t):null;
 const objective=missionBeaconHit(c,dx,dy,dz,t);
 if(plate)t=plate.t;
 if(objective)t=objective.t;
 return {h,t,victim,plate,objective}
}
function shootPaint(c,g,mounted){
 const p=player,shots=new Map(),spread=spreadAngle(g,p.ads),targets=new Set();
 const s=sin(c.yaw),co=cos(c.yaw),side=mounted?0:.12*(1-p.ads);
 let beaconDamage=0;attempts+=g.count;
 for(let j=0;j<g.count;j++){
  let rotation=j*2.4,r=spread*sqrt(j/g.count),ang=c.yaw+cos(rotation)*r,phi=c.pitch+sin(rotation)*r;
  const dx=sin(ang)*cos(phi),dy=-sin(phi),dz=cos(ang)*cos(phi);
  const {h,t,victim,plate,objective}=paintTarget(c,dx,dy,dz);
  let x=c.x+t*dx,y=c.y+t*dy,z=c.z+t*dz;
  if(objective){
   hits++;beaconDamage+=pelletDamage(g,t,false);splatter(x,y,z,aqua,5)
  }else if(plate){
   hits++;targets.add(plate.target);splatter(x,y,z,g.color,6)
  }else if(victim){
   const weak=hitsVisor(victim,c,dx,dy,dz,h.t);
   hits++;if(weak)weakHits++;
   const hit=shots.get(victim)||{damage:0,weak:false};
   hit.damage+=pelletDamage(g,t,weak);if(weak)hit.weak=true;
   shots.set(victim,hit);splatter(x,y,z,weak?sun:g.color,weak?7:4)
  }else if(t<80){stamp(x,y,z,h,g.color,mounted?.38:g.count>1?.16:.22);splatter(x,y,z,g.color,mounted?9:g.count>1?2:4)}
  const offset=mounted?min(t,1.35):.53;
  rays.push({x:c.x+co*side+dx*offset,y:c.y+(mounted?dy*offset:-.098),z:c.z-s*side+dz*offset,tx:x,ty:y,tz:z,c:g.color,ttl:.084})
 }
 if(beaconDamage)missionDamageBeacon(beaconDamage);
 for(const target of targets){target.down=1.65;targetsHit++}
 let precision=false,kill=targets.size>0;
 for(let [b,{damage,weak}] of shots){
  b.hp-=damage;b.flash=.102;b.weakFlash=weak;
  if(weak)precision=true;
  // A single floating label per target keeps automatic fire readable.
  labels=labels.filter(l=>l.bot!==b);
  if(b.hp<=0){down(b,weak);kill=true}
  else labels.push({bot:b,x:b.x,y:b.y+.84*b.size,z:b.z,text:(weak?'弱点  ':'')+damage,life:.52,color:weak?'#ffdd50':'#fff'})
 }
 if(shots.size||targets.size||beaconDamage){
  const duration=kill?.27:precision?.19:.135;
  lastHit={weak:precision,kill,duration,life:duration};
  play('tap',precision?.58:.41,precision?1.55:1.08);
  if(kill)play('bonus',.34,precision?1.18:1)
 }
}
function hurtPlayer(damage,direction){
 const p=player;
 if(p.shield>0)return;
 if(p.inVehicle&&!vehicle.disabled){
  damageVehicle(damage);p.shield=.38;flash=.21;
  if(direction!==undefined)shotsFrom.push({a:direction,ttl:1.23});
  return
 }
 const absorbed=min(p.armor,damage);p.armor-=absorbed;
 p.hp=max(0,p.hp-damage+absorbed);p.shield=.38;flash=.32;play('tap',.66,.69);
 if(direction!==undefined)shotsFrom.push({a:direction,ttl:1.23});
 if(!p.hp)endRun(false)
}
function enraged(b){return b.boss&&b.hp<=b.max*.5}
function inStrike(zone){
 const base=zone.y||0,ground=groundAt(player.x,player.z,.38);
 return hypot(distance(player,zone),ground-base)<=strikeRadius&&clearLine(zone,base+.35,player,ground+.35)
}
function updateStrike(b,dt){
 const zone=b.strike;
 zone.left-=dt;
 if(zone.left<=0){
  b.strike=null;b.specialDelay=enraged(b)?2.6:4.6;b.delay=.7;
  stamp(zone.x,zone.y||0,zone.z,{axis:1},cherry,1.42);
  splatter(zone.x,(zone.y||0)+.14,zone.z,cherry,42);play('pop',.64,.55);
  if(inStrike(zone))hurtPlayer(levels[level].damage*2)
 }
}
function planDash(b,d){
 // Choose a clear diagonal lane before signalling it. Never steer toward a moving player mid-dash.
 const offset=d>9?.88:1.34;
 let best=null,length=1.6;
 for(const side of [b.strafe,-b.strafe]){
  const a=b.face+side*offset,dx=sin(a),dz=cos(a);
  const dist=trace(b.x,.5,b.z,dx,0,dz,5.33,b.size*.58).t-.05;
  const nearest=clamp((player.x-b.x)*dx+(player.z-b.z)*dz,0,dist);
  if(dist<=length||hypot(b.x+dx*nearest-player.x,b.z+dz*nearest-player.z)<1.5)continue;
  length=dist;
  best={x:b.x,z:b.z,dx:dx*dist,dz:dz*dist,windup:.61-level*.08,elapsed:0}
 }
 return best
}
function updateDash(b,dt){
 const dash=b.dash;
 if(dash.windup>0){
  dash.windup=max(0,dash.windup-dt);
  if(!dash.windup)play('pop',.2,1.6);
  return
 }
 dash.elapsed+=dt;
 const t=min(1,dash.elapsed/dashTime),x=dash.x+dash.dx*t,z=dash.z+dash.dz*t;
 const free=rectFree(x,z,b.size*.58)&&hypot(x-player.x,z-player.z)>=1.36;
 if(free){b.x=x;b.z=z;b.face=atan2(player.x-x,player.z-z)}
 if(!free||t===1){b.dash=null;b.delay=.14;b.specialDelay=3.5;b.strafe*=-1}
}
function enemyShot(b){
 let x=b.x,y=b.y+.025,z=b.z,levelData=levels[level];
 const target=b.attacksConvoy?escort:player;
 const pitch=atan2(target.y+(target===player?eyeHeight(player)*.76:1.19)-y,distance(b,target)),v=levelData.speed*(b.quick?1.2:1);
 let a=atan2(target.x-b.x,target.z-b.z)+(Math.random()-.5)*levelData.aim*2;
 for(let i of (enraged(b)?[-2,-1,0,1,2]:b.boss?[-1,0,1]:[0])){
  let phi=a+i*.185;
  blobs.push({x,y,z,dx:sin(phi)*v*cos(pitch),dy:sin(pitch)*v,dz:cos(phi)*v*cos(pitch),ttl:5.4,damage:levelData.damage+(b.boss?3:0)})
 }
 if(distance(player,b)<17)play('pop',.13,.71)
}
function updateBots(dt){
 const L=levels[level];
 for(let b of bots){
  const p=b.attacksConvoy?escort:player;
  b.y=(b.boss?1.84:1.393)+.118*sin(clock*2.89+b.id);
  const clear=clearLine(b,b.y,p,p.y+(p===player?eyeHeight(p)*.78:1.23)),d=distance(p,b);
  b.flash=max(0,b.flash-dt);b.turn-=dt;b.delay=max(0,b.delay-dt);
  b.face=atan2(p.x-b.x,p.z-b.z);
  if(b.strike){updateStrike(b,dt);if(state!=='active')return;continue}
  if(b.dash){updateDash(b,dt);continue}
  b.specialDelay=max(0,b.specialDelay-dt);
  if((b.boss||b.quick)&&!b.tell&&clear&&d<=25&&!b.specialDelay){
   if(b.boss){
    const duration=1.64-level*.18;
    b.strike={x:p.x,y:groundAt(p.x,p.z,.38),z:p.z,left:duration,duration};
    play('tap',.6,.63);continue
   }
   if(b.quick&&d<19){
    b.dash=planDash(b,d);b.specialDelay=.7;
    if(b.dash){play('tap',.32,1.8);continue}
   }
  }
  if(b.turn<0){b.turn=1.21+Math.random()*1.81;b.strafe*=-1}
  let dir=clear?p:seek(b),a=atan2(dir.x-b.x,dir.z-b.z);
  let range=b.quick?5.3:b.boss?10.5:8;
  let speed=(b.quick?3.24:b.boss?1.27:1.97)*(.86+level*.135);
  let f=clear?clamp((d-range)*.46,-.67,1):1,side=clear?b.strafe*(d<15?.65:.24):0;
  let dx=(sin(a)*f+cos(a)*side)*speed,dz=(cos(a)*f-sin(a)*side)*speed;
  for(const u of bots)if(b!==u){
   const dd=distance(b,u)||.01,gap=b.size+u.size+.29-dd;
   if(gap>0){dx+=2.4*(b.x-u.x)*gap/dd;dz+=2.4*(b.z-u.z)*gap/dd}
  }
  if(!b.tell&&clock>(level===2?.59:1.52))slide(b,dx*dt,dz*dt,b.size*.58);
  if(!clear||d>25)b.tell=0;
  else if(b.tell){
   b.tell=max(0,b.tell-dt);
   if(!b.tell){enemyShot(b);b.delay=(L.pace+Math.random()*.52)*(enraged(b)?.42:b.boss?.55:b.quick?.81:1)}
  }else if(!b.delay)b.tell=.62-level*.071;
 }
}
function advance(dt){
 clock+=dt;const p=player;
 for(let key of ['cool','kick','muzzle','swap','shield'])p[key]=max(0,p[key]-dt*(key==='kick'?7.9:1));
 if(lastHit&&(lastHit.life-=dt)<=0)lastHit=null;
 chainTime=max(0,chainTime-dt);flash=max(0,flash-dt);infoTime=max(0,infoTime-dt);
 if(p.reload>0){
  p.reload=max(0,p.reload-dt);
  if(p.reload<=.21*p.reloadMax&&p.reload+dt>.21*p.reloadMax)play('tap',.38,1.42);
  if(!p.reload)p.ammo[p.weapon]=guns[p.weapon].cap
 }
 const aiming=input.ads&&!p.reload&&!p.swap&&!p.inVehicle&&!p.vault;
 p.land=max(0,p.land-dt*5);p.sway*=Math.exp(-dt*12);p.tilt*=Math.exp(-dt*12);
 p.ads=lerp(p.ads,aiming?1:0,min(1,dt*14));
 const horizontal=(+held('ArrowRight')-held('ArrowLeft'))*dt*(aiming?.79:1.95);
 const vertical=(+held('ArrowDown')-held('ArrowUp'))*dt*1.11;
 if(p.inVehicle){if(horizontal||vertical)aimCannon(horizontal,vertical)}
 else{p.yaw+=horizontal;p.pitch=clamp(p.pitch+vertical,-1.1,1.14)}
 if(mode==='free')for(const plate of plates)plate.down=max(0,plate.down-dt);
 if(coastalMap())serviceVehicle(dt);
 if(p.inVehicle){
  vehicleAdvance(dt);
  if(input.fire||input.tap||held('KeyJ'))vehicleFire();
  input.tap=false
 }else if(!leave)moveRanger(dt);
 if(waiting>0&&!leave){
  waiting=max(0,waiting-dt);if(!waiting){wave++;spawn()}
 }
 if(leave>0){leave-=dt;if(leave<=0){endRun(true);return}}
 if(mode==='combat'&&floor(clock*3)!==floor((clock-dt)*3))route();
 missionAdvance(dt);
 if(state!=='active')return;
 updateBots(dt);
 if(state!=='active')return;
 for(let o of blobs){
  let h=trace(o.x,o.y,o.z,o.dx,o.dy,o.dz,dt+.001);
  let t=min(dt,h.t);o.x+=o.dx*t;o.y+=o.dy*t;o.z+=o.dz*t;o.ttl-=dt;
  if(h.t<=dt){stamp(o.x,o.y,o.z,h,cherry,.24);splatter(o.x,o.y,o.z,cherry);o.ttl=0}
  else if(onEscort()&&distance(escort,o)<1.05&&o.y>0&&o.y<1.75){
   o.ttl=0;hurtEscort(o.damage);if(state!=='active')return
  }else if((p.inVehicle?nearCar(o.x,o.z,0):distance(p,o)<.465)&&o.y>p.y+.03&&o.y<p.y+eyeHeight(p)+.397){
   o.ttl=0;
   hurtPlayer(o.damage,atan2(-o.dx,-o.dz));
   if(state!=='active')return
  }
 }
 for(let a of aids)if(!p.inVehicle&&p.y<1.25&&p.hp<100&&distance(p,a)<1.33&&!a.used){p.hp=min(100,p.hp+30);a.used=true;play('bonus',.46);announce('拾取补给 · 恢复生命',1.18)}
 for(let b of bits){
  b.ttl-=dt;b.dy-=dt*(b.panel?16:10);b.x+=b.dx*dt;b.y+=b.dy*dt;b.z+=b.dz*dt;
  if(b.panel){
   b.spin+=dt*11;
   if(b.y<.09){b.y=.09;b.dy=abs(b.dy)*.38;b.dx*=.6;b.dz*=.6}
  }else if(b.y<0)b.ttl=0
 }
 for(let b of rays)b.ttl-=dt;
 for(let b of labels){b.life-=dt;b.y+=dt*1.05}
 for(let b of shotsFrom)b.ttl-=dt;
 bits=bits.filter(x=>x.ttl>0);blobs=blobs.filter(x=>x.ttl>0);rays=rays.filter(x=>x.ttl>0);
 labels=labels.filter(x=>x.life>0);aids=aids.filter(x=>!x.used);shotsFrom=shotsFrom.filter(x=>x.ttl>0)
}
