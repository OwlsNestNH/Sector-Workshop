import test from 'node:test';
import assert from 'node:assert/strict';
import {profiles} from '../src/factions/faction-catalog.mjs';
import {blankFaction,baseAsset,stockAsset,newCampaign,maxHP,firstDie,income,dueList,readCampaign,reduce,playerNews,repairQuote,damage,demo} from '../src/factions/faction-engine.mjs';
import {persist,readSaved,importCopy,prefix} from '../src/factions/faction-store.mjs';

let uid=0;const id=()=>String(++uid);
const ratings=(Force=2,Cunning=2,Wealth=1)=>({Force,Cunning,Wealth});
const f=(name='Council',home='Lantern',r=ratings(),credits=7)=>blankFaction(id(),name,home,r,credits);
const game=(...factions)=>({...newCampaign(id()),factions});
const step=(s,type,fields={})=>reduce(s,{type,...fields});
const begin=(s,roll=1)=>step(step(s,'round',{roll,mode:'manual'}),'start');
const end=s=>step(s,'advance');
const get=(s,x)=>s.factions.find(q=>q.id===x.id);
const row=(s,x,a)=>get(s,x).assets.find(y=>y.id===a.id);
const kit=(f,idKey='security-personnel',world=f.home)=>{const a=stockAsset(idKey,id(),world);f.assets.push(a);return a;};
test('faction catalog uses 71 ordinary asset profiles and the correct printed chapters',()=>{
 assert.equal(profiles.length,71);
 assert.equal(new Set(profiles.map(p=>p.id)).size,71);
 for(const p of profiles){
  assert.equal(p.page,{Cunning:219,Force:221,Wealth:223}[p.group]);
  assert.ok(p.hp>0&&p.rank>=1&&p.rank<=8);
  stockAsset(p.id,id(),'Lantern');
 }
 assert.equal(stockAsset('capital-fleet',id(),'Lantern').upkeep,2);
 assert.equal(stockAsset('pretech-researchers',id(),'Lantern').upkeep,1);
 assert.equal(stockAsset('scavenger-fleet',id(),'Lantern').upkeep,2);
 assert.equal(stockAsset('party-machine',id(),'Lantern').income,1);
});
test('faction income and max HP fixtures match printed examples and rotate seats',()=>{
 const a=f('First','Lantern',ratings(3,2,2)),b=f('Second','Cinder',ratings(5,3,6)),c=f('Third','Rift');
 assert.equal(maxHP(a),12);assert.equal(income(b),5);assert.equal(maxHP(f('Max','Last',ratings(8,8,8))),64);
 const s=game(a,b,c);
 assert.equal(firstDie(5),6);
 const five=game(a,b,c,f('D'),f('E'));
 assert.throws(()=>step(five,'round',{roll:6,mode:'manual'}),/Reroll/);
 const one=step(s,'round',{roll:2,mode:'manual'});
 assert.deepEqual(one.order,[b.id,c.id,a.id]);
 const t=step(one,'start');assert.equal(get(t,b).credits,12);
 assert.throws(()=>step(t,'start'),/already received/);
 assert.equal(end(t).cursor,1);
 assert.equal(s.factions[1].credits,7);
});
test('upkeep charges over-cap assets, never counts bases, and enforces two consecutive misses',()=>{
 const a=f('Short','Lantern',ratings(1,1,1),0);
 const first=kit(a), extra=kit(a), paid=kit(a,'mercenaries');
 paid.upkeep=4;paid.income=0;
 assert.deepEqual(dueList(a).map(x=>x.cost),[0,0,1,4]);
 const s=begin(game(a));assert.equal(row(s,a,first).missed,0);assert.equal(row(s,a,extra).missed,0);assert.equal(row(s,a,paid).missed,1);
 const t=begin(end(s));assert.equal(row(t,a,paid).hp,0);assert.match(t.log.at(-1).message,/Mercenaries lost/);
});
test('faction XP raises rating before income, and abandoning a goal forfeits income and action',()=>{
 const a=f();a.goal='Open the route';a.reward=4;
 const won=step(game(a),'goal',{faction:a.id});
 const t=step(step(won,'round',{roll:1,mode:'manual'}),'start',{raise:'Wealth'});
 assert.equal(get(t,a).ratings.Wealth,2);assert.equal(get(t,a).xp,2);
 const abandoned=step(step(game(a),'round',{roll:1,mode:'manual'}),'start',{abandon:true});
 assert.equal(get(abandoned,a).credits,a.credits);assert.equal(get(abandoned,a).goal,'');
 assert.throws(()=>step(abandoned,'repair',{steps:1}),/one type/);
});
test('purchase checks TL, government permission, base, rating and inactive status until next turn',()=>{
 const a=f('A','Lantern',ratings(6,4,4),30);
 const s=begin(game(a));const m=stockAsset('militia-unit',id(),'Lantern');
 const command={asset:m,tl:4,permission:true};
 assert.throws(()=>step(s,'buy',{...command,tl:1}),/effective TL/);
 assert.throws(()=>step(s,'buy',{...command,permission:false}),/permission/);
 assert.throws(()=>step(s,'buy',{...command,asset:{...m,world:'Rift'}}),/Base/);
 assert.throws(()=>step(s,'buy',{...command,asset:{...m,rank:8}}),/Force 8/);
 assert.throws(()=>step(s,'buy',{...command,asset:stockAsset('strike-fleet',id(),'Lantern')}),/outside support/);
 const t=step(s,'buy',command);
 assert.equal(get(t,a).credits,get(s,a).credits-m.cost);assert.equal(row(t,a,m).wait,true);
 assert.equal(row(begin(end(t)),a,m).wait,false);
 assert.throws(()=>step(t,'buy',command),/Only one/);
});
test('attack ties apply both rolls, damage to a base is capped, and undo restores exact prior game state',()=>{
 const a=f('A'),b=f('B');const x=kit(a),y=kit(b,'militia-unit');
 b.assets[0].hp=2;
 const s=begin(game(a,b));
 const t=step(s,'attack',{attacker:x.id,defender:b.id,target:y.id,diceA:[4,7],diceB:[7],damageA:[3],damageB:[1],mode:'manual',redirect:true});
 assert.equal(get(t,b).hp,b.hp-2);
 assert.equal(get(t,b).assets[0].hp,0);
 assert.equal(row(t,a,x).hp,x.hp-2);assert.equal(row(t,b,y).hp,y.hp);
 assert.match(t.log.at(-1).message,/tie \(both effects\)/);
 assert.throws(()=>step(t,'attack',{attacker:x.id,defender:b.id,target:y.id,diceA:[1],diceB:[2]}),/eligible defender/);
 assert.deepEqual(step(t,'undo'),s);
});
test('attacker and defender must share a system; hidden assets cannot be targeted',()=>{
 const a=f('A'),b=f('B');const x=kit(a),y=kit(b);
 const attack={attacker:x.id,defender:b.id,target:y.id,diceA:[3],diceB:[5],damageB:[2],mode:'manual'};
 y.hidden=true;
 assert.throws(()=>step(begin(game(a,b)),'attack',attack),/hidden asset/);
 y.world='Far side';y.hidden=false;
 assert.throws(()=>step(begin(game(a,b)),'attack',attack),/same system/);
 y.world=b.home;x.hidden=true;
 const t=step(begin(game(a,b)),'attack',attack);assert.equal(row(t,a,x).hidden,false);
 assert.equal(row(t,a,x).hp,1);
});
test('repair costs rise, action type is locked, and a repaired asset cannot double dip',()=>{
 const a=f('A','Lantern',ratings(4,3,3),20),item=kit(a,'postech-infantry');item.hp=3;
 assert.deepEqual(repairQuote(a,item,2),{cost:3,hp:8});
 const s=begin(game(a));const t=step(s,'repair',{target:item.id,steps:2});
 assert.equal(row(t,a,item).hp,11);assert.equal(get(t,a).credits,get(s,a).credits-3);
 assert.throws(()=>step(t,'repair',{target:item.id,steps:2}),/already been repaired/);
 assert.throws(()=>step(t,'sell',{target:item.id}),/one type/);
});
test('refit uses same asset type; a sale pays half and a base has no resale value',()=>{
 const a=f('A','Lantern',ratings(4,3,3),20);const mt=kit(a,'militia-unit'); mt.hp=2;
 const s=begin(game(a));
 const refit=stockAsset('elite-skirmishers',id(),'Lantern');
 const t=step(s,'refit',{target:mt.id,asset:refit,tl:4,permission:true});
 assert.equal(get(t,a).credits,get(s,a).credits-1);assert.equal(row(t,a,refit).hp,2);
 assert.equal(get(t,a).assets.some(x=>x.id===mt.id),false);
 const u=step(s,'sell',{target:mt.id});assert.equal(get(u,a).credits,get(s,a).credits+2);
 const home=step(s,'sell',{target:a.assets[0].id});assert.equal(get(home,a).credits,get(s,a).credits);
});
test('base contest records eligible rival reactions and relocation respects elapsed turns',()=>{
 const a=f('A','Lantern',ratings(3,3,3),20),b=f('B','Rift',ratings(3,3,3),20);
 kit(a,'security-personnel','Rift');
 const s=begin(game(a,b));const bid=id();
 const x=step(s,'expand',{world:'Rift',id:bid,hp:4,roll:3,responses:[{id:b.id,roll:3}]});
 assert.match(x.log.at(-1).message,/B 3\+3=6 may attack immediately/);
 assert.equal(get(x,a).assets.find(a=>a.id===bid).wait,true);
 const r=begin(end(step(end(x),'start')));
 let y=step(r,'relocate',{world:'Rift',tl:4,hexes:1});
 assert.equal(get(y,a).home,'Lantern');
 y=begin(end(step(end(y),'start')));
 assert.equal(get(y,a).home,'Rift');assert.equal(y.turn.action,'moving');
 assert.equal(get(y,a).assets.find(a=>a.id===bid).hp,maxHP(a));
});
test('physical dice validate count, bounds, modifiers, and never yield negative damage',()=>{
 assert.equal(damage('1d4-1',[1]),0);assert.equal(damage('2d6+1',[4,6]),11);
 assert.throws(()=>damage('2d6+1',[6]),/2 valid/);
 assert.throws(()=>damage('1d4',[5]),/1 valid/);
});
test('separate local campaigns, stale edits fork, and imports do not overwrite or expose GM data',()=>{
 const map=new Map();const storage={key:i=>[...map.keys()][i],get length(){return map.size;},getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 let a=demo(id(),id);a.factions[0].notes='PRIVATE GM SECRET';
 a=step(a,'news',{text:'Privateers delay fuel deliveries.'});
 const first=persist(storage,a,null,id);
 const latest=persist(storage,step(a,'name',{name:'Sector A'}),first.rev,id);
 const conflict=persist(storage,step(a,'name',{name:'Sector B'}),first.rev,id);
 assert.equal(conflict.conflict,true);assert.equal(latest.conflict,false);
 assert.equal(readSaved(storage).length,2);
 const copied=importCopy(JSON.stringify(a),id());assert.notEqual(copied.id,a.id);
 assert.equal(playerNews(copied),'Privateers delay fuel deliveries.\n');
 assert.doesNotMatch(playerNews(copied),/Cyberninjas|PRIVATE GM SECRET/);
 assert.deepEqual(readCampaign(a),a);
 assert.throws(()=>readCampaign({...a,order:['not-a-faction']}),/turn order/);
 assert.throws(()=>readCampaign({...a,past:[{state:{...a,log:[],past:[]},dropped:null}]}),/undo record/);
 map.set(prefix+'bad','not json');assert.equal(readSaved(storage).length,2);
});
test('GM rulings record credit changes, move assets, and hide flags without altering public text',()=>{
 const a=f(),x=kit(a),s=begin(game(a));
 const n=step(s,'ruling',{faction:a.id,reason:'Resolved at the table',key:'ability',when:'action',delta:-1,target:x.id,world:'Rift',hp:2,hidden:true});
 assert.equal(row(n,a,x).world,'Rift');assert.equal(row(n,a,x).hp,2);assert.equal(row(n,a,x).hidden,true);
 assert.equal(n.turn.action,'ability');assert.match(n.log.at(-1).message,/Resolved at the table/);assert.equal(playerNews(n),'\n');
});
