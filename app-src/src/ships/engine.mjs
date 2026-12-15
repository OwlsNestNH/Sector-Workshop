import {catalog} from './data.mjs';
import {canTarget,evaluateMods,modById,modDraft} from './mods.mjs';
export const CLASSES=['Fighter','Frigate','Cruiser','Capital'];
const hulls=new Map(catalog.hulls.map(x=>[x.id,x])), parts=new Map(catalog.parts.map(x=>[x.id,x]));
const cargoFactor=[2,20,200,2000], cashFactor=[1,10,25,100], sizeFactor=[1,2,3,4];
const driveID=/^drive-([2-6])-upgrade$/;
export const isDrive=id=>driveID.test(id)||id==='system-drive';
export const magazineSize=p=>Number(p.traits?.match(/Ammo (\d+)/)?.[1]??0);
const int=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const count=(id,items)=>items.reduce((n,x)=>n+(x.id===id?x.qty:0),0);
export function blank(hull='free-merchant'){
 const h=hulls.get(hull); if(!h)throw Error('Unknown hull');
 return {schema:1,name:'',hull,crew:h.crew[0],items:[],log:[{action:'Started from bare '+h.name,detail:'Hull table · p. 95'}]};
}
export function template(id){
 const t=catalog.templates.find(x=>x.id===id);if(!t)throw Error('Unknown book template');
 return {...blank(t.id),name:hulls.get(id).name,crew:t.crew,template:id,...(t.revision?{templateRevision:t.revision}:{}),items:t.items.map(x=>({...x})),log:[{action:'Loaded '+hulls.get(id).name+' book template',detail:'Example ship · p. '+t.page},...(t.revision?[{action:'Stock template correction',detail:'Removed assumed cargo allocation. Printed cargo stays in the reference. See the stock note.'}]:[])]};
}
export function removeComponent(d,index){
 if(!int(index,d.items.length-1))return;
 const [result]=d.items.splice(index,1);
 for(const mod of d.mods??[]){
  if(mod.target===index)mod.target=null;
  else if(mod.target>index)mod.target--;
 }
 return result;
}
export function installComponent(d,id,oversized=false){
 const p=parts.get(id),h=hulls.get(d.hull);
 if(!p||(!eligible(p,h)&&!(oversized&&eligible(p,h,true)&&canTarget(modById['oversized-mountings'],p,h))))throw Error('Component does not fit this hull.');
 if(isDrive(id)){
  const replaced=d.items.filter(x=>isDrive(x.id)).map(x=>x.id);
  for(let i=d.items.length-1;i>=0;i--)if(isDrive(d.items[i].id))removeComponent(d,i);
  d.items.push({id,qty:1,ammo:0,price:null});
  return {replaced};
 }
 const old=d.items.find((x,i)=>!(d.mods??[]).some(m=>m.target===i)&&x.id===id&&x.qty<5000&&(id!=='workshop'||x.workshopClass==null));
 const clip=componentTerms(p,h).clip;
 if(old){if(clip)old.ammo=(old.ammo??(old.qty*clip))+clip;old.qty++;}
 else d.items.push({id,qty:1,...(clip?{}:{ammo:0}),price:null});
 return {replaced:[]};
}
export function readDraft(v){
 if(!v||v.schema!==1||!hulls.has(v.hull)||typeof v.name!=='string'||!int(v.crew,100000)||!Array.isArray(v.items)||v.items.length>200)throw Error('Not a valid Sector Workshop ship file.');
 const items=v.items.map(x=>{
 if(!x||!parts.has(x.id)||!int(x.qty,5000)||x.qty<1||!int(x.ammo??0,100000)||!int(x.price??0,1e9))throw Error('Invalid component, quantity, ammo or price.');
 const workshopClass=x.workshopClass;
 if(workshopClass!=null&&(x.id!=='workshop'||!int(workshopClass,3)||workshopClass<1))throw Error('Invalid workshop size.');
 return {id:x.id,qty:x.qty,...(x.ammo!=null?{ammo:x.ammo}:{}),price:x.price??null,...(workshopClass!=null?{workshopClass}:{})};
 });
 if(v.robots!=null&&!int(v.robots,100000))throw Error('Invalid automation crew count.');
 const mods=modDraft(v.mods);
 const e=v.modEngineer;
 if(e!=null&&(!e||typeof e!=='object'||(e.fix!=null&&!int(e.fix,4))||(e.maintenance!=null&&!int(e.maintenance,100))))throw Error('Invalid engineer details.');
 const modEngineer=e?{fix:e.fix??null,maintenance:e.maintenance??null}:null;
 const log=Array.isArray(v.log)?v.log.slice(-500).filter(x=>typeof x?.action==='string'&&typeof x?.detail==='string').map(x=>({action:x.action.slice(0,200),detail:x.detail.slice(0,220)})):[];
 return {schema:1,name:v.name.slice(0,120),hull:v.hull,crew:v.crew,template:v.template===v.hull&&catalog.templates.some(t=>t.id===v.template)?v.template:null,...(v.templateRevision===2?{templateRevision:2}:{}),items,log,...(v.robots?{robots:v.robots}:{}),...(mods.length?{mods}:{}),...(modEngineer?{modEngineer}:{})};
}
export function componentTerms(p,h,{qty=1,ammo=null,price=null,workshopClass=null,magazines=1}={}){
 const scaleClass=p.id==='workshop'?(workshopClass??h.cl):h.cl;
 const s=sizeFactor[scaleClass], c=cashFactor[scaleClass], system=p.id==='system-drive';
 const unitCost=system?-Math.round(h.cost/10):p.id==='teleportation-pads'?(price??200000):p.cost===null?price:p.cost*(p.cs?c:1);
 const unitPower=system?-s:p.ps?Math.ceil(p.power*s):p.power;
 const unitMass=system?-2*s:p.ms?Math.ceil(p.mass*s):p.mass;
 const standardClip=magazineSize(p)*2**Math.max(0,h.cl-p.cl),clip=standardClip*magazines;
 const includedAmmo=standardClip*qty, rounds=ammo??includedAmmo;
 const extraRounds=clip?Math.max(0,rounds-includedAmmo):0;
 const ammoMass=clip?Math.max(0,Math.ceil(rounds/clip)-qty):0;
 return {unitCost,unitPower,unitMass,power:unitPower*qty,mass:unitMass*qty+ammoMass,hard:(p.hard??0)*qty,cost:(unitCost??0)*qty,ammoCost:(p.ammo??0)*extraRounds,clip,ammoMass,includedAmmo,rounds,extraRounds,costMultiplier:p.cs?c:1,sizeMultiplier:p.ms||p.ps?s:1};
}
export function eligible(p,h,ignoreSize=false){
 const station=h.speed===null;
 return (ignoreSize||p.cl<=h.cl)&&(!['atmospheric-configuration','amphibious-operation'].includes(p.id)||h.cl<=1)&&(!station||!driveID.test(p.id)&&!['system-drive','fuel-bunkers','fuel-scoops'].includes(p.id));
}
export function calculate(d){
 const h=hulls.get(d.hull), t=catalog.templates.find(t=>t.id===d.template), warn=[], notes=[];
 // Keep invalid imports visible. Use only the last compatible drive and only once.
 const wouldSpike=h.speed!==null&&d.items.findLast(x=>isDrive(x.id))?.id!=='system-drive';
 const mods=evaluateMods(d,h,parts,(p,h)=>eligible(p,h),wouldSpike);
 const {a,chosen}=mods;warn.push(...mods.warn);notes.push(...mods.notes);
 const fits=(p,h,i)=>eligible(p,h)||Boolean(chosen.get(i)?.has('oversized')&&eligible(p,h,true));
 const driveIndex=d.items.findLastIndex((x,i)=>isDrive(x.id)&&fits(parts.get(x.id),h,i));
 const driveRows=d.items.filter(x=>isDrive(x.id));
 if(driveRows.reduce((n,x)=>n+x.qty,0)>1)warn.push('Install only one drive option. Only the last compatible drive counts, once.');
 const rows=d.items.map((x,index)=>{
  const p=parts.get(x.id), appliedQty=isDrive(p.id)?Number(index===driveIndex):x.qty;
  const terms=componentTerms(p,h,{...x,qty:appliedQty,magazines:a.magazines});
  const effects=chosen.get(index);
  const half=v=>v>0?Math.max(1,Math.floor(v/2)):v;
  const modPower=appliedQty?(effects?.has('specialized')?half(terms.unitPower)-terms.unitPower:0)+(effects?.has('weapon')?Math.max(0,terms.unitPower)*.5:0):0;
  const modMass=appliedQty&&effects?.has('specialized')?half(terms.unitMass)-terms.unitMass:0;
  terms.power+=modPower;terms.mass+=modMass;
  if(x.workshopClass!=null&&x.workshopClass>h.cl)warn.push('Workshop size exceeds the hull class. Choose a smaller shop.');
  if(x.ammo&&!terms.clip)warn.push(p.name+' does not use tracked ammunition.');
  if(effects?.has('oversized')&&x.qty>1)warn.push('Each Oversized Mountings installation permits one oversized '+p.name+'. Reduce this line to one.');
  if(!fits(p,h,index))warn.push(p.name+' is not compatible with this hull.');
  if(terms.unitCost===null)warn.push(p.name+' needs a GM price. Cost is incomplete.');
  return {...x,...terms,appliedQty,p,index,modPower,modMass,overcharged:!!effects?.has('weapon')};
 });
 const sum=k=>rows.reduce((n,x)=>n+x[k],0);
 const n=id=>count(id,d.items);
 const selectedDrive=d.items[driveIndex]?.id;
 const system=selectedDrive==='system-drive';
 if(system&&n('fuel-bunkers'))notes.push('Installed fuel bunkers do not add spike-drill range to a system drive.');
 if(n('atmospheric-configuration')&&n('amphibious-operation'))notes.push('Amphibious operation already includes atmospheric landing. Check whether you need both.');
 const max=h.crew[1]*(1+n('extended-life-support'));
 const drive=h.speed===null?'Station':system?'System only':'Spike '+(selectedDrive?selectedDrive.match(driveID)[1]:'1');
 const hydro=n('hydroponic-production');
 const hydroCapacity=hydro?max*2**Math.min(30,hydro-1):0;
 const robots=d.robots??0, canOperateRobots=!robots||(n('automation-support')&&robots<d.crew);
 if(robots&&!n('automation-support'))warn.push('Install Automation Support to use basic robot crew.');
 if(robots&&robots>=d.crew)warn.push('Automation requires at least one human, VI, or True AI overseer among the crew.');
 const paidCrew=d.crew-(canOperateRobots?robots:0);
 if(d.crew<h.crew[0]||paidCrew>max)warn.push('Crew is outside the hull’s operating range. Check the crew minimum and life-support limit.');
 const netStoresCrew=Math.max(0,paidCrew-hydroCapacity);
 if(drive.startsWith('Spike')&&d.crew<3)notes.push('Fewer than three crew: routine spike drills are not normally safe (p. 94).');
 if(n('auto-targeting-system')>rows.filter(x=>x.p.kind==='Weapon').reduce((s,x)=>s+x.qty,0))notes.push('There are more auto-targeting systems than installed weapons (p. 96).');
 const totals={power:h.power-sum('power')+a.power,mass:h.mass-sum('mass')+a.mass,hard:h.hard-sum('hard'),cost:h.cost+sum('cost')+a.cost+robots*1000,robotCost:robots*1000,robots,paidCrew,ammo:sum('ammoCost'),
  cargo:n('cargo-space')*cargoFactor[h.cl]*a.cargo,hidden:n('smugglers-hold')*[.2,2,20,200][h.cl],
  hp:h.hp+n('ablative-hull-compartments')*20,ac:h.ac+n('ablative-hull-compartments')+n('augmented-plating')*2,
  armor:h.armor+a.armor,speed:h.speed===null?null:h.speed-n('augmented-plating')+a.speed,drive,drillRating:drive.startsWith('Spike')?Math.min(6,Number(drive.slice(6))+a.drill):null,max,crew:d.crew,
  fuel:drive.startsWith('Spike')?1+n('fuel-bunkers'):0,
  hydroCapacity,stores:d.crew?(netStoresCrew?2*2**Math.min(30,n('extended-stores'))*max/netStoresCrew:Infinity):null};
 for(const [k,label] of [['power','Power'],['mass','Mass'],['hard','Hardpoints']])
 if(totals[k]<0)warn.push(label+' over budget by '+(-totals[k])+'.');
 totals.maintenance=(totals.cost-totals.robotCost)*.05;
 totals.pay=paidCrew*365*100;
 totals.provisions=paidCrew*365*20;
 totals.days=Math.ceil(totals.cost/25000);
 return {h,t,rows,mods,totals,warn,notes};
}
