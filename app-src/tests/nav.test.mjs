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

test('Starfield preset opens both browser-local maps, preserves edits, and plots Sirius on the charted network',async()=>{
 const {readFileSync}=await import('node:fs');
 const {starfieldPlannerLink,openPreset}=await import('../src/starfield/starfield-preset.mjs');
 const {chartHandoff}=await import('../src/navigation/nav-engine.mjs');
 const {listSectors,writeSector}=await import('../src/sectors/sector-store.mjs');
 const {markerPoint}=await import('../src/sectors/sector-engine.mjs');
 const replica=new Map(),storage={get length(){return replica.size;},key:i=>[...replica.keys()][i],getItem:k=>replica.get(k)??null,setItem:(k,v)=>replica.set(k,v)};
 const load=side=>JSON.parse(readFileSync(new URL('../src/starfield/starfield-'+side+'.json',import.meta.url)));
 const w=load('west'),e=load('east');
 writeSector(storage,{...w,id:'existing-west',name:'My Game West'});
 const url=new URL(starfieldPlannerLink(storage,w,e),'https://example.test/atlas');
 const saved=listSectors(storage).map(r=>r.state);
 assert.equal(saved.length,2);assert.equal(openPreset(storage,w).name,'My Game West');
 assert.equal(starfieldPlannerLink(storage,w,e),url.pathname.slice(1)+url.search);
 const pref=chartHandoff(url,saved);
 assert.equal(pref.west,'existing-west');
 assert.equal(pref.cross,false);
 assert.equal(pref.mode,'marked');
 assert.equal(chartHandoff(url,[saved.find(s=>s.id===pref.west)]),null);
 const map=atlas(saved.find(s=>s.id===pref.west),saved.find(s=>s.id===pref.east));
 assert.equal(map.lanes.length,95);
 assert.equal(map.lanes.filter(([a,b])=>a[0]!==b[0]).length,7);
 const result=plot(map,{...pref,origin:pref.from,destination:pref.to,rate:1,capacity:1,startingFuel:1});
 const l=result.legs[0];
 assert.deepEqual([l.from.name,l.to.name,l.hexes],['Alpha Centauri','Sirius',1]);
 const a=markerPoint(l.from,1),b=markerPoint(l.to,1),c=markerPoint(map.worlds.find(w=>w.name==='Tau Ceti'),1);
 assert.ok(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/Math.hypot(c[0]-a[0],c[1]-a[1])>.3);
});

test('chart zoom and pan clamp to the original hex drawing without changing it',async()=>{
 const {chartZooms,chartViewport}=await import('../src/navigation/nav-engine.mjs');
 assert.deepEqual(chartViewport(504,386,0,8,-4),{x:0,y:0,w:504,h:386,cx:.5,cy:.5});
 assert.equal(chartZooms.at(-1),4);
 const z=chartViewport(504,386,3);
 assert.deepEqual([z.x,z.y,z.w,z.h],[126,96.5,252,193]);
 const p=chartViewport(504,386,6,4,-2);
 assert.deepEqual([p.x,p.y,p.w,p.h],[378,0,126,96.5]);
});

test('required waypoints stay in click order without resetting fuel between them',()=>{
 const m=atlas(sector('Local',[sys('A',1,3),sys('B',2,3),sys('C',3,3),sys('D',4,3)],[['A','B'],['B','C'],['C','D'],['A','D']]));
 const opts={origin:'0:A',destination:'0:D',rate:3,capacity:3,startingFuel:3,mode:'marked',priority:'drills'};
 assert.equal(plot(m,opts).legs.length,1);
 const withStops=plot(m,{...opts,via:['0:B','0:C']});
 assert.deepEqual(withStops.legs.map(l=>l.to.id),['0:B','0:C','0:D']);
 assert.deepEqual(withStops.legs.map(l=>l.arrival),[2,1,0]);
 assert.equal(plot(m,{...opts,via:['0:B','0:C'],startingFuel:2}),null);
 assert.equal(plot(m,{...opts,via:['0:B','0:C'],startingFuel:2,stops:['0:B']}).refuels,1);
 assert.throws(()=>plot(m,{...opts,via:['0:D']}),/distinct waypoints/);
});

test('map names are quiet at fit, visible when zoomed, and can be explicitly hidden',async()=>{
 const {chartLabels}=await import('../src/navigation/nav-engine.mjs');
 const view={x:0,y:0,w:504,h:386};
 const nodes=[{x:90,y:70,text:'Alpha Centauri',active:true,degree:19},{x:130,y:113,text:'Sirius',degree:1},{x:288,y:88,text:'Tau Ceti',degree:2}];
 assert.deepEqual(chartLabels(nodes,view,'auto',1).map(n=>n.text),['Alpha Centauri']);
 assert.equal(chartLabels(nodes,view,'auto',1.5).length,3);
 assert.equal(chartLabels(nodes,view,'on',1).length,3);
 assert.deepEqual(chartLabels(nodes,view,'off',4),[]);
 assert.deepEqual(chartLabels(nodes,{x:260,y:0,w:90,h:386},'on',2).map(n=>n.text),['Tau Ceti']);
});

test('player route diagram is generated from the approved text alone, including hidden-name placeholders',async()=>{
 const {playerItinerary,playerRouteFragment,readPlayerRoute}=await import('../src/navigation/itinerary-share.mjs');
 const {readBriefing}=await import('../src/worlds/briefing-share.mjs');
 const route=plot(map,{...o,capacity:4,startingFuel:4});
 const approved=playerItinerary(route,{reveal:[true,false,false,true]});
 const hash=playerRouteFragment(approved);
 const result=readPlayerRoute(hash);
 assert.equal(result.text,approved);
 assert.equal(result.legs[0].from,'Origin');
 assert.equal(result.legs[0].to,'Stop 1');
 assert.equal(result.legs.at(-1).to,'End');
 assert.doesNotMatch(JSON.stringify(result),/Port|Rim|0:|1:|startingFuel/);
 assert.equal(readBriefing(hash),null);
 assert.equal(readPlayerRoute('#route-v1.not-valid'),null);
});

test('Shift-wheel zooms toward the cursor without claiming ordinary or browser-zoom gestures',async()=>{
 const {chartWheelStep,chartZoomAt,chartViewport}=await import('../src/navigation/nav-engine.mjs');
 assert.equal(chartWheelStep({deltaY:-100}),0);
 assert.equal(chartWheelStep({shiftKey:true,ctrlKey:true,deltaY:-100}),0);
 assert.equal(chartWheelStep({shiftKey:true,metaKey:true,deltaY:-100}),0);
 assert.equal(chartWheelStep({shiftKey:true,altKey:true,deltaY:-100}),0);
 assert.equal(chartWheelStep({shiftKey:true,deltaY:0,deltaX:-100}),1);
 assert.equal(chartWheelStep({shiftKey:true,deltaY:100,deltaX:0}),-1);
 assert.equal(chartWheelStep({shiftKey:true,deltaY:0,deltaX:0}),0);
 for(const [width,height] of [[264,386],[504,386]]){
  const v=chartViewport(width,height,0),x=width*.71,y=height*.35;
  const z=chartZoomAt(width,height,v,1,x,y);
  assert.ok(Math.abs((x-z.x)/z.w-.71)<1e-9);
  assert.ok(Math.abs((y-z.y)/z.h-.35)<1e-9);
  assert.deepEqual(chartZoomAt(width,height,z,0,x,y),v);
  const edge=chartZoomAt(width,height,v,1,width,height);
  assert.equal(edge.x+edge.w,width);
  assert.equal(edge.y+edge.h,height);
 }
});
