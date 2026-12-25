// Avatar meshes and first-person view model. The camera-space pass keeps the blaster clear of walls.
function botMesh(b,time){
 const k=b.size,t=time*3.8+b.id,a=b.face;
 const tint=b.flash>0?(b.weakFlash?0xffd644:0xffeddb):b.boss?(enraged(b)?0xe43797:0x9847ee):b.quick?0xf43872:0xf7502c;
 const glow=b.strike?0xff2a50:b.dash?0xff8ded:b.tell>0?0xffff9c:0xffda41;
 group(b.x,b.y,b.z,a,()=>{
  const parent=transform;transform=(x,y,z)=>parent(x*k,y*k,z*k);
  // Twin thrusters, armored torso and an illuminated visor.
  cyl(0,-.71,0,.282,.28,navy,8,.389);
  cyl(0,-.79,0,.248,.099,0xffbd26,8,.304);
  cyl(0,-.69,0,.401,.73,tint,10,.523,.79);
  box(0,-.251,.374,.47,.346,.119,ink);box(0,-.256,.439,.273,.143,.032,glow);
  ball(0,.239,0,.636,.598,.568,tint,10,7);
  box(0,visor.y,visor.z-.215,1.01,.454,.39,black);
  box(0,visor.y,visor.z-.025,visor.w,visor.h,.05,b.tell?0xff3916:0xffb22c);
  const lens=(x,y)=>pt(x,visor.y+y,visor.z+.003);
  face([lens(-.144,0),lens(0,.111),lens(.144,0),lens(0,-.111)],paper,1.22,true);
  for(let s of [-1,1])box(s*.325,visor.y,visor.z+.004,.028,visor.h,.012,ink);
  box(0,.611,.376,.375,.139,.118,paper);
  for(let s of [-1,1]){
   box(s*.574,.196,.035,.144,.372,.363,navy);
   group(s*.637,-.299+.069*sin(t+s),0,.115*s,()=>{
    ball(0,.024,-.052,.237,.226,.281,tint,7,4);
    box(0,-.082,.209,.309,.302,.52,ink);
    rod(0,-.07,.318,0,-.07,.684,.135,steel,8);
    rod(0,-.07,.568,0,-.07,.738,.152,tint,8);
    rod(0,-.07,.736,0,-.07,.754,.105,b.tell>0?paper:black,8);
   });
   if(b.boss){
    rod(s*.386,.617,0,.794*s,1.036,-.12,.12,sun,6,.049);
    box(s*.783,-.19,-.281,.318,.851,.326,navy);
    box(s*.783,.22,-.281,.339,.19,.359,b.strike?paper:sun);
    if(b.strike){
     const r=.13+.09*(1-b.strike.left/b.strike.duration);
     ball(s*.783,.52,-.281,r,r,r,cherry,8,4)
    }
   }
   if(b.quick){
    rod(s*.48,.25,-.1,s*1.03,.56,-.37,.16,tint,5,.026);
    rod(s*.49,.25,-.06,s*.96,.52,-.29,.045,paper,5,.022)
   }
  }
  if(!b.boss){rod(-.192,.612,0,-.354,.999,-.097,.038,ink);ball(-.354,1,-.097,.098,.098,.098,glow,6,4)}
  if(b.tell>0){box(0,1.41,0,.119,.346,.119,0xff283b);box(0,1.106,0,.107,.107,.114,0xff283b)}
 })
}
function dashPath(b){
 const m=b.dash,len=hypot(m.dx,m.dz),a=atan2(m.dx,m.dz);
 const pink=0xff3287;
 if(m.windup){
  group(m.x,.049,m.z,a,()=>{
   for(let s of [-1,1]){
    quad(s*.38,0,len/2,.058,len,pink);
    for(let z=.45;z<len-.15;z+=.86)rod(s*.23,0,z,0,0,z+.24,.05,pink,4)
   }
   ring(0,.01,len,.38,.082,pink,20)
  })
 }else{
  const trail=min(m.elapsed/dashTime,.39);
  for(let s of [-1,1]){
   const x=b.x+s*.42*cos(a),z=b.z-s*.42*sin(a);
   rod(x,b.y,z,x-m.dx*trail,b.y,z-m.dz*trail,.11,pink,6,.01)
  }
 }
}
function strikeZone(zone){
 const pct=zone.left/zone.duration,r=strikeRadius;
 group(zone.x,(zone.y||0)+.055,zone.z,0,()=>{
  ring(0,0,0,r-.13,.13,0xff204e,56);
  ring(0,.004,0,r*pct,.064,paper,48);
  for(let i=0;i<16;i++)group(0,0,0,TAU*i/16,()=>{
   quad(0,.013,r-.32,.14,.29,cherry);
   box(0,.12,r-.06,.11,.24,.11,0xff345b)
  })
 })
}
function aidMesh(item,time){
 group(item.x,.73+sin(time*2.6)*.086,item.z,time*.82,()=>{
  box(0,0,0,.81,.68,.51,0x168064);box(0,.321,0,.86,.18,.541,0x46da92);
  for(let i of [-1,1]){box(0,0,i*.269,.392,.114,.04,paper);box(0,0,i*.269,.106,.393,.048,paper)}
  box(0,.472,0,.322,.119,.102,navy)
 })
}
function weapon(p,t){
 const id=p.swap>.13?p.oldWeapon:p.weapon,g=guns[id];
 const alt=id===1,body=g.body,trim=id===0?0xffb426:g.color;
 const move=sin(p.stride)*p.pace*(1-p.ads*.8),swap=sin(PI*clamp(p.swap/.26,0,1));
 const lift=p.kick*(1-p.ads*.75);
 const loading=p.reload?sin(PI*clamp(p.reload/p.reloadMax,0,1)):0;
 const thin=clamp(innerWidth/innerHeight,0.51,1);
 const run=p.sprint,ads=p.ads,drop=run*.21+loading*.123+swap*.168;
 const x=(.231*(1-ads)+.012*move)*max(.78,thin)+p.sway,y=-.219-.011*abs(move)-drop+.018*lift-p.land*.065;
 const roll=-.126*thin*(1-ads)-loading*.72+p.tilt+sin(t*8)*run*.018;
 group(x,y,.431-.052*p.kick-run*.1,roll,()=>{
   const tip=[.64,.524,.51,.85,.72][id];
  // Color reservoir, reticle rail, barrel and two gloves.
   rod(-.069,-.123,.399,-.25,-.363,.119,.075,navy,9,.113);
   rod(-.25,-.363,.119,-.37,-.62,-.16,.113,navy,9,.14);
  rod(-.055,-.117,.355,-.136,-.216,.266,.094,0x166f85,8);
  ball(-.058,-.102,.366,.103,.08,.114,ink,8,5);
  box(.024,-.123,.034,.106,.231,.11,ink);
  ball(.052,-.152,.012,.077,.104,.093,navy,8,4);
  rod(.059,-.188,.011,.19,-.318,-.127,.076,0x15767d,8,.109);
   box(0,0,.223,.153,.144,run>.5?.31:.431,navy);
  box(0,-.045,.141,.164,.146,.202,body);
  for(let i of [-1,1]){
   box(.08*i,.007,.209,.022,.079,.284,paper);
   for(let k=0;k<4;k++)box(.094*i,.009,.177+k*.039,.012,.049,.018,ink)
  }
  box(0,.081,.232,.127,.036,.286,body);
  for(let j=0;j<6;j++)box(0,.104,.155+j*.033,.135,.018,.015,navy);
  box(0,.044,.078,.164,.107,.109,body);
  box(0,.04,.019,.116,.067,.017,black);
   const level=p.ammo[id]/g.cap;
  for(let j=0;j<5;j++)box(.019*(j-2),.04,.008,.013,.035,.006,j<level*5?(level<.3?hot:aqua):steel);
  rod(0,0,-.097,0,0,.038,.094,navy,10);
  rod(0,0,-.113,0,0,-.061,.101,trim,10);
  rod(0,0,-.118,0,0,-.106,.08,ink,10);
  rod(0,0,.366,0,0,tip,.085,body,10);
  for(let k=0;k<3;k++)rod(0,0,.344+k*.033,0,0,.362+k*.033,.094,black,10);
  if(alt)for(let a of [-1,1]){rod(a*.063,0,.366,a*.063,0,tip,.072,trim,8);rod(a*.063,0,tip-.048,a*.063,0,tip+.053,.079,ink,8)}
   else{rod(0,0,tip-.164,0,0,tip-.084,.096,g.color,10);rod(0,0,tip-.09,0,0,tip,.106,navy,10);rod(0,0,tip-.016,0,0,tip+.026,.108,trim,10)}
   if(id===3||g.mod==='optic'){
    for(const s of [-1,1])box(s*.084,.186,.235,.018,.147,.076,ink);
    box(0,.26,.235,.186,.022,.076,black)
   }
   if(id===4||g.mod==='mag')box(.025,-.154-.22*loading,.206,.23,.21,.18,body);
   if(g.mod==='grip')for(let j=0;j<3;j++)box(0,-.05,.3+j*.033,.18,.14,.016,steel);
  box(0,.114,.543,.029,.062,.044,ink);box(0,.138,.522,.017,.021,.009,aqua);
  for(let i of [-1,1])box(i*.049,.126,.136,.022,.052,.041,black);
   if(p.muzzle>0&&run<.5){
   const v=p.muzzle/.084*(1-p.ads*.48);
   ball(0,0,tip+.078,.125*v,.123*v,.144*v,0xfff19a,7,5);
   for(let i=0;i<7;i++){let u=TAU*i/7;rod(0,0,tip+.06,.186*sin(u)*v,.189*cos(u)*v,tip+.241*v,.037,i%2?0xffbd25:aqua,5,.003)}
  }
 },.105+.078*lift-.062*ads+.31*loading+run*.13)
}
function paintMark(m){
 // Orient the splash to the face that stopped the paint.
 const side=m.axis===0,flat=m.axis===1;
 const x=m.x,y=m.y,z=m.z,r=m.r;
 const p=(u,v)=>flat?pt(x+u,y+(m.slope||0)*v,z+v):side?pt(x,y+v,z+u):pt(x+u,y+v,z);
 const v=[];
 for(let i=0;i<14;i++){
  let a=TAU*i/14,s=r*(i%2===0?1.18+.16*sin(x+i):.73);
  v.push(p(cos(a)*s,sin(a)*s))
 }
 for(let i=0;i<14;i++)face([p(0,0),v[i],v[(i+1)%14]],m.c,1)
}
function gameScene(){
 const camera=view();
 start(1);
 if(camera.shoulder)rangerMesh(player);
 if(coastalMap())patrolScene();
 if(mode==='combat')missionMesh(clock);
 for(let m of marks)paintMark(m);
 for(let b of bots){
  if(b.strike)strikeZone(b.strike);
  if(b.dash)dashPath(b);
  botMesh(b,clock)
 }
 for(let h of aids)aidMesh(h,clock);
 for(let b of blobs){
  ball(b.x,b.y,b.z,.139,.139,.139,0xff2d5e,7,4);
  rod(b.x,b.y,b.z,b.x-b.dx*.048,b.y-b.dy*.048,b.z-b.dz*.048,.088,0xff923a,6,.024)
 }
 for(let o of bits){const r=o.s*clamp(o.ttl*4,0,1);box(o.x,o.y,o.z,r,r,r,o.c)}
 for(let o of rays)rod(o.x,o.y,o.z,o.tx,o.ty,o.tz,.018*o.ttl/.085,o.c,5,.009);
 upload(moving);
 start(3);if(!player.inVehicle&&!camera.shoulder)weapon(player,clock);upload(tool);
 render(camera,clock,mode==='free'?.66:0)
}
