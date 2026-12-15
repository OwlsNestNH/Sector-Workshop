import {validId,parseSector} from './sector-engine.mjs';
const prefix='sector-workshop-sector-v1:';
export const makeSectorId=()=>crypto.randomUUID();
export function getSector(storage,id){
 if(!validId(id))return null;
 try{
  const json=storage.getItem(prefix+id);if(!json)return null;
  const entry=JSON.parse(json),state=parseSector(entry.state);
  if(state.id!==id||!validId(entry.rev)||!Number.isFinite(entry.at))return null;
  return {rev:entry.rev,at:entry.at,state};
 }catch{return null;}
}
export function listSectors(storage){
 const out=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);
  if(k?.startsWith(prefix)){const item=getSector(storage,k.slice(prefix.length));if(item)out.push(item);}
 }
 return out.sort((a,b)=>b.at-a.at);
}
export function writeSector(storage,s,expected=null,makeId=makeSectorId){
 const state=parseSector(s);
 const raw=storage.getItem(prefix+state.id),old=getSector(storage,state.id);
 if(raw&&(!old||old.rev!==expected))throw Error('This sector changed in another tab. Reopen it and try the edit again.');
 const out={state,rev:makeId(),at:Date.now()};
 storage.setItem(prefix+state.id,JSON.stringify(out));return out;
}
export function sectorArgs(location){
 const p=new URL(location).searchParams;
 const sector=p.get('sector'),world=p.get('world');
 return {sector:validId(sector)?sector:'',world:validId(world)?world:''};
}
export function sectorLink(file,sector,world=''){
 const q=new URLSearchParams({sector});if(world)q.set('world',world);
 return file+'?'+q.toString();
}
