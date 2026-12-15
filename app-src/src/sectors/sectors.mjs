import {views,viewCells,point,markerPoint,key,distance,connected,emptySector,editSector,rollSector,parseSector,routeKey} from './sector-engine.mjs';
import {getSector,listSectors,writeSector,makeSectorId,sectorArgs,sectorLink} from './sector-store.mjs';
import {spec,nameOf,worldFields} from '../worlds/world-engine.mjs';

const $=id=>document.getElementById(id);
const storage=localStorage;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const args=sectorArgs(location.href);
let record=getSector(storage,args.sector)||listSectors(storage)[0]||null;
let s=record?.state??emptySector(makeSectorId());
let pos={q:1,r:1},view='sector';
const requested=s.systems.find(w=>w.id===args.world);if(requested)pos={q:requested.q,r:requested.r};
const msg=(text,bad=false)=>{$('status').textContent=text;$('status').classList.toggle('error',bad);};
const pick=()=>s.systems.find(w=>w.q===pos.q&&w.r===pos.r);
const input=(label,name,value='',options={})=>'<label>'+esc(label)+'<input name="'+name+'" value="'+esc(value)+'" '+(options.n?'type="number" min="1" max="'+options.n+'" step="1"':'maxlength="120"')+(options.optional?'':' required')+'></label>';
const list=(label,name,options,selected='')=>'<label>'+esc(label)+'<select name="'+name+'">'+options.map(([v,t])=>'<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
const submit=text=>'<button type="submit" class="primary">'+text+'</button>';
function show(next,text){
 record=writeSector(storage,next,record?.state.id===next.id?record.rev:null);
 s=record.state;render();msg(text||s.audit.at(-1)||'Sector saved.');
}
function edit(x){show(editSector(s,x));}
function die(sides){
 let x;const limit=Math.floor(4294967296/sides)*sides;
 do{x=crypto.getRandomValues(new Uint32Array(1))[0];}while(x>=limit);return 1+x%sides;
}
function setPos(q,r,focus=false){
 pos={q,r};renderMap();systemEditor();routes();
 if(focus)document.querySelector('[data-hex="'+key(q,r)+'"]')?.focus();
}
function renderMap(){
 const current=key(pos.q,pos.r);
 const byHex=new Map(s.systems.map(w=>[key(w.q,w.r),w]));
 const get=w=>markerPoint(w);
 const hsize=36;
 const visible=viewCells(view),visibleKeys=new Set(visible.map(c=>key(c.q,c.r)));
 const corners=visible.map(c=>point(c.q,c.r));
 const xs=corners.map(c=>c[0]),ys=corners.map(c=>c[1]), pad=42;
 $('map').setAttribute('viewBox',[Math.min(...xs)-pad,Math.min(...ys)-pad,Math.max(...xs)-Math.min(...xs)+2*pad,Math.max(...ys)-Math.min(...ys)+2*pad].join(' '));
 $('map').setAttribute('aria-label',view==='sector'?'Full sector map':'Subsector '+view+' map');
 $('map-views').innerHTML=Object.keys(views).map(v=>'<button type="button" data-view="'+v+'" aria-pressed="'+(view===v)+'">'+(v==='sector'?'Full sector':'Subsector '+v)+'</button>').join('');
 const hex=visible.map(({q,r})=>{
  const [x,y]=point(q,r),hex=key(q,r),w=byHex.get(hex);
  const pts=Array.from({length:6},(_,i)=>[x+hsize*Math.cos(Math.PI*i/3),y+hsize*Math.sin(Math.PI*i/3)].map(p=>p.toFixed(2)).join(',')).join(' ');
  return '<g class="hex'+(current===hex?' selected':'')+'" role="button" tabindex="'+(current===hex?'0':'-1')+'" data-hex="'+hex+'" data-q="'+q+'" data-r="'+r+'" aria-label="'+esc(hex+(w?' '+w.name+(w.locked?' locked':''):' empty'))+'" aria-pressed="'+(current===hex)+'"><title>'+esc(hex+(w?' · '+w.name:' · empty'))+'</title><polygon points="'+pts+'"></polygon><text x="'+x+'" y="'+(y-12)+'">'+hex+'</text></g>';
 }).join('');
 const lines=s.routes.filter(x=>s.systems.some(w=>(w.id===x.from||w.id===x.to)&&visibleKeys.has(key(w.q,w.r)))).map(x=>{
  const [a,b]=[s.systems.find(w=>w.id===x.from),s.systems.find(w=>w.id===x.to)], [x1,y1]=get(a),[x2,y2]=get(b);
  return '<line class="trade-line'+(distance(a,b)>3?' advanced':'')+'" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"></line>';
 }).join('');
 const dots=s.systems.filter(w=>visibleKeys.has(key(w.q,w.r))).map(w=>{
  const [x,y]=get(w), text=w.name.length>13?w.name.slice(0,12)+'…':w.name;
  return '<circle class="system-dot'+(w.locked?' locked':'')+'" cx="'+x+'" cy="'+y+'" r="5.5"></circle><text class="system-label" x="'+x+'" y="'+(y+16)+'">'+esc(text)+'</text>';
 }).join('');
 $('map').innerHTML=hex+lines+dots;
}
function systemEditor(){
 const w=pick(),h=key(pos.q,pos.r),editOff=!!w?.locked;
 $('system').innerHTML=
  '<h2>'+esc(w?.name||'Empty hex')+' <span class="badge">'+h+'</span></h2>'+
  (w?'<p class="hint">'+(editOff?'Locked. Unlock before editing or moving this system.':'Edit the system or open its profile in World & Adventure.')+'</p>':
   '<p class="hint">Name a system to add it here. You can roll its world profile from World & Adventure.</p>')+
  '<form data-task="system">'+
   '<fieldset '+(editOff?'disabled':'')+'><div class="fields">'+input('System name','name',w?.name??'')+input('Column','q',pos.q,{n:8})+input('Row','r',pos.r,{n:10})+
   input('Polity (optional)','policy',w?.policy??'',{optional:true})+
   '<label class="wide">Map notes <textarea name="note" rows="2" maxlength="1200">'+esc(w?.note??'')+'</textarea></label></div>'+
   submit(w?'Save system':'Add system')+'</fieldset>'+
  '</form>'+
  (w&&!editOff?'<details class="sectionlet"><summary>Shift map marker</summary><p class="hint">Visual only. Hex and travel lanes stay the same. Positive shifts go right and down.</p><form data-task="offset"><div class="fields">'+
   [['Horizontal','x'],['Vertical','y']].map(([label,axis])=>'<label>'+label+' (% of hex radius)<input name="'+axis+'" type="number" min="-40" max="40" step="1" required value="'+(w.offset?.[axis]??0)+'"></label>').join('')+
   '</div>'+submit('Apply shift')+' <button type="button" id="center-marker">Center marker</button></form></details>':'')+
  (w?'<div class="buttons sectionlet"><a class="button" href="'+esc(sectorLink('worlds.html',s.id,w.id))+'">Open World &amp; Adventure</a>'+
   '<button type="button" id="lock-system">'+(w.locked?'Unlock system':'Lock system')+'</button>'+
   (!w.locked?'<button type="button" id="remove-system">Remove system</button>':'')+'</div>'+
   '<dl class="mini-profile">'+worldFields.map(k=>'<div><dt>'+esc(spec(k).name)+'</dt><dd>'+esc(nameOf(k,w.profile[k])||'Undetermined')+'</dd></div>').join('')+'</dl>':'');
}
function routes(){
 const w=pick(), choices=s.systems.map(o=>[o.id,key(o.q,o.r)+' · '+o.name]);let rows='';
 if(s.routes.length)rows='<ul class="route-list">'+s.routes.map(r=>{
  const a=s.systems.find(w=>w.id===r.from),b=s.systems.find(w=>w.id===r.to);
  return '<li>'+esc(a.name)+' ↔ '+esc(b.name)+' · '+distance(a,b)+' hex'+(distance(a,b)===1?'':'es')+(r.label?' · '+esc(r.label):'')+' <button type="button" data-remove-route="'+esc(routeKey(r.from,r.to))+'" aria-label="Remove route '+esc(a.name)+' to '+esc(b.name)+'">Remove</button></li>';
 }).join('')+'</ul>';
 $('routes').innerHTML='<p class="hint">Record actual trade links, not every possible jump. Standard postech legs are up to three hexes.</p>'+
  (choices.length<2?'<p>Add at least two systems.</p>':
  '<form data-task="route"><div class="fields">'+list('From','from',choices,w?.id)+list('To','to',choices,choices.find(([id])=>id!==(w?.id??choices[0][0]))?.[0])+
   input('Route label (optional)','label','',{optional:true})+
   '<label class="check wide"><input type="checkbox" name="advanced"> GM approves a leg beyond Spike-3</label></div>'+submit('Add route')+'</form>')+rows;
}
function render(){
 const list=listSectors(storage);
 $('saved-sector').innerHTML=(list.some(r=>r.state.id===s.id)?'':'<option value="'+esc(s.id)+'">New unsaved sector</option>')+
  list.map(r=>'<option value="'+esc(r.state.id)+'"'+(r.state.id===s.id?' selected':'')+'>'+esc(r.state.name)+'</option>').join('');
 $('name').value=s.name;$('map-title').textContent=s.name;
 $('map-tally').textContent=s.systems.length+' system'+(s.systems.length===1?'':'s')+' · '+s.routes.length+' travel lane'+(s.routes.length===1?'':'s')+(s.chart?.lanes.length?' · '+s.chart.lanes.length+' border connections in Navigation':'');
 const n=connected(s).length;$('map-warnings').textContent=n>1?n+' groups cannot reach each other at Spike-3. Add a bridging system or make the isolation part of play.':'';
 $('begin-faction').href=record?sectorLink('factions.html',s.id):'factions.html';
 $('audit').innerHTML=s.audit.length?'<ol class="turnlog" reversed start="'+s.audit.length+'">'+s.audit.slice().reverse().map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'<p class="hint">Sector rolls and map changes appear here.</p>';
 renderMap();systemEditor();routes();
}
const run=fn=>{try{fn();}catch(e){msg(e.message,true);}};
$('roll-sector').onclick=()=>run(()=>show(rollSector(s,die,makeSectorId),'Sector roll recorded. Existing systems and routes were kept.'));
$('new').onclick=()=>run(()=>{view='sector';pos={q:1,r:1};show(emptySector(makeSectorId()),'Created a separate blank sector.');});
$('example').onclick=()=>run(()=>{
 let d=emptySector(makeSectorId(),'Lantern Reach');view='sector';
 const [a,b,c]=[['Lantern',2,3],['Far Lantern',4,4],['Spindle',6,4]].map(([name,q,r])=>({id:makeSectorId(),name,q,r}));
 for(const w of [a,b,c])d=editSector(d,{type:'add',...w});
 d=editSector(d,{type:'edit',id:a.id,patch:{profile:{tag1:80,tag2:92,air:'Breathable',temperature:'Variable warm',biosphere:'Human-compatible',population:'Several million',tech:'TL4 · Postech'},policy:'Beacon Council'}});
 d=editSector(d,{type:'route-add',from:a.id,to:b.id,label:'Mail and reactor parts'});
 pos={q:a.q,r:a.r};show(d,'Loaded a separate example sector.');
});
$('saved-sector').onchange=e=>run(()=>{const latest=getSector(storage,e.target.value);if(!latest)throw Error('That saved sector is unavailable.');record=latest;s=record.state;view='sector';pos={q:1,r:1};render();msg('Opened '+s.name+'.');});
$('map').onclick=e=>{const t=e.target.closest('[data-hex]');if(t)setPos(+t.dataset.q,+t.dataset.r);};
$('map').onkeydown=e=>{
 const t=e.target.closest('[data-hex]');if(!t)return;
 const q=+t.dataset.q,r=+t.dataset.r;
 const choices={ArrowUp:[q,r-1],ArrowDown:[q,r+1],ArrowLeft:[q-1,r],ArrowRight:[q+1,r],Enter:[q,r],' ':[q,r]};
 if(!Object.hasOwn(choices,e.key))return;
 e.preventDefault();const [a,b]=choices[e.key];if(viewCells(view).some(c=>c.q===a&&c.r===b))setPos(a,b,true);
};
$('name-form').onsubmit=e=>{e.preventDefault();run(()=>edit({type:'rename',name:$('name').value.trim()}));};
document.addEventListener('submit',e=>{
 const t=e.target.dataset.task;if(!t)return;e.preventDefault();
 run(()=>{
  const d=new FormData(e.target);
  if(t==='system'){
   const w=pick(),q=Number(d.get('q')),r=Number(d.get('r')),name=d.get('name').trim(),policy=d.get('policy').trim(),note=d.get('note');
   let next=w?editSector(s,{type:'edit',id:w.id,patch:{q,r,name,policy,note}}):editSector(s,{type:'add',id:makeSectorId(),q,r,name});
   if(!w&&(policy||note))next=editSector(next,{type:'edit',id:next.systems.at(-1).id,patch:{policy,note}});
   if(!viewCells(view).some(c=>c.q===q&&c.r===r))view='sector';pos={q,r};show(next);
  }else if(t==='offset'){
   const w=pick();edit({type:'offset',id:w.id,x:Number(d.get('x')),y:Number(d.get('y'))});$('system').querySelector('details').open=true;
  }else if(t==='route'){edit({type:'route-add',from:d.get('from'),to:d.get('to'),label:d.get('label'),advanced:d.has('advanced')});}
 });
});
document.addEventListener('click',e=>{
 const t=e.target.closest('button');if(!t)return;
 run(()=>{
  if(t.dataset.view&&Object.hasOwn(views,t.dataset.view)){view=t.dataset.view;const area=viewCells(view);if(!area.some(c=>c.q===pos.q&&c.r===pos.r))pos={...area[0]};render();[...document.querySelectorAll('[data-view]')].find(el=>el.dataset.view===view)?.focus();return;}
  if(t.id==='center-marker'){edit({type:'offset',id:pick().id,x:0,y:0});$('system').querySelector('details').open=true;return;}
  if(t.id==='lock-system'){edit({type:'lock',id:pick().id});return;}
  if(t.id==='remove-system'){
   const w=pick();if(confirm('Remove '+w.name+' and its map routes? Faction records and any world draft will not be deleted.'))edit({type:'remove',id:w.id});return;
  }
  if(t.dataset.removeRoute&&confirm('Remove this trade route?'))edit({type:'route-remove',key:t.dataset.removeRoute});
  if(t.dataset.help){$('rules-title').textContent='Creating the sector · pp. 130–131';$('rules-body').textContent='The map has eight columns and ten rows. Roll d10 + 20 for total systems; the tool fills to that number without deleting existing ones. The first twenty placements roll column and row, moving occupied results toward a nearby free hex. Later placements prioritize bridges between systems at Spike-3. Trade routes are placed separately by the GM.';$('rules').showModal();}
 });
});
$('export-map').onclick=()=>{
 const svg=$('map');
 const [x,y,w,h]=svg.getAttribute('viewBox').split(' ').map(Number), name=s.name+' · '+(view==='sector'?'Full sector':'Subsector '+view);
 const exported='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[x,y-33,w,h+33].join(' ')+'" width="'+Math.ceil(w*2)+'" height="'+Math.ceil((h+33)*2)+'"><title>'+esc(name)+'</title><style>'+
  'text{font-family:system-ui,sans-serif}.hex polygon{fill:#14263a;stroke:#507087}.hex text{font-size:8px;fill:#b5cbde;text-anchor:middle}.system-dot{fill:#a6ded2;stroke:#091522;stroke-width:1.5}.system-dot.locked{fill:#f2cd83}.system-label{font-size:8px;font-weight:bold;fill:#f0f6ff;text-anchor:middle;paint-order:stroke;stroke:#15283b;stroke-width:2px}.trade-line{stroke:#80ded0;stroke-width:2.5;opacity:.8}.trade-line.advanced{stroke:#f2cd83;stroke-dasharray:5 3}</style>'+
  '<rect x="'+x+'" y="'+(y-33)+'" width="'+w+'" height="'+(h+33)+'" fill="#0a1626"/><text x="'+(x+12)+'" y="'+(y-13)+'" fill="#e6f6ff" font-size="12">'+esc(name)+' · GM MAP</text>'+svg.innerHTML+'</svg>';
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([exported],{type:'image/svg+xml'}));
 a.href=url;a.download=(view==='sector'?'SWN full sector':'SWN subsector '+view)+' - GM map.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
$('backup').onclick=()=>{
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}));
 a.href=url;a.download='SWN sector - GM ONLY.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
  if(f.size>1250000)throw Error('Sector backup is too large.');
  const d=parseSector(JSON.parse(await f.text()));d.id=makeSectorId();d.name=(d.name.slice(0,104)+' · imported');
  const remap=new Map(d.systems.map(w=>[w.id,makeSectorId()]));
  d.systems=d.systems.map(w=>({...w,id:remap.get(w.id)}));d.routes=d.routes.map(r=>({...r,from:remap.get(r.from),to:remap.get(r.to)}));
  view='sector';pos={q:1,r:1};show(d,'Opened a separate imported copy. Existing maps and tool links were not changed.');
 }catch(e){msg(e.message,true);}
};
render();
if(args.sector&&!getSector(storage,args.sector))msg('That sector was not found in this browser.',true);
