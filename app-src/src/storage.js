(function(root){
'use strict';
const legacyKey='swn-revised-standalone-v1', prefix='swn-revised-drafts-v2:', prefsKey='swn-revised-drafts-v2-settings';
const safeId=v=>typeof v==='string'&&/^[A-Za-z0-9_~.-]{1,160}$/.test(v);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const token=()=>Math.random().toString(36).slice(2)+Date.now().toString(36)+Math.random().toString(36).slice(2);
const clone=v=>JSON.parse(JSON.stringify(v));
const covers=(a,b)=>Object.entries(b).every(([writer,seq])=>has(a,writer)&&a[writer]>=seq);
const same=(a,b)=>a&&b&&a.logicalId===b.logicalId&&a.writer===b.writer&&a.seq===b.seq;
function open(disk,validate,writer=token()){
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
  for(const [id,list] of groups){
   const heads=list.filter(e=>!list.some(other=>other!==e&&covers(other.clock,e.clock)&&!covers(e.clock,other.clock)));
   heads.sort((a,b)=>b.at-a.at||b.writer.localeCompare(a.writer));
   for(const [i,e] of heads.entries()){
    const key=i?id+'~'+e.writer:id;
    if(i&&groups.has(key))continue; // The user already saved this recovered revision as its own draft.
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
  const clock=parent?.logicalId===logicalId?{...parent.clock}:{};
  let lane=writer,key=prefix+logicalId+':'+lane;
  let old;
  try{old=JSON.parse(disk.getItem(key));}catch{}
  // A saved revision not present in the chosen parent is a different branch, even in this tab.
  if(old&&!covers(clock,old.clock??{})){lane=token();key=prefix+logicalId+':'+lane;}
  const seq=(clock[lane]??0)+1;
  const r={logicalId,writer:lane,seq,clock:{...clock,[lane]:seq},at:Date.now(),state:clone(state)};
  disk.setItem(key,JSON.stringify(r));
  return r;
 }
 function prefs(active,dice){disk.setItem(prefsKey,JSON.stringify({active,dice}));}
 function watches(key){return key===null||key===legacyKey||String(key).startsWith(prefix);}
 return {load,save,prefs,watches};
}
const api={open,legacyKey,same};
if(typeof module==='object'&&module.exports)module.exports=api;else root.SWNDraftStore=api;
})(globalThis);
