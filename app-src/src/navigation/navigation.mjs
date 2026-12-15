import {itineraryStops,playerItinerary,playerRouteFragment} from './itinerary-share.mjs';
import {atlas,chartHandoff,chartZooms,chartViewport,chartWheelStep,chartZoomAt,chartLabels,deriveShip,drill,plot} from './nav-engine.mjs';
import * as shipEngine from '../ships/engine.mjs';
import {openStore} from '../ships/store.mjs';
import {listSectors} from '../sectors/sector-store.mjs';
import {point,markerPoint,distance} from '../sectors/sector-engine.mjs';

const q=id=>document.getElementById(id);
const ids=['ship','west','east','from','to','priority','mode','fuel-policy','fuel','trim','cross','map-names'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>Number(x.toFixed(2)).toString();
const locationOf=w=>(w.side?w.side+'-':'')+w.hex;
const label=w=>w.name+' · '+locationOf(w);
const svgNS='http://www.w3.org/2000/svg';
const prefsKey='sector-workshop-navigation-v1';
let sectors=[],ships={},map=null,profile=null,route=null,confirmed=new Set(),prefs={},via=[],building=false,buildPicks=[],didDrag=false;
function status(t='',error=false){const el=q('status');el.textContent=t;el.toggleAttribute('data-error',error);}
function options(el,pairs,value=el.value){
 el.replaceChildren(...pairs.map(([v,l])=>new Option(l,v)));
 if(pairs.some(([v])=>v===value))el.value=value;
}
function save(){
 try{
  const v=Object.fromEntries(ids.map(id=>[id,q(id).type==='checkbox'?q(id).checked:q(id).value]));
  // Keep confirmations for maps used in other plans, but do not grow the cache indefinitely.
  v.stops=[...confirmed].slice(-500);v.lastPlotted=Boolean(route);v.via=via;
  localStorage.setItem(prefsKey,JSON.stringify(v));
 }catch{}
}
function load(){
 try{const v=JSON.parse(localStorage.getItem(prefsKey)||'{}');prefs=v&&typeof v==='object'&&!Array.isArray(v)?v:{};confirmed=new Set(Array.isArray(prefs.stops)?prefs.stops.filter(x=>typeof x==='string'&&x.length<260).slice(-500):[]);}catch{}
}
function sectorStop(w){return (w.side==='E'?q('east').value:q('west').value)+'|'+w.id.split(':')[1];}
function sources(initial=false){
 const shipRecords=openStore(localStorage).load();ships=shipRecords.drafts;sectors=listSectors(localStorage).map(x=>x.state);
 options(q('ship'),[['sample','Example: Free Merchant'],...Object.entries(ships).map(([id,s])=>[id,s.name||shipEngine.calculate(s).h.name])],initial?prefs.ship??shipRecords.active??'sample':q('ship').value);
 options(q('west'),sectors.length?sectors.map(x=>[x.id,x.name]):[['','No saved sectors']],initial?prefs.west:q('west').value);
 syncEast(initial?prefs.east:q('east').value);syncWorlds(initial?prefs.from:q('from').value,initial?prefs.to:q('to').value);
 syncShip(false);
 if(initial&&prefs.fuel!==''&&Number.isInteger(Number(prefs.fuel))&&Number(prefs.fuel)>=0&&Number(prefs.fuel)<=profile.capacity)q('fuel').value=prefs.fuel;
}
function syncEast(value){
 options(q('east'),[['','None'],...sectors.filter(s=>s.id!==q('west').value).map(x=>[x.id,x.name])],value);
}
function syncShip(reset){
 const d=q('ship').value==='sample'?shipEngine.template('free-merchant'):ships[q('ship').value]??shipEngine.template('free-merchant');
 profile=deriveShip(d,shipEngine);
 const f=q('fuel');f.max=profile.capacity;
 if(reset||f.value===''||Number(f.value)>profile.capacity)f.value=profile.capacity;
 q('ship-label').textContent=profile.rate?'Spike-'+profile.rate+' · '+profile.capacity+' fuel load'+(profile.capacity===1?'':'s')+' maximum'+(profile.scoop?' · Fuel scoops fitted':'')+(profile.crew<3?' · Fewer than three crew: confirm drill safety (p. 94).':'')+(profile.warnings.length?' · Check design warnings in Ship Builder.':''):'This design has no interstellar spike drive.';
}
function syncWorlds(from,to){
 const home=sectors.find(s=>s.id===q('west').value),east=sectors.find(s=>s.id===q('east').value);
 map=home?atlas(home,east):null;
 const choices=(map?.worlds??[]).slice().sort((a,b)=>a.name.localeCompare(b.name)).map(w=>[w.id,label(w)]);
 options(q('from'),[['','Select departure'],...choices],from);
 options(q('to'),[['','Select destination'],...choices],to);
 via=via.filter(id=>choices.some(([v])=>v===id)&&id!==q('from').value&&id!==q('to').value);
 updateCross();renderStops();renderBuilder();
}
function updateCross(){q('cross-row').hidden=!(map?.wide&&q('mode').value==='marked');}
function renderStops(){
 const query=q('search-stops').value.trim().toLowerCase(), worlds=(map?.worlds??[]).slice().sort((a,b)=>a.name.localeCompare(b.name));
 q('stop-count').textContent='('+worlds.filter(w=>confirmed.has(sectorStop(w))).length+')';
 const subset=worlds.filter(w=>label(w).toLowerCase().includes(query));
 q('stop-list').innerHTML=subset.length?subset.map(w=>'<label class="stop"><input type="checkbox" value="'+esc(w.id)+'" '+(confirmed.has(sectorStop(w))?'checked':'')+'> '+esc(label(w))+'</label>').join(''):'<p class="quiet-text">No matching systems.</p>';
}
let zoomLevel=0,centerX=.5,centerY=.5,drag=null,labelNodes=[];
function applyChartView(){
 const canvas=q('chart'),svg=canvas.querySelector('svg');if(!svg)return;
 const width=Number(svg.dataset.mapWidth),height=386;
 const {x,y,w,h,cx,cy}=chartViewport(width,height,zoomLevel,centerX,centerY);
 centerX=cx;centerY=cy;
 svg.setAttribute('viewBox',[x,y,w,h].join(' '));
 canvas.toggleAttribute('data-zoomed',zoomLevel>0);
 q('zoom-out').disabled=zoomLevel===0;
 q('zoom-in').disabled=zoomLevel===chartZooms.length-1;
 q('zoom-fit').disabled=zoomLevel===0;
 const layer=svg.querySelector('.chart-labels');
 if(layer)layer.replaceChildren(...chartLabels(labelNodes,{x,y,w,h},q('map-names').value,chartZooms[zoomLevel]).map(n=>{
  const el=document.createElementNS(svgNS,'text');
  for(const [k,v] of Object.entries({x:n.lx,y:n.ly,fill:n.active?'#ffe5c6':'#e7f6ff','font-size':n.size,'text-anchor':'middle'}))el.setAttribute(k,v);
  el.textContent=n.text;return el;
 }));
 const label=Math.round(chartZooms[zoomLevel]*100)+'%';
 if(q('zoom-value').value!==label)q('zoom-value').value=label;
}
function setZoom(level){
 zoomLevel=Math.max(0,Math.min(chartZooms.length-1,level));
 if(!zoomLevel){centerX=.5;centerY=.5;}
 applyChartView();
}
function startChartControls(){
 const dialog=q('chart-dialog'),viewer=q('chart-view'),canvas=q('chart'),expand=q('chart-expand');
 q('zoom-in').onclick=()=>setZoom(zoomLevel+1);
 q('zoom-out').onclick=()=>setZoom(zoomLevel-1);
 q('zoom-fit').onclick=()=>{setZoom(0);canvas.focus();};
 expand.onclick=()=>{
  if(dialog.open){dialog.close();return;}
  dialog.append(viewer);dialog.showModal();expand.textContent='Close expanded map';expand.setAttribute('aria-expanded','true');expand.focus();
 };
 dialog.addEventListener('close',()=>{
  q('chart-home').append(viewer);expand.textContent='Expand map';expand.setAttribute('aria-expanded','false');expand.focus();
 });
 canvas.addEventListener('keydown',e=>{
  if(e.key==='+'||e.key==='='){e.preventDefault();setZoom(zoomLevel+1);return;}
  if(e.key==='-'){e.preventDefault();setZoom(zoomLevel-1);return;}
  if(e.key==='0'){e.preventDefault();setZoom(0);return;}
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!d||!zoomLevel)return;
  e.preventDefault();centerX+=d[0]*.13/chartZooms[zoomLevel];centerY+=d[1]*.13/chartZooms[zoomLevel];applyChartView();
 });
 canvas.addEventListener('wheel',e=>{
  const step=chartWheelStep(e),svg=e.target.closest('svg');
  if(!step||!svg||drag)return;
  const transform=svg.getScreenCTM();
  if(!transform)return;
  e.preventDefault();
  const level=Math.max(0,Math.min(chartZooms.length-1,zoomLevel+step));
  if(level===zoomLevel)return;
  const at=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse());
  const width=Number(svg.dataset.mapWidth),height=386;
  const view=chartViewport(width,height,zoomLevel,centerX,centerY);
  const next=chartZoomAt(width,height,view,level,at.x,at.y);
  centerX=next.cx;centerY=next.cy;setZoom(level);
 },{passive:false});
 canvas.addEventListener('pointerdown',e=>{
  didDrag=false;const svg=e.target.closest('svg');if(!svg||!zoomLevel||!e.isPrimary||e.button!==0)return;
  const rect=svg.getBoundingClientRect(),width=Number(svg.dataset.mapWidth),height=386;
  const scale=Math.min(rect.width/width,rect.height/height)*chartZooms[zoomLevel];
  if(!scale)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:centerX,cy:centerY,w:width*scale,h:height*scale};
  didDrag=false;
 });
 canvas.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  if(!didDrag&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<5)return;
  if(!didDrag){didDrag=true;canvas.setPointerCapture(e.pointerId);canvas.setAttribute('data-dragging','');}
  centerX=drag.cx+(drag.x-e.clientX)/drag.w;centerY=drag.cy+(drag.y-e.clientY)/drag.h;applyChartView();
 });
 canvas.addEventListener('click',e=>{
  const id=e.target.closest('[data-map-stop]')?.getAttribute('data-map-stop');
  if(building&&!didDrag&&id)addPick(id);
  didDrag=false;
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
  if(drag?.id===e.pointerId){drag=null;canvas.removeAttribute('data-dragging');}
 });
}
function renderBuilder(){
 const toggle=q('build-on-map');toggle.setAttribute('aria-pressed',String(building));
 toggle.textContent=building?'Done picking':'Build route';
 q('map-builder').hidden=!building&&!via.length;
 const picked=building?buildPicks:[q('from').value,...via,q('to').value].filter(Boolean);
 const pool=map?.worlds??[];
 q('builder-picks').replaceChildren(...(picked.length?picked.map((id,i)=>{
  const li=document.createElement('li'),w=pool.find(x=>x.id===id);
  li.textContent=(i===0?'Departure: ':i===picked.length-1?'Destination: ':'Via: ')+(w?label(w):id);return li;
 }):[]));
 const available=pool.filter(w=>!picked.includes(w.id)).sort((a,b)=>a.name.localeCompare(b.name)).map(w=>[w.id,label(w)]);
 options(q('builder-system'),[['','Choose system'],...available]);
 q('builder-system').disabled=!building||picked.length>=14;
 q('builder-add').disabled=!building||picked.length>=14;
 q('builder-undo').disabled=!building||!buildPicks.length;
 q('builder-clear').disabled=!picked.length;
 q('builder-plot').disabled=picked.length<2;
}
function reflectPicks(message=''){
 const n=buildPicks.length;
 q('from').value=buildPicks[0]??'';q('to').value=n>1?buildPicks[n-1]:'';
 via=buildPicks.slice(1,-1);
 reset();renderBuilder();q('builder-status').textContent=message;
}
function addPick(id){
 if(!building||!map?.worlds.some(w=>w.id===id))return;
 if(buildPicks.includes(id)){q('builder-status').textContent='Already picked. Undo the last pick or keep building.';return;}
 if(buildPicks.length>=14){q('builder-status').textContent='The builder supports up to 12 waypoints.';return;}
 buildPicks.push(id);reflectPicks(buildPicks.length===1?'Departure set. Pick your next stop.':'Stop added. Plot now or pick another stop.');
}
function startBuilder(){
 q('build-on-map').onclick=()=>{
  building=!building;
  buildPicks=[];
  q('builder-status').textContent=building?'Click a system dot to start a new route.':'';
  renderBuilder();chart();
 };
 q('builder-add').onclick=()=>{addPick(q('builder-system').value);q('builder-system').focus();};
 q('builder-system').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addPick(q('builder-system').value);}});
 q('builder-undo').onclick=()=>{buildPicks.pop();reflectPicks('Last pick removed.');};
 q('builder-clear').onclick=()=>{building=true;buildPicks=[];reflectPicks('Click a system dot to start.');};
 q('builder-plot').onclick=()=>{
  plan();
  q('builder-status').textContent=route?'Plotted '+route.legs.length+' drill'+(route.legs.length===1?'':'s')+' · '+num(route.days)+' days. See the itinerary for details.':q('status').textContent;
 };
}
function chart(){
 q('chart-view').querySelector('.map-controls').hidden=!map;
 if(!map){q('chart').innerHTML='<p>Save or import a map in Sector Creator to get started.</p>';return;}
 const size=20;
 const elem=(name,attrs)=>{const el=document.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
 const svg=elem('svg',{'data-map-width':(map.wide?16:8)*30+24,viewBox:'0 0 '+((map.wide?16:8)*30+24)+' 386',role:'img','aria-label':'Sector map showing systems and plotted route'});
 const byId=new Map(map.worlds.map(w=>[w.id,w])),picked=[q('from').value,...via,q('to').value].filter(Boolean);
 if(building)svg.setAttribute('data-building','');
 for(let c=1;c<=(map.wide?16:8);c++)for(let r=1;r<=10;r++){
  const [x,y]=point(c,r,size);
  svg.append(elem('polygon',{points:Array.from({length:6},(_,i)=>(x+size*Math.cos(i*Math.PI/3))+','+(y+size*Math.sin(i*Math.PI/3))).join(' '),fill:c>8?'#1b3348':'#172b3c',stroke:'#416071','stroke-width':'.65'}));
 }
 if(map.wide)svg.append(elem('line',{x1:245,y1:1,x2:245,y2:384,stroke:'#a5bdd1','stroke-width':1,'stroke-dasharray':'3 4','stroke-opacity':'.65'}));
 for(const [a,b] of map.lanes){
  const u=byId.get(a),v=byId.get(b),[x,y]=markerPoint(u,size),[x2,y2]=markerPoint(v,size);
  const long=distance(u,v)>3;
  const line=elem('line',{class:'charted-lane',x1:x,y1:y,x2,y2,stroke:long?'#d9aa68':'#6abdb4','stroke-width':1,'stroke-opacity':'.72','stroke-dasharray':long?'3 2':'none'});
  const title=elem('title',{});title.textContent=u.name+' to '+v.name+' · '+distance(u,v)+' hex';line.append(title);svg.append(line);
 }
 for(const leg of route?.legs??[]){
  const [x,y]=markerPoint(leg.from,size),[x2,y2]=markerPoint(leg.to,size);
  svg.append(elem('line',{x1:x,y1:y,x2,y2,stroke:'#a4f4c1','stroke-width':2.3,'stroke-dasharray':leg.marked?'none':'3 3'}));
 }
 const degrees=new Map();for(const pair of map.lanes)for(const id of pair)degrees.set(id,(degrees.get(id)??0)+1);
 labelNodes=[];
 for(const w of byId.values()){
  const [x,y]=markerPoint(w,size), order=picked.indexOf(w.id),active=order!==-1,ref=route?.legs.some(l=>l.refuel&&l.from.id===w.id);
  const dot=elem('circle',{cx:x,cy:y,r:active?5:ref?4:2.7,fill:active?'#ffc691':ref?'#a4f4c1':'#dbeef6'});const title=elem('title',{});title.textContent=label(w);dot.append(title);svg.append(dot);
  labelNodes.push({x,y,text:(building&&active?order+1+'. ':'')+w.name,active,degree:degrees.get(w.id)??0});
  if(building){
   const hit=elem('circle',{cx:x,cy:y,r:7.3,fill:'transparent','data-map-stop':w.id,class:'map-stop-target'});
   const tip=elem('title',{});tip.textContent='Pick '+label(w);hit.append(tip);svg.append(hit);
  }
 }
 svg.append(elem('g',{class:'chart-labels','aria-hidden':'true'}));
 q('chart').replaceChildren(svg);applyChartView();
}
function reset(){
 discardShare();route=null;q('result').innerHTML='<p>'+(map?'Choose a ship and two systems, then plot a route.':'Save a sector in Sector Creator, then return here.')+'</p>';chart();status();save();
}
function plan(){
 discardShare();route=null;
 const from=q('from').value,to=q('to').value;
 try{
  if(!map)throw Error('Save a map in Sector Creator first.');
  const fuel=q('fuel').value;
  if(fuel==='')throw Error('Enter your starting fuel loads.');
  const settings={origin:from,destination:to,rate:profile.rate,capacity:profile.capacity,startingFuel:Number(fuel),trim:q('trim').checked,mode:q('mode').value,via,cross:q('cross').checked,priority:q('priority').value,fuelPolicy:q('fuel-policy').value,stops:map.worlds.filter(w=>confirmed.has(sectorStop(w))).map(w=>w.id)};
  route=plot(map,settings);
  const a=map.worlds.find(w=>w.id===from),b=map.worlds.find(w=>w.id===to),direct=drill(a,b,profile.rate,settings.trim);
  const head='<p><strong>'+esc(label(a))+' to '+esc(label(b))+'</strong><br>Direct: '+direct.hexes+' hex'+(direct.hexes===1?'':'es')+(direct.inRange?' · within drive range (rutter and fuel still required)':' · exceeds Spike-'+profile.rate+' range')+'.</p>';
  if(!route){
   q('result').innerHTML=head+(via.length?'<p>The route could not reach every picked waypoint in order.</p>':'')+'<p class="warn">No route under these settings. Check available fuel, confirmed stops, the marked-route filter, or drive range.</p><p>Switch to assumed fuel for a provisional route; it will flag where fuel needs confirming.</p>';
   status('No route found.',true);
  }else{
   const legs=route.legs;
   q('result').innerHTML=head+'<div class="statbar"><span>'+num(route.days)+' drill days</span><span>'+legs.length+' drills</span><span>'+route.refuels+' refuels</span><span>'+route.fuel+' loads on arrival</span></div>'+
    (settings.trim?'<p class="warn">Time assumes a successful trim on every drill. Range stays at Spike-'+profile.rate+'.</p>':'')+
    (legs.some(l=>l.assumedRefuel)?'<p class="warn">Provisional: confirm each assumed fuel stop before flying.</p>':'')+
    (legs.some(l=>!l.marked)?'<p class="warn">Some legs are not marked on your maps. Verify their rutters.</p>':'')+
    '<ol class="legs">'+legs.map(l=>'<li><strong>'+esc(label(l.from))+' to '+esc(label(l.to))+'</strong>'+
      '<p>'+l.hexes+' hex · '+num(l.days)+' days · '+l.departure+' → '+l.arrival+' fuel'+(l.border?' · crosses sector edge':'')+'</p>'+
      (l.refuel?'<p class="'+(l.assumedRefuel?'warn':'')+'">'+(l.assumedRefuel?'Confirm refueling':'Refuel')+' at '+esc(l.from.name)+' before departure.</p>':'')+
      '<details class="leg-more"><summary>Leg math &amp; rules · pp. 110–111</summary><p>6 days × '+l.hexes+' ÷ '+route.speed+' = '+num(l.days)+' days. '+l.hexes+' ≤ '+route.rate+' hex range. One full load used. '+(l.marked?'Marked Sector Creator route; verify the rutter.':'No route marking; rutter not verified.')+'</p></details></li>').join('')+'</ol>';
   q('share-itinerary').hidden=false;q('share-map-route').hidden=false;
   status('Route plotted. Fuel and saves were not changed.');
  }
  chart();save();
 }catch(e){q('result').innerHTML='<p>No route to display.</p>';chart();status(e.message,true);save();}
}
function hideLink(){
 q('itinerary-link-row').hidden=true;q('itinerary-link').value='';
 q('open-itinerary').removeAttribute('href');q('share-status').textContent='';
}
function discardShare(){
 q('share-itinerary').hidden=true;q('share-map-route').hidden=true;hideLink();
 if(q('itinerary-dialog').open)q('itinerary-dialog').close();
}
function refreshPreview(){
 hideLink();
 const fuelPlan=q('share-fuel').checked, provisional=q('share-provisional');
 provisional.disabled=!fuelPlan||!route.legs.some(l=>l.assumedRefuel);
 if(provisional.disabled)provisional.checked=false;
 const reveal=Array.from(q('share-stops').querySelectorAll('input'),x=>x.checked);
 q('itinerary-preview').textContent=playerItinerary(route,{reveal,fuelPlan,provisional:provisional.checked});
}
function previewShare(){
 if(!route)return;
 q('share-fuel').checked=false;q('share-provisional').checked=false;
 const stops=itineraryStops(route);
 const seen=new Set();
 q('share-stops').replaceChildren(...stops.map((w,i)=>{
  const l=document.createElement('label'),cb=document.createElement('input');
  cb.type='checkbox';cb.dataset.world=w.id;
  const prefix=i===0?'Departure':i===stops.length-1?'Destination':'Stop '+i;
  const suffix=seen.has(w.id)?' (return visit)':'';seen.add(w.id);
  l.append(cb,document.createTextNode(prefix+': '+w.name+suffix));return l;
 }));
 refreshPreview();q('itinerary-dialog').showModal();
}
function makeLink(){
 if(!route||!q('itinerary-dialog').open)return;
 try{
  const base=new URL('player-briefing.html',location.href);
  base.hash=playerRouteFragment(q('itinerary-preview').textContent);
  q('itinerary-link').value=base.href;q('open-itinerary').href=base.href;
  q('itinerary-link-row').hidden=false;q('share-status').textContent='Player link ready. It opens a read-only route diagram and itinerary.';
 }catch(e){q('share-status').textContent=e.message.replace('or use Download player briefing','by revealing fewer stop names');}
}
async function copyLink(){
 const input=q('itinerary-link'), url=input.value;if(!url)return;
 try{await navigator.clipboard.writeText(url);if(input.value===url)q('share-status').textContent='Player link copied.';}
 catch{if(input.value===url){input.focus();input.select();q('share-status').textContent='Link selected. Copy it with Ctrl+C or Command+C.';}}
}
function start(){
 load();
 const handoff=chartHandoff(location.href,listSectors(localStorage).map(r=>r.state));
 if(handoff){
  Object.assign(prefs,handoff);prefs.via=[];
  const url=new URL(location.href);
  for(const key of ['chartWest','chartEast','chartFrom','chartTo'])url.searchParams.delete(key);
  history.replaceState(history.state,'',url);
 }
 for(const id of ['priority','mode','fuel-policy','trim','cross','map-names']){
  const el=q(id),v=prefs[id];if(el.type==='checkbox')el.checked=v===true;else if([...el.options].some(o=>o.value===v))el.value=v;
 }
 via=Array.isArray(prefs.via)?[...new Set(prefs.via)].slice(0,12):[];
 startChartControls();startBuilder();sources(true);chart();if(handoff)save();
 if(prefs.lastPlotted&&q('from').value&&q('to').value)plan();
 else if(!map)q('result').textContent='Save a sector in Sector Creator, then return here.';
 q('planner').addEventListener('submit',e=>{e.preventDefault();plan();});
 for(const id of ids)q(id).addEventListener('change',()=>{
  if(id==='map-names'){applyChartView();save();return;}
  if(['west','east','from','to'].includes(id)){
   via=[];building=false;buildPicks=[];q('builder-status').textContent='';renderBuilder();
  }
  if(id==='west'){syncEast(q('east').value);syncWorlds('','');}
  if(id==='east')syncWorlds('','');
  if(id==='ship')syncShip(true);
  if(id==='mode')updateCross();
  reset();
 });
 q('search-stops').addEventListener('input',renderStops);
 q('stop-list').addEventListener('change',e=>{
  const w=map?.worlds.find(w=>w.id===e.target.value);if(!w)return;
  const k=sectorStop(w);if(e.target.checked)confirmed.add(k);else confirmed.delete(k);
  q('stop-count').textContent='('+map.worlds.filter(w=>confirmed.has(sectorStop(w))).length+')';reset();
 });
 q('rules-button').addEventListener('click',()=>q('rules').showModal());
 q('share-itinerary').addEventListener('click',previewShare);
 q('share-map-route').addEventListener('click',previewShare);
 q('itinerary-dialog').addEventListener('change',e=>{
  if(e.target.type==='checkbox'&&route)refreshPreview();
 });
 q('make-itinerary-link').addEventListener('click',makeLink);
 q('copy-itinerary').addEventListener('click',copyLink);
 window.addEventListener('storage',e=>{if(e.key===null||e.key?.startsWith('sector-workshop-sector-')||e.key?.startsWith('sector-workshop-shipyard-')){sources();reset();}});
}
try{start()}catch(err){status('Could not open the planner: '+err.message,true);}
