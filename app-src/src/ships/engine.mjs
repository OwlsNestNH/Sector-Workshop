import {catalog} from './data.mjs';
export const CLASSES=['Fighter','Frigate','Cruiser','Capital'];
const hulls=new Map(catalog.hulls.map(x=>[x.id,x])), parts=new Map(catalog.parts.map(x=>[x.id,x]));
const cargoFactor=[2,20,200,2000], cashFactor=[1,10,25,100], sizeFactor=[1,2,3,4];
const driveID=/^drive-([2-6])-upgrade$/;
const int=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const count=(id,items)=>items.reduce((n,x)=>n+(x.id===id?x.qty:0),0);
export function blank(hull='free-merchant'){
 const h=hulls.get(hull); if(!h)throw Error('Unknown hull');
 return {schema:1,name:'',hull,crew:h.crew[0],items:[],log:[{action:'Started from bare '+h.name,detail:'Hull table · p. 95'}]};
}
export function template(id){
 const t=catalog.templates.find(x=>x.id===id);if(!t)throw Error('Unknown book template');
 return {...blank(t.id),name:hulls.get(id).name,crew:t.crew,template:id,items:t.items.map(x=>({...x})),log:[{action:'Loaded '+hulls.get(id).name+' book template',detail:'Example ship · p. '+t.page}]};
}
export function readDraft(v){
 if(!v||v.schema!==1||!hulls.has(v.hull)||typeof v.name!=='string'||!int(v.crew,100000)||!Array.isArray(v.items)||v.items.length>200)throw Error('Not a valid Sector Workshop ship file.');
 const items=v.items.map(x=>{
 if(!x||!parts.has(x.id)||!int(x.qty,5000)||x.qty<1||!int(x.ammo??0,100000)||!int(x.price??0,1e9))throw Error('Invalid component, quantity, ammo or price.');
 return {id:x.id,qty:x.qty,ammo:x.ammo??0,price:x.price??null};
 });
 const log=Array.isArray(v.log)?v.log.slice(-500).filter(x=>typeof x?.action==='string'&&typeof x?.detail==='string').map(x=>({action:x.action.slice(0,200),detail:x.detail.slice(0,220)})):[];
 return {schema:1,name:v.name.slice(0,120),hull:v.hull,crew:v.crew,template:v.template===v.hull&&catalog.templates.some(t=>t.id===v.template)?v.template:null,items,log};
}
export function componentTerms(p,h,{qty=1,ammo=0,price=null}={}){
 const s=sizeFactor[h.cl], c=cashFactor[h.cl], system=p.id==='system-drive';
 const unitCost=system?-Math.round(h.cost/10):p.id==='teleportation-pads'?(price??200000):p.cost===null?price:p.cost*(p.cs?c:1);
 const unitPower=system?-s:p.ps?Math.ceil(p.power*s):p.power;
 const unitMass=system?-2*s:p.ms?Math.ceil(p.mass*s):p.mass;
 const clip=p.ammo?Number(p.traits.match(/Ammo (\d+)/)?.[1]??0)*2**Math.max(0,h.cl-p.cl):0;
 const ammoMass=p.ammo?Math.max(0,Math.ceil(ammo/clip)-qty):0;
 return {unitCost,unitPower,unitMass,power:unitPower*qty,mass:unitMass*qty+ammoMass,hard:(p.hard??0)*qty,cost:(unitCost??0)*qty,ammoCost:(p.ammo??0)*ammo,clip,ammoMass,costMultiplier:p.cs?c:1,sizeMultiplier:p.ms||p.ps?s:1};
}
export function eligible(p,h){
 const station=h.speed===null;
 return p.cl<=h.cl&&(!['atmospheric-configuration','amphibious-operation'].includes(p.id)||h.cl<=1)&&(!station||!driveID.test(p.id)&&!['system-drive','fuel-bunkers','fuel-scoops'].includes(p.id));
}
export function calculate(d){
 const h=hulls.get(d.hull), t=catalog.templates.find(t=>t.id===d.template), warn=[], notes=[];
 const rows=d.items.map((x,index)=>{
  const p=parts.get(x.id), terms=componentTerms(p,h,x);
  if(!eligible(p,h))warn.push(p.name+' is not compatible with this hull.');
  if(terms.unitCost===null)warn.push(p.name+' needs a GM price. Cost is incomplete.');
  return {...x,...terms,p,index};
 });
 const sum=k=>rows.reduce((n,x)=>n+x[k],0);
 const n=id=>count(id,d.items), ups=rows.filter(x=>driveID.test(x.id));
 const system=n('system-drive');
 if(ups.reduce((s,x)=>s+x.qty,0)+system>1)warn.push('Install only one drive option. Upgrades replace one another.');
 if(n('atmospheric-configuration')&&n('amphibious-operation'))notes.push('Amphibious operation already includes atmospheric landing. Check whether you need both.');
 const max=h.crew[1]*(1+n('extended-life-support'));
 if(d.crew<h.crew[0]||d.crew>max)warn.push('Crew is outside the hull’s operating range.');
 const drive=h.speed===null?'Station':system?'System only':'Spike '+(ups.length?ups[0].id.match(driveID)[1]:'1');
 if(drive.startsWith('Spike')&&d.crew<3)notes.push('Fewer than three crew: routine spike drills are not normally safe (p. 94).');
 if(n('auto-targeting-system')>rows.filter(x=>x.p.kind==='Weapon').reduce((s,x)=>s+x.qty,0))notes.push('There are more auto-targeting systems than installed weapons (p. 96).');
 const totals={power:h.power-sum('power'),mass:h.mass-sum('mass'),hard:h.hard-sum('hard'),cost:h.cost+sum('cost'),ammo:sum('ammoCost'),
  cargo:n('cargo-space')*cargoFactor[h.cl],hidden:n('smugglers-hold')*[.2,2,20,200][h.cl],
  hp:h.hp+n('ablative-hull-compartments')*20,ac:h.ac+n('ablative-hull-compartments')+n('augmented-plating')*2,
  armor:h.armor,speed:h.speed===null?null:h.speed-n('augmented-plating'),drive,max,crew:d.crew,
  fuel:drive.startsWith('Spike')?1+n('fuel-bunkers'):0,
  stores:d.crew?2*2**Math.min(30,n('extended-stores'))*max/d.crew:null};
 for(const [k,label] of [['power','Power'],['mass','Mass'],['hard','Hardpoints']])
 if(totals[k]<0)warn.push(label+' over budget by '+(-totals[k])+'.');
 totals.maintenance=totals.cost*.05;
 totals.pay=d.crew*365*100;
 totals.provisions=d.crew*365*20;
 totals.days=Math.ceil(totals.cost/25000);
 return {h,t,rows,totals,warn,notes};
}
