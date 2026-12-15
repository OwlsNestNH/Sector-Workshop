import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/ships/data.mjs';
import {calculate,componentTerms,blank,template,readDraft,eligible,installComponent} from '../src/ships/engine.mjs';
const p=id=>catalog.parts.find(x=>x.id===id), h=id=>catalog.hulls.find(x=>x.id===id);
test('all ten Revised examples load with independently editable parts',()=>{
 assert.equal(catalog.templates.length,10);
 for (const b of catalog.templates){
  const x=template(b.id);x.items[0].qty=23;
  assert.notEqual(template(b.id).items[0].qty,23);
  assert.ok(calculate(template(b.id)).totals.cost>0);
 }
});
test('hull and all core component types are indexed',()=>{
 assert.equal(catalog.hulls.length,12);
 assert.equal(catalog.parts.filter(p=>p.kind==='Fitting').length,45);
 assert.equal(catalog.parts.filter(p=>p.kind==='Defense').length,9);
 assert.equal(catalog.parts.filter(p=>p.kind==='Weapon').length,19);
 assert.equal(new Set(catalog.parts.map(p=>p.id)).size,catalog.parts.length);
});
test('Free Merchant exactly matches its printed example; removing a scoop releases its costs',()=>{
 const d=template('free-merchant');let x=calculate(d).totals;
 assert.deepEqual([x.cost,x.power,x.mass,x.hard,x.cargo,x.maintenance,x.pay+x.provisions],[775000,0,0,0,160,38750,131400]);
 d.items=d.items.filter(r=>r.id!=='fuel-scoops');x=calculate(d).totals;
 assert.deepEqual([x.cost,x.power,x.mass],[725000,2,2]);
});
test('book fighter and shuttle templates match their listed budgets',()=>{
 const f=calculate(template('strike-fighter')).totals, s=calculate(template('shuttle')).totals;
 assert.deepEqual([f.cost,f.power,f.mass],[305000,1,0]);
 assert.deepEqual([s.cost,s.power,s.mass,s.cargo,s.max],[210000,2,0,6,20]);
});
test('bulk freighter printed Power conflict is preserved rather than folded into construction',()=>{
 const x=calculate(template('bulk-freighter'));
 assert.equal(x.t.power,2);assert.equal(x.totals.power,7);assert.equal(x.totals.cargo,3400);
});
test('alternate drive upgrades do not buy earlier levels; multiply only marked terms',()=>{
 const d=blank();d.items=[{id:'drive-3-upgrade',qty:1}];
 const x=calculate(d).totals;assert.deepEqual([x.drive,x.cost,x.power,x.mass],['Spike 3',700000,6,11]);
 d.items.push({id:'drive-2-upgrade',qty:1});assert.match(calculate(d).warn.join(),/only one drive/);
});
test('system drive credits hull cost and restores class-based capacity',()=>{
 const d=blank();d.items=[{id:'system-drive',qty:1}];const x=calculate(d).totals;
 assert.deepEqual([x.drive,x.cost,x.power,x.mass,x.fuel],['System only',450000,12,19,0]);
});
test('workshop fractional marked mass rounds up at each install',()=>{
 assert.deepEqual(['free-merchant','fleet-cruiser','carrier'].map(id=>componentTerms(p('workshop'),h(id)).mass),[1,2,2]);
});
test('ordnance includes built-in capacity and extra magazine Mass',()=>{
 const x=componentTerms(p('fractal-impact-charge'),h('free-merchant'),{qty:2,ammo:17});
 assert.deepEqual([x.clip,x.ammoMass,x.mass,x.ammoCost],[8,1,3,500]);
});
test('crew endurance and minimums are independent of hull design budgets',()=>{
 const d=blank();d.crew=6;d.items=[{id:'extended-life-support',qty:2},{id:'extended-stores',qty:1}];
 assert.deepEqual([calculate(d).totals.max,calculate(d).totals.stores],[18,12]);
 d.crew=0;assert.match(calculate(d).warn.join(),/Crew is outside/);
});
test('illegal hull fit and overbudget lines remain visible and flagged',()=>{
 const d=blank('shuttle');d.items=[{id:'gravcannon',qty:1}];
 assert.equal(eligible(p('atmospheric-configuration'),h('fleet-cruiser')),false);
 assert.equal(eligible(p('system-drive'),h('small-station')),false);
 assert.match(calculate(d).warn.join(),/not compatible.*Power over budget.*Hardpoints over budget/);
});
test('defenses apply static changes to separate hull scores',()=>{
 const d=blank('battleship');d.items=[{id:'ablative-hull-compartments',qty:1},{id:'augmented-plating',qty:1}];const x=calculate(d).totals;
 assert.deepEqual([x.hp,x.ac,x.armor,x.speed],[120,19,20,-1]);
});
test('special prices need a ruling; published teleporter price is an editable starting point',()=>{
 const d=blank();d.items=[{id:'psionic-anchorpoint',qty:1},{id:'teleportation-pads',qty:1}];
 assert.match(calculate(d).warn.join(),/needs a GM price/);
 assert.equal(calculate(d).totals.cost,700000);
 d.items[0].price=41000;assert.equal(calculate(d).totals.cost,741000);
});
test('JSON import validates all fields and preserves math and edit history',()=>{
 const d=template('heavy-frigate'),reloaded=readDraft(JSON.parse(JSON.stringify(d)));
 assert.deepEqual(calculate(reloaded).totals,calculate(d).totals);
 assert.deepEqual(reloaded.log,d.log);
 assert.throws(()=>readDraft({...d,hull:'no-such-hull'}));
 assert.throws(()=>readDraft({...d,items:[{id:'plasma-beam',qty:-1}]}));
 assert.throws(()=>readDraft({...d,items:[{id:'plasma-beam',qty:1,ammo:1.5}]}));
});
test('drive selection replaces any existing upgrade, and malformed older imports never double-credit the system drive',()=>{
 const d=blank();installComponent(d,'system-drive');installComponent(d,'system-drive');
 assert.equal(d.items.length,1);
 assert.equal(calculate(d).totals.cost,450000);
 d.items[0].qty=12;
 assert.equal(calculate(d).totals.cost,450000);
 assert.match(calculate(d).warn.join(),/Only the last compatible drive counts/);
 installComponent(d,'drive-3-upgrade');
 assert.deepEqual(d.items.map(x=>x.id),['drive-3-upgrade']);
 assert.equal(calculate(d).totals.cost,700000);
 d.items.push({id:'system-drive',qty:2});
 const old=calculate(readDraft(d));
 assert.equal(old.totals.drive,'System only');
 assert.deepEqual([old.totals.cost,old.totals.power,old.totals.mass],[450000,12,19]);
 assert.equal(old.rows[0].appliedQty,0);
});
test('hydroponics fully supplies covered crew and reduces stores usage for larger complements',()=>{
 const d=blank('fleet-cruiser');d.items=[{id:'hydroponic-production',qty:1}];
 assert.deepEqual([calculate(d).totals.hydroCapacity,calculate(d).totals.stores],[200,Infinity]);
 d.crew=250;
 assert.equal(calculate(d).totals.stores,8);
 d.items[0].qty=2;
 assert.equal(calculate(d).totals.hydroCapacity,400);
 assert.equal(calculate(d).totals.stores,Infinity);
 d.crew=0;
 assert.equal(calculate(d).totals.stores,null);
});
test('Foxer drone ammo is free but overflow takes magazine mass',()=>{
 const d=blank('fleet-cruiser');d.items=[{id:'foxer-drones',qty:1,ammo:6}];
 const r=calculate(d).rows[0];
 assert.deepEqual([r.clip,r.ammoMass,r.ammoCost,r.mass],[5,1,0,4]);
 const larger=componentTerms(p('foxer-drones'),h('carrier'),{qty:2,ammo:21});
 assert.deepEqual([larger.clip,larger.ammoMass,larger.ammoCost],[10,1,0]);
});
test('a smaller workshop uses its own scale, preserves round-trips, and flags oversize after a hull change',()=>{
 const d=blank('carrier');d.items=[{id:'workshop',qty:1,workshopClass:1}];
 const x=calculate(readDraft(JSON.parse(JSON.stringify(d)))).rows[0];
 assert.deepEqual([x.cost,x.power,x.mass],[5000,1,1]);
 d.items[0].workshopClass=2;
 assert.deepEqual([calculate(d).rows[0].cost,calculate(d).rows[0].mass],[12500,2]);
 d.hull='free-merchant';
 assert.match(calculate(d).warn.join(),/Workshop size exceeds/);
 assert.throws(()=>readDraft({...d,items:[{id:'workshop',qty:1,workshopClass:-1}]}));
});
test('stock cargo corrections preserve printed amounts, note the changes and do not retrofit existing drafts',()=>{
 for(const [id,printed,oldQty] of [['fleet-cruiser',60,3],['battleship',200,1],['carrier',1000,1]]){
  const b=template(id),calc=calculate(b);
  assert.equal(b.templateRevision,2);
  assert.equal(readDraft(b).templateRevision,2);
  assert.equal(calc.t.cargo,printed);
  assert.equal(calc.totals.cargo,0);
  assert.match(calc.t.note,/Template correction/);
  assert.ok(b.log.some(x=>x.action==='Stock template correction'));
  const legacy=readDraft({...b,templateRevision:undefined,items:[...b.items,{id:'cargo-space',qty:oldQty}]});
  assert.ok(calculate(legacy).totals.cargo>=600);
  assert.equal(legacy.templateRevision,undefined);
 }
});
test('all single-component options across all hulls return finite budgets and check compatibility',()=>{
 let valid=0,invalid=0;
 for(const h of catalog.hulls)for(const p of catalog.parts){
  const d=blank(h.id);d.items=[{id:p.id,qty:1}];
  const x=calculate(readDraft(d));
  const listed=eligible(p,h);
  assert.equal(x.warn.some(w=>w.includes('is not compatible')),!listed);
  assert.ok(['cost','power','mass','hard'].every(k=>Number.isFinite(x.totals[k])));
  if(listed)valid++;else invalid++;
 }
 assert.deepEqual([valid,invalid],[660,216]);
});

test('all eighteen p. 109 mod entries are unique and selectable',async()=>{
 const {shipMods}=await import('../src/ships/mods.mjs');
 assert.equal(shipMods.length,18);
 assert.equal(new Set(shipMods.map(m=>m.id)).size,18);
 const ids=['cargo-efficiency','compact-magazines','drill-velocity','emergency-drill','emergency-thruster','engine-optimization','eternal-reactor','extended-mass','low-emissions','nemesis-tracker','oversized-mountings','power-trunk','q-ship','regenerative-armor','reinforced-armor','specialized-mountings','volley-capacitors','weapon-overcharge'];
 assert.deepEqual(shipMods.map(m=>m.id).sort(),ids.sort());
 for(const m of shipMods){
  const d=blank('free-merchant');
  d.items=[{id:'multifocal-laser',qty:1},{id:'hydroponic-production',qty:1}];
  d.mods=[{id:m.id,mode:'retrofit',amount:1,fix:2,target:m.id==='oversized-mountings'?1:0}];
  const r=calculate(readDraft(d));
  assert.equal(r.mods.rows[0].issue,undefined,m.id);
  assert.equal(r.mods.rows[0].cost,500000*m.percent/100,m.id);
 }
});
test('Free Merchant can regain four power by trading two of three free mass',()=>{
 const d=template('free-merchant');
 for(const id of ['workshop','drive-2-upgrade'])installComponent(d,id);
 d.items.find(x=>x.id==='cargo-space').qty=2;
 const before=calculate(d);
 assert.deepEqual([before.totals.power,before.totals.mass],[-3,3]);
 d.mods=[{id:'power-trunk',amount:2,mode:'retrofit'}];
 const after=calculate(readDraft(JSON.parse(JSON.stringify(d))));
 assert.deepEqual([after.totals.power,after.totals.mass,after.mods.a.cost,after.mods.a.pretech,after.mods.a.maintenance],[1,1,50000,1,1]);
 assert.ok(!after.warn.some(x=>x.includes('over budget')));
});
test('specialized mounts close the three-power gap without reducing cargo',()=>{
 const d=template('free-merchant');
 for(const id of ['workshop','drive-2-upgrade'])installComponent(d,id);
 d.items.find(x=>x.id==='cargo-space').qty=5;
 d.mods=[{id:'specialized-mountings',target:d.items.findIndex(x=>x.id==='multifocal-laser'),mode:'retrofit'}];
 const r=calculate(readDraft(d));
 assert.deepEqual([r.totals.power,r.totals.mass,r.totals.cargo,r.mods.a.pretech,r.mods.a.cost],[0,0,100,0,50000]);
});
test('retrofits and rebuilds charge per install, track required Fix and do not silently clip invalid trade amounts',()=>{
 const d=blank();
 d.mods=[{id:'power-trunk',amount:2},{id:'power-trunk',amount:1,mode:'rebuild'},{id:'power-trunk',amount:6}];
 d.modEngineer={fix:0,maintenance:0};
 const r=calculate(readDraft(d));
 assert.deepEqual([r.mods.a.power,r.mods.a.mass,r.mods.a.cost,r.mods.a.pretech,r.mods.a.maintenance,r.mods.a.integrated],[6,-3,300000,3,1,1]);
 assert.match(r.warn.join(),/amount from 1 to 5/);
 assert.match(r.warn.join(),/Maintenance capacity/);
 assert.match(r.warn.join(),/twice/);
});
test('oversized fitting is limited to an eligible target on the next class',()=>{
 const d=blank();d.items=[{id:'hydroponic-production',qty:1}];
 assert.match(calculate(d).warn.join(),/not compatible/);
 d.mods=[{id:'oversized-mountings',target:0}];
 assert.doesNotMatch(calculate(readDraft(d)).warn.join(),/not compatible/);
 d.items[0].qty=2;
 assert.match(calculate(readDraft(d)).warn.join(),/one oversized/);
 d.hull='strike-fighter';
 assert.match(calculate(readDraft(d)).warn.join(),/choose an eligible/);
});
test('editing and removing components never silently retargets a mod',async()=>{
 const {removeComponent}=await import('../src/ships/engine.mjs');
 const d=blank();d.items=[{id:'cargo-space',qty:1},{id:'multifocal-laser',qty:1},{id:'sandthrower',qty:1}];
 d.mods=[{id:'specialized-mountings',target:1}];
 removeComponent(d,0);assert.equal(d.mods[0].target,0);
 removeComponent(d,0);assert.equal(d.mods[0].target,null);
 assert.match(calculate(readDraft(d)).warn.join(),/choose an eligible/);
});
test('compact magazines, cargo, speed, armor and drill mods update the appropriate stats',()=>{
 const d=blank('heavy-frigate');d.items=[{id:'torpedo-launcher',qty:1,ammo:9},{id:'cargo-space',qty:1},{id:'drive-3-upgrade',qty:1}];
 const before=calculate(d);
 d.mods=[{id:'compact-magazines'},{id:'cargo-efficiency'},{id:'engine-optimization'},{id:'reinforced-armor',fix:3},{id:'regenerative-armor'},{id:'drill-velocity'}];
 const after=calculate(readDraft(d));
 assert.equal(after.rows[0].clip,before.rows[0].clip*2);
 assert.equal(after.rows[0].includedAmmo,before.rows[0].includedAmmo);
 assert.equal(after.rows[0].ammoCost,before.rows[0].ammoCost);
 assert.deepEqual([after.totals.cargo,after.totals.speed,after.totals.armor,after.totals.drive,after.totals.drillRating],[before.totals.cargo*2,before.totals.speed+1,before.totals.armor+8,'Spike 3',4]);
});
test('new launchers come loaded; only additional ordnance is charged',()=>{
 const d=blank('heavy-frigate');
 installComponent(d,'torpedo-launcher');
 let r=calculate(readDraft(d)).rows[0];assert.deepEqual([r.rounds,r.includedAmmo,r.ammoCost,r.ammoMass],[4,4,0,0]);
 d.items[0].ammo=5;
 r=calculate(readDraft(d)).rows[0];assert.deepEqual([r.rounds,r.includedAmmo,r.ammoCost,r.ammoMass],[5,4,2500,1]);
 d.items[0].ammo=0;assert.equal(calculate(readDraft(d)).rows[0].rounds,0);
});
test('automation crew cost, stores and supervisor validation follow p. 96',()=>{
 const d=blank();d.crew=6;d.robots=5;
 assert.match(calculate(readDraft(d)).warn.join(),/Install Automation Support/);
 installComponent(d,'automation-support');
 const r=calculate(readDraft(d));
 assert.deepEqual([r.totals.robotCost,r.totals.paidCrew,r.totals.pay,r.totals.stores],[5000,1,36500,12]);
 d.crew=7;d.robots=1;
 assert.doesNotMatch(calculate(readDraft(d)).warn.join(),/operating range/);
 d.crew=6;d.robots=6;
 assert.match(calculate(readDraft(d)).warn.join(),/overseer/);
});
test('robot crew purchase raises upfront cost but not six-month maintenance',()=>{
 const d=blank('free-merchant');d.crew=3;
 installComponent(d,'automation-support');
 const plain=calculate(readDraft(d)).totals;
 d.robots=2;
 const staffed=calculate(readDraft(d)).totals;
 assert.equal(staffed.cost,plain.cost+2000);
 assert.equal(staffed.maintenance,plain.cost*.05);
});
