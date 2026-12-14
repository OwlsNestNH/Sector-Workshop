(function(root){
'use strict';
const legacyKey='swn-revised-standalone-v1', prefix='swn-revised-drafts-v2:', prefsKey='swn-revised-drafts-v2-settings';
const removedPrefix='swn-revised-drafts-v2-removed:';
const safeId=v=>typeof v==='string'&&/^[A-Za-z0-9_~.-]{1,160}$/.test(v);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const token=()=>Math.random().toString(36).slice(2)+Date.now().toString(36)+Math.random().toString(36).slice(2);
const clone=v=>JSON.parse(JSON.stringify(v));
const covers=(a,b)=>Object.entries(b).every(([writer,seq])=>has(a,writer)&&a[writer]>=seq);
const same=(a,b)=>a&&b&&a.logicalId===b.logicalId&&a.writer===b.writer&&a.seq===b.seq;
function open(disk,validate,writer=token()){
 const removalKey=id=>removedPrefix+id;
 const writersAfterDeletion=new Map();
 function keys(){return Array.from({length:disk.length},(_,i)=>disk.key(i)).filter(Boolean);}
 function removals(id,allKeys=keys()){
  const base=removalKey(id)+':';
  return allKeys.filter(k=>k.startsWith(base)).flatMap(k=>{
   try{
    const c=JSON.parse(disk.getItem(k));
    return c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length&&Object.entries(c).every(([w,n])=>safeId(w)&&Number.isInteger(n)&&n>0)?[c]:[];
   }catch{return [];}
  });
 }
 const fullyRemoved=id=>safeId(id)&&disk.getItem(removalKey(id))==='1';
 const related=(a,b)=>covers(a,b)||covers(b,a);
 function deleted(id,parent){
  if(fullyRemoved(id))return true;
  if(parent&&fullyRemoved(parent.logicalId))return true;
  return Boolean(parent?.clock&&removals(parent.logicalId).some(clock=>related(parent.clock,clock)));
 }
 function load(){
  const groups=new Map(), states=Object.create(null), versions=Object.create(null), alternate=new Set();
  let invalid=0,conflicts=0;
  function read(key){const s=disk.getItem(key);if(s==null)return null;try{return JSON.parse(s);}catch{invalid++;return null;}}
  function add(entry){validate(entry.state);if(!groups.has(entry.logicalId))groups.set(entry.logicalId,[]);groups.get(entry.logicalId).push(entry);}
  const legacy=read(legacyKey);
  for(const [id,s] of Object.entries(legacy?.states??{})){
   try{if(!safeId(id)||s?.id!==id)throw Error('Bad saved ID');add({logicalId:id,state:s,writer:'',seq:0,clock:{},at:0});}catch{invalid++;}
  }
  for(let i=0;i<disk.length;i++){
   const k=disk.key(i);if(!k?.startsWith(prefix))continue;
   const e=read(k);if(!e)continue;
   try{
    if(!safeId(e.logicalId)||!safeId(e.writer)||!e.clock||e.state?.id!==e.logicalId||!Number.isInteger(e.seq)||e.seq<1||e.clock[e.writer]!==e.seq||
      Object.entries(e.clock).some(([w,n])=>!safeId(w)||!Number.isInteger(n)||n<1)||k!==prefix+e.logicalId+':'+e.writer)throw Error('Bad revision');
    add(e);
   }catch{invalid++;}
  }
  const allKeys=keys();
  for(const [id,list] of groups){
   if(fullyRemoved(id))continue;
   const tombstones=removals(id,allKeys);
   const remaining=list.filter(e=>!tombstones.some(clock=>related(e.clock,clock)));
   const heads=remaining.filter(e=>!remaining.some(other=>other!==e&&covers(other.clock,e.clock)&&!covers(e.clock,other.clock)));
   heads.sort((a,b)=>b.at-a.at||b.writer.localeCompare(a.writer));
   for(const [i,e] of heads.entries()){
    const key=i?id+'~'+e.writer:id;
    if(fullyRemoved(key)||i&&groups.has(key))continue; // The user already saved this recovered revision as its own draft.
    if(i){alternate.add(key);conflicts++;}
    states[key]=key===id?e.state:{...e.state,id:key};
    versions[key]=e;
   }
  }
  const prefs=read(prefsKey)??legacy??{};
  return {states,versions,alternate,conflicts,invalid,prefs:{active:prefs.active||'',dice:prefs.dice==='manual'?'manual':'digital'}};
 }
 function save(state,parent){
  validate(state);
  const logicalId=state.id;
  if(!safeId(logicalId))throw Error('Cannot save this draft identifier.');
  if(deleted(logicalId,parent))throw Error('This draft was deleted.');
  const clock=parent?.logicalId===logicalId?{...parent.clock}:{};
  let lane=writersAfterDeletion.get(logicalId)??writer;
  // The same tab may edit the surviving copy next. Never reuse a revision counter
  // that is part of a deleted branch; it would make the new write look deleted too.
  if(removals(logicalId).some(c=>has(c,lane))){lane=token();writersAfterDeletion.set(logicalId,lane);}
  let key=prefix+logicalId+':'+lane;
  let old;
  try{old=JSON.parse(disk.getItem(key));}catch{}
  // A saved revision not present in the chosen parent is a different branch, even in this tab.
  if(old&&!covers(clock,old.clock??{})){lane=token();key=prefix+logicalId+':'+lane;}
  const seq=(clock[lane]??0)+1;
  const r={logicalId,writer:lane,seq,clock:{...clock,[lane]:seq},at:Date.now(),state:clone(state)};
  disk.setItem(key,JSON.stringify(r));
  return r;
 }
 function remove(id,parent){
  const {versions}=load();
  const actual=versions[id];
  if(!same(actual,parent))throw Error('This draft changed in another tab. Select it again before deleting.');
  const logicalId=actual.logicalId;
  const all=Object.values(versions).filter(v=>v.logicalId===logicalId).length===1;
  const base=removalKey(logicalId);
  // Write the deletion marker before removing any content; stale tabs cannot revive it.
  disk.setItem(all?base:base+':'+actual.writer+':'+actual.seq,all?'1':JSON.stringify(actual.clock));
  const lanePrefix=prefix+logicalId+':';
  for(const k of keys().filter(k=>k.startsWith(lanePrefix))){
   try{
    const e=JSON.parse(disk.getItem(k));
    if(all||e?.clock&&related(e.clock,actual.clock))disk.removeItem(k);
   }catch{} // The marker still hides a deleted revision if cleanup fails.
  }
  try{
   const legacy=JSON.parse(disk.getItem(legacyKey));
   if(legacy?.states&&has(legacy.states,logicalId)){
    delete legacy.states[logicalId];disk.setItem(legacyKey,JSON.stringify(legacy));
   }
  }catch{}
 }
 function prefs(active,dice){disk.setItem(prefsKey,JSON.stringify({active,dice}));}
 function watches(key){return key===null||key===legacyKey||String(key).startsWith(prefix)||String(key).startsWith(removedPrefix);}
 return {load,save,remove,deleted,prefs,watches};
}
const api={open,legacyKey,same};
if(typeof module==='object'&&module.exports)module.exports=api;else root.SWNDraftStore=api;
})(globalThis);
