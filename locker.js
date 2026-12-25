// Permanent purchases and stored supplies are separate from the current sortie.
const saveKey='tide-harbour-1',packLimit=8;
const fittings={
 optic:{name:'增距镜',price:90,detail:'开镜倍率 +0.45'},
 mag:{name:'扩容匣',price:120,detail:'容量 +35%，换弹慢 10%'},
 grip:{name:'稳定握把',price:80,detail:'上跳 −35%，散射范围 −18%'},
 quick:{name:'快装扣',price:100,detail:'换弹时间 −25%'}
};
const supplies={
 med:{name:'急救包',value:35,detail:'恢复 40 生命'},
 vest:{name:'防护背心',value:60,detail:'增加 40 护甲，上限 80'},
 kit:{name:'修理包',value:55,detail:'在车旁修复车身与轮胎'},
 parts:{name:'精密零件',value:95,detail:'带回仓库出售'},
 radio:{name:'港务电台',value:150,detail:'带回仓库出售'},
 chip:{name:'航海芯片',value:230,detail:'带回仓库出售'}
};
const usable=['med','vest','kit'];
const isWeapon=id=>typeof id==='number';
const itemName=id=>isWeapon(id)?guns[id].name:supplies[id].name;
const itemValue=id=>isWeapon(id)?floor(guns[id].price/2):supplies[id].value;
const validItem=id=>isWeapon(id)?Number.isInteger(id)&&!!blueprints[id]:typeof id==='string'&&Object.hasOwn(supplies,id);
let savedLocally=true,bag=[],receipt='',chosenGun=0;
function loadProfile(){
 let s={};
 try{s=JSON.parse(localStorage.getItem(saveKey))||{}}catch{savedLocally=false}
 const number=(n,base=0)=>Number.isSafeInteger(n)&&n>=0?n:base;
 const list=v=>Array.isArray(v)?v:[];
 const unlocked=blueprints.map((g,i)=>i).filter(i=>i<2||list(s.unlocked).includes(i));
 const mods=Object.keys(fittings).filter(id=>list(s.mods).includes(id));
 return {credits:number(s.credits,160),wins:number(s.wins),extracts:number(s.extracts),unlocked,mods,
  primary:unlocked.includes(s.primary)?s.primary:0,
  fitted:blueprints.map((g,i)=>mods.includes(s.fitted?.[i])?s.fitted[i]:''),
  stock:list(s.stock).filter(validItem),packed:list(s.packed).filter(id=>usable.includes(id)).slice(0,3)}
}
const profile=loadProfile();
function saveProfile(){
 try{localStorage.setItem(saveKey,JSON.stringify(profile));savedLocally=true}catch{savedLocally=false}
}
function applyMods(){
 guns=blueprints.map((base,i)=>{
  const mod=profile.fitted[i],g={...base,mod};
  if(mod==='optic')g.zoom+=.45;
  if(mod==='mag'){g.cap=Math.ceil(g.cap*1.35);g.reload*=1.1}
  if(mod==='grip'){g.kick*=.65;g.spread*=.82}
  if(mod==='quick')g.reload*=.75;
  return g
 })
}
applyMods();
function ownsWeapon(id){return profile.unlocked.includes(id)||bag.includes(id)}
function resetPack(){
 bag=[];receipt='';
 if(isRaid()){
  bag=profile.packed.splice(0);saveProfile()
 }
}
function settleRun(win){
 if(!win){receipt=isRaid()?'撤离失败 · 本局背包未带出':'任务失败 · 装备保留';bag=[];return}
 const income=[100,150,210][level]+min(tags,17)*5+(isRaid()?120:0);
 profile.credits+=income;profile.wins++;
 const unlocks=[];
 if(isRaid()){
  profile.extracts++;
  for(const id of bag){
   if(isWeapon(id)&&!profile.unlocked.includes(id)){
    profile.unlocked.push(id);unlocks.push(itemName(id))
   }else profile.stock.push(id)
  }
 }
 receipt='港币 +'+income+(isRaid()?'　带出 '+bag.length+' 件':'')+(unlocks.length?'　解锁 '+unlocks.join('、'):'');
 bag=[];saveProfile()
}
function useItem(id){
 const p=player;
 if(id==='med'&&p.hp<100)p.hp=min(100,p.hp+40);
 else if(id==='vest'&&p.armor<80)p.armor=min(80,p.armor+40);
 else if(id==='kit'&&(p.inVehicle||canBoard())&&(vehicle.hp<100||vehicle.flat)){
  Object.assign(vehicle,{hp:100,flat:false,flipped:false,disabled:false,rescue:0,roll:0,repair:0})
 }else return false;
 bag.splice(bag.indexOf(id),1);play('bonus',.4);return true
}
const locker=el('locker'),lockerBody=el('lockerBody');
let lockerPage='guns',resumeAfterBag=false;
function openLocker(page){
 if(locker.open||settings.open)return;
 resumeAfterBag=page==='bag'&&state==='active';
 if(resumeAfterBag){if(!isRaid())return;pause()}
 else if(state==='active'||state==='paused')return;
 chosenGun=profile.primary;lockerPage=page;drawLocker();locker.showModal()
}
function closeLocker(){
 locker.close();
 if(resumeAfterBag&&state==='paused'&&!document.hidden)go();
 resumeAfterBag=false
}
function itemRow(id,count,storage){
 const action=storage?'stock':'bag';
 const use=usable.includes(id),gear=isWeapon(id);
 const desc=gear?(storage?'备用装备':'本局按 '+(id+1)+' 使用，带出可永久解锁'):supplies[id].detail;
 return `<div class="itemRow"><div><b>${itemName(id)} × ${count}</b><small>${desc}</small></div>
 <div>${use?`<button data-${action}="${id}">${storage?'备战':'使用'}</button>`:''}
 <button data-${storage?'sell':'drop'}="${id}">${storage?'出售 +'+itemValue(id):'丢弃'}</button></div></div>`
}
function drawLocker(note=''){
 const bagPage=lockerPage==='bag',stockPage=lockerPage==='stock';
 text('lockerTitle',bagPage?'战术背包 '+bag.length+' / '+packLimit:stockPage?'个人仓库':'武器库');
 text('balance',bagPage?'估值 '+bag.reduce((sum,id)=>sum+itemValue(id),0):'港币 '+profile.credits);
 text('lockerClose',bagPage?'返回行动':'完成');show('lockerTabs',!bagPage);
 for(const b of locker.querySelectorAll('[data-page]'))b.setAttribute('aria-pressed',String(b.dataset.page===lockerPage));
 if(bagPage||stockPage){
  const items=bagPage?bag:profile.stock;
  const packed=profile.packed.map((id,i)=>`<button data-unpack="${i}">${itemName(id)} ×</button>`).join('');
  lockerBody.innerHTML=bagPage?`<p>生命 ${player.hp}　护甲 ${player.armor}　·　成功撤离后带回仓库</p>`:
   `<p>任务胜利 ${profile.wins}　·　成功撤离 ${profile.extracts}</p><h3>下次搜集撤离携带 ${profile.packed.length} / 3</h3><div class="packed">${packed||'选择下方物品备战，出发后从仓库扣除。'}</div><h3>库存 · ${items.length} 件</h3>`;
  lockerBody.innerHTML+=[...new Set(items)].map(id=>itemRow(id,items.filter(x=>x===id).length,stockPage)).join('')||`<p class="emptyStock">${bagPage?'寻找橙色物资箱，靠近后搜索。':'成功撤离后，带出的物资会放在这里。'}</p>`
 }else{
  const i=chosenGun,g=guns[i],owned=profile.unlocked.includes(i),primary=profile.primary===i;
  const list=guns.map((w,n)=>`<button data-gun="${n}" aria-pressed="${i===n}"><i style="background:#${w.color.toString(16).padStart(6,'0')}"></i>${w.name}<small>${profile.primary===n?'首发':profile.unlocked.includes(n)?w.role:w.price+' 港币'}</small></button>`).join('');
  const mods=Object.entries(fittings).map(([id,m])=>`<button data-mod="${id}" aria-pressed="${g.mod===id}" ${owned?'':'disabled'}><b>${m.name}</b><small>${m.detail}</small><span>${g.mod===id?'卸下':profile.mods.includes(id)?'安装':'解锁 '+m.price}</span></button>`).join('');
  lockerBody.innerHTML=`<div class="armory"><div class="gunList">${list}</div><div class="gunDetails"><div class="gunHead"><h3>${g.name}</h3><button data-equip="${i}" ${primary?'disabled':''}>${primary?'已设首发':owned?'设为首发':'解锁 '+g.price}</button></div>
   <div class="gunStats"><span>伤害<b>${g.damage}${g.count>1?'×8':''}</b></span><span>射速 / 分<b>${Math.round(60/g.delay)}</b></span><span>容量<b>${g.cap}</b></span><span>换弹<b>${g.reload.toFixed(2)}s</b></span><span>倍率<b>${(1+g.zoom).toFixed(2)}×</b></span></div>
   <h3>改装位 · ${g.mod?fittings[g.mod].name:'原厂'}</h3><div class="modChoices">${mods}</div></div></div>`
 }
 text('lockerNote',note||(bagPage?'背包打开时对局暂停。':!savedLocally?'本次进度仅保留在当前页面。':stockPage?'点击已备战的物品可放回仓库。':'每把武器装一件配件，解锁后所有武器通用。'))
}
function lockerClick(e){
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const d=b.dataset,idx=chosenGun;
 const noMoney=()=>text('lockerNote','港币不足 · 完成任务或出售仓库物资。');
 if(d.page)lockerPage=d.page;
 else if(d.gun!==undefined)chosenGun=+d.gun;
 else if(d.equip!==undefined){
  if(!profile.unlocked.includes(idx)){
   if(profile.credits<guns[idx].price)return noMoney();
   profile.credits-=guns[idx].price;profile.unlocked.push(idx)
  }
  profile.primary=idx
 }else if(d.mod&&profile.unlocked.includes(idx)){
  if(!profile.mods.includes(d.mod)){
   if(profile.credits<fittings[d.mod].price)return noMoney();
   profile.credits-=fittings[d.mod].price;profile.mods.push(d.mod)
  }
  profile.fitted[idx]=profile.fitted[idx]===d.mod?'':d.mod;applyMods()
 }else if(d.unpack!==undefined)profile.stock.push(...profile.packed.splice(+d.unpack,1));
 else if(d.stock||d.sell){
  const raw=d.stock||d.sell,id=Number.isInteger(+raw)?+raw:raw,at=profile.stock.indexOf(id);
  if(at<0)return;
  if(d.stock){
   if(profile.packed.length>=3)return text('lockerNote','备战区已满，请先放回一件。');
   profile.packed.push(id)
  }else profile.credits+=itemValue(id);
  profile.stock.splice(at,1)
 }else if(d.bag){
  if(!useItem(d.bag))return text('lockerNote',d.bag==='kit'?'请靠近受损的巡逻车。':'当前数值已满。')
 }else if(d.drop){
  const id=Number.isInteger(+d.drop)?+d.drop:d.drop;
  if(!dropLoot(id))return text('lockerNote','请在步行落地后丢弃物品。');
  bag.splice(bag.indexOf(id),1);
  if(!ownsWeapon(player.weapon)){player.weapon=profile.primary;player.reload=player.swap=0}
 }else return;
 if(lockerPage!=='bag'){saveProfile();syncAccount()}
 drawLocker()
}
function syncAccount(){text('account','港币 '+profile.credits+'　·　'+guns[profile.primary].name+(savedLocally?'':'　·　未存盘'))}
locker.onclick=lockerClick;
locker.oncancel=e=>{e.preventDefault();closeLocker()};
el('lockerClose').onclick=closeLocker;
el('armoryBtn').onclick=()=>openLocker('guns');el('stockBtn').onclick=()=>openLocker('stock');
el('bagBtn').onclick=()=>openLocker('bag');
