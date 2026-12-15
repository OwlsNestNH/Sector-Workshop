import {readBriefing} from './briefing-share.mjs';
import {readPlayerRoute} from '../navigation/itinerary-share.mjs';
const panel=document.getElementById('briefing');
const missing=document.getElementById('missing');
const actions=document.getElementById('actions');
const diagram=document.getElementById('route-diagram');
function show(){
 const route=readPlayerRoute(location.hash),text=route?.text??readBriefing(location.hash);
 document.getElementById('briefing-title').textContent=route?'Player route':'Player briefing';
 diagram.hidden=!route;diagram.replaceChildren();
 if(route){
  const h=document.createElement('h2');h.textContent='Route at a glance';
  const list=document.createElement('ol');list.className='player-route-stops';
  const labels=[route.legs[0].from,...route.legs.map(l=>l.to)];
  for(const [i,place] of labels.entries()){
   const li=document.createElement('li'),node=document.createElement('strong');node.textContent=place;li.append(node);
   if(i<route.legs.length){const leg=document.createElement('span');leg.textContent=route.legs[i].days+' drill days';li.append(leg);}
   list.append(li);
  }
  const note=document.createElement('p');note.textContent='Travel order only. Not to scale.';
  diagram.append(h,list,note);
 }
 panel.textContent=text??'';
 panel.hidden=text===null;actions.hidden=text===null;
 missing.hidden=text!==null;
 if(text===null)missing.textContent=location.hash?'This briefing link is incomplete or invalid. Ask your GM to send the full link again.':'No briefing is available. Open the player link sent by your GM.';
}
document.getElementById('print').onclick=()=>window.print();
window.addEventListener('hashchange',show);
show();
