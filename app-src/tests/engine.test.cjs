'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('../src/data');
const E=require('../src/engine');
const n=()=>E.initial('fixture','2026-12-14T12:00:00.000Z');
const apply=(state,...actions)=>actions.reduce((s,a)=>E.apply(s,a,'2026-12-14T12:01:00.000Z'),state);
const pick=(key,value)=>({type:'PICK',key,value});
const focus=(index,value)=>({type:'FOCUS',index,value});
const career=value=>({type:'CLASS',value});
const hp=(die,method='manual')=>({type:'HP',dice:[die],method});
const bg=value=>({type:'BACKGROUND',value});
const modes=value=>({type:'BACKGROUND_MODE',value});
const choose=state=>E.compute(state);
test('source data: twenty actual backgrounds and all ten core packs',()=>{
 assert.equal(Object.keys(D.backgrounds).length,20);assert.equal(Object.keys(D.packs).length,10);
 for(const b of Object.values(D.backgrounds)){assert.equal(b.growth.length,6);assert.equal(b.learning.length,8);assert.equal(b.quick.length,2);}
 for(const p of Object.values(D.packs))for(const row of p.slice(1))assert.ok(D.catalog[Array.isArray(row)?row[0]:row]);
});
test('standard array swaps values and cannot take replacement 14',()=>{
 const s=apply(n(),{type:'ASSIGN',index:1,value:14});
 assert.deepEqual(s.base,[12,14,11,10,9,7]);
 assert.throws(()=>apply(s,{type:'BOOST',value:'CON'}),/Only rolled/);
 assert.throws(()=>apply(n(),{type:'ASSIGN',index:0,value:18}),/standard array/);
});
test('manual attribute dice save all faces, grouped in order; replacement is a separate event',()=>{
 const dice=[4,4,4,5,4,5,1,1,1,4,4,3,4,3,3,3,3,2];
 const s=apply(n(),{type:'ATTRIBUTE_MODE',value:'rolled'},{type:'ATTR_DICE',dice,method:'manual'},{type:'BOOST',value:'CHA'});
 assert.deepEqual(s.base,[12,14,3,11,10,8]);
 assert.equal(s.audit.at(-2).dice.input,'Physical dice');assert.deepEqual(s.audit.at(-2).dice.faces,dice);
 assert.deepEqual(s.audit.at(-2).dice.groups.at(-1),{attribute:'CHA',faces:[3,3,2],total:8});
 assert.equal(s.audit.at(-1).dice,null);assert.equal(choose(s).attrs.at(-1),14);
 assert.throws(()=>apply(s,{type:'ATTR_DICE',dice:[6,7]}),/18 separate/);
});
test('d20 backgrounds align with book and roll event names its result',()=>{
 const s=apply(n(),{type:'BACKGROUND',dice:[20],method:'digital'});
 assert.equal(s.background,'Worker');assert.equal(s.audit.at(-1).dice.result,'Worker');
});
test('quick background grants the free skill once and handles a weapon choice',()=>{
 const a=choose(apply(n(),bg('Pilot'),pick('bg-quick1','Shoot')));
 assert.deepEqual(a.skills,{Pilot:0,Fix:0,Shoot:0});
});
test('Learning repeat becomes level 1, and a third grant redirects to a different eligible skill',()=>{
 const z=apply(n(),bg('Spacer'),modes('pick'),pick('bg-pick0','Fix'),pick('bg-pick1','Fix'));
 const a=choose(z);assert.equal(a.skills.Fix,1);
 assert.ok(a.pending.find(x=>x.key==='bg-picked1-replace')?.opts.includes('Lead'));
 const b=choose(apply(z,pick('bg-picked1-replace','Lead')));
 assert.equal(b.skills.Fix,1);assert.equal(b.skills.Lead,0);
 assert.throws(()=>apply(z,pick('Hobby','Fix')), /not available/);
});
test('Any Skill is not a selection on the Learning pick path',()=>{
 const a=choose(apply(n(),bg('Dilettante'),modes('pick')));
 assert.ok(!a.pending.find(x=>x.key==='bg-pick0').opts.includes('Any'));
});
test('Growth grants split-able points, caps stats at 18, then distinguishes Learning rolls',()=>{
 let s=apply(n(),{type:'ATTRIBUTE_MODE',value:'rolled'},{type:'ATTR_DICE',dice:[6,6,5,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4]},bg('Barbarian'),modes('roll'),
  {type:'BG_ROLL',index:0,table:'growth',dice:[2],method:'manual'},pick('bg-0-attr0','STR'));
 assert.throws(()=>apply(s,pick('bg-0-attr1','STR')),/not available/);
 s=apply(s,pick('bg-0-attr1','DEX'),{type:'BG_ROLL',index:1,table:'learning',dice:[5]});
 const a=choose(s);
 assert.equal(a.attrs[0],18);assert.equal(a.attrs[1],13);assert.equal(a.skills.Notice,0);
 assert.equal(s.audit.at(-1).dice.sides,8);assert.equal(s.audit.at(-1).dice.result,'Notice');
});
test('full and Partial Warriors both add +2 after the starting HP minimum',()=>{
 for(const [con,mod] of [[3,-2],[7,-1],[10,0],[14,1],[18,2]]){
  for(let die=1;die<=6;die++){
   for(const cls of ['Warrior','Expert / Warrior']){
    const s=apply(n(),career(cls),{type:'ATTRIBUTE_MODE',value:'rolled'},{type:'ATTR_TOTALS',totals:[12,14,con,11,10,8]},hp(die));
    const a=choose(s), expected=Math.max(1,die+mod)+2;
    assert.equal(a.hp,expected,cls+' CON '+con+' roll '+die);assert.equal(a.bab,1);
    assert.deepEqual(a.saves,{Physical:15-Math.max(0,mod),Evasion:14,Mental:15});
    assert.equal(choose(apply(s,focus(0,'Die Hard'))).hp,expected+2);
    assert.match(a.trace.find(r=>r.label==='Maximum HP').value,/CON\) \+2 (?:Partial )?Warrior/);
   }
  }
 }
 const e=choose(apply(n(),career('Expert'),hp(4)));assert.equal(e.hp,4);assert.equal(e.bab,0);
});
test('focus slots can make rank 2 without granting the bonus skill twice',()=>{
 const a=choose(apply(n(),career('Warrior'),focus(0,'Gunslinger'),focus(1,'Gunslinger')));
 assert.equal(a.focus.Gunslinger,2);assert.equal(a.skills.Shoot,0);
 assert.throws(()=>apply(n(),career('Expert'),focus(1,'Gunslinger')),/does not match/);
});
test('Expert / Warrior gets three slots and no full-class reroll or auto-hit',()=>{
 const a=choose(apply(n(),career('Expert / Warrior'),focus(0,'Die Hard'),focus(1,'Tinker'),focus(2,'Armsman'),hp(3)));
 assert.equal(a.slots.length,3);assert.equal(a.hp,7);
 assert.equal(a.classNotes.length,1);
});
test('Psychic can pick a discipline twice and gains a rank 1 technique',()=>{
 const a=choose(apply(n(),career('Psychic'),pick('psi0','Metapsionics'),pick('psi1','Metapsionics'),pick('tech-Metapsionics','Cloak Powers'),focus(0,'Ironhide')));
 assert.equal(a.psychic.Metapsionics,1);assert.equal(a.techniques.Metapsionics,'Cloak Powers');
 assert.equal(a.effort,3);assert.equal(a.ac,16);
});
test('Partial Psychic training stays within its chosen discipline',()=>{
 const z=apply(n(),career('Expert / Psychic'),pick('psi0','Telepathy'),focus(0,'Psychic Training'));
 assert.deepEqual(choose(z).pending.find(x=>x.key==='training0').opts,['Telepathy']);
 const a=choose(apply(z,pick('training0','Telepathy'),pick('tech-Telepathy','Facile Mind')));
 assert.equal(a.psychic.Telepathy,1);assert.equal(a.effort,3);
});
test('full and partial Psychics have at least 1 Effort with rank-zero disciplines',()=>{
 for(const cls of ['Psychic','Expert / Psychic','Psychic / Warrior']){
  for(const wis of [3,6,10]){
   const picks=[pick('psi0','Biopsionics'),...(cls==='Psychic'?[pick('psi1','Teleportation')]:[])];
   const s=apply(n(),career(cls),{type:'ATTRIBUTE_MODE',value:'rolled'},{type:'ATTR_TOTALS',totals:[10,10,3,10,wis,10]},...picks);
   const a=choose(s), context=cls+' with CON 3 and WIS '+wis;
   assert.equal(a.effort,1,context);
   assert.equal(s.audit.at(-1).derived.effort,1,context+' audit');
   const calculation=a.trace.find(row=>row.label==='Maximum Effort');
   assert.match(calculation.value,/max\(1,/);
   assert.match(calculation.page,/17–18/);
  }
 }
});
test('Psychic Training and Refinement add to base Effort after its minimum',()=>{
 const weak=[career('Psychic'),{type:'ATTRIBUTE_MODE',value:'rolled'},{type:'ATTR_TOTALS',totals:[10,10,3,10,3,10]}];
 const training=choose(apply(n(),...weak,pick('psi0','Biopsionics'),pick('psi1','Teleportation'),focus(0,'Psychic Training'),pick('training0','Telepathy')));
 assert.equal(training.effort,2,'Training remains +1 even with only rank-zero disciplines');
 const refined=apply(n(),...weak,pick('psi0','Metapsionics'),pick('psi1','Metapsionics'));
 assert.equal(choose(refined).effort,2,'Refinement adds to the floored base');
 assert.equal(choose(apply(refined,focus(0,'Psychic Training'),pick('training0','Telepathy'))).effort,3,'The two bonuses stack');
});
test('two credit methods are alternatives; stored history is not current inventory',()=>{
 const z=apply(n(),{type:'PACK',value:'Scout'});
 assert.equal(choose(z).cash,25);assert.throws(()=>apply(z,{type:'CREDITS',dice:[3,4]}),/alternative/);
 const s=apply(z,{type:'GEAR_MODE',value:'buy'},{type:'CREDITS',dice:[3,4]},{type:'BUY',value:'Laser Pistol',qty:1});
 assert.equal(choose(s).cash,500);assert.equal(choose(s).items.length,1);
 const b=choose(apply(s,{type:'GEAR_MODE',value:'pack'}));
 assert.equal(b.cash,25);assert.ok(!b.items.some(i=>i.name==='Laser Pistol'));
 assert.ok(s.audit.some(e=>e.action.includes('Scout')));
});
test('untrained attack penalty, laser accuracy, ranged skill damage, no double armor',()=>{
 const w=apply(n(),career('Warrior'),focus(0,'Gunslinger'),focus(1,'Sniper'),{type:'ASSIGN',index:1,value:14},{type:'PACK',value:'Gunslinger'});
 const a=choose(w),gun=a.weapons.find(x=>x.name==='Laser Pistol'),knife=a.weapons.find(x=>x.name==='Monoblade Knife');
 assert.equal(gun.hit,4);assert.equal(gun.damage,'1d6+2');assert.equal(knife.hit,0);assert.equal(a.ac,14);
 const b=choose(apply(n(),{type:'PACK',value:'Blade'}));assert.equal(b.ac,15);
});
test('primitive shield adds one to existing 13 base, or raises 10 to 13',()=>{
 const z=apply(n(),{type:'PACK',value:'Barbarian'});
 assert.equal(choose(z).ac,14);assert.equal(choose(apply(z,{type:'EQUIP',kind:'armor',value:'none'})).ac,13);
});
test('bare hands have skill damage and Unarmed Combatant grants 1d8 at Punch 1',()=>{
 const s=apply(n(),career('Warrior'),focus(0,'Unarmed Combatant'),focus(1,'Close Combatant'),pick('focus-skill1','Punch'));
 const w=choose(s).weapons[0];assert.equal(w.damage,'1d8+2');assert.equal(w.shock,2);assert.equal(w.vs,15);
});
test('free item cost, lack of funds and refunds tracked accurately',()=>{
 const s=apply(n(),{type:'GEAR_MODE',value:'buy'},{type:'CREDITS',dice:[1,1]},{type:'BUY',value:'Laser Pistol'});
 assert.equal(choose(s).cash,0);
 assert.throws(()=>apply(s,{type:'BUY',value:'Compad'}),/Not enough/);
 assert.equal(choose(apply(s,{type:'REMOVE',id:s.purchases[0].id})).cash,200);
});
test('manual and digital class roll both preserve raw faces and map result',()=>{
 const s=apply(n(),{type:'CLASS_ROLL',dice:[6],method:'manual'});
 assert.equal(s.className,'Psychic / Warrior');assert.equal(s.audit.at(-1).dice.result,s.className);
});
test('import round-trips choices and adds an event without overwriting the existing draft',()=>{
 const z=apply(n(),bg('Noble'),hp(4));const b=E.importState({character:JSON.parse(JSON.stringify(z))});
 assert.notEqual(b.id,z.id);assert.equal(b.audit.at(-1).action,'Import character JSON');assert.deepEqual(choose(b),choose(z));
 assert.throws(()=>E.importState({foo:'x'}),/not a supported/);
});
test('complete Expert build has zero missing required inputs',()=>{
 const s=apply(n(),{type:'IDENTITY',key:'name',value:'Mira Vale'},{type:'IDENTITY',key:'goal',value:'Find a missing ship'},
  bg('Scholar'),career('Expert'),focus(0,'Connected'),focus(1,'Specialist'),pick('specialty1','Program'),pick('Hobby','Pilot'),{type:'PACK',value:'Civilian'},hp(3));
 assert.deepEqual(choose(s).checks.filter(q=>q.kind==='required'),[]);
 assert.equal(choose(s).skills.Connect,1);assert.equal(choose(s).skills.Program,0);
 assert.ok(!Object.keys(s).includes('traveller'));
});

const learn=(skill,step,checked=true)=>({type:'LEARNING_PICK',skill,step,checked});
test('Learning checklist: two picks are enforced and disabling additions never prevents removal',()=>{
 const a=apply(n(),bg('Criminal'),modes('pick'),learn('Notice',1),learn('Talk',1));
 assert.equal(E.learningGrid(a).remaining,0);assert.equal(choose(a).skills.Notice,0);
 assert.throws(()=>apply(a,learn('Connect',1)),/Both Learning picks/);
 const b=apply(a,learn('Notice',1,false));
 assert.equal(E.learningGrid(b).remaining,1);assert.ok(!Object.hasOwn(choose(b).skills,'Notice'));
 assert.equal(b.audit.at(-1).action,'Remove Learning pick: Notice');
 assert.equal(b.audit.at(-1).source,'pp. 9, 11');
});
test('Learning checklist: select the same non-free skill twice and remove the second choice',()=>{
 const a=apply(n(),bg('Criminal'),modes('pick'),learn('Notice',1),learn('Notice',2));
 assert.equal(choose(a).skills.Notice,1);
 assert.throws(()=>apply(a,learn('Notice',1,false)),/last pick/);
 assert.equal(choose(apply(a,learn('Notice',2,false))).skills.Notice,0);
});
test('Learning checklist: free Sneak consumes no pick and only takes one direct upgrade',()=>{
 const a=apply(n(),bg('Criminal'),modes('pick'));
 assert.equal(E.learningGrid(a).freeSkill,'Sneak');assert.equal(E.learningGrid(a).used,0);
 const b=apply(a,learn('Sneak',1));assert.equal(choose(b).skills.Sneak,1);
 assert.throws(()=>apply(b,learn('Sneak',2)),/rank cap/);
});
test('Learning checklist expands eligible combat skills, but not the random-only Any Skill entry',()=>{
 const a=apply(n(),bg('Criminal'),modes('pick'),learn('Punch',1),learn('Punch',2));
 assert.equal(choose(a).skills.Punch,1);
 assert.equal(a.picks['bg-pick0'],'Combat');assert.equal(a.picks['bg-picked0'],'Punch');
 const b=apply(n(),bg('Dilettante'),modes('pick'));
 assert.ok(!E.learningGrid(b).rows.some(r=>r.skill==='Any'));assert.throws(()=>apply(b,learn('Punch',1)),/not available/);
});
test('Learning checklist reads existing exports without rewriting old picks or superseding rolled training',()=>{
 const legacy=apply(n(),bg('Criminal'),modes('pick'),pick('bg-pick0','Notice'),pick('bg-pick1','Combat'),pick('bg-picked1','Stab'));
 const grid=E.learningGrid(E.importState({character:legacy}));
 assert.deepEqual(grid.slots.map(x=>x.skill),['Notice','Stab']);assert.equal(grid.remaining,0);
 const quick=apply(legacy,modes('quick'));assert.equal(E.learningGrid(quick),null);
 assert.deepEqual(choose(quick).skills,{Sneak:0,Connect:0,Talk:0});
 const rolled=apply(quick,modes('roll'),{type:'BG_ROLL',index:0,table:'learning',dice:[4]});
 assert.equal(choose(rolled).skills.Notice,0);assert.equal(E.learningGrid(rolled),null);
});
test('unresolved combat choice in an old save can be resolved or cleared without rewriting the other pick',()=>{
 const legacy=apply(n(),bg('Criminal'),modes('pick'),pick('bg-pick0','Notice'),pick('bg-pick1','Combat'));
 assert.equal(E.learningGrid(legacy).slots[1].skill,'');
 const x=apply(legacy,{type:'CLEAR_LEGACY_LEARNING',index:1});
 assert.deepEqual(E.learningGrid(x).slots.map(z=>z?.skill??null),['Notice',null]);
 assert.deepEqual(choose(apply(legacy,pick('bg-picked1','Shoot'))).skills,{Sneak:0,Notice:0,Shoot:0});
});

test('physical attribute totals render as named entries without fabricating die faces',()=>{
 const values=[12,14,3,11,10,8];
 const initial=apply(n(),{type:'ATTRIBUTE_MODE',value:'rolled'},{type:'ATTR_TOTALS',totals:values});
 assert.deepEqual(choose(initial).attrs,values);assert.equal(initial.attrDice,null);
 assert.equal(initial.audit.at(-1).dice,null);
 assert.deepEqual(initial.audit.at(-1).entered.scores,D.attrs.map((attribute,i)=>({attribute,total:values[i]})));
 assert.match(choose(initial).trace.find(x=>x.label.includes('entered totals')).value,/CON: 3/);
 assert.notEqual(choose(initial).checks.find(x=>x.msg.includes('six attribute totals'))?.kind,'required');
 const next=apply(initial,{type:'BOOST',value:'CON'});
 assert.equal(choose(next).attrs[2],14);assert.equal(next.audit.at(-2).entered.scores[2].total,3);
 assert.equal(next.audit.at(-1).entered,undefined);
});
test('physical entry validates order and range; replacing scores preserves prior audit',()=>{
 const start=apply(n(),{type:'ATTRIBUTE_MODE',value:'rolled'});
 for(const totals of [[2,12,12,12,12,12],[19,12,12,12,12,12],[14,14,14,14,14],[14,14,14,14,14,14.5]])
  assert.throws(()=>apply(start,{type:'ATTR_TOTALS',totals}),/six whole attribute totals/);
 let state=apply(start,{type:'ATTR_TOTALS',totals:[11,11,11,11,11,11]},{type:'ATTR_DICE',dice:Array(18).fill(4),method:'manual'});
 assert.equal(state.attrTotals,null);assert.equal(state.attrDice.length,6);
 assert.equal(state.audit.at(-2).entered.scores[0].total,11);
 state=apply(state,{type:'ATTRIBUTE_MODE',value:'array'},{type:'ATTRIBUTE_MODE',value:'rolled'});
 assert.equal(choose(state).attrs[0],12);
 assert.ok(state.audit.some(e=>e.entered));
});
test('physical totals survive array/roll changes and version-one import',()=>{
 const totals=[18,13,12,10,10,3];
 let state=apply(n(),{type:'ATTRIBUTE_MODE',value:'rolled'},{type:'ATTR_TOTALS',totals},{type:'ATTRIBUTE_MODE',value:'array'});
 assert.deepEqual(choose(state).attrs,D.array);
 state=apply(E.importState({character:state}),{type:'ATTRIBUTE_MODE',value:'rolled'});
 assert.deepEqual(choose(state).attrs,totals);
 assert.equal(state.audit.some(e=>e.entered?.scores[0].total===18),true);
});
test('inline help covers every core skill and focus',()=>{
 const H=require('../src/help.js');
 for(const n of [...D.skills,...Object.keys(D.psionics)])assert.ok(H.skills[n]?.length>10,n);
 for(const n of Object.keys(D.foci))assert.equal(H.foci[n]?.length,n==='Petty Sorceries'?1:2,n);
 for(const name of ['Compad','Lazarus Patch','Postech Toolkit','Type A Cell'])assert.ok(H.gear[name]?.length>10,name);
});
test('portable app does not ship outbound links or document URLs',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const f=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');
 assert.ok(f.includes('SWN Freebooter'));
 assert.doesNotMatch(f,/drive\.google|target="_blank"|www\.swnfreebooter/);
 for(const m of f.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g))assert.match(m[1],/^#/);
});

test('public-facing hub has valid static routes and only approved pages and the exact splash cross-link link out',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const dir=path.join(__dirname,'../dist/hub');
 const pages=['index.html','creator.html','shipyard.html','changelog.html','resources.html','usage.html'];
 const traveller='https://owlsnestnh.github.io/Traveller-Tools/';
 const crossLink='<a href="'+traveller+'">Traveller Tools</a>';
 for(const name of pages){
  const f=fs.readFileSync(path.join(dir,name),'utf8');
  const nav='<nav aria-label="Site navigation">';
  if(name==='index.html'){
   assert.ok(f.includes(nav+crossLink),'Traveller Tools is the first splash navigation link');
   assert.equal(f.split(crossLink).length,2,'only one Traveller splash link');
  }
  assert.doesNotMatch(name==='index.html'?f.replace(nav+crossLink,nav):f,/drive\.google|Crow-Memory|owlsnestnh\.github\.io\/Traveller-Tools|(?<=<title>)(?:Stars Without Number)/i);
  for(const m of f.matchAll(/<(?:a|link)\b[^>]*\bhref="([^"]+)"/g)){
   const u=m[1];if(u.startsWith('#'))continue;
   if(u.startsWith('https://')){assert.ok((name==='index.html'&&u===traveller)||['resources.html','usage.html'].includes(name),name+' outbound link '+u);continue;}
   assert.ok(fs.existsSync(path.join(dir,u.split('#')[0])),name+' missing '+u);
  }
 }
 const home=fs.readFileSync(path.join(dir,'index.html'),'utf8');
 assert.match(home,/Launch Character Creator Beta/);
 const usage=fs.readFileSync(path.join(dir,'usage.html'),'utf8');
 for(const lex of ['Kevin Crawford','Sine Nomine Publishing','not affiliated','free and non-commercial','Deluxe-only','No OGL'])assert.ok(usage.includes(lex),lex);
 assert.match(fs.readFileSync(path.join(dir,'creator.html'),'utf8'),/href="index\.html">Tool Hub/);
 assert.doesNotMatch(fs.readFileSync(path.join(dir,'creator.html'),'utf8'),/https:\/\//);
});

test('Lightweight is the single canonical rulebook reference',()=>{
 assert.equal(D.source.pdfDate,'2018-01-14');
 assert.match(D.source.edition,/Lightweight PDF/);
 assert.equal(D.source.crossReferences.tinker,'p. 90');
 assert.equal(D.source.crossReferences.punchFocus,'Unarmed Combatant');
 assert.ok(D.foci[D.source.crossReferences.punchFocus]);
});

test('old character JSON still imports without a ruleset choice or lost audit history',()=>{
 const old=apply(n(),career('Expert'),hp(3));
 const imported=E.importState({character:JSON.parse(JSON.stringify(old))});
 assert.deepEqual(imported.audit.slice(0,-1),old.audit);
 assert.deepEqual(choose(imported),choose(old));
 assert.equal(imported.ruleReference,undefined);
});

test('both creator entry points identify the canonical source in UI and exports without a toggle',()=>{
 const fs=require('node:fs'),path=require('node:path');
 for(const name of ['index.html','hub/creator.html']){
  const f=fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
  const source=f.indexOf('id="rules-reference"');
  assert.ok(source>0&&source<f.indexOf('role="tablist"'));
  assert.match(f,/source: D\.source/);
  assert.match(f,/Personal gear modification/);
  assert.doesNotMatch(f,/id="reference-lightweight"|RULE_REFERENCE/);
 }
});

const backgroundRoll=(index,table,die,method='manual')=>({type:'BG_ROLL',index,table,dice:[die],method});
test('background rows show exact skills and ranks from the reported Criminal rolls',()=>{
 const s=apply(n(),bg('Criminal'),modes('roll'),backgroundRoll(0,'learning',6),backgroundRoll(1,'learning',8,'digital'),backgroundRoll(2,'growth',6));
 let m=choose(s);
 assert.deepEqual(m.backgroundRolls.map(r=>[r.label,r.skill?.name,r.skill?.rank]),[
  ['Sneak','Sneak',1],['Trade','Trade',0],['Any non-psychic skill',undefined,undefined]
 ]);
 assert.equal(m.backgroundRolls[2].choicePending,true);
 const complete=apply(s,pick('bg-roll2','Notice'));
 m=choose(complete);assert.deepEqual(m.backgroundRolls[2].skill,{name:'Notice',rank:0});
 assert.equal(m.backgroundRolls[2].choicePending,false);
 assert.equal(m.skills.Notice,0);
 assert.deepEqual(choose(E.importState(complete)).backgroundRolls,m.backgroundRolls);
 const rerolled=apply(complete,backgroundRoll(2,'learning',1));
 assert.equal(choose(rerolled).backgroundRolls[2].skill.name,'Administer');
 assert.equal(choose(rerolled).skills.Notice,undefined);
 assert.ok(rerolled.audit.some(e=>e.changes.some(c=>c.after?.['bg-roll2']==='Notice')));
});
test('background rows show growth allocations and capped duplicate replacement without guessing',()=>{
 const growth=apply(n(),bg('Criminal'),modes('roll'),backgroundRoll(0,'growth',2),pick('bg-0-attr0','INT'));
 assert.deepEqual(choose(growth).backgroundRolls[0].growth,[{attribute:'INT',before:10,after:11}]);
 assert.equal(choose(growth).backgroundRolls[0].choicePending,true);
 const twice=apply(growth,pick('bg-0-attr1','INT'));
 assert.equal(choose(twice).backgroundRolls[0].choicePending,false);
 assert.equal(choose(twice).backgroundRolls[0].growth[1].after,12);
 const dup=apply(n(),bg('Criminal'),modes('roll'),backgroundRoll(0,'learning',6),backgroundRoll(1,'learning',6));
 assert.equal(choose(dup).backgroundRolls[1].skill,null);
 assert.equal(choose(dup).backgroundRolls[1].choicePending,true);
 const replacement=apply(dup,pick('bg-roll1-replace','Notice'));
 assert.deepEqual(choose(replacement).backgroundRolls[1].skill,{name:'Notice',rank:0});
 assert.equal(choose(apply(replacement,modes('quick'))).backgroundRolls.every(x=>x===null),true);
 const capped=apply(n(),bg('Criminal'),modes('roll'),{type:'ATTRIBUTE_MODE',value:'rolled'},{type:'ATTR_TOTALS',totals:[12,12,12,18,18,18]},backgroundRoll(0,'growth',2));
 assert.equal(choose(capped).backgroundRolls[0].capped,true);
 assert.equal(choose(capped).backgroundRolls[0].choicePending,false);
});

test('import rejects malformed nested audit dice and entries before creating a draft',()=>{
 const mk=props=>{const s=n();Object.assign(s.audit[0],props);return s;};
 assert.throws(()=>E.importState(mk({dice:{count:1,sides:6,faces:null}})),/Invalid audit/);
 assert.throws(()=>E.importState(mk({changes:[null]})),/Invalid audit/);
 assert.throws(()=>E.importState(mk({entered:{method:'Manual',scores:[null]}})),/Invalid audit/);
 assert.throws(()=>E.importState(mk({dice:{count:2,sides:6,faces:[1,8],total:9}})),/Invalid audit/);
 assert.equal(E.importState(n()).audit.length,2);
});

test('not-carried armor is not re-equipped by Auto and noncarried weapons are not in combat',()=>{
 let s=apply(n(),{type:'PACK',value:'Soldier'});
 const armor=choose(s).armor, rifle=choose(s).items.find(i=>i.name==='Combat Rifle');
 s=apply(s,{type:'EQUIP',kind:'armor',value:'none'},{type:'PLACE',id:armor.id,value:'Not carried'},{type:'PLACE',id:rifle.id,value:'Not carried'},{type:'EQUIP',kind:'armor',value:'auto'});
 assert.equal(choose(s).armor,undefined);
 assert.equal(choose(s).weapons.some(w=>w.id===rifle.id),false);
 assert.equal(choose(s).items.find(i=>i.id===armor.id).load,0);
 s=apply(s,{type:'EQUIP',kind:'armor',value:armor.id});
 assert.equal(choose(s).armor.id,armor.id);
 assert.equal(choose(s).items.find(i=>i.id===armor.id).place,'Ready');
});

test('Close Combatant 2 removes the AC cutoff only on existing melee Shock',()=>{
 const s=apply(n(),career('Warrior'),focus(0,'Close Combatant'),focus(1,'Close Combatant'),pick('focus-skill0','Stab'),{type:'PACK',value:'Soldier'});
 const ws=choose(s).weapons;
 assert.equal(ws.find(w=>w.name==='Knife').vs,'any');
 assert.equal(ws.find(w=>w.name==='Knife').shock,2);
 assert.equal(ws.find(w=>w.name==='Combat Rifle').shock,0);
 assert.equal(ws.find(w=>w.name==='Unarmed').shock,0);
});

test('Grenade attacks can use Exert, are ranged, and show the printed 2d6 blast damage',()=>{
 let s=apply(n(),career('Warrior'),bg('Peasant'),{type:'GEAR_MODE',value:'buy'},{type:'CREDITS',dice:[5,5]},
   {type:'BUY',value:'Grenade'},{type:'ASSIGN',index:1,value:14});
 const grenade=()=>choose(s).weapons.find(w=>w.name==='Grenade');
 assert.equal(grenade().skill,'Shoot');
 assert.equal(grenade().hit,0);
 s=apply(s,{type:'GRENADE_SKILL',value:'Exert'});
 assert.equal(grenade().skill,'Exert');
 assert.equal(grenade().hit,2);
 assert.equal(grenade().damage,'2d6');
 assert.equal(grenade().shock,0);
 assert.match(s.audit.at(-1).source,/p\. 66/);
});

test('two identical Growth rolls identify the originating roll on each allocation label',()=>{
 const s=apply(n(),bg('Criminal'),modes('roll'),backgroundRoll(0,'growth',2),backgroundRoll(1,'growth',2));
 const rows=choose(s).pending.filter(q=>/^bg-[01]-attr/.test(q.key));
 assert.ok(rows.slice(0,2).every(q=>q.label.startsWith('Roll 1:')));
 assert.ok(rows.slice(2).every(q=>q.label.startsWith('Roll 2:')));
});

test('Heroic creation opt-in starts a separate draft and leaves the Core default unchanged',()=>{
 const c=E.initial(),s=E.initial(undefined,undefined,{heroic:true});
 assert.notEqual(s.id,c.id);
 assert.deepEqual(c.base,[14,12,11,10,9,7]);
 assert.deepEqual(s.base,[18,14,13,12,10,9]);
 assert.equal(s.rulesMode,'heroic');
 assert.match(s.audit[0].source,/274/);
 assert.equal(E.compute(c).fray.length,0);
 assert.equal(E.compute(s).hp,null);
 assert.throws(()=>E.apply(c,{type:'CLASS',value:'Expert + Partial Warrior'}));
});
test('Heroic 4d6 tracks all 24 physical faces, discarded dice, assigned results and conditional 18',()=>{
 let s=E.initial(undefined,undefined,{heroic:true});
 s=E.apply(s,{type:'ATTRIBUTE_MODE',value:'rolled'});
 const ds=[6,5,4,1,2,3,4,5,6,6,5,4,2,2,2,2,4,4,4,1,3,4,5,1];
 s=E.apply(s,{type:'ATTR_DICE',dice:ds,method:'manual'});
 assert.deepEqual(s.base,[15,12,17,6,12,12]);
 const die=s.audit.at(-1).dice;
 assert.deepEqual([die.faces,die.groups[0].drop,die.groups[0].total],[ds,1,15]);
 s=E.apply(s,{type:'ASSIGN_HERO_ROLL',index:0,value:2});
 assert.deepEqual(s.base,[17,12,15,6,12,12]);
 s=E.apply(s,{type:'BOOST',value:'STR'});
 s=E.apply(s,{type:'ASSIGN_HERO_ROLL',index:3,value:2});
 assert.equal(E.compute(s).attrs[3],18);
 const imp=E.importState({character:JSON.parse(JSON.stringify(s))});
 assert.deepEqual(E.compute(imp).attrs,E.compute(s).attrs);
 assert.equal(imp.rulesMode,'heroic');
 assert.throws(()=>E.importState({...s,base:[9,12,15,18,12,12]}),/recorded rolls/);
 s=E.apply(s,{type:'ATTR_TOTALS',totals:[18,10,9,8,7,6]});
 assert.throws(()=>E.apply(s,{type:'BOOST',value:'CHA'}),/no rolled total/);
 assert.deepEqual(s.audit.at(-1).entered.scores.map(x=>x.total),[18,10,9,8,7,6]);
});
test('Heroic Warrior and ordinary full Warrior in a Heroic Adventurer get different abilities',()=>{
 let s=E.initial(undefined,undefined,{heroic:true});
 s=E.apply(s,{type:'CLASS',value:'Warrior'});
 let m=E.compute(s);
 assert.equal(m.hp,4);
 assert.equal(m.bab,1);
 assert.equal(m.slots.length,2);
 assert.deepEqual(m.fray,[{role:'Warrior',sides:8,worthy:false}]);
 assert.match(m.classNotes.join(),/lesser foes automatically/);
 assert.throws(()=>E.apply(s,{type:'HP',dice:[5]}),/calculated/);
 s=E.apply(s,{type:'ASSIGN',index:2,value:18});
 assert.equal(E.compute(s).hp,5);
 s=E.apply(s,{type:'CLASS',value:'Warrior + Partial Expert'});
 m=E.compute(s);
 assert.equal(m.hp,5);assert.equal(m.slots.length,3);assert.equal(m.fray.length,2);
 assert.doesNotMatch(m.classNotes.join(),/automatically/);
});
test('Heroic Expert, full Psychic and all Heroic Adventurer combinations work at level one',()=>{
 const s=E.initial(undefined,undefined,{heroic:true});
 assert.equal(E.classesFor(s).length,10);
 for(const c of E.classesFor(s)){const x=E.apply(s,{type:'CLASS',value:c});assert.doesNotThrow(()=>E.validateState(x));}
 const expert=E.compute(E.apply(s,{type:'CLASS',value:'Expert'}));
 assert.equal(expert.hp,3);
 assert.match(expert.classNotes.join(),/natural 12/);
 let psi=E.apply(s,{type:'CLASS',value:'Psychic'});
 for(const [index,value] of ['Telekinesis','Telekinesis','Biopsionics','Biopsionics'].entries())psi=E.apply(psi,{type:'PICK',key:'psi'+index,value});
 const m=E.compute(psi);assert.equal(m.psychic.Telekinesis,1);assert.equal(m.psychic.Biopsionics,1);assert.equal(m.effort,3);
 assert.equal(m.pending.filter(x=>x.key.startsWith('tech-')).length,2);
 assert.throws(()=>E.apply(psi,{type:'PICK',key:'psi2',value:'Telekinesis'}),/choice is not available/);
 const mix=E.compute(E.apply(s,{type:'CLASS',value:'Expert / Psychic / Warrior'}));
 assert.equal(mix.fray.length,3);assert.equal(mix.slots.length,3);assert.equal(mix.pending.filter(x=>/^psi\d/.test(x.key)).length,1);
 const ordinary=E.compute(E.apply(s,{type:'CLASS',value:'Psychic + Partial Warrior'}));
 assert.equal(ordinary.pending.filter(x=>/^psi\d/.test(x.key)).length,2);
});
test('Heroic combat leaves the gear damage expression but turns off Shock',()=>{
 let s=E.initial(undefined,undefined,{heroic:true});
 s=E.apply(s,{type:'CLASS',value:'Warrior'});s=E.apply(s,{type:'FOCUS',index:0,value:'Unarmed Combatant'});
 const r=E.compute(s);
 assert.equal(r.weapons[0].shock,0);
 assert.match(r.trace.find(x=>x.label==='Heroic combat').value,/Shock is off/);
 assert.doesNotThrow(()=>E.importState(E.initial()));
});

test('Space Magic is opt-in, keeps Core classes and validates all class combinations',()=>{
 const core=E.initial(),magic=E.initial(undefined,undefined,{spaceMagic:true}),both=E.initial(undefined,undefined,{heroic:true,spaceMagic:true});
 assert.deepEqual(E.classesFor(core),D.classes);
 assert.equal(E.hasMagic(core),false);
 assert.throws(()=>apply(core,{type:'CLASS',value:'Arcanist'}),/Unknown class/);
 assert.equal(E.classesFor(magic).length,21);
 assert.equal(E.classesFor(both).length,56);
 for(const s of [magic,both]){
  for(const c of E.classesFor(s)){
   const state=apply(s,{type:'CLASS',value:c});
   assert.equal(E.importState({character:state}).className,c);
   if(E.isHero(s))assert.ok(E.compute(state).fray.every(f=>[4,6,8].includes(f.sides)));
  }
  const rolled=apply(s,{type:'CLASS_ROLL',dice:[E.classesFor(s).length],method:'manual'});
  assert.equal(E.importState(rolled).className,E.classesFor(s).at(-1));
 }
});
test('Arcanist calculates spells, grants Magic and a separate arcane focus, and audits notes',()=>{
 let s=E.initial(undefined,undefined,{spaceMagic:true});
 s=apply(s,{type:'ASSIGN',index:3,value:14});
 s=apply(s,{type:'CLASS',value:'Arcanist'});
 s=apply(s,{type:'HP',dice:[5]});
 let m=E.compute(s);
 assert.equal(m.skills.Magic,0);
 assert.equal(m.hp,4);
 assert.deepEqual(m.slots,['General focus','Arcane bonus']);
 assert.equal(m.magicRows[0].fields.filter(f=>f.key.includes('-spell-')).length,3);
 assert.throws(()=>apply(s,{type:'FOCUS',index:1,value:'Die Hard'}),/match/);
 s=apply(s,{type:'FOCUS',index:1,value:'Vast Erudition'});
 assert.match(E.compute(s).magicRows[0].note,/standard level-one/);
 s=apply(s,{type:'MAGIC_TEXT',key:'Arcanist-list',value:'Table-approved list'});
 assert.equal(s.audit.at(-1).source,'pp. 268–269');
 assert.equal(E.importState(s).magic.text['Arcanist-list'],'Table-approved list');
});
test('partial casting classes keep separate allowances and suppress Warrior base attack at first level',()=>{
 let s=E.initial(undefined,undefined,{spaceMagic:true});
 s=apply(s,{type:'CLASS',value:'Arcanist / Magister'});
 assert.deepEqual(E.compute(s).magicRows.map(r=>r.name),['Arcanist','Magister']);
 assert.deepEqual(E.compute(s).slots,['General focus']);
 s=apply(s,{type:'CLASS',value:'Magister / Warrior'});
 s=apply(s,{type:'HP',dice:[6]});
 assert.equal(E.compute(s).bab,0);
 assert.equal(E.compute(s).hp,7);
});
test('Heroic full casters get distinct first-level benefits and restricted arcane foci work',()=>{
 let s=E.initial(undefined,undefined,{spaceMagic:true,heroic:true});
 s=apply(s,{type:'CLASS',value:'Magister'});
 assert.match(E.compute(s).magicRows[0].note,/3 level-one spells known/);
 assert.throws(()=>apply(s,{type:'FOCUS',index:0,value:'Initiate of Healing'}),/match/);
 s=apply(s,{type:'MAGIC_FLAG',key:'healing',value:true});
 s=apply(s,{type:'FOCUS',index:0,value:'Initiate of Healing'});
 s=apply(s,{type:'MAGIC_TEXT',key:'Magister-spell-0',value:'Star Glimmer'});
 assert.throws(()=>apply(s,{type:'MAGIC_TEXT',key:'Magister-atwill',value:'An unknown spell'}),/available/);
 s=apply(s,{type:'MAGIC_TEXT',key:'Magister-atwill',value:'Star Glimmer'});
 assert.equal(E.compute(s).focus['Initiate of Healing'],1);
 assert.equal(E.compute(s).fray[0].worthy,true);
 s=apply(s,{type:'CLASS',value:'Arcanist'});
 assert.match(E.compute(s).magicRows[0].note,/two level-one slots; one additional flexible slot/);
 s=apply(s,{type:'CLASS',value:'Arcanist + Partial Warrior'});
 assert.match(E.compute(s).magicRows[0].note,/Prepare one level-one slot/);
});
test('regular classes in magic campaigns can substitute Magic for Know and take Limited Study',()=>{
 let s=E.initial(undefined,undefined,{spaceMagic:true});
 s=apply(s,{type:'CLASS',value:'Expert'});
 s=apply(s,{type:'BACKGROUND',value:'Clergy'});
 const choice=E.compute(s).pending.find(p=>p.key.startsWith('magic-know-'));
 assert.ok(choice);
 s=apply(s,{type:'PICK',key:choice.key,value:'Magic'});
 assert.equal(E.compute(s).skills.Magic,0);
 s=apply(s,{type:'FOCUS',index:0,value:'Limited Study'});
 assert.equal(E.compute(s).magicRows[0].fields[0].key,'limited-0');
});
test('True AI takes a separate draft, a shell, exactly three extra skill picks and ordered mental dice',()=>{
 const blank=E.initial();
 assert.equal(E.isAI(blank),false);
 assert.throws(()=>apply(blank,{type:'CLASS',value:'True AI'}),/Unknown class/);
 let s=E.initial(undefined,undefined,{trueAI:true});
 assert.deepEqual(E.compute(s).skills,{Program:0,Fix:0});
 assert.equal(E.compute(s).pending.some(p=>p.key==='Hobby'),false);
 s=apply(s,{type:'PICK',key:'ai-skill0',value:'Fix'});
 assert.equal(E.compute(s).skills.Fix,1);
 assert.throws(()=>apply(s,{type:'PICK',key:'ai-skill1',value:'Fix'}),/not available/);
 assert.throws(()=>apply(s,{type:'ASSIGN',index:1,value:14}),/Assign/);
 s=apply(s,{type:'ATTRIBUTE_MODE',value:'rolled'});
 s=apply(s,{type:'AI_DICE',dice:[3,3,3,4,4,4,2,2,2],method:'manual'});
 assert.deepEqual(s.audit.at(-1).dice.groups.map(x=>x.total),[9,12,6]);
 s=apply(s,{type:'BOOST',value:'WIS'});
 assert.equal(E.compute(s).attrs[4],14);
 assert.equal(E.importState(s).boost,'WIS');
 s=apply(s,{type:'AI_TOTALS',totals:[14,10,8]});
 assert.throws(()=>apply(s,{type:'BOOST',value:'WIS'}),/below 14/);
 assert.deepEqual(E.importState(s).ai.totals,[14,10,8]);
});
test('all seven armatures and Affinity recalculate attributes, AC, HP, and Processing',()=>{
 const defaultHP={Angel:10,Box:5,Falcon:10,Jack:15,Omen:21,Sledge:22,Synth:5};
 const affinityHP={Angel:10,Box:15,Falcon:15,Jack:15,Omen:21,Sledge:32,Synth:10};
 const ai=apply(E.initial(undefined,undefined,{trueAI:true}),{type:'HP',dice:[5]});
 assert.equal(Object.keys(D.armatures).length,7);
 for(const name of Object.keys(D.armatures)){
  const now=apply(ai,{type:'AI_OPTION',key:'armature',value:name});
  const base=E.compute(now);
  assert.deepEqual(base.attrs.slice(0,3),D.armatures[name].stats);
  assert.equal(base.hp,defaultHP[name],name);
  const active=apply(now,{type:'AI_OPTION',key:'affinity',value:true});
  const c=E.compute(E.importState(active));
  assert.equal(c.hp,affinityHP[name],name);
  assert.equal(c.aiProfile.max,2);
  assert.equal(c.aiProfile.remaining,1);
  if(name==='Omen')assert.equal(c.weapons.filter(w=>w.integral).length,2);
  if(name==='Sledge')assert.equal(c.ac,15);
 }
});
test('True AI Core Routines are full class only; optional Psychic uses WIS rather than shell CON',()=>{
 let s=E.initial(undefined,undefined,{trueAI:true,heroic:true});
 assert.deepEqual(E.compute(s).aiProfile.routines,['Query Data','Split Focus']);
 assert.equal(E.compute(s).aiProfile.max,3);
 s=apply(s,{type:'AI_OPTION',key:'node',value:2});
 s=apply(s,{type:'AI_OPTION',key:'backup',value:'Campaign excludes backups'});
 s=apply(s,{type:'AI_OPTION',key:'freeRoutine',value:'Split Focus'});
 assert.equal(E.compute(s).aiProfile.max,6);
 assert.equal(E.compute(s).fray[0].sides,6);
 assert.throws(()=>apply(s,{type:'CLASS',value:'Psychic / True AI'}),/Unknown class/);
 s=apply(s,{type:'AI_OPTION',key:'allowPsychic',value:true});
 s=apply(s,{type:'CLASS',value:'Psychic / True AI'});
 s=apply(s,{type:'PICK',key:'psi0',value:'Telepathy'});
 s=apply(s,{type:'AI_OPTION',key:'armature',value:'Sledge'});
 assert.equal(E.compute(s).effort,1);
 assert.deepEqual(E.compute(s).aiProfile.routines,[]);
 assert.equal(s.ai.freeRoutine,'');
 assert.equal(E.compute(s).aiProfile.max,5);
 assert.equal(E.importState(s).className,'Psychic / True AI');
});
test('Transhuman opts into a separate path with the 50 Face starting cap and distinct Reputation',()=>{
 const c=E.initial(),ai=E.initial(undefined,undefined,{trueAI:true,transhuman:true}),t=E.initial(undefined,undefined,{transhuman:true});
 assert.equal(E.isTrans(c),false);assert.equal(E.isTrans(ai),false);
 assert.equal(E.compute(t).transProfile.monthly,2);
 assert.throws(()=>apply(t,{type:'TRANS_OPTION',key:'shell',value:'Mentem'}),/50 Face/);
 let s=apply(t,{type:'TRANS_OPTION',key:'shell',value:'Birth body'});
 s=apply(s,{type:'TRANS_OPTION',key:'affinity',value:'Scourge'});
 s=apply(s,{type:'TRANS_OPTION',key:'polity',value:'Station council'});
 assert.equal(E.compute(s).transProfile.faceBonus,50);
 assert.equal(E.compute(s).transProfile.monthly,2);
 assert.equal(E.importState(s).trans.affinity,'Scourge');
 assert.deepEqual(E.compute(s).attrs,s.base);
});
test('shell stats leave birth scores intact and apply Nat, Prime, and Uplift perks',()=>{
 let s=E.initial(undefined,undefined,{transhuman:true});
 const set=(key,value)=>s=apply(s,{type:'TRANS_OPTION',key,value});
 s=apply(s,{type:'HP',dice:[5]});
 set('shell','Nat');set('physical','DEX');
 let model=E.compute(s);
 assert.deepEqual(model.attrs.slice(0,3),[14,18,14]);
 assert.deepEqual(model.transProfile.birthAttrs,s.base);
 set('shell','Prime');assert.equal(E.compute(s).hp,11);assert.equal(E.compute(s).ac,13);
 set('shell','Uplift');set('affinity','Uplift');set('physical','STR');
 model=E.compute(s);assert.equal(model.attrs[0],18);assert.equal(model.hp,16);
 assert.ok(model.weapons.some(w=>w.displayName==='Natural weapon (Uplift)'));
 for(const shell of Object.keys(D.startingShells)){set('shell',shell);assert.ok(E.importState(s));}
});
test('digital bodies suppress physical stats and psionics without losing equipment or training',()=>{
 let s=E.initial(undefined,undefined,{transhuman:true});
 s=apply(s,{type:'CLASS',value:'Psychic'});
 s=apply(s,{type:'PICK',key:'psi0',value:'Telepathy'});
 s=apply(s,{type:'HP',dice:[5]});
 const set=(key,value)=>s=apply(s,{type:'TRANS_OPTION',key,value});
 set('shell','Omen');
 assert.equal(E.compute(s).effort,null);
 set('mes',true);assert.ok(E.compute(s).effort>0);
 s=apply(s,{type:'TRANS_GEAR',value:'Knife',qty:1});
 assert.throws(()=>apply(s,{type:'TRANS_GEAR',value:'Shear Rifle',qty:1}),/allowed portable/);
 assert.throws(()=>apply(s,{type:'CREDITS',dice:[6,6]}),/does not roll/);
 set('shell','Digital');set('net','Habitat lab');
 let m=E.compute(E.importState(s));
 assert.equal(m.hp,5);assert.equal(m.ac,null);assert.equal(m.saves.Physical,null);
 assert.equal(m.effort,null);assert.equal(m.psychic.Telepathy,0);
 assert.equal(m.items.length,0);assert.equal(m.weapons.length,0);
 assert.equal(m.transProfile.programLimit,Math.floor(s.base[3]/2));
 set('shell','Birth body');m=E.compute(s);
 assert.equal(m.items[0].name,'Knife');assert.ok(m.effort>0);
 assert.equal(s.purchases[0].paid,0);
});
