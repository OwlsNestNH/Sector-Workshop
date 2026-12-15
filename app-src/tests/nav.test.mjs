import assert from 'node:assert/strict';
import {test} from 'node:test';
import {atlas,deriveShip,drill,plot} from '../src/navigation/nav-engine.mjs';
import * as ship from '../src/ships/engine.mjs';
const sys=(id,q,r)=>({id,name:id,q,r});
const sector=(id,systems,routes=[])=>({id,name:id,systems,routes:routes.map(([from,to])=>({from,to}))});
const map=atlas(sector('West',[sys('Origin',5,4),sys('Port',7,4),sys('Rim',8,4)],[['Origin','Port'],['Port','Rim']]),sector('East',[sys('End',2,4),sys('Rim',1,4)],[['Rim','End']]));
const o={origin:'0:Origin',destination:'1:End',rate:2,capacity:1,startingFuel:1};
test('stitched sides share edge, use sector parity and preserve duplicate names',()=>{
 assert.equal(drill(map.worlds.find(w=>w.id==='0:Rim'),map.worlds.find(w=>w.id==='1:Rim'),2).hexes,1);
 assert.equal(map.worlds.filter(w=>w.name==='Rim').length,2);
});
test('fuel uses one load per drill and flags provisional cross-sector refuel',()=>{
 const p=plot(map,{...o,fuelPolicy:'assume'});assert.ok(p.legs.some(l=>l.border));
 assert.ok(p.legs.every(l=>l.hexes<=o.rate&&l.departure-l.arrival===1));
 assert.equal(p.refuels,p.legs.length-1);assert.equal(p.fuel,0);assert.ok(p.legs.slice(1).every(l=>l.assumedRefuel));
 assert.equal(p.days,6*p.hexes/2);
});
test('strict fuel policy allows only declared stops',()=>{
 assert.equal(plot(map,o),null);
 const p=plot(map,{...o,stops:['0:Port','1:Rim']});
 assert.deepEqual(p.legs.map(l=>l.to.id),['0:Port','1:Rim','1:End']);
 assert.equal(p.refuels,2);assert.ok(p.legs.every(l=>!l.assumedRefuel));
});
test('marked-only cannot cross unless user allows an unmarked border stitch',()=>{
 assert.equal(plot(map,{...o,fuelPolicy:'assume',mode:'marked'}),null);
 const p=plot(map,{...o,fuelPolicy:'assume',mode:'marked',cross:true});
 assert.ok(p.legs.length>0);assert.ok(p.legs.every(l=>l.marked||l.border));assert.ok(p.legs.some(l=>l.border&&!l.marked));
});
test('trim changes speed but not legal range',()=>{
 const a=map.worlds[0],b=map.worlds.find(x=>x.id==='1:End');
 assert.equal(drill(a,b,2,true).inRange,false);
 const p=plot(map,{...o,fuelPolicy:'assume',trim:true});assert.equal(p.speed,3);
 assert.equal(p.days,6*p.hexes/3);assert.ok(p.legs.every(l=>l.hexes<=2));
});
test('zero departure fuel only works with fuel at origin',()=>{
 const v={...o,startingFuel:0,stops:['0:Port','1:Rim']};
 assert.equal(plot(map,v),null);
 const p=plot(map,{...v,stops:[...v.stops,o.origin]});
 assert.equal(p.legs[0].refuel,true);
});
test('bunkers allow continuing without a refuel if enough fuel remains',()=>{
 const p=plot(map,{...o,capacity:6,startingFuel:6});
 assert.equal(p.refuels,0);assert.equal(p.fuel,6-p.legs.length);
});
test('distance and times remain honest across offsets',()=>{
 const a={q:8,r:4},b={q:9,r:3},c={q:9,r:4};
 assert.deepEqual([drill(a,b,2).hexes,drill(a,c,2).hexes],[2,1]);
 assert.equal(drill(a,b,2).days,6);
});
test('input validation catches blank endpoints, excess fuel, and missing spike capability',()=>{
 assert.throws(()=>plot(map,{...o,origin:''}),/two different/);
 assert.throws(()=>plot(map,{...o,startingFuel:5}),/whole fuel/);
 assert.throws(()=>plot(map,{...o,rate:0}),/no interstellar/);
});
test('reads real Ship Builder max fuel and drives without editing draft',()=>{
 const d=ship.template('free-merchant'),original=structuredClone(d),p=deriveShip(d,ship);
 assert.equal(p.rate,1);assert.equal(p.capacity,2);assert.deepEqual(d,original);
 const sta=deriveShip(ship.blank('small-station'),ship);assert.equal(sta.rate,0);assert.equal(sta.capacity,0);
});
test('fewest drills and speed remain valid on every ordered synthetic pair and drive',()=>{
 for(const a of map.worlds)for(const b of map.worlds)if(a!==b)for(let rate=1;rate<=6;rate++){
  const v={...o,origin:a.id,destination:b.id,rate,fuelPolicy:'assume'};
  const quick=plot(map,v),few=plot(map,{...v,priority:'drills'});
  assert.equal(!!quick,!!few);
  if(quick){assert.ok(quick.days<=few.days);assert.ok(few.legs.length<=quick.legs.length);}
 }
});

import {itineraryStops,playerItinerary} from '../src/navigation/itinerary-share.mjs';
import {briefingFragment,readBriefing} from '../src/worlds/briefing-share.mjs';
function playerFixture(){
 const p=plot(map,{...o,stops:['0:Port'],fuelPolicy:'assume'});
 return {...p,rawFuel:'SECRET FUEL',gmNotes:'SECRET GM NOTES',mapName:'SECRET MAP',
  legs:p.legs.map(l=>({...l,rawFuel:'SECRET FUEL',from:{...l.from,notes:'SECRET STOP NOTE'},to:{...l.to,notes:'SECRET ARRIVAL NOTE'}}))};
}
test('player share is dark by default and does not encode hidden worlds, fuel or GM data',()=>{
 const route=playerFixture(),t=playerItinerary(route);
 assert.match(t,/Departure → Stop 1/);assert.match(t,/Destination/);assert.match(t,/15 drill days/);
 assert.doesNotMatch(t,/Origin|Port|Rim|End|SECRET|0404|0:|Refuel before|Fuel burned/i);
 assert.match(t,/some fuel availability is not verified/);
 const url=briefingFragment(t);
 assert.equal(readBriefing(url),t);
});
test('only individually revealed names enter the link; provisional details need a second opt-in',()=>{
 const route=playerFixture();assert.equal(itineraryStops(route).length,route.legs.length+1);
 const preview=playerItinerary(route,{reveal:[true,true],fuelPlan:true});
 assert.match(preview,/Origin → Port/);assert.match(preview,/Refuel before departing Port/);
 assert.doesNotMatch(preview,/Rim|End|SECRET|Confirm fuel before departing|loads on arrival/);
 const later=playerItinerary(route,{reveal:[false,false,true],fuelPlan:true,provisional:true});
 assert.match(later,/Confirm fuel before departing Rim/);assert.doesNotMatch(later,/Origin|Port|End|SECRET/);
 const invalid=playerItinerary(route,{provisional:true});
 assert.doesNotMatch(invalid,/Confirm fuel before departing/);
 assert.equal(readBriefing(briefingFragment(preview)),preview);
});
test('player text notes the trim assumption and does not reinterpret marks or coordinates',()=>{
 const route=plot(map,{...o,fuelPolicy:'assume',trim:true});
 assert.match(playerItinerary(route),/successful course trimming/);
 assert.doesNotMatch(playerItinerary(route),/rutter|unmarked|sector edge|W-|E-/i);
 assert.throws(()=>playerItinerary(null),/Plot a route first/);
});

test('recorded boundary lanes survive separate copy IDs, draw once, and need no unmarked crossing',()=>{
 const w={...sector('west-copy',[{...sys('local-west',8,4),anchor:'old-west',offset:{x:12,y:-18}}]),chart:{id:'chart-west',lanes:[{from:'old-west',chart:'chart-east',to:'old-east'}]}};
 const e={...sector('east-copy',[{...sys('local-east',1,4),anchor:'old-east'},{...sys('other',2,4),anchor:'other-old'}]),chart:{id:'chart-east',lanes:[{from:'old-east',chart:'chart-west',to:'old-west'}]}};
 const map=atlas(w,e);
 assert.deepEqual(map.lanes,[['0:local-west','1:local-east']]);
 assert.deepEqual(map.worlds[0].offset,{x:12,y:-18});
 const opts={origin:'0:local-west',destination:'1:local-east',rate:2,capacity:1,startingFuel:1,mode:'marked',cross:false};
 assert.equal(plot(map,opts).legs[0].hexes,1);
 assert.equal(plot(map,opts).legs[0].marked,true);
 assert.equal(plot(map,{...opts,destination:'1:other'}),null);
 assert.equal(atlas(w,{...e,chart:{...e.chart,id:'unrelated',lanes:[]}}).lanes.length,0);
 assert.equal(atlas(w,{...e,systems:[e.systems[1]]}).lanes.length,0);
});
