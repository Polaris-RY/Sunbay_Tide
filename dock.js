// Distances use the same units for meshes, line-of-sight and navigation.
const sun=0xffb633, paper=0xfff6d9, ink=0x193746, navy=0x244b64, seafoam=0x129a9d, hot=0xf55935,
      steel=0x486576, black=0x142536, aqua=0x24eff0, cherry=0xe53675;
const bounds={x:17.5,z:19}, cover=[],ramps=[];
let currentMap='';
function mapName(){return mode==='free'||isRaid()?'district':coastalMap()?'coast':'dock'}
let salt=72;
function random(){salt=(Math.imul(salt,1664525)+1013904223)>>>0;return salt/4294967296}
function border(x,z,w,d,h){cover.push({x,z,w:w/2,d:d/2,h})}
function rampHeight(a,z){return a.h*clamp(.5+a.rise*(z-a.z)/(2*a.d),0,1)}
function accessRamp(x,top,rise){
 const length=6.4,w=1.24,h=3.08;
 const ramp={x,z:top-rise*length/2,w,d:length/2,h,rise};
 ramps.push(ramp);cover.push(ramp);
 group(x,0,top-rise*length,rise>0?0:PI,()=>{
  for(const s of [-1,1]){
   face([pt(w*s,0,0),pt(w*s,h,length),pt(w*s,0,length)],steel,.86);
   for(let j=1;j<=4;j++){
    const f=j/4;
    box(s*(w+.015),h*f/2,length*f,.07,h*f,.09,ink)
   }
  }
  group(0,0,0,0,()=>{
   const d=hypot(h,length);
   box(0,-.048,d/2,w*2,.096,d,navy);
   for(const s of [-1,1]){
    box(s*(w-.08),.02,d/2,.16,.06,d,sun);
    for(let i=0;i<3;i++)group(s*.36,.039,1.45+i*1.82,-s*.6,()=>quad(0,0,0,.94,.22,paper))
   }
   for(let i=1;i<18;i++)box(0,.01,d*i/18,w*1.8,.024,.064,steel)
  },atan2(h,length))
 });
 for(const s of [-1,1])quad(x+w*s,3.09,top+rise*1.4,.12,2.8,sun)
}
// A low edge can be stepped onto; a higher face stops movement until the player is above it.
function groundAt(x,z,r=0){
 let y=0;
 for(const a of cover){
  if(abs(x-a.x)>a.w+r||abs(z-a.z)>a.d+r)continue;
  y=max(y,a.rise?rampHeight(a,z):a.h)
 }
 return y
}
function ring(x,y,z,r,t,c,n=36){
 for(let j=0;j<n;j++){
  const a=j*TAU/n,b=(j+1)*TAU/n,v=(a,f)=>pt(x+sin(a)*f,y,z+cos(a)*f);
  face([v(a,r),v(a,r+t),v(b,r+t),v(b,r)],c,1)
 }
}
function cargo(x,z,rot,c,height=1){
 const w=6.42,d=3.02,h=3.08;
 border(x,z,rot?d:w,rot?w:d,h*height);
 for(let l=0;l<height;l++)group(x,l*h,z,rot?PI/2:0,()=>{
  const tint=l?0x177aa1:c;
  box(0,h/2,0,w,h,d,tint);
  for(let s of [-1,1]){
   for(let i=-8;i<=8;i++)box(i*.362,h/2,s*1.521,.157,2.82,.064,tint);
   for(let y of [.083,2.99])box(0,y,s*1.521,w,.154,.092,steel);
   for(let k of [-1,1]){
    box(k*3.143,h/2,s*1.509,.144,h,.121,navy);
    box(s*3.216,1.52,k*.747,.073,2.83,1.401,tint);
    box(s*3.26,1.54,k*.576,.07,2.61,.067,paper);
    for(let y of [.29,2.74])box(s*3.26,y,k*.73,.074,.084,1.34,steel)
   }
   box(-2.41,2.34,s*1.567,.79,.442,.034,paper);
   box(-2.41,2.34,s*1.586,.42,.146,.031,navy);
   for(let k=0;k<3;k++)for(let f of [-1,1]){
    let a=1.1+.52*k,v=(i,j)=>pt(a+i,1.52+f*j,s*1.571);
    face([v(0,.55),v(.265,.55),v(.651,0),v(.395,0)],paper,1)
   }
  }
 })
}
function crate(x,z,stack=false,color=0xd3974f){
 border(x,z,2.16,2.16,stack?4.32:2.16);
 for(let i=0;i<(stack?2:1);i++)group(x,1.08+i*2.16,z,i*PI/2,()=>{
  box(0,0,0,2.07,2.07,2.07,color);
  for(let j=0;j<4;j++)group(0,0,0,j*PI/2,()=>{
   for(let a of [-1,1]){
    box(a*.969,0,1.032,.174,2.131,.092,0xf6bc68);
    box(0,a*.968,1.032,2.09,.18,.086,0xfadd90);
    rod(-.83,a*.83,1.037,.83,-a*.83,1.037,.068,0xac6739,4);
    box(a*.968,.956,1.076,.095,.098,.023,navy)
   }
  });
  box(0,0,0,.264,2.143,2.124,0xffd075)
 })
}
function palm(x,z,s){
 rod(x,-1,z,x+.61*s,5*s,z,.26*s,0x975832,8,.137*s);
 for(let i=0;i<10;i++)group(x+.61*s,4.96*s,z,TAU*i/10,()=>{
  let h=(.34+random())*s,c=i%2?0x1a996e:0x56bb69;
  let a=pt(0,0,0),b=pt(-.62*s,h*.62,1.68*s),d=pt(.62*s,h*.62,1.68*s),e=pt(0,h,1.58*s),k=pt(0,h-1.28*s,3.02*s);
  face([a,b,e],c,1.08);face([a,d,e],c,.91);face([b,e,k],c,.91);face([d,e,k],c,.81)
 })
}
function crane(x,z,a){
 group(x,0,z,a,()=>{
  const color=0xfba22b;
  for(let k of [-1,1])for(let j of [-1,1]){box(k*.865,5.7,j*.865,.219,11.4,.219,color);box(k*.865,.62,j*.865,.514,1.24,.49,navy)}
  for(let y=0;y<11;y+=1.9)for(let i=0;i<4;i++)group(0,y,0,i*PI/2,()=>{
   rod(-.865,.04,.865,.865,1.94,.865,.084,color,4);box(0,.04,.865,1.77,.116,.165,color)
  });
  box(0,11.54,0,3.35,.56,3.44,navy);box(0,12.6,0,2.73,1.84,2.75,color);box(0,12.81,0,2.78,.951,2.82,0x34596d);
  box(0,13.89,-4.59,1.53,.31,22.68,color);box(0,14.92,-4.59,1.43,.144,22.68,color);
  for(let i=-15;i<=6;i++)for(let k of [-1,1])rod(.685*k,14,i,.685*k,14.91,i+1,.069,color,5);
  box(0,13.64,5.82,2.72,2.1,2.46,steel);
  for(let k of [-1,1])rod(k*.38,13.81,-13.55,k*.38,8.62,-13.55,.034,ink);
  box(0,8.52,-13.55,1.13,.68,1.01,sun);box(0,8.12,-13.55,.82,.17,.81,black)
 })
}
function tower(x,z){
 cyl(x,-.8,z,4.7,1.15,0xad9b7d,14,4.46);
 for(let i=0;i<5;i++)cyl(x,i*2.37,z,2.8-i*.26,2.37,i%2?hot:paper,16,2.54-i*.26);
 cyl(x,11.81,z,2.23,.47,ink,16);cyl(x,12.21,z,1.515,1.72,0xffc657,12);
 for(let [s,k] of loop(8))cyl(x+s*1.51,12.13,z+k*1.51,.073,1.79,ink,6);
 cyl(x,13.88,z,2.26,1.97,hot,12,.105);cyl(x,15.64,z,.087,1.3,ink,7);
 for(let i=1;i<5;i++)box(x,2.41*i,z-2.82+i*.26,.72,1.2,.14,navy)
}
function stage(){
 currentMap=mapName();
 const coastal=coastalMap(),city=currentMap==='district';
 salt=72;cover.length=ramps.length=0;
 bounds.x=city?51:coastal?27:17.5;bounds.z=city?51:coastal?28:19;
 start(2);quad(0,-1.19,0,526,526,0x25bcb7);upload(sea);start();
 box(0,-1,0,bounds.x*2+2.2,1.948,bounds.z*2+2.03,0xc5c4b5);
 if(coastal)coastRoad();
 if(city)districtMesh();
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)quad(i*2.82,-.011,j*3.038,2.803,3.02,random()>.46?0xb8c6c8:0xc0cbcb);
 for(let i=-1;i<=1;i++){
  const x=i*11.39;for(let s of [-1,1])quad(x+3.66*s,0,0,.12,39.66,paper);
  for(let j=-6;j<=6;j++)quad(x,.002,j*3.09,.155,1.62,paper)
 }
 for(let s of [-1,1]){
  quad(0,.004,14.4*s,11,.18,sun);quad(0,.004,13.99*s,11,.08,sun);
  for(let j=0;j<2;j++)group(0,.009,s*11.84,-PI*(s+1)/2,()=>{for(let k of [-1,1])group(k*.64,0,j*.88,k*.52,()=>quad(0,0,0,1.65,.328,paper))});
 }
 ring(0,.015,0,4.32,.18,sun);ring(0,.015,0,3.85,.07,paper);ring(0,.015,0,.88,.09,navy);
 for(let i=0;i<4;i++)group(0,0,0,PI/2*i,()=>{
  let w=(i%2?bounds.z:bounds.x)*2+1.8,d=i%2?bounds.x+.57:bounds.z+.58;
  box(0,.267,d,w,.526,.5,0x3a5966);
  const count=floor(w/4.2);
  for(let j=-count;j<=count;j++){
   box(j*2.1,.535,d,1.062,.047,.55,sun);box(j*2.1+1.05,.535,d,1.017,.047,.55,ink)
  }
  for(let j=-floor(count/2);j<=floor(count/2);j++)box(j*4.32,.868,d,.115,.91,.115,ink);
  box(0,1.27,d,w,.091,.101,navy)
 });
 cargo(-11.16,-8.4,0,seafoam);cargo(11.16,-8.4,0,hot);
 cargo(-6.97,1.2,1,hot);cargo(6.97,1.2,1,seafoam);
 cargo(-12.34,10.16,0,0x2a88af,2);cargo(12.34,10.16,0,0xfd9325,2);
 cargo(0,11.21,0,0x1b909f);
 accessRamp(-10.52,-9.91,1);accessRamp(6.97,4.41,-1);
 for(let s of [-1,1]){
  crate(s*5.22,-10.7);crate(s*12.62,-.32,true);crate(s*13.31,-15.61);
  crate(s*3.175,5.16);crate(s*7.82,14.5);
  for(let i=-1;i<=1;i++){let x=16.62*s,z=i*11.2;
   cyl(x,0,z,.067,6.1,ink,7);box(x,6,z,.29,.51,1.65,navy);
   for(let k of [-1,0,1])box(x-s*.153,5.98,z+k*.48,.093,.33,.344,0xfff5c3)
  }
 }
 tower(-8.34,bounds.z+12.4);crane(bounds.x+3.4,18.1,.84);crane(-bounds.x-9.35,-16.7,-2.37);
 for(let i=0;i<20;i++){
  let a=i*TAU/20,r=(city?100:65)+random()*22,x=r*sin(a),z=r*cos(a);
  cyl(x,-2,z,13+random()*10,6+random()*12,i%2?0x57a78f:0x4d948d,8,2+random()*6);
  for(let j=0;j<3;j++)ball(x+j*5,15+random()*9,z,5.5+random()*6,1.5+random()*2.7,6.5,paper,8,4);
  let X=sin(a)*(city?79:44),Z=cos(a)*(city?79:44);
  if(i%3===1)group(X,-1.21,Z,a-.17,()=>{
   cyl(0,-.32,0,.707,.688,paper,8,1.18,2.43);
   rod(0,.35,0,0,6.8,0,.072,ink);face([pt(0,.842,.19),pt(0,6.62,.19),pt(0,.842,2.63)],paper,1);
   face([pt(0,.825,-.19),pt(0,5.11,-.19),pt(0,.825,-2.25)],hot,1)
  })
 }
 for(let s of [-1,1])for(let i=-2;i<=2;i++){
  let x=(bounds.x+3.5+random()*2.41)*s,z=i*8;
  cyl(x,-1.39,z,4.32,1.05,0xe9c19b,9,3.66);palm(x,z,.96+random()*.77);
  if(i!==0)palm(z,(bounds.z+5)*s,1.13+random()*.53)
 }
 for(let s of [-1,1]){
  let at=x=>6.62+.008*x*x;
  for(let j=-13;j<=13;j++){
   let x=j*1.34,h=at(x);
   rod(x-.69,at(x-.69),s*17.88,x+.68,at(x+.68),s*17.88,.023,ink,4);
   face([pt(x-.47,h,s*17.88),pt(x+.47,h,s*17.88),pt(x,h-1.19,s*17.88)],[sun,seafoam,hot,paper][(j+13)%4],1)
  }
  for(let k of [-1,1])cyl(k*17.32,0,17.88*s,.11,9.38,navy,7)
 }
 upload(land)
}
