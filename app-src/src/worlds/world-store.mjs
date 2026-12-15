import {readDraft} from './world-engine.mjs';
const prefix='sector-workshop-world-and-job-v1:';
export const makeId=()=>crypto.randomUUID();
export function readSaved(storage){
 const rows=[];
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);
  if(!key?.startsWith(prefix))continue;
  try{
   const r=JSON.parse(storage.getItem(key));
   const state=readDraft(r.state);
   if(key!==prefix+state.id||typeof r.rev!=='string'||!Number.isFinite(r.at))continue;
   rows.push({state,rev:r.rev,at:r.at});
  }catch{ /* Ignore broken drafts without erasing them. */ }
 }
 return rows.sort((a,b)=>b.at-a.at);
}
export function save(storage,s,expected=null,id=makeId){
 let state=readDraft(s),conflict=false;
 const stale=storage.getItem(prefix+state.id);
 if(stale&&JSON.parse(stale).rev!==expected){
  state={...state,id:id(),name:(state.name||'Unnamed world').slice(0,101)+' · conflicted copy'};
  delete state.sectorBinding;
  conflict=true;
 }
 const rev=id(),at=Date.now();
 storage.setItem(prefix+state.id,JSON.stringify({state,rev,at}));
 return {state,rev,at,conflict};
}
export function importCopy(json,id){
 if(typeof json!=='string'||json.length>1500000)throw Error('Backup file is too large.');
 const copy={...readDraft(JSON.parse(json)),id};delete copy.sectorBinding;return copy;
}
