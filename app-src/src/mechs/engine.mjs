import {hulls,kit,stock} from './data.mjs';
const has=(x,k)=>Object.hasOwn(x,k);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const id=()=>globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2);
const timestamp=()=>new Date().toISOString();
const unit=z=>typeof z==='number'?z:Number(z.slice(0,-1));
const scaled=(z,size)=>unit(z)*(typeof z==='number'?1:[1,2,4][size]);
const mult=(p,h)=>p.kind==='Weapon'?1:[1,3,6][h.size];
export function sizeCheck(p,h){
 return h.size<p.min?'Needs a '+['Suit','Light','Heavy'][p.min]+' hull or larger.':
 p.tag==='psi'&&!h.psi?'Requires a psimech hull.':p.name==='Rail Cannon'&&h.name!=='Heavy Shock'?'Requires Heavy Shock (specific restriction on p. 309).':'';
}
export function quote(p,h,line={}){
 const scale=mult(p,h), upgraded=p.tag==='tl4'&&line.tl4===true, pretech=p.tag==='grav'&&h.size===2;
 const baseCost=p.cost*scale*(upgraded?2:1),cost=pretech?Math.max(500000,line.price??baseCost):baseCost;
 const q=line.qty??1;
 return {power:scaled(p.power,h.size)*q,mass:scaled(p.mass,h.size)*q,hard:p.hard*q,cost:cost*q,scale,
  baseCost,pretech,upgraded,damage:p.damage==='d12/class'?(h.size+1)+'d12':p.damage,
  arithmetic:q+' × '+(pretech?cost+' cr pretech price':p.cost+' cr × '+scale+(upgraded?' × 2 TL4':''))+' = '+cost*q+' cr'};
}
export function newDraft(hull='Shock Suit',template=''){
 const t=has(stock,template)?stock[template]:null;
 if(!has(hulls,t?.hull??hull))throw Error('Unknown hull.');
 return {format:'swn-mech-v1',name:template||'',hull:t?.hull??hull,template:t?template:'',budget:null,parts:(t?.parts??[]).map(x=>{
  const [part,qty=1,tl4=false]=typeof x==='string'?[x]:x;return {id:id(),part,qty,tl4,price:null};
 }),audit:[{at:timestamp(),text:t?'Loaded '+template+' example (p. '+t.page+').':'Started bare '+hull+' hull (p. 304).'}]};
}
export function readDraft(raw){
 const s=raw?.draft??raw;
 if(!s||s.format!=='swn-mech-v1'||typeof s.name!=='string'||s.name.length>120||!has(hulls,s.hull)||
 !(s.template===''||has(stock,s.template))||(s.budget!==null&&!int(s.budget,0,1e9))||!Array.isArray(s.parts)||s.parts.length>100||
 !Array.isArray(s.audit)||s.audit.length>1000)throw Error('Invalid SWN mech draft.');
 const ids=new Set(),parts=s.parts.map(x=>{
  if(!x||typeof x.id!=='string'||!/^[\w-]{1,120}$/.test(x.id)||ids.has(x.id)||!has(kit,x.part)||typeof x.tl4!=='boolean'||
     !int(x.qty,1,kit[x.part].tag==='repeat'?99:1)||(x.price!==null&&(!int(x.price,500000,1e9)||kit[x.part].tag!=='grav')))throw Error('Invalid mech installation.');
  ids.add(x.id);return {id:x.id,part:x.part,qty:x.qty,tl4:x.tl4&&kit[x.part].tag==='tl4',price:x.price};
 });
 const audit=s.audit.map(e=>{if(typeof e?.text!=='string'||e.text.length>500||typeof e.at!=='string'||e.at.length>35)throw Error('Invalid audit.');return {at:e.at,text:e.text};});
 return {format:s.format,name:s.name,hull:s.hull,template:s.template,budget:s.budget,parts,audit};
}
export function compute(d){
 const h=hulls[d.hull],errors=[],warnings=[],seen=new Set(),use={power:0,mass:0,hard:0},rows=[];
 let cost=h.cost,acBonus=0,speed=h.speed,hp=h.hp,cargo=0,psiArmor=0,psiConditional=0,ap=0,maintLoads=0;
 for(const line of d.parts){
  const p=kit[line.part],q=quote(p,h,line),fit=sizeCheck(p,h);
  if(fit)errors.push(p.name+': '+fit);
  const duplicate=seen.has(p.name)&&p.tag!=='repeat'&&p.kind!=='Weapon';
  if(duplicate)errors.push(p.name+': duplicate installations are not allowed.');
  seen.add(p.name);
  rows.push({line,p,q,fit});cost+=q.cost;
  for(const key of Object.keys(use))use[key]+=q[key];
  if(fit||duplicate)continue;
  if(p.tag==='ecm'){speed--;acBonus+=2;}
  if(p.tag==='buffer')hp+=20;
  if(p.tag==='cargo')cargo+=([100,500,2000][h.size])*line.qty;
  if(p.tag==='overlay')ap=Math.max(ap,5);
  if(p.tag==='vanguard')ap=Math.max(ap,15);
  if(p.tag==='shunt')psiArmor+=10;
  if(p.name==='Neural Static Generator')psiConditional+=5;
  if(p.tag==='maintenance')maintLoads=7;
  if(q.pretech)warnings.push('Heavy antigrav needs GM confirmation of pretech availability. The listed minimum is 500,000 cr.');
 }
 if(seen.has('Vanguard Plating')&&seen.has('Hardened Polyceramic Overlay'))warnings.push('Vanguard and Overlay do not stack. Only the better AP reduction applies.');
 const free=Object.fromEntries(Object.keys(use).map(k=>[k,h[k]-use[k]]));
 for(const [k,v] of Object.entries(free))if(v<0)errors.push('Over '+({hard:'Hardpoints',power:'Power',mass:'Mass'}[k])+' by '+(-v)+'.');
 if(d.budget!==null&&cost>d.budget)errors.push('Over budget by '+(cost-d.budget).toLocaleString('en-US')+' cr.');
 const source=d.template&&stock[d.template],stockDiff=[];
 if(source){
  const original=computeBaseline(source);
  for(const [k,v] of Object.entries(source.printed))if(original[k]!==v)stockDiff.push({field:k,printed:v,table:original[k]});
  if(source.capacityNote)stockDiff.unshift({note:source.capacityNote});
 }
 return {h,rows,cost,free,use,errors,warnings,stockDiff,speed,acBonus,hp,cargo,psiArmor,psiConditional,ap,maintLoads,move:speed*(h.size===0?10:20),improvised:(h.size+1)+'d8',repair:h.size?1000:500};
}
function computeBaseline(t){
 const h=hulls[t.hull],out={cost:h.cost,power:h.power,mass:h.mass};
 for(const example of t.parts){const [p,qty=1,tl4=false]=typeof example==='string'?[example]:example;
  const q=quote(kit[p],h,{qty,tl4});out.cost+=q.cost;out.power-=q.power;out.mass-=q.mass;}
 return out;
}
export function edit(original,a,at=timestamp()){
 const s=readDraft(original);let text='';
 const row=s.parts.find(x=>x.id===a.id);
 switch(a.type){
 case 'name':s.name=String(a.value??'').trim().slice(0,120);text='Named design '+(s.name||'Untitled');break;
 case 'hull':
  if(!has(hulls,a.value))throw Error('Unknown hull.');
  text='Hull: '+s.hull+' → '+a.value+' (p. 304). Existing installations retained for review.';s.hull=a.value;break;
 case 'budget':
  if(a.value!==null&&!int(a.value,0,1e9))throw Error('Enter a whole credit budget.');
  s.budget=a.value;text='Budget: '+(a.value===null?'not set':a.value+' cr');break;
 case 'add':{
  if(!has(kit,a.value))throw Error('Choose a listed component.');
  const p=kit[a.value],fit=sizeCheck(p,hulls[s.hull]);
  if(fit)throw Error(fit);
  const existing=s.parts.find(x=>x.part===a.value);
  if(existing&&p.tag!=='repeat'&&p.kind!=='Weapon')throw Error('This fitting or defense can only be installed once.');
  if(existing&&p.tag==='repeat'){if(existing.qty>=99)throw Error('Maximum quantity is 99.');existing.qty++;}
  else s.parts.push({id:id(),part:p.name,qty:1,tl4:false,price:null});
  text='Installed '+p.name+' (p. '+p.page+').';break;}
 case 'remove':
  if(!row)throw Error('That component is not installed.');
  s.parts=s.parts.filter(x=>x.id!==row.id);text='Removed '+row.part+'.';break;
 case 'qty':
  if(!row||kit[row.part].tag!=='repeat'||!int(a.value,1,99))throw Error('Only Ammo Cells support quantities from 1 to 99.');
  row.qty=a.value;text=row.part+' quantity: '+row.qty;break;
 case 'tl4':
  if(!row||kit[row.part].tag!=='tl4'||typeof a.value!=='boolean')throw Error('No listed TL4 surcharge for that weapon.');
  row.tl4=a.value;text=row.part+' set to '+(a.value?'TL4, double cost':'base TL3 cost')+' (pp. 308–309).';break;
 case 'price':
  if(!row||kit[row.part].tag!=='grav'||hulls[s.hull].size!==2||a.value!==null&&!int(a.value,500000,1e9))throw Error('Heavy pretech nodes cost at least 500,000 cr.');
  row.price=a.value;text='Heavy antigrav node cost: '+(a.value??500000)+' cr (p. 305).';break;
 default:throw Error('Unknown mech edit.');
 }
 if(s.parts.length>100)throw Error('The draft can hold up to 100 installation rows.');
 s.audit=[...s.audit.slice(-999),{at,text}];return s;
}
