import {readDraft} from './engine.mjs';

export const legacyKey='sector-workshop-societies-v1';
const prefix='sector-workshop-societies-v2:', prefsKey='sector-workshop-societies-v2-active';
const cutPrefix=prefix+'deleted:';
const good=v=>typeof v==='string'&&/^[a-z0-9-]{1,120}$/i.test(v);
export const token=()=>globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2);
const covers=(a,b)=>Object.entries(b).every(([w,n])=>Object.hasOwn(a,w)&&a[w]>=n);
const validClock=c=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.entries(c).every(([w,n])=>good(w)&&Number.isSafeInteger(n)&&n>=1);
const equal=(a,b)=>a&&b&&a.id===b.id&&a.writer===b.writer&&a.seq===b.seq;
export function openStore(disk,writer=token()){
 const read=k=>{const raw=disk.getItem(k);try{return JSON.parse(raw)}catch{return null}};
 const keys=()=>Array.from({length:disk.length},(_,i)=>disk.key(i));
 const cuts=(all=keys())=>all.filter(k=>k?.startsWith(cutPrefix)).map(read).filter(d=>good(d?.id)&&validClock(d.clock));
 function load(){
  const byId=new Map(), legacy=read(legacyKey);
  function add(e){if(!byId.has(e.id))byId.set(e.id,[]);byId.get(e.id).push(e)}
  for(const [id,d] of Object.entries(legacy?.drafts??{})){
   if(good(id))try{add({id,writer:'',seq:0,at:0,clock:{},draft:readDraft(d)})}catch{}
  }
  const all=keys(), deleted=cuts(all);
  for(const k of all){
   if(!k?.startsWith(prefix)||k.startsWith(cutPrefix))continue;
   const e=read(k);
   if(!e||!good(e.id)||!good(e.writer)||k!==prefix+e.id+':'+e.writer||!Number.isSafeInteger(e.seq)||e.seq<1||
      !e.clock||e.clock[e.writer]!==e.seq||Object.entries(e.clock).some(([w,n])=>!good(w)||!Number.isSafeInteger(n)||n<1))continue;
   try{add({...e,draft:readDraft(e.draft)})}catch{}
  }
  const drafts=Object.create(null), versions=Object.create(null), alternates=new Set();
  for(const [id,list] of byId){
    const remaining=list.filter(x=>!deleted.some(t=>t.id===id&&covers(t.clock,x.clock)));
   const heads=remaining.filter(x=>!remaining.some(y=>y!==x&&covers(y.clock,x.clock)&&!covers(x.clock,y.clock)));
   heads.sort((a,b)=>b.at-a.at||b.writer.localeCompare(a.writer));
   for(const [i,e] of heads.entries()){
    const k=i?id+'~'+e.writer:id;
    if(i)alternates.add(k);
    drafts[k]=e.draft;versions[k]=e;
   }
  }
  const pref=disk.getItem(prefsKey)||legacy?.active;
  return {drafts,versions,alternates,hasDeletes:deleted.length>0,active:Object.hasOwn(drafts,pref)?pref:Object.keys(drafts)[0]};
 }
 function save(id,draft,parent){
  if(!good(id))throw Error('Invalid society draft ID.');
  if(cuts().some(t=>t.id===id&&(!parent||covers(t.clock,parent.clock)))){
   const err=Error('This society was deleted in another tab. Your edits are not saved; export or duplicate to keep a copy.');
   err.code='SOCIETY_REMOVED';throw err;
  }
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
 function remove(parent){
  if(!parent||!Object.values(load().versions).some(v=>equal(v,parent)))return false;
  // A deletion covers this revision and its ancestors, not a concurrent alternate.
  disk.setItem(cutPrefix+parent.id+':'+token(),JSON.stringify({id:parent.id,clock:parent.clock}));
  return true;
 }
 return {load,save,remove,select:id=>disk.setItem(prefsKey,id),watch:key=>key===null||key===legacyKey||String(key).startsWith(prefix),
  viewKey:(view,rev)=>Object.keys(view.versions).find(k=>equal(view.versions[k],rev)),
  follow:(view,rev)=>rev&&Object.keys(view.versions).find(k=>equal(view.versions[k],rev))||
   rev&&Object.keys(view.versions).find(k=>view.versions[k].id===rev.id&&covers(view.versions[k].clock,rev.clock))};
}
