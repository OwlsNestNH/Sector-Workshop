import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/ships/data.mjs';
import {calculate,componentTerms,blank,template,readDraft,eligible} from '../src/ships/engine.mjs';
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
 assert.deepEqual([x.clip,x.ammoMass,x.mass,x.ammoCost],[8,1,3,8500]);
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
