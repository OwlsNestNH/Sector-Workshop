'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../src/engine');
const S=require('../src/storage');
const at='2026-12-14T18:00:00.000Z';
const named=(s,value)=>E.apply(s,{type:'IDENTITY',key:'name',value},at);
function fake(){
 const map=new Map();
 return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};
}
test('two stale tabs editing different characters never overwrite each other',()=>{
 const disk=fake(),a=S.open(disk,E.validateState,'a'),b=S.open(disk,E.validateState,'b');
 const r=a.save(named(E.initial('first',at),'First'),null);
 const q=b.save(named(E.initial('second',at),'Second'),null);
 a.save(named(r.state,'First edited'),r);
 b.save(named(q.state,'Second edited'),q);
 const l=a.load();assert.deepEqual(Object.values(l.states).map(s=>s.identity.name).sort(),['First edited','Second edited']);
});
test('two saves from exactly the same revision of a character keep both versions',()=>{
 const disk=fake(),a=S.open(disk,E.validateState,'a'),b=S.open(disk,E.validateState,'b');
 const orig=a.save(named(E.initial('hero',at),'Original'),null);
 const stale=b.load().versions.hero;
 a.save(named(orig.state,'Tab A'),orig);
 const branch=b.save(named(stale.state,'Tab B'),stale);
 let l=a.load();assert.deepEqual(Object.values(l.states).map(s=>s.identity.name).sort(),['Tab A','Tab B']);assert.equal(l.conflicts,1);
 const alias=Object.entries(l.versions).find(([,v])=>v.writer!==branch.writer&&v.state.identity.name==='Tab A')[0];
 const prior=l.versions[alias];
 a.save(named(l.states[alias],'Tab A finished'),prior);
 l=b.load();assert.deepEqual(Object.values(l.states).map(s=>s.identity.name).sort(),['Tab A finished','Tab B']);
});
test('legacy drafts stay intact and invalid ones do not prevent healthy drafts from loading',()=>{
 const disk=fake(),good=named(E.initial('legacy',at),'Legacy'),bad=E.initial('broken',at);
 bad.audit[0].dice={faces:null};
 const legacy=JSON.stringify({active:'legacy',dice:'manual',states:{legacy:good,broken:bad}});
 disk.setItem(S.legacyKey,legacy);
 const a=S.open(disk,E.validateState,'a'),original=a.load();
 assert.equal(original.prefs.dice,'manual');
 assert.equal(original.invalid,1);
 a.save(named(original.states.legacy,'Edited'),original.versions.legacy);
 assert.equal(a.load().states.legacy.identity.name,'Edited');
 assert.equal(disk.getItem(S.legacyKey),legacy);
});
test('released page scripts keep a draft added in one tab when a stale tab edits another',()=>{
 const disk=fake(),file=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
 const bundle=[...file.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
 const open=()=>{
  const handlers={},nodes=new Map;
  const el=k=>{if(!nodes.has(k))nodes.set(k,{innerHTML:'',textContent:'',classList:{toggle(){}},addEventListener(){},setAttribute(){},focus(){}});return nodes.get(k);};
  const document={body:el('body'),activeElement:null,querySelector:el,querySelectorAll:()=>[],addEventListener:(kind,cb)=>{handlers[kind]=cb;}};
  const ctx=vm.createContext({document,window:{addEventListener(){}},localStorage:disk});
  bundle.forEach(js=>vm.runInContext(js,ctx));
  return {new:()=>handlers.click({target:{closest:()=>({id:'new',dataset:{}})}}),name:value=>handlers.change({target:{id:'',value,dataset:{field:'identity:name'}}})};
 };
 const a=open(),b=open();
 a.new();a.name('New draft in A');b.name('Edited original in B');
 const names=Object.values(S.open(disk,E.validateState,'inspect').load().states).map(x=>x.identity.name);
 assert.ok(names.includes('New draft in A'));assert.ok(names.includes('Edited original in B'));
});
