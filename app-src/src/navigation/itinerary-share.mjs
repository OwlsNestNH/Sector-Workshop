import {briefingFragment,readBriefing} from '../worlds/briefing-share.mjs';
// Project explicit player-safe text. Never encode a route, world, or ship object.
const number=n=>Number(n.toFixed(2)).toString();
const name=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').replace(/→/g,'›').replace(/\|/g,'/').trim().slice(0,120):'';
export function itineraryStops(route){
 const legs=route?.legs??[];
 return legs.length?[legs[0].from,...legs.map(leg=>leg.to)]:[];
}
export function playerItinerary(route,{reveal=[],fuelPlan=false,provisional=false}={}){
 const stops=itineraryStops(route);
 if(stops.length<2)throw Error('Plot a route first.');
 const last=stops.length-1;
 const label=(w,i)=>(reveal[i]===true&&name(w.name))||(i===0?'Departure':i===last?'Destination':'Stop '+i);
 const lines=['Player itinerary',''];
 for(const [i,l] of route.legs.entries()){
  const from=label(stops[i],i),to=label(stops[i+1],i+1);
  lines.push((i+1)+'. '+from+' → '+to+' | '+number(l.days)+' drill days'+(fuelPlan?' | 1 fuel load':''));
  if(fuelPlan&&l.refuel&&!l.assumedRefuel)lines.push('   Refuel before departing '+from+'.');
  if(fuelPlan&&provisional&&l.assumedRefuel)lines.push('   Confirm fuel before departing '+from+' (not verified).');
 }
 lines.push('','Total: '+number(route.days)+' drill days across '+route.legs.length+' '+(route.legs.length===1?'leg':'legs')+'.');
 if(fuelPlan)lines.push('Fuel burned: '+route.legs.length+' '+(route.legs.length===1?'load':'loads')+'. This is total usage, not starting fuel.');
 if(route.legs.some(l=>l.assumedRefuel))lines.push(fuelPlan&&provisional?'Provisional plan: confirm any unverified fuel before departure.':'Provisional plan: some fuel availability is not verified. Ask the GM for details.');
 if(route.speed>route.rate)lines.push('Times assume successful course trimming.');
 lines.push('Transit time excludes refueling and in-system travel.');
 return lines.join('\n');
}

// A route link contains exactly the player-approved text. The diagram is
// derived client-side from it; there is no map, coordinate or ID payload.
const routePrefix='#route-v1.',briefPrefix='#briefing-v1.';
export function routeDiagram(text){
 if(typeof text!=='string'||!text.startsWith('Player itinerary\n'))return null;
 const legs=[];
 for(const line of text.split('\n')){
  const m=/^(\d+)\. (.+?) → (.+?) \| (\d+(?:\.\d{1,2})?) drill days(?: \| 1 fuel load)?$/.exec(line);
  if(!m)continue;
  const [,i,from,to,days]=m;
  if(+i!==legs.length+1||(legs.length&&legs.at(-1).to!==from))return null;
  legs.push({from,to,days});
 }
 return legs.length?legs:null;
}
export function playerRouteFragment(text){
 if(!routeDiagram(text))throw Error('Plot and preview a route first.');
 return routePrefix+briefingFragment(text).slice(briefPrefix.length);
}
export function readPlayerRoute(hash){
 if(typeof hash!=='string'||!hash.startsWith(routePrefix))return null;
 const text=readBriefing(briefPrefix+hash.slice(routePrefix.length)),legs=routeDiagram(text);
 return legs?{text,legs}:null;
}
