import {readCampaign} from './faction-engine.mjs';
export const prefix='sector-workshop-factions-v1:';
export const makeId=()=>globalThis.crypto.randomUUID();
export function readSaved(storage){
 const rows=[];
 for(let i=0;i<storage.length;i++){
  const k=storage.key(i);if(!k?.startsWith(prefix))continue;
  try{
   const r=JSON.parse(storage.getItem(k));
   if(!r||k!==prefix+r.state.id||typeof r.rev!=='string')continue;
   rows.push({...r,state:readCampaign(r.state)});
  }catch{ /* Leave malformed data intact without blocking valid drafts. */ }
 }
 return rows.sort((a,b)=>b.at-a.at);
}
export function persist(storage,state,expected=null,newId=makeId){
 readCampaign(state);
 const prior=storage.getItem(prefix+state.id);
 let conflict=false, saved=state;
 if(prior&&JSON.parse(prior).rev!==expected){
  saved={...state,id:newId(),name:(state.name.slice(0,102)+' · conflicted copy')};conflict=true;
 }
 const row={state:saved,rev:newId(),at:Date.now()};
 storage.setItem(prefix+saved.id,JSON.stringify(row));return {...row,conflict};
}
export function importCopy(input,id) {
 if(typeof input!=='string'||input.length>4500000)throw Error('Campaign file is too large.');
 const s=readCampaign(JSON.parse(input));s.id=id;s.past=[];return s;
}
