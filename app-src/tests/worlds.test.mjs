import test from 'node:test';
import assert from 'node:assert/strict';
import {tags,stats,job} from '../src/worlds/world-data.mjs';
import {newDraft,apply,readDraft,worldFields,jobFields,diceFor,randomRolls,warnings,worldHooks,outline,gmText,playerText,publicPitch} from '../src/worlds/world-engine.mjs';
import {save,readSaved,importCopy} from '../src/worlds/world-store.mjs';
let id=0;const next=()=>String(++id);
const fresh=()=>newDraft(next());
const set=(s,k,value)=>apply(s,{type:'set',key:k,value});
const lock=(s,key)=>apply(s,{type:'lock',key});
const roll=(s,rolls,mode='manual')=>apply(s,{type:'roll',mode,keys:Object.keys(rolls),rolls});
test('the complete d100 index has the correct anchors and 100 distinct names/hooks',()=>{
 assert.equal(tags.length,100);assert.equal(new Set(tags.map(t=>t.name)).size,100);
 assert.equal(new Set(tags.map(t=>t.hook)).size,100);
 for(const [n,v] of [[1,'Abandoned Colony'],[6,'Area 51'],[26,'Flying Cities'],[31,'Friendly Foe'],[51,'Misandry/Misogyny'],[56,'Outpost World'],[76,'Rigid Culture'],[81,'Sealed Menace'],[100,'Zombies']])assert.equal(tags[n-1].name,v);
 for(let n=1;n<=100;n++)assert.equal(roll(fresh(),{tag1:[n]}).rows.tag1.value,n);
});
test('printed 2d6 world-table bins match all 180 ordered rolls',()=>{
 const expected={
 air:['Corrosive','Inert gas','Airless or suffocatingly thin','Breathable','Breathable','Breathable','Breathable','Breathable','Dense; pressure mask','Invasive','Corrosive and invasive'],
 temperature:['Frozen','Cold','Variable cold','Variable cold','Temperate','Temperate','Temperate','Variable warm','Variable warm','Warm','Burning'],
 biosphere:['Remnant','Microbial','No native biosphere','No native biosphere','Human-compatible','Human-compatible','Human-compatible','Incompatible with human food needs','Incompatible with human food needs','Hybrid','Engineered'],
 population:['Failed colony','Outpost','Under one million','Under one million','Several million','Several million','Several million','Hundreds of millions','Hundreds of millions','Billions','Alien inhabitants'],
 tech:['TL0','TL1','TL2','TL2','TL4','TL4','TL4','TL3','TL3','TL4+','TL5']};
 for(const k of Object.keys(stats))for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
  const r=roll(fresh(),{[k]:[a,b]});
  assert.equal(k==='tech'?r.rows[k].value.split(' · ')[0]:r.rows[k].value,expected[k][a+b-2]);
  assert.deepEqual(r.audit[0].dice,[a,b]);
 }
});
test('manual duplicate world tags are rejected atomically; digital duplicates are rerolled and audited',()=>{
 let s=set(fresh(),'tag1',26);
 assert.throws(()=>roll(s,{tag2:[26],tech:[6,6]}),/same/);assert.equal(s.rows.tech.value,'');
 assert.throws(()=>set(s,'tag2',26),/distinct/);
 const values=[26,80];const r=randomRolls(['tag2'],s,()=>values.shift());
 s=apply(s,{type:'roll',keys:['tag2'],mode:'digital',...r});
 assert.equal(s.rows.tag2.value,80);assert.deepEqual(s.audit.at(-1).rerolls,[26]);assert.deepEqual(s.audit.at(-1).dice,[80]);
 assert.equal(worldHooks(s).length,2);
});
test('locks survive group rolls and prevent manual overwrites; an unlocked tag can swap during an atomic reroll',()=>{
 let s=lock(set(fresh(),'tag1',42),'tag1');
 s=lock(set(s,'patron','A retained patron'),'patron');
 assert.deepEqual(diceFor(worldFields,s).map(d=>d.key),worldFields.filter(k=>k!=='tag1'));
 const a=randomRolls(worldFields,s,k=>k===100?47:4);
 s=apply(s,{type:'roll',keys:worldFields,mode:'digital',...a});
 assert.equal(s.rows.tag1.value,42);assert.equal(s.rows.tag2.value,47);
 assert.equal(s.rows.patron.value,'A retained patron');
 assert.throws(()=>set(s,'tag1',5),/Unlock/);
 s=roll(lock(s,'tag1'),{tag1:[47],tag2:[42]});
 assert.deepEqual([s.rows.tag1.value,s.rows.tag2.value],[47,42]);
});
test('all original job options are reachable and the outline uses both world tags',()=>{
 let s=roll(fresh(),{tag1:[6],tag2:[31]});
 for(const k of jobFields)for(let n=1;n<=8;n++){
  s=roll(s,{[k]:[n]});
  assert.equal(s.rows[k].value,job[k].values[n-1]);
 }
 const o=outline(s);assert.match(o.stakes,/unmarked supply flights/);assert.match(o.stakes,/familiar rival/);
 assert.match(o.objective,/timestamp/);assert.match(o.entry,/Oren Pike/);
});
test('world tensions warn without silently rerolling',()=>{
 const s=roll(fresh(),{air:[1,1],population:[5,6]});
 assert.equal(s.rows.air.value,'Corrosive');assert.match(warnings(s)[0],/large population/);
});
test('public exports read only approved text; preview generator never inserts spoilers',()=>{
 let s=roll(fresh(),{tag1:[1],tag2:[2]});
 for(const [key,value] of Object.entries({name:'Public World',title:'Public Title',incident:'PRIVATE INCIDENT',gmNotes:'SECRET NPC',worldNote:'PRIVATE SECTOR NOTES',brief:'Reviewed player blurb'}))s=apply(s,{type:'text',key,value});
 for(const [key,v] of [['opposition','PRIVATE VILLAIN'],['patron','PRIVATE PATRON'],['complication','SECRET COMPLICATION'],['objective','Recover'],['object','a ledger'],['reward','100 credits']])s=set(s,key,v);
 assert.equal(playerText(s),'Reviewed player blurb\n');
 assert.match(gmText(s),/PRIVATE VILLAIN/);assert.match(gmText(s),/SECRET NPC/);
 assert.equal(publicPitch(s),'Public Title\nWorld: Public World\nJob: Recover a ledger\nOffered reward: 100 credits');
});
test('saves reload locks and audit, imports copy and strip unknown fields, stale tabs fork',()=>{
 const m=new Map(),storage={key:i=>[...m.keys()][i],get length(){return m.size},setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)??null};
 let s=lock(roll(fresh(),{tag2:[100],tech:[6,6]}),'tag2');
 const first=save(storage,s,null,next);
 const changed=save(storage,set(s,'tag1',26),first.rev,next);
 const stale=save(storage,set(s,'tag1',3),first.rev,next);
 assert.equal(stale.conflict,true);assert.notEqual(stale.state.id,s.id);
 assert.deepEqual(readSaved(storage).find(r=>r.state.id===s.id).state,changed.state);
 const imported=importCopy(JSON.stringify({...s,extra:'SECRET'}),next());
 assert.equal(imported.rows.tag2.locked,true);assert.equal(imported.audit.length,s.audit.length);
 assert.equal(Object.hasOwn(imported,'extra'),false);
 assert.throws(()=>readDraft({...s,rows:{...s.rows,tech:{value:600,locked:false}}}),/Invalid world/);
 assert.throws(()=>roll(s,{tech:[1,7]}),/Enter 2 d6/);
});
