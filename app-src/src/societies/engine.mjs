import {sections,tables} from './data.mjs';
const has=(o,k)=>Object.hasOwn(o,k);
const text=(v,n)=>String(v??'').trim().slice(0,n);
const caps={name:100,world:120,situation:700,briefing:2200,secret:2200};
const blank=()=>({die:null,choice:'',locked:false});
export function newDraft(){
 return {format:'swn-society-v1',name:'',world:'',situation:'',briefing:'',secret:'',rows:Object.fromEntries(Object.keys(tables).map(k=>[k,blank()])),audit:[]};
}
function face(v,t){return Number.isInteger(v)&&v>=1&&v<=t.sides;}
export function readDraft(raw){
 const s=raw?.draft??raw;
 if(s?.format!=='swn-society-v1'||Object.entries(caps).some(([k,n])=>typeof s[k]!=='string'||s[k].length>n)||
    !s.rows||Object.keys(s.rows).length!==Object.keys(tables).length||!Array.isArray(s.audit)||s.audit.length>1000)throw Error('Invalid society draft.');
 const rows=Object.fromEntries(Object.entries(tables).map(([k,t])=>{
  const r=has(s.rows,k)&&s.rows[k];
  if(!r||r.die!==null&&!face(r.die,t)||typeof r.choice!=='string'||r.choice.length>300||typeof r.locked!=='boolean')throw Error('Invalid row for '+t.label+'.');
  return [k,{die:r.die,choice:r.choice,locked:r.locked}];
 }));
 const audit=s.audit.map(x=>{if(typeof x?.at!=='string'||x.at.length>40||typeof x?.detail!=='string'||x.detail.length>1000)throw Error('Invalid society audit event.');return {at:x.at,detail:x.detail};});
 return {format:s.format,...Object.fromEntries(Object.keys(caps).map(k=>[k,s[k]])),rows,audit};
}
export function current(row,t){return row.choice||(row.die===null?'':t.options[row.die-1]);}
export function edit(d,a,rand=Math.random,at=new Date().toISOString()){
 const s=readDraft(d),t=has(tables,a.key)?tables[a.key]:null,r=t?s.rows[t.id]:null;
 const details=[];
 function roll(key,manual){
  const p=tables[key],row=s.rows[key];
  if(row.locked)return;
  const n=manual??(1+Math.floor(rand()*p.sides));
  if(!face(n,p))throw Error('Enter a d'+p.sides+' result from 1 to '+p.sides+'.');
  row.die=n;row.choice='';
  details.push((manual!=null?'Manual':'Digital')+' d'+p.sides+'='+n+' · '+p.label+' (workflow p. '+p.page+'): '+current(row,p));
 }
 switch(a.type){
 case 'all':for(const key of Object.keys(tables))roll(key);break;
 case 'section':{const g=sections.find(x=>x.name===a.key);if(!g)throw Error('Unknown section.');g.rows.forEach(p=>roll(p.id));break;}
 case 'roll':case 'manual':
  if(!r)throw Error('Unknown prompt.');
  if(r.locked)throw Error('Unlock this prompt before changing it.');
  if(a.type==='manual'&&!face(a.value,t))throw Error('Enter a d'+t.sides+' result from 1 to '+t.sides+'.');
  roll(a.key,a.type==='manual'?a.value:undefined);break;
 case 'lock':
  if(!r||typeof a.value!=='boolean')throw Error('Invalid lock.');
  r.locked=a.value;details.push(t.label+(r.locked?' locked':' unlocked'));break;
 case 'choice':
  if(!r||r.locked)throw Error('Unlock this prompt before editing it.');
  r.choice=text(a.value,300);details.push(t.label+' set to '+(r.choice||'(rolled prompt)'));break;
 case 'field':
  if(!has(caps,a.key))throw Error('Unknown field.');
  s[a.key]=text(a.value,caps[a.key]);details.push('Edited '+a.key+'.');break;
 default:throw Error('Unsupported edit.');
 }
 s.audit=[...s.audit,...details.map(detail=>({at,detail}))].slice(-1000);return s;
}
export function job(s){
 const v=k=>current(s.rows[k],tables[k]);
 return {patron:v('s3r4'),pressure:v('s1r5')||v('s2r4'),advantage:v('s2r3'),place:v('s0r4'),
  prompt:v('s3r4')&&v('s1r5')?'Ask the patron what deal they can offer the crew to address the pressure before it worsens. Decide who would lose if it works.':''};
}
export function playerText(s){return [s.name||'Unnamed society',s.world?('World: '+s.world):'',s.briefing].filter(Boolean).join('\n\n');}
