// The two bypass roads connect the old circuit to the outer districts.
const depots=[
 {x:-16,z:35,w:18,d:12,paint:0x187d8b}, {x:10,z:35,w:18,d:12,paint:0xbf6235},
 {x:35,z:-15,w:11,d:11,paint:0xe08243,shop:true}, {x:35,z:0,w:11,d:11,paint:0x11887a,shop:true},
 {x:35,z:15,w:11,d:11,paint:0xb44659,shop:true}
];
const landingPads=[{x:-35,z:18},{x:34,z:-33}],exitSeconds=3;
const raidSpawns=[[10,-30],[-12,-33],[1,-17],[-27,-19],[-37,1],[-32,28],[-9,25],[6,25],[24,30],[28,13],[26,0],[27,-22],[20,-35],[-20,1],[15,2],[-7,-5]];
const cacheSites=[
 [0,-28,'med','parts'],[-19,-32,'vest','kit'],[-35,-13,2,'radio'],[-32,6,'vest','chip'],
 [-20,36,4,'parts'],[-10,37,'kit','chip'],[14,37,3,'vest'],[5,36,'med','radio'],
 [34,-15,'radio',2],[34,0,'vest',3],[34,15,'chip','med'],[0,0,'parts','vest'],[12,-5,'med','kit']
];
let caches=[],searched=0,evac=0;
function isRaid(){return mode==='combat'&&missionType==='raid'&&state!=='ready'}
function startRaid(){
 Object.assign(player,{x:0,z:-33,yaw:0});Object.assign(vehicle,{x:-2.2,z:-33,yaw:-PI/2});
 searched=evac=0;
 caches=cacheSites.map(([x,z,first,second])=>({x,z,open:false,items:[first,second]}))
}
function zoneName(){
 const {x,z}=player;
 if(max(abs(x),abs(z))>=41)return '海滨公路';
 if(z>28)return '北港仓库';
 if(x>28)return '灯塔商业街';
 if(x< -28)return '西岸停车场';
 if(z< -27)return '南岸集结区';
 return max(abs(x),abs(z))>=18?'滨海环线':'晴湾码头'
}
function nearCache(){
 if(!isRaid()||player.inVehicle||!player.grounded||player.vault)return null;
 return caches.find(o=>o.items.length&&distance(o,player)<2.25&&abs(player.y-(o.y||0))<.4&&clearLine(player,player.y+.95,o,(o.y||0)+.94))
}
function dropLoot(id){
 const {x,y,z}=player;
 if(!player.grounded||player.inVehicle||player.vault)return false;
 let drop=caches.find(o=>o.dropped&&distance(o,player)<.65&&abs(o.y-y)<.25);
 if(!drop){drop={x,y,z,dropped:true,open:true,items:[]};caches.push(drop)}
 drop.items.push(id);return true
}
function searchCache(){
 if(state!=='active')return;
 const o=nearCache();if(!o)return;
 if(bag.length>=packLimit){announce('背包已满 · 打开背包使用或丢弃物品',1.6);return}
 if(!o.open){o.open=true;searched++}
 const found=o.items.splice(0,packLimit-bag.length);
 bag.push(...found);play('bonus',.46,1.2);
 announce('拾取 · '+found.map(itemName).join('、')+(o.items.length?' · 箱内还有物资':''),1.9)
}
function raidGoal(){
 const options=searched>=2&&bag.length?landingPads:caches.filter(o=>o.items.length);
 return options.reduce((best,o)=>!best||distance(o,player)<distance(best,player)?o:best,null)
}
function raidInstruction(){
 if(evac>0)return '撤离中 · '+(exitSeconds-evac).toFixed(1)+' s';
 const goal=raidGoal();
 if(!goal)return '背包已空';
 const diff=angle(view().yaw,atan2(goal.x-player.x,goal.z-player.z));
 const arrow=abs(diff)<.38?'↑':abs(diff)>2.69?'↓':diff<0?'←':'→';
 const label=landingPads.includes(goal)?'撤离区':'物资箱';
 if(distance(goal,player)<2.5&&player.inVehicle)return '下车 · '+label;
 return label+' '+arrow+' '+Math.ceil(distance(goal,player))+' m'
}
function updateRaid(dt){
 const clear=searched>=2&&bag.length&&!player.inVehicle&&player.grounded&&player.y<.3&&landingPads.some(o=>distance(o,player)<2.8);
 evac=clear?min(exitSeconds,evac+dt):0;
 if(evac>=exitSeconds-1e-8)endRun(true)
}
function raidRadar(g,dot){
 for(const o of caches)if(o.items.length)dot(o.x,o.z,10,'#ffab34');
 for(const o of landingPads){dot(o.x,o.z,19,'#0c433b');dot(o.x,o.z,13,'#64ffd1')}
}
function raidScene(){
 for(const o of caches)if(!o.dropped||o.items.length)group(o.x,o.y||0,o.z,0,()=>{
  const active=o.items.length>0;
  if(o.dropped){box(0,.14,0,.58,.28,.46,ink);box(0,.236,0,.59,.052,.47,sun);return}
  box(0,.34,0,1.26,.62,.86,active?0xf08a27:steel);
  for(const s of [-1,1])box(s*.44,.35,0,.105,.64,.88,ink);
  group(0,.65,.43,0,()=>{box(0,.07,-.43,1.31,.14,.91,active?sun:navy)},o.open?-1.28:0);
  for(const s of [-1,1])box(0,.43,s*.446,.32,.119,.04,active?paper:black);
  if(active){
   const y=1.52+sin(clock*3+o.x)*.075;
   group(0,y,0,clock,()=>box(0,0,0,.22,.22,.22,sun),PI/4)
  }
 });
 for(const p of landingPads){
  const glow=searched>=2&&bag.length?0x49ffc1:steel;
  ring(p.x,.035,p.z,2.7,.19,glow);
  for(let i=0;i<8;i++)group(p.x,0,p.z,TAU*i/8,()=>{
   box(0,.43,2.85,.14,.86,.14,navy);box(0,.9,2.85,.18,.19,.18,glow)
  });
  if(evac&&distance(player,p)<2.8)ring(p.x,.042,p.z,2.65*(1-evac/exitSeconds),.09,paper)
 }
}
function cityBlock(x,z,w,d,h,color){
 border(x,z,w,d,h);box(x,h/2,z,w,h,d,color)
}
function depotMesh(b){
 const {x,z,w,d,paint,shop}=b,h=shop?4.25:6.4,door=shop?3.6:5.6,front=-d/2;
 // Doors face the original circuit; local X runs along the storefront.
 group(x,0,z,shop?PI/2:0,()=>{
  function wall(u,v,width,depth,color){
   border(x+(shop?v:u),z+(shop?-u:v),shop?depth:width,shop?width:depth,h);
   box(u,h/2,v,width,h,depth,color)
  }
  wall(0,d/2,w,.36,paint);
  for(const s of [-1,1]){
   wall(s*w/2,0,.36,d,paint);wall(s*(w+door)/4,front,(w-door)/2,.38,paint);
   box(s*door/2,1.76,front-.21,.14,3.52,.2,sun);
   box(s*(w+door)/4,1.73,front-.2,(w-door)*.36,1.74,.06,shop?0x22475d:steel);
   for(let j=0;j<4;j++)box(s*(w/2-.48),.45+j*.72,0,.64,.078,d*.68,navy);
   for(let j=0;j<5;j++)box(s*(w/2-.48),.72+(j%3)*.72,-d*.25+j*.87,.47,.44,.66,j%2?sun:paper)
  }
  box(0,h+.09,0,w+.82,.21,d+.82,steel);
  for(const s of [-1,1]){
   box(s*w*.23,h-.11,0,.32,.08,d*.58,0xfff4ca);
   box(s*w*.36,1.31,d/2-.21,.18,2.62,.12,navy)
  }
  box(0,h-.49,front,w+.2,.98,.48,paint);
  box(0,h-.62,front-.3,w*.93,.11,.16,paper);
  box(0,h-.99,front-.5,w+.26,.16,1.5,ink);
  quad(0,.013,0,w,d,shop?0xe2c7a9:0x8b9fa6);
  if(shop){
   for(let j=-6;j<=6;j++)box(j*.79,3.06,front-.86,.79,.25,1.72,j%2?paper:paint);
   for(let j=-2;j<=2;j++){
    box(j*1.65,2.35,d/2-.26,1.47,1.15,.18,j%2?sun:paper);
    box(j*1.65,2.47,d/2-.37,.94,.16,.04,ink);box(j*1.65,2.2,d/2-.37,.64,.08,.04,ink)
   }
   box(-2.1,1.09,2,3.62,.08,1.24,paper);box(-2.6,1.28,2,.57,.34,.44,ink);
   box(-2.6,1.32,1.766,.46,.18,.05,aqua)
  }else{
   for(let j=-2;j<=2;j++)box(j*3.6,h-.16,0,.18,.25,d,navy);
   for(let j=0;j<3;j++)box(0,4.33+j*.27,front,door,.19,.17,steel);
   for(let j=-2;j<=2;j++){
    box(j*2.38,3.52,d/2-.24,2.21,1.42,.13,ink);
    box(j*2.38,3.52,d/2-.33,2.04,1.26,.06,0x9adce3);
    box(j*2.38,3.52,d/2-.38,.085,1.28,.06,navy)
   }
   box(0,.52,1.675,2.98,.14,.04,sun)
  }
 });
 if(!shop){crate(x-6,z-2);crate(x+6,z-2);cityBlock(x,z+2,3,.62,1.18,navy)}
 else cityBlock(x+2,z+2.1,1.16,3.5,1.06,ink)
}
function districtMesh(){
 for(const b of depots)depotMesh(b);
 for(const side of [-1,1]){
  quad(0,-.006,side*46,102,9.7,0x394858);quad(side*46,-.005,0,9.7,102,0x394858);
  for(let i=-12;i<=12;i++){
   quad(3.6*i,.011,side*46,1.82,.15,sun);quad(side*46,.011,3.6*i,.15,1.82,sun)
  }
  for(const edge of [-1,1]){
   quad(0,.014,side*46+edge*4.22,83,.12,paper);quad(side*46+edge*4.22,.014,0,.12,83,paper)
  }
 }
 quad(-34,.008,-8,13,37,0x536472);
 for(let i=-6;i<=6;i++)for(const s of [-1,1])quad(-34+s*4.35,.02,-8+i*2.82,4.12,.11,paper);
 for(const [x,z,c] of [[-38,-21,hot],[-38,-10,seafoam],[-30,-18,sun],[-30,-4,0x344dc1],[-38,4,paper]]){
  cityBlock(x,z,3.75,1.79,1.31,c);box(x,1.44,z,2.04,.43,1.6,ink);box(x,1.69,z,2.08,.09,1.65,c);
  for(const s of [-1,1])for(const t of [-1,1])box(x+1.18*s,.28,z+.9*t,.68,.56,.17,black)
 }
 for(const [x,z] of [[-5,-26],[6,-30],[-30,12],[15,-34],[25,34],[-29,-31]]){
  cityBlock(x,z,3.8,.52,1.22,steel);box(x,1.12,z,3.82,.13,.54,sun);
  for(let i=-2;i<=2;i++)box(x+i*.75,.61,z,.31,.16,.54,paper)
 }
 for(let i=-2;i<=2;i++)palm(i*8,-39,1.13)
}
