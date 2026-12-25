// Stance changes affect the camera, bot aim and projectile collision together.
let thirdPerson=false;
const eyeHeight=p=>1.57-.56*p.duck-.26*min(1,p.slideTime*9);
function toggleView(){
 if(state!=='active'||player.inVehicle)return;
 thirdPerson=!thirdPerson;announce(thirdPerson?'第三人称 · 开镜精瞄':'第一人称',.9)
}
function lowerStance(){
 const p=player;
 if(state!=='active'||p.inVehicle||p.vault||p.slideTime)return;
 if(p.grounded&&p.sprint>.48&&!p.slideLock){
  p.slideTime=.64;p.slideLock=1.65;p.slideYaw=p.yaw;p.crouch=false;
  play('load',.22,1.45)
 }else p.crouch=!p.crouch
}
function vaultAhead(){
 const p=player,dx=sin(p.yaw),dz=cos(p.yaw);
 // Sample the whole footprint rather than moving to an unchecked point behind a wall.
 let top=p.y,met=false;
 for(let i=1;i<=26;i++){
  const x=p.x+dx*i*.1,z=p.z+dz*i*.1,h=groundAt(x,z,.38);
  if(abs(x)>bounds.x-.38||abs(z)>bounds.z-.38||h>p.y+2.2||h<p.y-.3)return null;
  if(coastalMap()&&nearCar(x,z,.38)||onEscort()&&hypot(escort.x-x,escort.z-z)<1.4)return null;
  if(!met&&i>9)return null;
  if(h>p.y+.3){met=true;top=max(h,top)}
  if(!met)continue;
  if((top-p.y>1.4&&groundAt(x,z)===top&&i>=10)||(h<=p.y+.1&&i>=12)){
   if(bots.some(b=>h<b.y+.7&&hypot(b.x-x,b.z-z)<1.3))return null;
   return {x:p.x,y:p.y,z:p.z,toX:x,toY:h,toZ:z,top:top+.16,progress:0}
  }
 }
 return null
}
function moveRanger(dt){
 const p=player;
 p.slideLock=max(0,p.slideLock-dt);p.slideTime=max(0,p.slideTime-dt);
 p.duck=lerp(p.duck,p.crouch||p.slideTime?1:0,min(1,dt*17));
 if(p.vault){
  const v=p.vault,t=v.progress=min(1,v.progress+dt/.58),along=clamp((t-.28)/.48,0,1);
  p.x=lerp(v.x,v.toX,along);p.z=lerp(v.z,v.toZ,along);
  p.y=t<.28?lerp(v.y,v.top,t/.28):lerp(v.top,v.toY,clamp((t-.76)/.24,0,1));
  if(t===1){p.vault=null;p.grounded=true;p.land=.55}
  input.tap=false;return
 }
 const u=+held('KeyW')-held('KeyS')+input.z,v=+held('KeyD')-held('KeyA')+input.x;
 const firing=input.fire||held('KeyJ')||input.tap,aiming=input.ads&&!p.reload&&!p.swap;
 const running=!p.crouch&&!p.slideTime&&!aiming&&!firing&&!p.reload&&!p.swap&&u>.3&&(held('ShiftLeft')||held('ShiftRight')||input.z>.94);
 const n=hypot(u,v),speed=(p.crouch?2.45:aiming?3.5:running?8.35:5.89)*dt/max(n,1);
 p.sprint=lerp(p.sprint,running?1:0,min(1,dt*(running?9:24)));
 const stride=p.stride;
 p.pace=lerp(p.pace,p.grounded?min(1,n):0,min(1,dt*13));
 if(p.slideTime){
  const d=dt*(3.5+11*p.slideTime);
  slide(p,sin(p.slideYaw)*d,cos(p.slideYaw)*d,.38,true)
 }else{
  p.stride+=min(1,n)*dt*(running?13:p.crouch?6.4:9.6);
  slide(p,(sin(p.yaw)*u+cos(p.yaw)*v)*speed,(cos(p.yaw)*u-sin(p.yaw)*v)*speed,.38,true)
 }
 const ground=groundAt(p.x,p.z,.38);
 p.vy-=15.9*dt;p.y+=p.vy*dt;
 p.grounded=p.vy<=0&&p.y<=ground+(p.grounded?.25:0);
 if(p.grounded){
  if(p.vy<-3){p.land=min(1,-p.vy/9);play('tap',.26,.61)}
  else if(!p.crouch&&floor(stride/PI)!==floor(p.stride/PI))play('tap',running?.11:.068,ground>.2?1.3:.74);
  p.vy=0;p.y=ground
 }
 if(firing)fire();input.tap=false
}
function shoulderView(eye){
 if(!thirdPerson||player.ads>.55||state==='ready')return eye;
 const s=sin(eye.yaw),c=cos(eye.yaw),back=3.55*cos(eye.pitch),offset=min(.92,innerWidth/innerHeight*.89);
 const dx=-s*back+c*offset,dz=-c*back-s*offset,dy=.52+3.55*sin(eye.pitch);
 const amount=max(0,trace(eye.x,eye.y,eye.z,dx,dy,dz,1.04,.16).t-.04);
 if(amount<.28)return eye;
 const x=eye.x+dx*amount,y=eye.y+dy*amount,z=eye.z+dz*amount;
 const lookX=eye.x+sin(eye.yaw)*cos(eye.pitch)*12-x,lookZ=eye.z+cos(eye.yaw)*cos(eye.pitch)*12-z;
 return {...eye,x,y,z,yaw:atan2(lookX,lookZ),pitch:atan2(y-eye.y+sin(eye.pitch)*12,hypot(lookX,lookZ)),shoulder:true}
}
// Converge on the camera's target, but fire from the avatar so cover still blocks the shot.
function firingView(){
 const c=view();if(!c.shoulder)return c;
 const o=eyeView(),dx=sin(c.yaw)*cos(c.pitch),dy=-sin(c.pitch),dz=cos(c.yaw)*cos(c.pitch);
 const {t}=paintTarget(c,dx,dy,dz),x=c.x+t*dx-o.x,y=c.y+t*dy-o.y,z=c.z+t*dz-o.z;
 if(x*dx+y*dy+z*dz<=0)return o;
 return {...o,yaw:atan2(x,z),pitch:atan2(-y,hypot(x,z))}
}
function rangerMesh(p){
 const crouch=p.duck,sliding=min(1,p.slideTime*9),walk=sin(p.stride)*p.pace*(1-sliding);
 const hip=.86-.4*crouch-.15*sliding,lean=.12*p.sprint+.32*crouch+(p.vault?.36:0);
 const coat=0x16716e,cloth=0x253646,armor=0x172b35,accent=0xffab30;
 group(p.x,p.y,p.z,p.yaw,()=>{
  for(const s of [-1,1]){
   const knee=.4-.21*crouch+.1*max(0,walk*s),foot=.32*walk*s+.66*sliding+(p.vault?.3:0);
   const lift=.13*max(0,walk*s)+(p.vault?.18:0);
   rod(.14*s,hip,0,.17*s,knee,.16+.48*foot,.137,cloth,7);
   rod(.17*s,knee,.16+.48*foot,.18*s,.13+lift,foot,.112,ink,7);
   box(.17*s,knee,.23+.48*foot,.213,.2,.14,armor);
   box(.18*s,.09+lift,foot+.047,.213,.18,.36,armor)
  }
  group(0,hip,0,0,()=>{
   box(0,.29,0,.56,.63,.36,coat);box(0,.29,-.05,.58,.43,.4,armor);
   box(0,.32,-.295,.48,.53,.23,0x375360);box(0,.38,-.421,.41,.115,.028,accent);
   for(const i of [-1,1])box(i*.17,.3,-.43,.045,.44,.039,ink);
   box(0,.19,-.43,.28,.13,.04,steel);box(0,.19,-.458,.16,.026,.01,aqua);
   ball(0,.765,.045,.23,.236,.225,cloth,10,6);box(0,.78,.175,.415,.122,.192,aqua);
   cyl(0,.83,.04,.251,.14,ink,12,.185);box(0,.85,.196,.468,.044,.199,accent);
   for(const s of [-1,1]){
    const grip=s===1?.26:.6;
    rod(.31*s,.46,0,.4*s,.2,.17,.115,coat,7);
    rod(.4*s,.2,.17,.24,.34,grip,.093,cloth,7);ball(.24,.34,grip,.09,.09,.09,armor)
   }
   group(.26,.41,.29,0,()=>{
    box(0,0,.18,.145,.16,.57,armor);box(0,.06,.29,.16,.07,.28,guns[p.weapon].color);
    rod(0,0,.37,0,0,.75,.061,steel);box(0,-.14,.16,.1,.22,.13,black);
    if(p.muzzle>0)ball(0,0,.82,.13,.13,.19,sun)
   },-p.pitch-.5*p.sprint-(p.reload?.55:0))
  },lean)
 })
}
