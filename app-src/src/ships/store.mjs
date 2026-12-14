import {readDraft} from './engine.mjs';

export const legacyKey='sector-workshop-shipyard-v1';
const prefix='sector-workshop-shipyard-v2:', prefsKey='sector-workshop-shipyard-v2-active';
const good=v=>typeof v==='string'&&/^[a-z0-9-]{1,120}$/i.test(v);
export const token=()=>globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2);
const covers=(a,b)=>Object.entries(b).every(([w,n])=>Object.hasOwn(a,w)&&a[w]>=n);
const equal=(a,b)=>a&&b&&a.id===b.id&&a.writer===b.writer&&a.seq===b.seq;
export function openStore(disk,writer=token()){
 const read=k=>{const raw=disk.getItem(k);try{return JSON.parse(raw)}catch{return null}};
 function load(){
  const byId=new Map(), legacy=read(legacyKey);
  function add(e){if(!byId.has(e.id))byId.set(e.id,[]);byId.get(e.id).push(e)}
  for(const [id,d] of Object.entries(legacy?.drafts??{})){
   if(good(id))try{add({id,writer:'',seq:0,at:0,clock:{},draft:readDraft(d)})}catch{}
  }
  for(const k of Array.from({length:disk.length},(_,i)=>disk.key(i))){
   if(!k?.startsWith(prefix))continue;
   const e=read(k);
   if(!e||!good(e.id)||!good(e.writer)||k!==prefix+e.id+':'+e.writer||!Number.isSafeInteger(e.seq)||e.seq<1||
      !e.clock||e.clock[e.writer]!==e.seq||Object.entries(e.clock).some(([w,n])=>!good(w)||!Number.isSafeInteger(n)||n<1))continue;
   try{add({...e,draft:readDraft(e.draft)})}catch{}
  }
  const drafts=Object.create(null), versions=Object.create(null), alternates=new Set();
  for(const [id,list] of byId){
   const heads=list.filter(x=>!list.some(y=>y!==x&&covers(y.clock,x.clock)&&!covers(x.clock,y.clock)));
   heads.sort((a,b)=>b.at-a.at||b.writer.localeCompare(a.writer));
   for(const [i,e] of heads.entries()){
    const k=i?id+'~'+e.writer:id;
    if(i)alternates.add(k);
    drafts[k]=e.draft;versions[k]=e;
   }
  }
  const pref=disk.getItem(prefsKey)||legacy?.active;
  return {drafts,versions,alternates,active:Object.hasOwn(drafts,pref)?pref:Object.keys(drafts)[0]};
 }
 function save(id,draft,parent){
  if(!good(id))throw Error('Invalid ship draft ID.');
  const clock=parent?.id===id?{...parent.clock}:{};
  let lane=writer,k=prefix+id+':'+lane;
  const existing=read(k);
  // Never overwrite a branch that this editing view has not seen.
  if(existing&&!covers(clock,existing.clock)){lane=token();k=prefix+id+':'+lane}
  const seq=(clock[lane]??0)+1;
  const e={id,writer:lane,seq,at:Date.now(),clock:{...clock,[lane]:seq},draft:readDraft(draft)};
  disk.setItem(k,JSON.stringify(e));
  return e;
 }
 return {load,save,select:id=>disk.setItem(prefsKey,id),watch:key=>key===null||key===legacyKey||String(key).startsWith(prefix),
  viewKey:(view,rev)=>Object.keys(view.versions).find(k=>equal(view.versions[k],rev)),
  follow:(view,rev)=>rev&&Object.keys(view.versions).find(k=>equal(view.versions[k],rev))||
   rev&&Object.keys(view.versions).find(k=>view.versions[k].id===rev.id&&covers(view.versions[k].clock,rev.clock))};
}
