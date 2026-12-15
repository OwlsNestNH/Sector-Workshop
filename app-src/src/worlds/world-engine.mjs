import {tags,stats,job} from './world-data.mjs';
export const fields=['tag1','tag2',...Object.keys(stats),...Object.keys(job)];
const textKeys={name:120,title:120,worldNote:2600,incident:1800,gmNotes:5000,brief:6000};
const blank=()=>({value:'',locked:false});
const copy=v=>JSON.parse(JSON.stringify(v));
const str=(v,m)=>typeof v==='string'&&v.length<=m;
const between=(v,m,n)=>Number.isInteger(v)&&v>=m&&v<=n;
const tagField=k=>k==='tag1'||k==='tag2';
const has=(o,k)=>Object.hasOwn(o,k);
const err=x=>{throw new Error(x);};
export function spec(key){
 if(tagField(key))return {name:key==='tag1'?'World tag 1':'World tag 2',page:'132',n:1,sides:100};
 if(has(stats,key))return {...stats[key],n:2,sides:6};
 if(has(job,key))return {...job[key],n:1,sides:job[key].values.length};
 return err('Unknown generator field.');
}
const other=k=>k==='tag1'?'tag2':'tag1';
export const nameOf=(k,v)=>tagField(k)?tags.find(t=>t.face===v)?.name||'':v;
export function newDraft(id){
 return {version:1,id,name:'',title:'',worldNote:'',incident:'',gmNotes:'',brief:'',rows:Object.fromEntries(fields.map(k=>[k,blank()])),audit:[]};
}
export const diceFor=(keys,s)=>keys.filter(k=>!s.rows[k].locked).map(k=>({key:k,...spec(k)}));
export const worldFields=fields.filter(k=>!has(job,k));
export const jobFields=Object.keys(job);
export function audit(s,n){
 s.audit.push(n);if(s.audit.length>350)s.audit.shift();
}
export function apply(source,event){
 const s=copy(source);
 if(event.type==='text'){
  if(!has(textKeys,event.key)||!str(event.value,textKeys[event.key]))err('Text is too long or the field is unknown.');
  if(s[event.key]!==event.value){
   s[event.key]=event.value;
   if(!['brief','gmNotes'].includes(event.key))audit(s,{key:event.key,kind:'Edit text',result:event.value.slice(0,120),page:''});
  }
  return s;
 }
 if(event.type==='lock'){
  if(!fields.includes(event.key))err('Unknown lock.');
  const r=s.rows[event.key];if(!r.value&&!r.locked)err('Choose or roll a value before locking it.');
  r.locked=!r.locked;audit(s,{key:event.key,kind:r.locked?'Locked':'Unlocked',result:nameOf(event.key,r.value),page:String(spec(event.key).page)});
  return s;
 }
 if(event.type==='set'){
  const {key,value}=event;
  if(!fields.includes(key)||s.rows[key].locked)err('Unlock that row before editing.');
  if(tagField(key)){
   if(!(value===''||between(value,1,100)))err('Select a listed world tag.');
   if(value&&s.rows[other(key)].value===value)err('Choose two distinct world tags.');
  }else if(!str(value,600))err('Keep this field under 600 characters.');
  if(s.rows[key].value!==value){
   s.rows[key].value=value;
   audit(s,{key,kind:'Chosen / edited',result:nameOf(key,value),page:String(spec(key).page)});
  }
  return s;
 }
 if(event.type!=='roll'||!['digital','manual'].includes(event.mode)||!Array.isArray(event.keys)||event.keys.some(k=>!fields.includes(k))||new Set(event.keys).size!==event.keys.length)err('Invalid roll request.');
 const active=diceFor(event.keys,s);if(!active.length)err('All selected rows are locked.');
 const request=new Set(active.map(x=>x.key)), final={};
 for(const d of active){
  const {key,n,sides}=d;
  if(!Array.isArray(event.rolls?.[key])||event.rolls[key].length!==n||event.rolls[key].some(v=>!between(v,1,sides)))err('Enter '+n+' d'+sides+' face(s) for '+d.name+'.');
  const dice=event.rolls[key],total=dice.reduce((a,b)=>a+b,0);
  if(tagField(key)){
   const otherValue=has(final,other(key))?final[other(key)]:request.has(other(key))?null:s.rows[other(key)].value;
   if(total===otherValue)err('Both tags came up the same. Reroll one tag; nothing was applied.');
   final[key]=total;
  }else if(has(stats,key))final[key]=d.table[total-2];
  else final[key]=d.values[total-1];
 }
 for(const {key,page} of active){
  s.rows[key].value=final[key];
  const rejected=event.discarded?.[key];const rerolls=Array.isArray(rejected)?rejected.filter(x=>between(x,1,100)).slice(0,40):[];
  audit(s,{key,kind:event.mode==='digital'?'Digital roll':'Physical roll',dice:[...event.rolls[key]],...(rerolls.length?{rerolls}:{}),result:nameOf(key,final[key]),page:String(page)});
 }
 return s;
}
export function randomRolls(keys,s,die){
 const rolls={},discarded={},active=diceFor(keys,s);
 const requested=new Set(active.map(d=>d.key));
 for(const {key,n,sides} of active){
  if(tagField(key)){
   const forbid=rolls[other(key)]?.[0]??(requested.has(other(key))?null:s.rows[other(key)].value);
   let face=die(sides),tries=0;
   while(face===forbid){
    if(++tries>40)err('Could not get a distinct second tag. Try again.');
    (discarded[key]??=[]).push(face);face=die(sides);
   }
   rolls[key]=[face];
  }else rolls[key]=Array.from({length:n},()=>die(sides));
 }
 return {rolls,discarded};
}
export function readDraft(s){
 if(!s||s.version!==1||!str(s.id,100)||!/^[a-z0-9-]+$/i.test(s.id)||!Object.entries(textKeys).every(([k,n])=>str(s[k],n)))err('Invalid World Generator draft.');
 if(!s.rows||Object.keys(s.rows).length!==fields.length||fields.some(k=>{
  const r=s.rows[k];return !r||typeof r.locked!=='boolean'||(r.locked&&!r.value)||(tagField(k)?!(r.value===''||between(r.value,1,100)):!str(r.value,600));
 }))err('Invalid world or job rows.');
 if(s.rows.tag1.value&&s.rows.tag1.value===s.rows.tag2.value)err('Draft has duplicate world tags.');
 if(!Array.isArray(s.audit)||s.audit.length>350||s.audit.some(a=>{
  if(!a||!(fields.includes(a.key)||has(textKeys,a.key))||!str(a.kind,30)||!str(a.result,600)||!str(a.page,25))return true;
  const d=fields.includes(a.key)?spec(a.key):null;
  return a.dice!==undefined&&(!d||!Array.isArray(a.dice)||a.dice.length!==d.n||a.dice.some(x=>!between(x,1,d.sides)))||
   a.rerolls!==undefined&&(!tagField(a.key)||!Array.isArray(a.rerolls)||a.rerolls.length>40||a.rerolls.some(x=>!between(x,1,100)));
 }))err('Invalid audit log.');
 if(s.sectorBinding!==undefined&&(!s.sectorBinding||!str(s.sectorBinding.sector,100)||!/^[a-z0-9-]+$/i.test(s.sectorBinding.sector)||!str(s.sectorBinding.base,8500)))err('Invalid sector link.');
 // Only read known fields; an import cannot smuggle extra properties into exports.
 return {version:1,id:s.id,...(s.sectorBinding?{sectorBinding:{sector:s.sectorBinding.sector,base:s.sectorBinding.base}}:{}),...Object.fromEntries(Object.keys(textKeys).map(k=>[k,s[k]])),rows:Object.fromEntries(fields.map(k=>[k,{value:s.rows[k].value,locked:s.rows[k].locked}])),audit:s.audit.map(a=>({key:a.key,kind:a.kind,result:a.result,page:a.page,...(a.dice?{dice:[...a.dice]}:{}),...(a.rerolls?{rerolls:[...a.rerolls]}:{})}))};
}
export function worldHooks(s){return ['tag1','tag2'].map(k=>tags.find(t=>t.face===s.rows[k].value)).filter(Boolean);}
export function warnings(s){
 const v=k=>s.rows[k].value;const out=[];
 if((v('air')&&v('air')!=='Breathable'||['Frozen','Burning'].includes(v('temperature')))&&['Several million','Hundreds of millions','Billions'].includes(v('population')))out.push('A large population lives under harsh conditions. Who controls shelter, food, or breathable air? Keep both results if that tension serves the campaign.');
 if(v('population')==='Failed colony'&&v('tech').startsWith('TL5'))out.push('A failed colony with pretech infrastructure: decide what still runs and who can reach it.');
 return out;
}
const get=(s,k)=>s.rows[k].value.trim?.()||'';
export function outline(s){
 const hooks=worldHooks(s);
 const k=x=>get(s,x);
 return {
  title:s.title.trim()||'Untitled job',
  world:s.name.trim()||'Unnamed world',
  objective:[k('objective'),k('object')].filter(Boolean).join(' '),
  stakes:hooks.length===2?'Both local pressures are in play: '+hooks[0].hook+' and '+hooks[1].hook+'. Decide which one controls access, and which one gives the crew leverage.':hooks.length?'Make access or payment depend on '+hooks[0].hook+'.':'Add two world tags to ground the job.',
  entry:k('patron')&&k('place')?k('patron')+' sets the meeting at '+k('place')+'.':'',
  consequence:k('opposition')?'If the crew walks away, '+k('opposition').slice(0,1).toLowerCase()+k('opposition').slice(1)+' gets the first chance to act.':''
 };
}
export function gmText(s){
 const o=outline(s);
 return [o.title+' · '+o.world,'GM ONLY','WORLD',
  ...worldFields.map(k=>spec(k).name+': '+(nameOf(k,s.rows[k].value)||'—')),
  s.worldNote.trim(),'JOB',
  ...jobFields.map(k=>spec(k).name+': '+(get(s,k)||'—')),
  o.objective&&'Objective at the table: '+o.objective,
  o.stakes,o.entry,o.consequence,s.incident.trim()&&'Campaign incident: '+s.incident.trim(),
  s.gmNotes.trim()&&'Private notes: '+s.gmNotes.trim(),'Sources: World Tags p. 132; environment tables pp. 160–168; adventure outline pp. 173–175. Job prompts are original.'].filter(Boolean).join('\n')+'\n';
}
export function playerText(s){return s.brief.trim()+'\n';}
export function publicPitch(s){
 const o=outline(s);return [s.title.trim(),s.name.trim()&&'World: '+s.name.trim(),o.objective&&'Job: '+o.objective, get(s,'reward')&&'Offered reward: '+get(s,'reward')].filter(Boolean).join('\n');
}
