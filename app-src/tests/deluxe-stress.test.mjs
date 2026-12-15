import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {hulls,kit,stock} from '../src/mechs/data.mjs';
import * as M from '../src/mechs/engine.mjs';
import {tables,sections} from '../src/societies/data.mjs';
import * as S from '../src/societies/engine.mjs';
const require=createRequire(import.meta.url),E=require('../src/engine.js'),D=require('../src/data.js');
const n=50,when='2026-12-15T03:44:00.000Z',options={};
const randFor=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
const make=(cfg,i=0)=>E.initial('qa-'+i,when,cfg);
const apply=(s,type,data={})=>E.apply(s,{type,...data},when);
const ai=(s,key,value)=>apply(s,'AI_OPTION',{key,value});
const th=(s,key,value)=>apply(s,'TRANS_OPTION',{key,value});
const magic=(s,key,value)=>apply(s,'MAGIC_TEXT',{key,value});
const vary=(s,i,k=0)=>{
 const roll=randFor(18219+i*457+k*133),hero=E.isHero(s),isa=E.isAI(s),faces=(count,sides)=>E.scoreDice(count,sides,roll);
 s=apply(s,'IDENTITY',{key:'name',value:'QA '+i+' '+k});
 if(i%3===0){const values=E.arrayFor(s),v=isa?values.slice(3):values;s=apply(s,'ASSIGN',{index:isa?3+i%3:i%6,value:v[(i+k)%v.length]});}
 else{
  s=apply(s,'ATTRIBUTE_MODE',{value:'rolled'});
  if(i%3===1)s=apply(s,isa?'AI_DICE':'ATTR_DICE',{dice:faces(isa?9:hero?24:18,6),method:i%2?'manual':'digital'});
  else s=apply(s,isa?'AI_TOTALS':'ATTR_TOTALS',{totals:Array.from({length:isa?3:6},()=>3+Math.floor(16*roll()))});
  if(hero&&!isa)s=apply(s,'ASSIGN_HERO_ROLL',{index:i%6,value:(i+k+1)%6});
 }
 if(!hero)s=apply(s,'HP',{dice:[1+(i+k)%6],method:i%2?'digital':'manual'});
 if(!isa){s=apply(s,'BACKGROUND',{value:Object.keys(D.backgrounds)[(i+k)%20]});s=apply(s,'BACKGROUND_MODE',{value:['quick','pick','roll'][i%3]});if(s.backgroundMode==='roll')s=apply(s,'BG_ROLL',{index:i%3,table:i%2?'growth':'learning',dice:[1+i%6]});}
 return s;
};
function good(s){
 const m=E.compute(s),restored=E.validateState(JSON.parse(JSON.stringify(s)));
 const after=E.compute(restored);
 for(const key of ['attrs','mods','skills','hp','ac','effort','magicRows','aiProfile','transProfile'])assert.deepEqual(after[key],m[key],key);
 assert.ok(m.hp===null||Number.isFinite(m.hp)&&m.hp>=1);assert.ok(m.bab===0||m.bab===1);
 assert.ok(m.fray.every(x=>[4,6,8].includes(x.sides)));assert.ok(Object.values(m.skills).every(x=>x===0||x===1));
 return m;
}
function cases(section,labels,check){
 options[section]=labels.length;
 for(let ix=0;ix<labels.length;ix++)for(let i=0;i<n;i++){
  try{check(labels[ix],i,ix)}catch(e){throw new Error(section+' · '+labels[ix]+' · run '+i+': '+e.message,{cause:e})}
 }
}
test('Heroic Characters: 50 per class, assignment, focus, and discipline option',()=>{
 const cfg={heroic:true},base=make(cfg);
 const labels=[...E.classesFor(base).map(x=>'class:'+x),...D.attrs.map(x=>'assign:'+x),...D.attrs.map(x=>'boost:'+x),...Object.keys(D.psionics).map(x=>'psi:'+x),...Object.keys(D.foci).filter(x=>D.foci[x][0]!=='arcane').map(x=>'focus:'+x)];
 cases('Heroic Characters',labels,(label,i,j)=>{
  const at=label.indexOf(':'),kind=label.slice(0,at),v=label.slice(at+1);
  let s=vary(make(cfg,i),i,j),chosen=kind==='class'?v:E.classesFor(base)[(i+j)%E.classesFor(base).length];
  if(kind==='psi'||v==='Psychic Training')chosen='Psychic';
  if(v==='Wild Psychic Talent')chosen='Expert';
  s=apply(s,'CLASS',{value:chosen});
  if(kind==='assign'||kind==='boost'){
   s=apply(s,'ATTRIBUTE_MODE',{value:'rolled'});
   s=apply(s,'ATTR_TOTALS',{totals:[8+i%4,12,10+i%3,14,9,11]});
   if(kind==='assign'){s=apply(s,'ASSIGN_HERO_ROLL',{index:D.attrs.indexOf(v),value:(i+1)%6});}
   else{s=apply(s,'BOOST',{value:v});assert.equal(good(s).attrs[D.attrs.indexOf(v)]>=18,true);}
  }
  if(kind==='psi'){s=apply(s,'PICK',{key:'psi0',value:v});assert.equal(good(s).psychic[v],0);}
  if(kind==='focus'){s=apply(s,'FOCUS',{index:0,value:v});}
  const m=good(s);assert.ok(m.weapons.every(w=>w.shock===0));
  assert.equal(m.fray.length,chosen.includes(' / ')?3:chosen.includes(' + Partial ')?2:1);
 });
});
test('Space Magic: 50 per class path and arcane focus across rules and attribute combinations',()=>{
 const labels=[...E.classesFor(make({spaceMagic:true})).map(x=>'core:'+x),...E.classesFor(make({spaceMagic:true,heroic:true})).map(x=>'hero:'+x),...Object.keys(D.foci).filter(x=>D.foci[x][0]==='arcane').map(x=>'focus:'+x)];
 cases('Space Magic',labels,(label,i,k)=>{
  const [mode,v]=label.split(/:(.+)/),cfg={spaceMagic:true,heroic:mode==='hero'||mode==='focus'&&i%2===0};
  let s=vary(make(cfg,i),i,k);
  const cl=mode!=='focus'?v:v==='Psychic Synergy'?(cfg.heroic?'Psychic + Partial Arcanist':'Arcanist / Psychic'):['Initiate of Healing','Cross-Disciplinary Study'].includes(v)?'Magister':'Arcanist';
  s=apply(s,'CLASS',{value:cl});
  if(mode==='focus'){
   if(v==='Initiate of Healing')s=apply(s,'MAGIC_FLAG',{key:'healing',value:true});
   s=apply(s,'FOCUS',{index:0,value:v});
   assert.equal(E.compute(s).focus[v],1);
  }
  for(const r of E.compute(s).magicRows)for(const f of r.fields.filter(f=>!f.list))s=magic(s,f.key,'Approved '+f.key+' '+i);
  if(E.compute(s).magicRows.flatMap(x=>x.fields).some(f=>f.key==='Magister-atwill')){
   const spell=s.magic.text['Magister-spell-0'];s=magic(s,'Magister-atwill',spell);
  }
  good(s);
 });
});
test('True AI: 50 per armature, AI class, node, backup, free Routine, and mode flag',()=>{
 const labels=[...Object.keys(D.armatures).map(x=>'body:'+x),...['True AI','Expert / True AI','True AI / Warrior','Psychic / True AI'].map(x=>'class:'+x),...Array.from({length:7},(_,i)=>'node:'+i),...['Stored','Installed','None','Campaign excludes backups'].map(x=>'backup:'+x),...Object.keys(D.coreRoutines).map(x=>'free:'+x),...['affinity','selfDestruct','allowPsychic'].map(x=>'flag:'+x)];
 cases('True AI',labels,(label,i,k)=>{
  const [mode,v]=label.split(/:(.+)/);const cfg={trueAI:true,heroic:mode==='free'||i%2===0,spaceMagic:i%4===0};
  let s=vary(make(cfg,i),i,k);s=ai(s,'allowPsychic',true);
  const chosen=mode==='class'?v:mode==='free'?'True AI':E.classesFor(s)[i%4];s=apply(s,'CLASS',{value:chosen});
  s=ai(s,'armature',mode==='body'?v:Object.keys(D.armatures)[(i+k)%7]);s=ai(s,'node',mode==='node'?+v:i%7);
  s=ai(s,'backup',mode==='backup'?v:['Stored','Installed','None','Campaign excludes backups'][i%4]);
  if(s.ai.backup==='Stored'||s.ai.backup==='Installed')s=ai(s,'location','QA '+i);
  if(good(s).aiProfile.max>0&&i%2)s=ai(s,'affinity',true);
  if(mode==='free')s=ai(s,'freeRoutine',v);
  if(mode==='flag'&&(v!=='affinity'||good(s).aiProfile.max>0))s=ai(s,v,i%2===0);
  const m=good(s);assert.ok(m.aiProfile.remaining>=0);assert.equal(m.aiProfile.routines.length,s.className==='True AI'?2:0);
 });
});
test('Transhuman: 50 per starting body, Affinity choice, reputation rank, favored stat and portable gear option',()=>{
 const bodies=['Birth body',...Object.keys(D.startingShells),'Digital'];
 const labels=[...bodies.map(x=>'body:'+x),...[...bodies,...Object.keys(D.unavailableShells)].map(x=>'affinity:'+x),...Object.keys(E.affiliations).map(x=>'rank:'+x),...D.attrs.slice(0,3).map(x=>'physical:'+x),...Object.values(D.catalog).filter(E.transGear).map(x=>'gear:'+x.name)];
 cases('Transhuman',labels,(label,i,k)=>{
  const [mode,v]=label.split(/:(.+)/);let s=vary(make({transhuman:true,heroic:i%2===0,spaceMagic:i%5===0},i),i,k);
  s=apply(s,'CLASS',{value:E.classesFor(s)[(i+k)%E.classesFor(s).length]});
  s=th(s,'shell',mode==='body'?v:mode==='physical'?'Nat':mode==='gear'?bodies[i%(bodies.length-1)]:bodies[i%bodies.length]);
  s=th(s,'affinity',mode==='affinity'?v:bodies[(i+k)%bodies.length]);
  s=th(s,'rank',mode==='rank'?v:Object.keys(E.affiliations)[i%4]);
  if(D.startingShells[s.trans.shell]?.mechanical)s=th(s,'mes',i%2===0);
  if(mode==='physical')s=th(s,'physical',v);
  if(mode==='gear')s=apply(s,'TRANS_GEAR',{value:v,qty:1+i%4});
  if(s.trans.shell==='Digital')s=th(s,'net','QA node '+i);
  const m=good(s);assert.equal(m.transProfile.faceBonus,s.trans.shell==='Birth body'?50:0);
  if(s.trans.shell==='Digital'){assert.equal(m.ac,null);assert.equal(m.effort,null);assert.equal(m.weapons.length,0);}
  if(mode==='gear')assert.equal(m.items.find(x=>x.name===v)?.qty,1+i%4);
 });
});
test('Mechs: 50 per chassis, template, component and adjustable variant with mixed valid and invalid loads',()=>{
 const labels=[...Object.keys(hulls).map(x=>'hull:'+x),...Object.keys(stock).map(x=>'stock:'+x),...Object.keys(kit).map(x=>'part:'+x),'variant:Heavy Machine Gun','variant:Rocket Launcher','variant:Antigrav Nodes','variant:Ammunition Cells'];
 cases('Mechs',labels,(label,i,k)=>{
  const [mode,v]=label.split(/:(.+)/),rng=randFor(7613+i*1889+k*3241),all=Object.values(kit),bins=Object.values(hulls);
  let d=mode==='stock'?M.newDraft(undefined,v):M.newDraft(mode==='hull'?v:mode==='variant'&&v==='Antigrav Nodes'?'Heavy Shock':bins[(i+k)%bins.length].name);
  if(mode==='part'||mode==='variant'){
   const p=kit[v];
   if(M.sizeCheck(p,hulls[d.hull]))assert.throws(()=>M.edit(d,{type:'add',value:v}));
   else{
    d=M.edit(d,{type:'add',value:v});const line=d.parts.at(-1);
    if(p.tag==='tl4')d=M.edit(d,{type:'tl4',id:line.id,value:i%2===0});
    if(p.tag==='repeat')d=M.edit(d,{type:'qty',id:line.id,value:i+1});
    if(p.tag==='grav'&&hulls[d.hull].size===2)d=M.edit(d,{type:'price',id:line.id,value:500000+i*1337});
   }
  }
  for(let j=0;j<i%9;j++){const p=all[Math.floor(rng()*all.length)];if(!M.sizeCheck(p,hulls[d.hull])&&!d.parts.some(x=>x.part===p.name&&p.kind!=='Weapon'&&p.tag!=='repeat'))d=M.edit(d,{type:'add',value:p.name});}
  if(i%7===0)d=M.edit(d,{type:'hull',value:bins[(i+k+3)%9].name});
  if(i%4===0)d=M.edit(d,{type:'budget',value:50000+i*37001});
  if(d.parts.length>1&&i%7===2)d=M.edit(d,{type:'remove',id:d.parts[0].id});
  const m=M.compute(M.readDraft(JSON.parse(JSON.stringify(d))));
  // Independent aggregate from unscaled catalog values.
  const h=m.h, scale=x=>typeof x==='string'?parseInt(x,10)*[1,2,4][h.size]:x;
  let cost=h.cost,power=0,mass=0,hard=0;
  for(const line of d.parts){const p=kit[line.part];
   const raw=p.cost*(p.kind==='Weapon'?1:[1,3,6][h.size])*(line.tl4?2:1);
   cost+=(p.tag==='grav'&&h.size===2?Math.max(500000,line.price??raw):raw)*line.qty;
   power+=scale(p.power)*line.qty;mass+=scale(p.mass)*line.qty;hard+=p.hard*line.qty;
  }
  assert.deepEqual({power:h.power-power,mass:h.mass-mass,hard:h.hard-hard},m.free);
  assert.equal(m.cost,cost);
  if([m.free.power,m.free.mass,m.free.hard].some(x=>x<0))assert.ok(m.errors.length);
 });
});
test('Societies: 50 per die face across all 24 tables, with locks, rerolls and private-output isolation',()=>{
 const labels=Object.values(tables).flatMap(t=>{assert.equal(t.options.length,t.sides,t.label);return t.options.map((v,i)=>t.id+':'+(i+1));});
 cases('Societies',labels,(label,i,k)=>{
  const [key,raw]=label.split(':'),value=+raw,r=randFor(9453+i*3937+k*37);
  let s=S.edit(S.newDraft(),{type:'all'},r,when);
  s=S.edit(s,{type:'manual',key,value},r,when);
  assert.equal(S.current(s.rows[key],tables[key]),tables[key].options[value-1]);
  if(i%3===0)s=S.edit(s,{type:'choice',key,value:'GM override '+i},r,when);
  s=S.edit(s,{type:'lock',key,value:true},r,when);
  const hold={...s.rows[key]};
  s=S.edit(s,i%2===0?{type:'all'}:{type:'section',key:sections[Math.floor(i/7)%4].name},r,when);
  assert.deepEqual(s.rows[key],hold);
  s=S.edit(s,{type:'field',key:'secret',value:'DO NOT REVEAL '+i},r,when);
  s=S.edit(s,{type:'field',key:'briefing',value:'Read aloud '+i},r,when);
  const player=S.playerText(S.readDraft(s));assert.match(player,/Read aloud/);assert.doesNotMatch(player,/DO NOT REVEAL|GM override/);
  assert.ok(S.job(s).patron);
 });
});
test('True AI does not get unpowered Affinity after mental scores drop',()=>{
 let s=make({trueAI:true});s=ai(s,'armature','Box');s=ai(s,'affinity',true);
 s=apply(s,'ATTRIBUTE_MODE',{value:'rolled'});
 s=apply(s,'AI_TOTALS',{totals:[3,3,3]});
 const m=E.compute(s);
 assert.equal(m.aiProfile.remaining,0);
 assert.deepEqual(m.attrs.slice(0,3),[12,8,12]);
});
test('editing a known Magister spell removes the now-invalid daily at-will pick',()=>{
 let s=make({heroic:true,spaceMagic:true});s=apply(s,'CLASS',{value:'Magister'});
 s=magic(s,'Magister-spell-0','First spell');s=magic(s,'Magister-atwill','First spell');
 s=magic(s,'Magister-spell-0','Second spell');
 assert.ok(!s.magic.text['Magister-atwill']);
 assert.ok(E.compute(s).checks.some(x=>x.msg==='At-will spell'));
});
test('advanced options summary',()=>{const count=Object.values(options).reduce((a,b)=>a+b,0);console.log(JSON.stringify({trialsEach:n,options,trials:n*count}));});
