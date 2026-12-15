export const key='sector-workshop-crew-console-v1';
export const stations=['Unassigned','Captain','Bridge','Gunnery','Engineering','Comms'];
const tidy=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const isNum=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const fail=m=>{throw Error(m)};
const field=(v,min,max)=>isNum(v,min,max)?v:fail('Use a whole number from '+min+' to '+max+'.');
const id=v=>typeof v==='string'&&/^[a-z\d.~_-]{1,200}$/i.test(v);
export const uuid=()=>globalThis.crypto?.randomUUID?.()??(Date.now()+'-'+Math.random().toString(36).slice(2));
const copied=structuredClone;
const fmt=(n,max)=>n+'/'+max;
function spec(s){
 if(!record(s))fail('Missing ship.');
 return {name:tidy(s.name,120)||'Unnamed ship',hull:tidy(s.hull,100)||'Custom',drive:tidy(s.drive,40),source:tidy(s.source,200),maxHp:field(s.maxHp,1,99999),maxFuel:field(s.maxFuel,0,999),minCrew:field(s.minCrew,0,100000),maxCrew:field(s.maxCrew,s.minCrew,100000)};
}
export function makeConsole(ship,label='',uid=uuid()){
 const s=spec(ship);
 return {id:uid,name:tidy(label,120)||s.name,rev:0,body:{ship:{...s,hp:s.maxHp,fuel:s.maxFuel},crew:[],repairs:[]},audit:[],undo:[]};
}
function entry(m){
 if(!record(m)||!id(m.id)||!tidy(m.name,120)||!stations.includes(m.station))fail('Invalid crew member.');
 const maxHp=field(m.maxHp,1,99999),maxStrain=field(m.maxStrain,0,999);
 return {id:m.id,name:tidy(m.name,120),source:tidy(m.source,200),station:m.station,maxHp,hp:field(m.hp,0,maxHp),maxStrain,strain:field(m.strain,0,maxStrain)};
}
function body(value){
 if(!record(value)||!Array.isArray(value.crew)||value.crew.length>80||!Array.isArray(value.repairs)||value.repairs.length>100)fail('Invalid console state.');
 const src=value.ship,s=spec(src);
 const crew=value.crew.map(entry);
 const used=crew.filter(m=>m.station!=='Unassigned').map(m=>m.station);
 const links=crew.filter(m=>m.source).map(m=>m.source);
 if(new Set(crew.map(x=>x.id)).size!==crew.length||new Set(used).size!==used.length||new Set(links).size!==links.length)fail('Crew or station is duplicated.');
 const repairs=value.repairs.map(r=>{
  if(!record(r)||!id(r.id)||!tidy(r.label,180)||typeof r.done!=='boolean')fail('Invalid repair entry.');
  return {id:r.id,label:tidy(r.label,180),done:r.done};
 });
 if(new Set(repairs.map(x=>x.id)).size!==repairs.length)fail('Duplicate repair entry.');
 return {ship:{...s,hp:field(src.hp,0,s.maxHp),fuel:field(src.fuel,0,s.maxFuel)},crew,repairs};
}
export function validate(s){
 if(!record(s)||!id(s.id)||!tidy(s.name,120)||!isNum(s.rev,0,Number.MAX_SAFE_INTEGER-1)||!Array.isArray(s.audit)||s.audit.length>200||!Array.isArray(s.undo)||s.undo.length>24)fail('Invalid console file.');
 return {id:s.id,name:tidy(s.name,120),rev:s.rev,body:body(s.body),audit:s.audit.map(a=>{
  if(!record(a)||typeof a.at!=='string'||!Number.isFinite(Date.parse(a.at))||!tidy(a.note,240))fail('Invalid log entry.');
  return {at:a.at,note:tidy(a.note,240)};
 }),undo:s.undo.map(body)};
}
export function transition(s,a,at=new Date().toISOString()){
 const b=copied(s.body), h=b.ship;
 const member=()=>b.crew.find(m=>m.id===a.id)??fail('Crew member not found.');
 const repair=()=>b.repairs.find(r=>r.id===a.id)??fail('Repair task not found.');
 let note;
 switch(a.type){
 case 'add': {
  const maxHp=field(a.maxHp,1,99999),maxStrain=field(a.maxStrain,0,999);
  const m=entry({id:a.id??uuid(),name:a.name,source:a.source,station:'Unassigned',maxHp,hp:maxHp,maxStrain,strain:0});
  if(m.source&&b.crew.some(x=>x.source===m.source))fail('That character is already aboard.');
  b.crew.push(m);note='Added '+m.name+' to the roster.';break;
 }
 case 'remove': {const m=member();b.crew=b.crew.filter(x=>x.id!==m.id);note='Removed '+m.name+' from the roster.';break;}
 case 'station': {
  const m=member();
  if(!stations.includes(a.value))fail('Unknown station.');
  if(a.value===m.station)return s;
  if(a.value!=='Unassigned'&&b.crew.some(x=>x.station===a.value))fail(a.value+' already has a lead.');
  note=m.name+': '+m.station+' → '+a.value+'.';m.station=a.value;break;
 }
 case 'ship-hp': case 'fuel': {
  const k=a.type==='fuel'?'fuel':'hp', max=k==='hp'?h.maxHp:h.maxFuel, before=h[k];
  h[k]=field(a.value,0,max);if(before===h[k])return s;
  note=(k==='hp'?'Hull HP':'Fuel loads')+': '+fmt(before,max)+' → '+fmt(h[k],max)+'.';break;
 }
 case 'crew-hp': case 'strain': {
  const m=member(),k=a.type==='strain'?'strain':'hp',max=k==='hp'?m.maxHp:m.maxStrain, before=m[k];
  m[k]=field(a.value,0,max);if(before===m[k])return s;
  note=m.name+' '+(k==='hp'?'HP':'System Strain')+': '+fmt(before,max)+' → '+fmt(m[k],max)+'.';break;
 }
 case 'repair-add': {
  const label=tidy(a.label,180);if(!label)fail('Enter the repair or damage to track.');
  b.repairs.push({id:a.id??uuid(),label,done:false});note='Logged repair: '+label;break;
 }
 case 'repair-toggle': {const r=repair();r.done=!r.done;note=(r.done?'Completed repair: ':'Reopened repair: ')+r.label;break;}
 case 'undo': {
  if(!s.undo.length)fail('Nothing to undo.');
  return validate({...s,rev:s.rev+1,body:s.undo.at(-1),undo:s.undo.slice(0,-1),audit:[...s.audit,{at,note:'Undid last change.'}].slice(-200)});
 }
 default:fail('Unknown console action.');
 }
 return validate({...s,rev:s.rev+1,body:b,undo:[...s.undo,s.body].slice(-24),audit:[...s.audit,{at,note}].slice(-200)});
}
export function openStore(disk){
 function read(){
  const raw=disk.getItem(key);
  if(raw===null)return {active:'',saves:[]};
  let v;try{v=JSON.parse(raw)}catch{fail('Console storage could not be read; no data was overwritten.');}
  if(!record(v)||!Array.isArray(v.saves)||v.saves.length>100||typeof v.active!=='string')fail('Console storage is invalid.');
  const saves=v.saves.map(validate);
  if(new Set(saves.map(s=>s.id)).size!==saves.length)fail('Duplicate console IDs.');
  return {active:v.active,saves};
 }
 function write(v){disk.setItem(key,JSON.stringify(v));}
 return {read,select(id){const v=read();if(v.saves.some(s=>s.id===id))write({...v,active:id});},
 save(s,prior=null){
  const v=read(),i=v.saves.findIndex(x=>x.id===s.id);
  if(prior===null&&i!==-1||prior!==null&&(i===-1||v.saves[i].rev!==prior))fail('This console changed in another tab. Reload it before making another edit.');
  if(i===-1&&v.saves.length>=100)fail('This browser has reached 100 play consoles.');
  const next=validate(s);if(i<0)v.saves.push(next);else v.saves[i]=next;
  write({...v,active:next.id});return next;
 }};
}
export function importBackup(raw,newId=uuid()){
 if(raw?.format!=='swn-crew-console'||raw.version!==1)fail('Not a Crew & Ship Console backup.');
 const s=validate(raw.console);return validate({...s,id:newId,rev:0});
}
export function snapshotShip(draft,{calculate},source=''){
 const c=calculate(draft),t=c.totals;
 return spec({hull:c.h.name,name:draft.name||c.h.name,drive:t.drive,maxHp:t.hp,maxFuel:t.fuel,minCrew:c.h.crew[0],maxCrew:t.max,source});
}
export function snapshotCrew(draft,engine,source=''){
 const model=engine.compute(draft);
 if(!isNum(model.hp,1,99999)||!isNum(model.strain??0,0,999))fail('Set starting HP in Character Creator before adding this draft.');
 return {name:tidy(draft.identity.name,120)||'Unnamed character',source,maxHp:model.hp,maxStrain:model.strain??0};
}
