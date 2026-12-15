import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as SH from '../src/ships/engine.mjs';
import {openStore as shipStore} from '../src/ships/store.mjs';
import {openStore,transition,makeConsole,importBackup,snapshotShip,snapshotCrew,validate,key} from '../src/crew/crew-engine.mjs';
const require=createRequire(import.meta.url), CH=require('../src/engine.js'), draftStore=require('../src/storage.js');
const disk=()=>{const m=new Map();return {get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
const sample=()=>makeConsole(snapshotShip(SH.template('free-merchant'),SH,'merchant'),'Crew of the Vela','vela');
const go=(s,...actions)=>actions.reduce((v,a)=>transition(v,a,'2026-12-15T05:00:00Z'),s);
const add=(id='ari',source='')=>({type:'add',id,name:id,source,maxHp:5,maxStrain:10});
test('loads real ship and character drafts without writing back',()=>{
 const d=disk(),ss=shipStore(d,'ship-writer'),cs=draftStore.open(d,CH.validateState,'char-writer');
 const original=SH.template('free-merchant');ss.save('ship',original);
 let pc=CH.initial('player');pc=CH.apply(pc,{type:'IDENTITY',key:'name',value:'Ari'});pc=CH.apply(pc,{type:'CLASS',value:'Warrior'});pc=CH.apply(pc,{type:'HP',dice:[4],method:'manual'});cs.save(pc);
 const prior=Array.from({length:d.length},(_,i)=>d.key(i)).map(k=>[k,d.getItem(k)]);
 const dest=openStore(d),s=dest.save(makeConsole(snapshotShip(ss.load().drafts.ship,SH,'ship')));
 const crew=snapshotCrew(cs.load().states.player,CH,'player');
 const n=dest.save(go(s,{type:'add',id:'ari',...crew},{type:'ship-hp',value:1},{type:'crew-hp',id:'ari',value:0}),s.rev);
 assert.equal(crew.name,'Ari');assert.equal(crew.maxHp,CH.compute(pc).hp);assert.equal(n.body.crew[0].hp,0);
 assert.equal(dest.read().saves[0].body.ship.hp,1);
 for(const [k,v] of prior)assert.equal(d.getItem(k),v);
});
test('unfinished characters are not imported with fabricated HP',()=>assert.throws(()=>snapshotCrew(CH.initial('pc'),CH),/starting HP/));
test('different consoles preserve separate play state of same saved ship',()=>{
 const s=openStore(disk());let a=s.save(sample());const b=s.save(makeConsole(snapshotShip(SH.template('free-merchant'),SH),'Second run','second'));
 a=s.save(go(a,{type:'fuel',value:0}),a.rev);
 assert.equal(s.read().saves.find(x=>x.id===b.id).body.ship.fuel,b.body.ship.maxFuel);
 assert.equal(a.body.ship.fuel,0);
});
test('zero HP and fuel persist, invalid values are rejected, and no-op does not log',()=>{
 const s=sample(), damages=go(s,{type:'ship-hp',value:0},{type:'fuel',value:0});
 assert.equal(damages.body.ship.hp,0);assert.equal(damages.body.ship.fuel,0);
 assert.match(damages.audit[1].note,/→ 0\//);
 assert.throws(()=>go(s,{type:'fuel',value:s.body.ship.maxFuel+1}),/whole number/);
 assert.throws(()=>go(s,{type:'ship-hp',value:-1}),/whole number/);
 assert.equal(go(s,{type:'fuel',value:s.body.ship.fuel}),s);
});
test('one lead per station, extra crew allowed, roster sources unique',()=>{
 const s=go(sample(),add('ari','pc-1'),add('bea','pc-2'),{type:'station',id:'ari',value:'Bridge'});
 assert.throws(()=>go(s,add('copy','pc-1')),/already aboard/);
 assert.throws(()=>go(s,{type:'station',id:'bea',value:'Bridge'}),/already has a lead/);
 assert.equal(go(s,{type:'station',id:'ari',value:'Unassigned'},{type:'station',id:'bea',value:'Bridge'}).body.crew[1].station,'Bridge');
});
test('repairs are manual, toggle is auditable, undo restores completed repair and damage',()=>{
 const s=go(sample(),{type:'ship-hp',value:12},{type:'repair-add',label:'Drive offline',id:'job'},{type:'repair-toggle',id:'job'});
 assert.equal(s.body.ship.hp,12);assert.equal(s.body.repairs[0].done,true);
 const u=go(s,{type:'undo'});assert.equal(u.body.repairs[0].done,false);assert.equal(u.body.ship.hp,12);
 assert.match(u.audit.at(-1).note,/Undid/);
});
test('undo restores a removed crew member and position, not an original draft',()=>{
 const s=go(sample(),add(),{type:'station',id:'ari',value:'Captain'},{type:'strain',id:'ari',value:4},{type:'remove',id:'ari'});
 assert.equal(s.body.crew.length,0);assert.equal(go(s,{type:'undo'}).body.crew[0].station,'Captain');
 assert.equal(go(s,{type:'undo'}).body.crew[0].strain,4);
});
test('two tabs cannot silently clobber one console',()=>{
 const d=disk(),a=openStore(d),b=openStore(d),s=a.save(sample()),stale=b.read().saves[0];
 a.save(go(s,{type:'fuel',value:0}),s.rev);
 assert.throws(()=>b.save(go(stale,{type:'ship-hp',value:1}),stale.rev),/another tab/);
 assert.equal(a.read().saves[0].body.ship.fuel,0);
});
test('export/import keeps data and undo as new console, disallows foreign formats',()=>{
 const old=go(sample(),add(),{type:'crew-hp',id:'ari',value:1});
 const payload=JSON.parse(JSON.stringify({format:'swn-crew-console',version:1,console:old}));
 const next=importBackup(payload,'copy');
 assert.deepEqual(next.body,old.body);assert.deepEqual(next.undo,old.undo);assert.equal(next.rev,0);assert.equal(next.id,'copy');
 assert.throws(()=>importBackup(SH.template('free-merchant')),/Not a Crew/);
 payload.console.body.crew[0].hp=99;assert.throws(()=>importBackup(payload),/whole number/);
});
test('malformed storage stays untouched and switch between consoles is persisted',()=>{
 const d=disk(),s=openStore(d);s.save(sample());s.save(makeConsole(snapshotShip(SH.template('free-merchant'),SH),'B','b'));
 s.select('vela');assert.equal(s.read().active,'vela');d.setItem(key,'{broken');
 assert.throws(()=>s.save(sample()),/no data was overwritten/);assert.equal(d.getItem(key),'{broken');
});
test('all core example ships feed valid console stats, including a station without drill fuel',()=>{
 for(const id of ['free-merchant','heavy-frigate','fleet-cruiser','battleship','carrier']){
  const d=SH.template(id);const s=validate(sample());assert.ok(snapshotShip(d,SH).maxHp>0);assert.ok(s.body.ship.fuel>0);
 }
 const s=validate(makeConsole(snapshotShip(SH.blank('small-station'),SH)));
 assert.equal(s.body.ship.maxFuel,0);
});
