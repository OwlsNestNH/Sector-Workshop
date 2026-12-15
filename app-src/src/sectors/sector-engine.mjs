import {newDraft,readDraft,worldFields,randomRolls,apply as applyWorld} from '../worlds/world-engine.mjs';
export const columns=8,rows=10;
const copy=x=>JSON.parse(JSON.stringify(x));
const fail=x=>{throw Error(x);};
export const key=(q,r)=>String(q).padStart(2,'0')+String(r).padStart(2,'0');
export const norm=x=>x.trim().normalize('NFKC').toLowerCase();
export const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,100}$/i.test(id);
const title=(v,n=120)=>typeof v==='string'&&Boolean(v.trim())&&v.length<=n;
const integer=(v,l,h)=>Number.isInteger(v)&&v>=l&&v<=h;
const inside=(q,r)=>integer(q,1,columns)&&integer(r,1,rows);
export const cells=Array.from({length:columns*rows},(_,i)=>({q:Math.floor(i/rows)+1,r:i%rows+1}));
export const views={sector:[1,8,1,10],A:[1,4,1,5],B:[5,8,1,5],C:[1,4,6,10],D:[5,8,6,10]};
export function viewCells(view='sector'){
 const [l,h,t,b]=views[view]??views.sector;
 return cells.filter(({q,r})=>q>=l&&q<=h&&r>=t&&r<=b);
}
function axial(p){const q=p.q-1;return [q,p.r-1-Math.floor(q/2)];}
export function distance(a,b){
 const [q,r]=axial(a),[u,v]=axial(b);
 return (Math.abs(q-u)+Math.abs(r-v)+Math.abs(q+r-u-v))/2;
}
export function point(q,r,size=36){
 const col=q-1,row=r-1;
 return [size+size*1.5*col,size+Math.sqrt(3)*size*(row+0.5*(col%2))];
}
// Offsets are percentages of the hex radius, never map coordinates.
export const offsetLimit=40;
export function markerPoint(w,size=36){
 const [x,y]=point(w.q,w.r,size);
 return [x+(w.offset?.x??0)*size/100,y+(w.offset?.y??0)*size/100];
}
export function connected(s,range=3){
 const out=[];const rest=new Map(s.systems.map(x=>[x.id,x]));
 while(rest.size){
  const first=rest.values().next().value, group=[first];rest.delete(first.id);
  for(let i=0;i<group.length;i++)for(const b of [...rest.values()])if(distance(group[i],b)<=range){rest.delete(b.id);group.push(b);}
  out.push(group);
 }
 return out;
}
export const nameOr=(s,id)=>s.systems.find(w=>w.id===id)?.name||'Unknown system';
export const routeKey=(a,b)=>[a,b].sort().join(':');
export function worldProfile(draft){
 const d=readDraft(draft);
 return Object.fromEntries(worldFields.map(k=>[k,d.rows[k].value]));
}
function normalizeProfile(profile){
 if(!profile||Object.keys(profile).length!==worldFields.length||worldFields.some(k=>!Object.hasOwn(profile,k)))fail('Invalid world profile.');
 const d=newDraft('validate');
 for(const k of worldFields)d.rows[k].value=profile[k];
 return worldProfile(d);
}
export function emptySector(id,name='Untitled sector'){return {version:1,id,name,systems:[],routes:[],audit:[]};}
const rowName='Aster Bracken Cinder Drift Ember Fallow Gannet Hollow Ilex Juniper Kiln Lark Meridian Nacre Orison Pike Quartz Rill Sable Tarn Umber Vale Wren Yarrow Zenith Lantern Moor Brine Spindle Keel'.split(' ');
export function parseSector(s){
 if(!s||s.version!==1||!validId(s.id)||!title(s.name)||!Array.isArray(s.systems)||s.systems.length>80||!Array.isArray(s.routes)||s.routes.length>350||!Array.isArray(s.audit)||s.audit.length>300)fail('Invalid sector.');
 if(s.chart!==undefined&&(!s.chart||!validId(s.chart.id)||!Array.isArray(s.chart.lanes)||s.chart.lanes.length>350))fail('Invalid linked chart.');
 const ids=new Set(),positions=new Set(),names=new Set(),byId=new Map(),anchors=new Set();
 const systems=s.systems.map(w=>{
  if(!w||!validId(w.id)||ids.has(w.id)||!title(w.name)||!inside(w.q,w.r)||typeof w.locked!=='boolean'||typeof w.policy!=='string'||w.policy.length>120||typeof w.note!=='string'||w.note.length>1200)fail('Invalid system.');
  const hex=key(w.q,w.r),name=norm(w.name);
  if(positions.has(hex)||names.has(name))fail('Each system needs its own name and hex.');
  const out={id:w.id,q:w.q,r:w.r,name:w.name.trim(),locked:w.locked,policy:w.policy.trim(),note:w.note,profile:normalizeProfile(w.profile)};
  if(w.offset!==undefined){
   if(!w.offset||!integer(w.offset.x,-offsetLimit,offsetLimit)||!integer(w.offset.y,-offsetLimit,offsetLimit))fail('Map offsets must be whole numbers from −40 to +40.');
   if(w.offset.x||w.offset.y)out.offset={x:w.offset.x,y:w.offset.y};
  }
  if(w.anchor!==undefined){
   if(!s.chart||!validId(w.anchor)||anchors.has(w.anchor))fail('Invalid or duplicate chart anchor.');
   anchors.add(w.anchor);out.anchor=w.anchor;
  }
  ids.add(w.id);positions.add(hex);names.add(name);byId.set(w.id,out);return out;
 });
 const edges=new Set();
 const routes=s.routes.map(x=>{
  if(!x||!ids.has(x.from)||!ids.has(x.to)||x.from===x.to||typeof x.label!=='string'||x.label.length>120||typeof x.advanced!=='boolean')fail('Invalid route.');
  const k=routeKey(x.from,x.to);if(edges.has(k))fail('That route already exists.');
  if(!x.advanced&&distance(byId.get(x.from),byId.get(x.to))>3)fail('A route exceeds Spike-3. Review it before changing the map.');
  edges.add(k);return {from:x.from,to:x.to,label:x.label,advanced:x.advanced};
 });
 const audit=s.audit.map(x=>{
  if(typeof x!=='string'||x.length>4000)fail('Invalid sector history.');
  return x;
 });
 const out={version:1,id:s.id,name:s.name.trim(),systems,routes,audit};
 if(s.chart){
  const seen=new Set();
  const lanes=s.chart.lanes.map(l=>{
   if(!l||!anchors.has(l.from)||!validId(l.to)||!validId(l.chart)||l.chart===s.chart.id)fail('Invalid boundary lane.');
   const k=[l.from,l.chart,l.to].join('|');
   if(seen.has(k))fail('Duplicate boundary lane.');
   seen.add(k);return {from:l.from,chart:l.chart,to:l.to};
  });
  out.chart={id:s.chart.id,lanes};
 }
 return out;
}
export const asWorldDraft=w=>{
 const d=newDraft(w.id);d.name=w.name;
 for(const k of worldFields)d.rows[k].value=w.profile[k];
 return d;
};
export const profileKey=w=>JSON.stringify([w.name,w.profile]);
function note(s,t){s.audit.push(t);if(s.audit.length>300)s.audit.shift();}
export function system(id,q,r,name){return {id,q,r,name,locked:false,policy:'',note:'',profile:worldProfile(newDraft(id))};}
const at=(s,id)=>s.systems.find(w=>w.id===id)??fail('Select a system.');
export function editSector(original,x){
 const s=parseSector(original);
 let w, detail;
 switch(x.type){
 case 'rename':
  s.name=x.name;detail='Named sector '+x.name+'.';break;
 case 'add':
  w=system(x.id,x.q,x.r,x.name);s.systems.push(w);detail='Added '+w.name+' at '+key(w.q,w.r)+'.';break;
 case 'lock':
  w=at(s,x.id);w.locked=!w.locked;detail=(w.locked?'Locked ':'Unlocked ')+w.name+'.';break;
 case 'edit':{
  w=at(s,x.id);if(w.locked)fail('Unlock the system before editing, moving, or syncing its profile.');
  if(x.expected&&profileKey(w)!==x.expected)fail('This world’s map profile changed. Pull the map profile into the job draft before sending changes.');
  const prior=w.name+' at '+key(w.q,w.r);
  for(const k of ['q','r','name','policy','note','profile'])if(Object.hasOwn(x.patch,k))w[k]=copy(x.patch[k]);
  detail='Updated '+prior+' → '+w.name+' at '+key(w.q,w.r)+'.';break;}
 case 'offset':{
  w=at(s,x.id);if(w.locked)fail('Unlock the system before shifting its map marker.');
  w.offset={x:x.x,y:x.y};detail='Map marker for '+w.name+': '+x.x+' horizontal, '+x.y+' vertical. Hex and lanes unchanged.';break;}
 case 'remove':
  w=at(s,x.id);if(w.locked)fail('Unlock the system before removing it.');
  s.systems=s.systems.filter(o=>o.id!==w.id);
  s.routes=s.routes.filter(r=>r.from!==w.id&&r.to!==w.id);
  if(s.chart)s.chart.lanes=s.chart.lanes.filter(l=>l.from!==w.anchor);
  detail='Removed '+w.name+' and its map routes. Linked faction records were not deleted.';break;
 case 'route-add':
  w=at(s,x.from);at(s,x.to);
  s.routes.push({from:x.from,to:x.to,label:x.label||'',advanced:!!x.advanced});
  detail='Added route '+w.name+' ↔ '+nameOr(s,x.to)+'.';break;
 case 'route-remove':
  if(!s.routes.some(r=>routeKey(r.from,r.to)===x.key))fail('That route is not on the map.');
  s.routes=s.routes.filter(r=>routeKey(r.from,r.to)!==x.key);
  detail='Removed one trade route.';break;
 default:fail('Unknown map edit.');
 }
 note(s,detail);return parseSector(s);
}
function edgeSort(p,candidates){
 const edges=[{n:p.q-1,reward:o=>-o.q},{n:columns-p.q,reward:o=>o.q},{n:p.r-1,reward:o=>-o.r},{n:rows-p.r,reward:o=>o.r}].sort((a,b)=>a.n-b.n);
 const edge=edges[0].reward;
 return [...candidates].sort((a,b)=>distance(a,p)-distance(b,p)||edge(b)-edge(a)||a.q-b.q||a.r-b.r);
}
function bridging(s,free,preferred){
 const groups=connected(s);
 if(groups.length<2)return edgeSort(preferred,free)[0];
 let closest=null;
 for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++)for(const a of groups[i])for(const b of groups[j]){
  const d=distance(a,b);if(!closest||d<closest.d)closest={a,b,d};
 }
 const {a,b}=closest;
 return [...free].sort((u,v)=>{
  const score=o=>[Math.max(distance(a,o),distance(b,o)),distance(a,o)+distance(b,o),distance(preferred,o)];
  const x=score(u),y=score(v);
  return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];
 })[0];
}
export function rollSector(original,die,makeId){
 const s=parseSector(original);
 const size=die(10);if(!integer(size,1,10))fail('Invalid sector size die.');
 const desired=20+size;
 let add=0;
 note(s,'Sector size 1d10 + 20: '+size+' + 20 = '+desired+'. Existing systems and routes were kept.');
 const used=new Set(s.systems.map(w=>norm(w.name)));
 while(s.systems.length<desired){
  const q=die(8),r=die(10);if(!inside(q,r))fail('Invalid placement die.');
  const preferred={q,r},occupied=new Set(s.systems.map(w=>key(w.q,w.r)));
  const free=cells.filter(c=>!occupied.has(key(c.q,c.r)));
  const p=s.systems.length<20?edgeSort(preferred,free)[0]:bridging(s,free,preferred);
  const base=rowName[add%rowName.length];let name=base;
  let suffix=2;while(used.has(norm(name)))name=base+' '+suffix++;
  used.add(norm(name));const w=system(makeId(),p.q,p.r,name);
  const d=asWorldDraft(w), out=randomRolls(worldFields,d,die);
  const populated=applyWorld(d,{type:'roll',keys:worldFields,mode:'digital',...out});
  w.profile=worldProfile(populated);s.systems.push(w);
  const recorded=populated.audit.map(n=>n.key+' '+n.dice.join('+')+(n.rerolls?.length?' (discard '+n.rerolls.join(', ')+')':'')+' → '+n.result).join('; ');
  note(s,'Placed '+name+' at '+key(p.q,p.r)+' (d8/d10 '+q+'/'+r+'); '+recorded+'.');add++;
 }
 if(!add)note(s,'No systems added: '+s.systems.length+' already on the map.');
 return parseSector(s);
}

export function sectorIndex(s){
 return {id:s.id,name:s.name,worlds:s.systems.map(w=>({id:w.id,name:w.name,q:w.q,r:w.r,tl:w.profile.tech,retired:false})),routes:s.routes.map(r=>({...r}))};
}
export function validateSectorIndex(x){
 if(!x||!validId(x.id)||!title(x.name)||!Array.isArray(x.worlds)||x.worlds.length>350)fail('Invalid linked sector.');
 const ids=new Set(),names=new Set();
 for(const w of x.worlds){
  if(!w||!validId(w.id)||ids.has(w.id)||!title(w.name)||names.has(norm(w.name))||!inside(w.q,w.r)||typeof w.retired!=='boolean'||typeof w.tl!=='string'||w.tl.length>600)fail('Invalid or ambiguous linked system.');
  ids.add(w.id);names.add(norm(w.name));
 }
 if(x.routes!==undefined){
  if(!Array.isArray(x.routes)||x.routes.length>350)fail('Invalid linked trade routes.');
  const routes=new Set();
  for(const r of x.routes){
   const k=r&&routeKey(r.from,r.to);
   if(!r||!ids.has(r.from)||!ids.has(r.to)||r.from===r.to||routes.has(k)||typeof r.label!=='string'||r.label.length>120||typeof r.advanced!=='boolean')fail('Invalid linked trade route.');
   routes.add(k);
  }
 }
 return x;
}
export function mergeFactionSector(campaign,index){
 const next=validateSectorIndex(copy(index)), old=campaign.sector?validateSectorIndex(campaign.sector):null;
 if(old&&old.id!==next.id)fail('This faction campaign is linked to a different sector. Choose a different campaign so histories stay separate.');
 const known=new Map(old?.worlds.map(w=>[norm(w.name),w])??[]);
 for(const previous of old?.worlds??[])if(!next.worlds.some(w=>w.id===previous.id))next.worlds.push({...previous,retired:true});
 validateSectorIndex(next);
 const byId=new Map(next.worlds.map(w=>[w.id,w])), names=new Map(next.worlds.map(w=>[norm(w.name),w]));
 // Prior labels in the audit intentionally stay as written. Only rename current location references.
 const references=new Map();
 const position=(value)=>{
  const key=norm(value),oldWorld=known.get(key), valueNow=oldWorld?byId.get(oldWorld.id).name:value;
  const previous=references.get(norm(valueNow));
  if(previous&&previous!==key)fail('Two occupied locations would merge under the same name. Rename one map system before syncing.');
  references.set(norm(valueNow),key);
  if(old&&names.has(norm(valueNow))&&!oldWorld&&known.has(norm(valueNow)))fail('Location change is ambiguous. Keep system names distinct.');
  return valueNow;
 };
 const factions=campaign.factions.map(f=>({...f,home:position(f.home),moving:f.moving?{...f.moving,to:position(f.moving.to)}:f.moving,assets:f.assets.map(a=>({...a,world:position(a.world)}))}));
 return {...campaign,sector:next,factions};
}
