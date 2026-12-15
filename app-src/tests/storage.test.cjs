'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../src/engine');
const S=require('../src/storage');
const at='2026-12-14T18:00:00.000Z';
const named=(s,value)=>E.apply(s,{type:'IDENTITY',key:'name',value},at);
function fake(){
 const map=new Map();
 return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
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
test('deleting a selected draft preserves other drafts and prevents stale writes from restoring it',()=>{
 const disk=fake(),a=S.open(disk,E.validateState,'a'),b=S.open(disk,E.validateState,'b');
 const original=named(E.initial('first',at),'First'),keep=named(E.initial('keep',at),'Keep');
 disk.setItem(S.legacyKey,JSON.stringify({active:'first',dice:'manual',states:{first:original,keep}}));
 const base=a.save(named(original,'First latest'),a.load().versions.first);
 const stale=b.load().versions.first; const laneKey='swn-revised-drafts-v2:first:a',old=disk.getItem(laneKey);
 a.remove('first',base);
 assert.deepEqual(Object.keys(a.load().states),['keep']);
 assert.deepEqual(JSON.parse(disk.getItem(S.legacyKey)).states,{keep});
 assert.equal(disk.getItem(laneKey),null);
 assert.throws(()=>b.save(named(stale.state,'stale'),stale),/deleted/i);
 disk.setItem(laneKey,old); // a pre-update tab can rewrite a lane, but it stays hidden
 assert.deepEqual(Object.keys(b.load().states),['keep']);
});
test('deleting one of two conflicting versions preserves only the other version',()=>{
 for(const selected of ['main','alternate']){
  const disk=fake(),a=S.open(disk,E.validateState,'a'),b=S.open(disk,E.validateState,'b');
  const before=a.save(named(E.initial('hero',at),'Original'),null);
  a.save(named(before.state,'Tab A'),before);
  b.save(named(before.state,'Tab B'),before);
  const l=b.load(), key=selected==='main'?'hero':[...l.alternate][0], removed=l.versions[key];
  const keptName=l.versions[Object.keys(l.versions).find(k=>k!==key)].state.identity.name;
  a.remove(key,removed);
  assert.deepEqual(Object.values(b.load().states).map(s=>s.identity.name),[keptName]);
  assert.throws(()=>b.save(named(l.states[key],'Stale deleted draft'),removed),/deleted/i);
  const now=b.load();b.save(named(now.states.hero,'Kept and edited'),now.versions.hero);
  assert.deepEqual(Object.values(a.load().states).map(s=>s.identity.name),['Kept and edited']);
 }
});
test('a draft that changed while confirmation was open cannot be deleted by a stale tab',()=>{
 const disk=fake(),a=S.open(disk,E.validateState,'a'),b=S.open(disk,E.validateState,'b');
 const state=named(E.initial('safe',at),'Saved');
 const old=a.save(state,null);
 b.save(named(state,'Newer'),old);
 assert.throws(()=>a.remove('safe',old),/changed/i);
 assert.equal(a.load().states.safe.identity.name,'Newer');
});
test('bundled creator names the draft in confirmation and opens a fresh blank after deleting the last one',()=>{
 const disk=fake(),a=S.open(disk,E.validateState,'setup');
 a.save(named(E.initial('last',at),'Last Draft'),null);
 const file=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
 const bundle=[...file.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
 const handlers={},nodes=new Map(),prompts=[];let allow=false;
 const el=k=>{if(!nodes.has(k))nodes.set(k,{innerHTML:'',textContent:'',classList:{toggle(){}},addEventListener(){},setAttribute(){},focus(){}});return nodes.get(k);};
 const document={body:el('body'),activeElement:null,querySelector:el,querySelectorAll:()=>[],addEventListener:(kind,cb)=>{handlers[kind]=cb;}};
 const ctx=vm.createContext({document,window:{addEventListener(){},confirm(msg){prompts.push(msg);return allow;}},localStorage:disk});
 bundle.forEach(js=>vm.runInContext(js,ctx));
 const click=()=>handlers.click({target:{closest:()=>({id:'delete-draft',dataset:{}})}});
 click();assert.deepEqual(Object.keys(a.load().states),['last']);
 assert.match(prompts[0],/Last Draft/);assert.match(prompts[0],/cannot be undone/i);
 allow=true;click();
 const states=Object.values(a.load().states);
 assert.equal(states.length,1);
 assert.notEqual(states[0].id,'last'); assert.equal(states[0].identity.name,'');
 assert.match(el('#notice').textContent,/Deleted Last Draft/);
});
test('both summary views offer nine stat popups with values, references, and meaningful blanks',()=>{
 const disk=fake();
 const file=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
 const bundle=[...file.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
 const handlers={},nodes=new Map();let shown=0,focused=false,returnFocus;
 const el=k=>{if(!nodes.has(k))nodes.set(k,{innerHTML:'',textContent:'',classList:{toggle(){}},addEventListener(kind,fn){if(k==='#rules-dialog'&&kind==='close')returnFocus=fn;},setAttribute(){},focus(){},showModal(){shown++;}});return nodes.get(k);};
 const document={body:el('body'),activeElement:null,querySelector:el,querySelectorAll:()=>[],addEventListener:(kind,cb)=>{handlers[kind]=cb;}};
 const ctx=vm.createContext({document,window:{addEventListener(){}},localStorage:disk});
 bundle.forEach(js=>vm.runInContext(js,ctx));
 const click=(data)=>handlers.click({target:{closest:()=>({dataset:data,focus(){focused=true;}})}});
 const cfg=[
 ['hp','Maximum hit points',/Not set.*Roll starting hit points/],
 ['ac','Armor Class (AC)',/Current value:<\/strong> 10.*How it’s calculated/],
 ['bab','Base attack bonus',/Current value:<\/strong> \+0/],
 ['physical','Physical saving throw',/Resist poison.*1d20.*Lower is better/],
 ['evasion','Evasion saving throw',/Dodge an explosion.*1d20/],
 ['mental','Mental saving throw',/Resist psychic influence.*1d20/],
 ['strain','Maximum System Strain',/cap, not accumulated Strain/],
 ['effort','Maximum Effort',/No Effort pool is set/],
 ['credits','Credits available',/Choose a package or roll starting credits/]
 ];
 const sidebar=el('#sidebar').innerHTML;
 click({view:'sheet'});
 const sheet=el('#sheet-panel').innerHTML;
 for(const [key,title,reason] of cfg){
  for(const area of [sidebar,sheet])assert.ok(area?.includes('data-stat="'+key+'"'),key);
  click({action:'stat-help',stat:key});
  assert.equal(el('#rules-title').textContent,title);
  const html=el('#rules-refs').innerHTML;
  assert.match(html,reason);assert.match(html,/Printed rulebook/);assert.doesNotMatch(html,/<a\b/);
 }
 assert.equal(shown,9);
 returnFocus();assert.equal(focused,true);
 handlers.change({target:{id:'',value:'Warrior',dataset:{field:'class'}}});
 click({action:'stat-help',stat:'bab'});
 assert.match(el('#rules-refs').innerHTML,/Current value:<\/strong> \+1/);
 handlers.change({target:{id:'',value:'Scout',dataset:{field:'pack'}}});
 click({action:'stat-help',stat:'credits'});
 assert.match(el('#rules-refs').innerHTML,/Current value:<\/strong> 25.*25 credits included/);
});
test('printed references reveal original short rules inside the app, preserve the existing dialog, and return focus',()=>{
 const disk=fake(),nodes=new Map(),events={},direct={};
 const file=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
 assert.match(file,/id="rules-page-note"/);
 const bundle=[...file.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);let shown=0;
 const el=k=>{if(!nodes.has(k))nodes.set(k,{innerHTML:'',textContent:'',hidden:true,classList:{toggle(){}},focus(){},setAttribute(){},showModal(){shown++;},addEventListener(kind,cb){direct[k+':'+kind]=cb;}});return nodes.get(k);};
 const document={body:el('body'),activeElement:null,querySelector:el,querySelectorAll:()=>[],addEventListener:(k,cb)=>{events[k]=cb;}};
 const ctx=vm.createContext({document,window:{addEventListener(){}},localStorage:disk});
 bundle.forEach(js=>vm.runInContext(js,ctx));
 function click(b){events.click({target:{closest:()=>b},preventDefault(){},stopPropagation(){}});}
 click({dataset:{action:'stat-help',stat:'physical'}});
 const info=el('#rules-refs').innerHTML;
 assert.match(info,/data-page="pp\. 24, 46"/);
 const attrs={};let focused=false;
 const ref={dataset:{action:'page-rule',page:'pp. 24, 46',kind:'stat',topic:'physical'},
  closest:()=>el('#rules-dialog'),setAttribute(k,v){attrs[k]=v;},focus(){focused=true;}};
 click(ref);
 assert.equal(shown,1);
 assert.equal(el('#rules-title').textContent,'Physical saving throw');
 assert.equal(el('#rules-refs').innerHTML,info);
 assert.match(el('#rules-page-body').innerHTML,/14–20 succeeds/);
 assert.equal(el('#rules-page-note').hidden,false);assert.equal(attrs['aria-expanded'],'true');
 direct['#rules-page-back:click']();
 assert.equal(el('#rules-page-note').hidden,true);assert.equal(focused,true);
 click({...ref,closest:()=>null,dataset:{action:'page-rule',page:'pp. 4, 6'}});
 assert.equal(shown,2);
 assert.match(el('#rules-refs').innerHTML,/standard array or roll 3d6/);
 assert.doesNotMatch(el('#rules-refs').innerHTML,/href|iframe/);
});
test('Space Magic substitutions stay available in the Learning checklist and use the actual skill',()=>{
 const disk=fake(),nodes=new Map(),events={};
 const state=E.initial('magic',at,{spaceMagic:true});
 S.open(disk,E.validateState,'test').save(E.apply(state,{type:'BACKGROUND',value:'Scholar'},at),null);
 const el=k=>{if(!nodes.has(k))nodes.set(k,{innerHTML:'',textContent:'',classList:{toggle(){}},focus(){},setAttribute(){},addEventListener(){}});return nodes.get(k);};
 const document={body:el('body'),querySelector:el,querySelectorAll:()=>[],addEventListener:(k,cb)=>{events[k]=cb;}};
 const ctx=vm.createContext({document,window:{addEventListener(){}},localStorage:disk});
 const file=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
 for(const [,js] of file.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(js,ctx);
 const change=(field,value)=>events.change({target:{id:'',value,dataset:{field}}});
 const html=()=>[...nodes.values()].map(x=>x.innerHTML).join(' ');
 assert.match(html(),/data-field="pick:magic-know-bg-free"/);
 change('background-mode','pick');
 assert.match(html(),/data-field="pick:magic-know-bg-free"/);
 change('pick:magic-know-bg-free','Magic');
 assert.match(html(),/Magic-0<\/button><\/strong><span class="free-tag">/);
 const check=(step,checked)=>events.change({target:{id:'',checked,dataset:{learning:'Know',step:String(step)}}});
 check(1,true);
 assert.match(html(),/data-field="pick:magic-know-bg-picked0"/);
 check(2,true);
 assert.match(html(),/data-field="pick:magic-know-bg-picked1"/);
 const before=Object.values(S.open(disk,E.validateState,'test').load().states)[0];
 assert.deepEqual(E.compute(before).skills,{Magic:0,Know:1});
 change('pick:magic-know-bg-picked1','Magic');
 const after=Object.values(S.open(disk,E.validateState,'test').load().states)[0];
 assert.deepEqual(E.compute(after).skills,{Magic:1,Know:0});
 assert.equal(after.audit.at(-1).source,'p. 266');
 check(2,false);
 check(2,true);
 const repicked=Object.values(S.open(disk,E.validateState,'test').load().states)[0];
 assert.deepEqual(E.compute(repicked).skills,{Magic:0,Know:1});
});
