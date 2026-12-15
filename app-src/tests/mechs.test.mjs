import test from 'node:test';
import assert from 'node:assert/strict';
import {hulls,kit,stock} from '../src/mechs/data.mjs';
import {compute,edit,newDraft,quote,readDraft,sizeCheck} from '../src/mechs/engine.mjs';
import {openStore,legacyKey} from '../src/mechs/store.mjs';
const bare=k=>newDraft(k);
const add=(d,value)=>edit(d,{type:'add',value});
test('all nine chassis and 54 installable components have safe quotes and converge on fit rules',()=>{
 assert.equal(Object.keys(hulls).length,9);
 assert.deepEqual(['Fitting','Defense','Weapon'].map(k=>Object.values(kit).filter(p=>p.kind===k).length),[28,6,20]);
 for(const h of Object.values(hulls))for(const p of Object.values(kit)){
  const q=quote(p,h);for(const x of ['cost','power','mass','hard'])assert.ok(Number.isSafeInteger(q[x])&&q[x]>=0);
  if(sizeCheck(p,h))assert.throws(()=>add(bare(h.name),p.name));
  else assert.equal(compute(add(bare(h.name),p.name)).rows[0].q.cost,q.cost);
 }
});
test('all nine printed examples are valid and discrepancies remain explicit',()=>{
 const expected=[186000,266000,400000,746000,1011000,1605000,1586000,2485000,3060000];
 Object.keys(stock).forEach((k,i)=>{const d=newDraft(undefined,k),m=compute(readDraft({draft:d}));assert.equal(m.cost,expected[i]);assert.deepEqual(m.errors,[]);});
 assert.deepEqual(compute(newDraft(undefined,'Despite')).free,{power:3,mass:3,hard:0});
 assert.equal(compute(newDraft(undefined,'Despite')).stockDiff.length,3);
 assert.deepEqual(compute(newDraft(undefined,'Odium')).stockDiff.map(x=>[x.field,x.printed,x.table]),[['power',1,0],['mass',1,3]]);
});
test('repeatable ammunition, class multipliers, TL4 cost and field-equipment notes',()=>{
 let d=bare('Heavy Shock');
 d=add(add(d,'Ammunition Cells'),'Ammunition Cells');
 assert.equal(d.parts[0].qty,2);
 assert.deepEqual(compute(d).use,{power:8,mass:2,hard:0});
 d=add(d,'Rocket Launcher');
 d=edit(d,{type:'tl4',id:d.parts.at(-1).id,value:true});
 assert.equal(compute(d).rows.at(-1).q.cost,16000);
 d=add(d,'Antigrav Nodes');
 assert.equal(compute(d).rows.at(-1).q.cost,500000);
 assert.throws(()=>edit(d,{type:'price',id:d.parts.at(-1).id,value:499000}),/at least/);
 assert.equal(compute(edit(d,{type:'price',id:d.parts.at(-1).id,value:700000})).rows.at(-1).q.cost,700000);
});
test('hull changes keep all gear, while budget, psi requirements and conditional defenses are checked',()=>{
 let d=bare('Heavy Shock');d=add(add(add(add(d,'Redundant Systems Buffer'),'Vanguard Plating'),'Hardened Polyceramic Overlay'),'Augmented ECM Projector');
 const m=compute(d);assert.equal(m.hp,90);assert.equal(m.ap,15);assert.equal(m.acBonus,2);assert.equal(m.speed,1);assert.equal(m.move,20);
 assert.equal(m.warnings.some(x=>x.includes('do not stack')),true);
 const revised=edit(edit(d,{type:'hull',value:'Shock Suit'}),{type:'budget',value:500});
 assert.equal(revised.parts.length,4);
 assert.ok(compute(revised).errors.some(x=>x.includes('Over budget')));
 assert.throws(()=>add(bare('Heavy Specialist'),'Rail Cannon'),/Heavy Shock/);
 assert.throws(()=>add(bare('Shock Suit'),'MES Knife'),/psimech/);
});
test('separate weapon mounts count separately; drafts round-trip and malformed imports fail',()=>{
 let d=bare('Heavy Shock');d=add(add(d,'Laser, Light'),'Laser, Light');
 assert.equal(compute(d).free.hard,4);assert.equal(compute(d).errors.length,0);
 assert.deepEqual(readDraft(JSON.parse(JSON.stringify(d))),d);
 assert.throws(()=>readDraft({...d,parts:[d.parts[0],d.parts[0]]}),/Invalid mech installation/);
 assert.throws(()=>readDraft({format:'swn-ship-v1'}),/Invalid SWN mech draft/);
});
test('mech saves are independent from ship saves, and deletion does not erase a different mech',()=>{
 const data=new Map([['sector-workshop-shipyard-v1','not a mech draft']]);
 const disk={get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const a=openStore(disk,'a'),b=openStore(disk,'b');
 a.save('one',bare('Shock Suit'));const second=b.save('two',bare('Heavy Shock'));b.select('two');
 assert.equal(a.load().active,'two');assert.equal(a.remove(second),true);
 assert.ok(a.load().drafts.one);assert.equal(a.load().drafts.two,undefined);
 assert.equal(data.get('sector-workshop-shipyard-v1'),'not a mech draft');assert.notEqual(legacyKey,'sector-workshop-shipyard-v1');
});
