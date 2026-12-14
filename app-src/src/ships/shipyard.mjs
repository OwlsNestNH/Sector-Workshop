import {catalog} from './data.mjs';
import {blank,template,readDraft,calculate,componentTerms,eligible,CLASSES} from './engine.mjs';
import {openStore,token} from './store.mjs';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v==null?'—':Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(v);
const credits=v=>'Cr '+fmt(v);
let store, db={drafts:Object.create(null),versions:{},alternates:new Set(),active:null};
try{store=openStore(localStorage);db=store.load()}catch{}
const hulls=Object.fromEntries(catalog.hulls.map(h=>[h.id,h])), parts=Object.fromEntries(catalog.parts.map(p=>[p.id,p]));
const option=(v,l)=>'<option value="'+esc(v)+'">'+esc(l)+'</option>';
const status=s=>{$('status').textContent=s};
const d=()=>db.drafts[db.active];
function persist(message='Saved in this browser.'){
 try{
  if(!store)throw Error('Storage unavailable');
  const parent=db.versions[db.active];
  const revision=store.save(parent?.id??db.active,d(),parent);
  const next=store.load(), key=store.viewKey(next,revision);
  if(!key)throw Error('Saved revision unavailable');
  next.active=key;
  db=next;store.select(key);
  const conflict=[...db.alternates].some(k=>db.versions[k].id===revision.id);
  status(conflict?'Both edits were kept. Look for the alternate copy in Local draft.':message);
 }catch{status('Browser storage is unavailable or full. Export JSON to keep this design.')}
}
function addDraft(draft,announce){
 const id=token();
 db.active=id;db.drafts[id]=draft;
 if(announce){persist(announce);render()}
}
if(!db.active)addDraft(template('free-merchant'));
function record(action,detail){
 d().log.push({action,detail});
 if(d().log.length>500)d().log.shift();
 persist();render();
}
window.addEventListener('storage',e=>{
 if(store?.watch(e.key))status('Ship drafts changed in another tab. The next save or a fresh selection will pick up those changes.');
});
const change=(a,b)=>String(a)+' → '+String(b);
$('starter').innerHTML='<optgroup label="Book examples">'+catalog.templates.map(t=>option('book:'+t.id,hulls[t.id].name+' · p. '+t.page)).join('')+'</optgroup><optgroup label="Bare hulls">'+catalog.hulls.map(h=>option('hull:'+h.id,h.name)).join('')+'</optgroup>';
$('starter').value='book:free-merchant';
$('hull').innerHTML=catalog.hulls.map(h=>option(h.id,h.name+' · '+CLASSES[h.cl])).join('');
$('start').onclick=()=>{const [mode,id]=$('starter').value.split(':');addDraft(mode==='book'?template(id):blank(id),'Opened a new draft. Existing drafts are unchanged.')};
$('duplicate').onclick=()=>{const copy=readDraft(structuredClone(d()));copy.name=(copy.name||hulls[copy.hull].name)+' (copy)';addDraft(copy,'Made a separate copy.')};
$('draft').onchange=e=>{
 let selected=e.target.value;
 try{
  const next=store?.load(), revision=db.versions[selected];
  const key=store?.follow(next,revision);
  if(key){db=next;selected=key}
  db.active=selected;store?.select(selected);
  status('Opened local draft.');
 }catch{db.active=selected;status('Opened draft without browser storage.')}
 render();
};
$('download').onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(d(),null,2)],{type:'application/json'}));a.href=url;a.download=(d().name.trim().replace(/[^a-z0-9_-]+/gi,'-')||'swn-ship')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Exported ship JSON.')};
$('upload').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{if(file.size>1e6)throw Error('Ship JSON must be smaller than 1 MB.');addDraft(readDraft(JSON.parse(await file.text())),'Imported as a separate draft.')}
 catch(err){status(err instanceof SyntaxError?'That file is not valid JSON.':err.message)}
 finally{e.target.value=''}
};
$('print').onclick=()=>window.print();
$('name').onchange=e=>{const old=d().name;d().name=e.target.value.trim().slice(0,120);if(old!==d().name)record('Renamed the ship',change(old||'(unnamed)',d().name||'(unnamed)'))};
$('hull').onchange=e=>{const old=d().hull;d().hull=e.target.value;d().template=null;record('Changed hull; components retained',change(hulls[old].name,hulls[d().hull].name)+' · p. 95')};
function integer(el,max){const n=el.valueAsNumber;return Number.isSafeInteger(n)&&n>=0&&n<=max?n:null}
$('crew').onchange=e=>{const n=integer(e.target,100000);if(n===null){e.target.value=d().crew;status('Enter a crew count of zero or more.');return}const old=d().crew;d().crew=n;if(n!==old)record('Changed people aboard',change(old,n)+' · p. 94')};
$('kind').onchange=choices;$('part').onchange=preview;
function choices(){
 const old=$('part').value;
 $('part').innerHTML=catalog.parts.filter(p=>p.kind===$('kind').value&&eligible(p,hulls[d().hull])).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>option(p.id,p.name)).join('');
 if([...$('part').options].some(x=>x.value===old))$('part').value=old;
 preview();
}
function preview(){
 const p=parts[$('part').value],h=hulls[d().hull];$('add').disabled=!p;
 if(!p){$('preview').textContent='No compatible options for this hull.';return}
 const t=componentTerms(p,h);
 $('preview').textContent=[t.unitCost===null?'GM price':credits(t.unitCost),fmt(t.unitPower)+' Power',fmt(t.unitMass)+' Mass',p.hard?p.hard+' hardpoint(s)':'','p. '+p.page].filter(Boolean).join(' · ');
}
$('add').onclick=()=>{
 const p=parts[$('part').value];if(!p)return;
 if(d().items.length>=200){status('This draft has reached 200 component lines. Increase quantities on existing lines instead.');return}
 const old=d().items.find(x=>x.id===p.id&&x.qty<5000);
 if(old)old.qty++;else d().items.push({id:p.id,qty:1,ammo:0,price:null});
 record('Added '+p.name,'+1 · p. '+p.page);
};
const summaries={
 'cargo-space':'Each point of Mass buys 2, 20, 200 or 2,000 tons of ordinary cargo capacity, depending on hull class.',
 'atmospheric-configuration':'Fighters and frigates can land on worlds with normal gravity. Larger hulls are not eligible.',
 'extended-life-support':'Each installation adds the bare hull’s maximum crew rating to capacity. The increments are additive.',
 'extended-stores':'Each installation doubles normal provision endurance. A smaller crew uses stores more slowly.',
 'fuel-bunkers':'Each bunker holds enough fuel for one more spike drill.',
 'fuel-scoops':'The ship can gather its own fuel from suitable stellar sources. Processing takes four days.',
 'system-drive':'In-system only. Reduces bare hull cost by 10% and frees one Power and two Mass, multiplied by hull class.',
 'ships-locker':'Stocks common shipboard equipment; unlike an armory, it is not a full supply of weapons and armor.',
 'hardened-polyceramic-overlay':'Reduces hostile armor penetration by five. It does not increase the ship’s printed Armor.',
 'augmented-plating':'Adds two AC and reduces Speed by one.',
 'ablative-hull-compartments':'Adds one AC and twenty maximum HP.',
 'ship-bay-fighter':'One bay for one fighter-class ship. The carried craft is not included in this design’s purchase price.',
 'ship-bay-frigate':'One bay for one frigate-class ship. The carried craft is not included in this design’s purchase price.',
 'workshop':'The listed costs use the ship’s hull class. Smaller workshop installations are not modeled by this beta.',
};
const help={
 hull:['Hull class sets the base stats, crew range and how certain components scale.',95],
 power:['Base Power minus the installed components’ Power demands. A negative result is an over-budget design.',94],
 mass:['Base Mass minus components and any extra magazines. Normal cargo capacity uses Mass too.',94],
 hard:['Open weapon mounts. Some weapons use more than one hardpoint.',94],
 cost:['Base hull plus installed parts. Ordnance is listed separately; embarked ships are not priced here.',94],
 maintenance:['The standard six-month service costs 5% of the ship’s price, excluding crew.',94],
 crew:['Minimum and maximum people for the hull as fitted. Three crew are normally needed for relatively safe spike drills.',94],
 pay:['Budget estimate for paid crew: 100 credits a day each for wages plus 20 each in provisions. PCs need not pay themselves wages.',94],
 stores:['A full crew normally has two months of stores. Each Extended Stores fitting doubles that, and a smaller crew stretches it proportionally. Hydroponics and special mission consumption are not included.',98],
 hp:['Hull durability. The listed total includes added permanent HP from installed defenses.',94],
 ac:['How hard the ship is to hit. The displayed value includes static AC changes, not conditional defenses.',94],
 armor:['Armor is subtracted from incoming damage, subject to the attack’s armor penetration.',94],
 speed:['Speed is the ship’s handling modifier on Pilot checks, not its interstellar travel rate.',94],
 drive:['A Drive-1 spike drive comes with a bare mobile hull. Buy only the selected upgrade, not the lower levels. A system drive cannot make spike drills.',98],
 cargo:['Ordinary cargo capacity comes from installed Cargo Space. A smuggler’s hold is tracked separately.',96],
 fuel:['One load per drill. A standard spike-drive hull carries one load plus one per Fuel Bunker.',98],
 ammo:['Ammunition is priced separately. Enter total rounds for the entire row. Each weapon includes one built-in magazine; extra magazines cost Mass. Capacity per magazine doubles for each hull class above the weapon’s minimum.',102],
 days:['A normal yard is estimated at 25,000 credits of work per day. Local conditions can change the rate.',94],
};
function openRule(title,body,page){
 $('rule-title').textContent=title;$('rule-body').textContent=body;$('rule-ref').textContent='Stars Without Number: Revised Edition · printed p. '+page;$('rules').showModal();
}
$('close').onclick=()=>$('rules').close();
const tile=(label,value,k,bad=false)=>'<button type="button" class="tile'+(bad?' bad':'')+'" data-help="'+k+'"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></button>';
function render(){
 const ship=d(),{h,t,rows,totals:x,warn,notes}=calculate(ship);
 $('name').value=ship.name;$('hull').value=ship.hull;$('crew').value=ship.crew;
 $('draft').innerHTML=Object.entries(db.drafts).map(([k,v])=>option(k,(v.name||hulls[v.hull].name+' (unnamed)')+(db.alternates.has(k)?' (alternate copy)':''))).join('');$('draft').value=db.active;
 choices();
 const stat=[['Power free',fmt(x.power)+' / '+h.power,'power',x.power<0],['Mass free',fmt(x.mass)+' / '+h.mass,'mass',x.mass<0],['Hardpoints free',fmt(x.hard)+' / '+h.hard,'hard',x.hard<0],['Build cost',credits(x.cost),'cost'],['6-mo. maintenance',credits(x.maintenance),'maintenance'],['Crew / max',x.crew+' / '+x.max,'crew',x.crew<h.crew[0]||x.crew>x.max],['Crew / year',credits(x.pay+x.provisions),'pay'],['Stores (months)',fmt(x.stores),'stores'],['Typical yard days',fmt(x.days),'days'],['HP',x.hp,'hp'],['AC',x.ac,'ac'],['Armor',x.armor,'armor'],['Speed',fmt(x.speed),'speed'],['Drive',x.drive,'drive'],['Cargo',fmt(x.cargo)+' t','cargo'],['Fuel loads',x.fuel,'fuel'],['Ordnance',credits(x.ammo),'ammo']];
 const compare=t?'<div class="book"><h3>Printed reference · p. '+t.page+'</h3><p>Book: '+credits(t.cost)+' · '+t.power+' free Power · '+t.mass+' free Mass · '+t.cp+' NPC command points'+(t.cargo!==undefined?' · '+t.cargo+' t cargo':'')+'. Live values above are recalculated from the installed components, not copied from this block.</p>'+((x.cost!==t.cost||x.power!==t.power||x.mass!==t.mass||t.note)?'<p class="hint">Differences can reflect either your edits or a mismatch inside the book. Compare a fresh copy for the stock build.'+(t.note?' '+esc(t.note):'')+'</p>':'')+'</div>':'';
 $('live').innerHTML='<p class="eyebrow">LIVE SHIP SHEET</p><h2>'+esc(ship.name||h.name)+'</h2><p class="hint">'+esc(h.name)+' · '+CLASSES[h.cl]+' · '+h.crew[0]+' minimum crew'+(x.hidden?' · '+fmt(x.hidden)+' t concealed cargo':'')+'</p><div class="nums">'+stat.map(s=>tile(...s)).join('')+'</div>'+
 (warn.length?'<div class="alert"><strong>Design needs review</strong><ul>'+warn.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul></div>':'<p class="hint">Within modeled construction limits.</p>')+
 notes.map(s=>'<p class="hint">'+esc(s)+'</p>').join('')+compare+
 '<h3>Loadout</h3>'+(rows.length?'<ul>'+rows.map(r=>'<li>'+r.qty+' × '+esc(r.p.name)+(r.p.damage?' · '+esc(r.p.damage)+' · '+esc(r.p.traits):'')+(r.ammo?' · '+r.ammo+' rounds':'')+'</li>').join('')+'</ul>':'<p>No components beyond the bare hull.</p>');
 $('parts').innerHTML=rows.map(r=>'<div class="part"><div class="description"><button class="inline" data-component="'+r.p.id+'">'+esc(r.p.name)+' · p. '+r.p.page+'</button><span class="mini">'+credits(r.cost)+' · '+r.power+' Power · '+r.mass+' Mass'+(r.hard?' · '+r.hard+' HPt':'')+'</span></div><label class="field">Qty<input aria-label="'+esc(r.p.name)+' quantity" data-qty="'+r.index+'" type="number" min="1" max="5000" value="'+r.qty+'"></label>'+
 (r.p.ammo?'<label class="field">Rounds<input aria-label="'+esc(r.p.name)+' total rounds" data-ammo="'+r.index+'" type="number" min="0" max="100000" value="'+(r.ammo??0)+'"></label>':'')+
 (r.p.cost===null&&r.id!=='system-drive'?'<label class="field">Unit price<input aria-label="'+esc(r.p.name)+' unit price" data-price="'+r.index+'" type="number" min="0" max="1000000000" placeholder="GM price" value="'+esc(r.price??'')+'"></label>':'')+
 '<button type="button" data-remove="'+r.index+'" aria-label="Remove '+esc(r.p.name)+'">Remove</button></div>').join('')||'<p class="hint">No components installed.</p>';
 $('audit').innerHTML='<h3>How the totals were built</h3><p>Bare '+esc(h.name)+': '+credits(h.cost)+' · '+h.power+' Power · '+h.mass+' Mass · '+h.hard+' hardpoints. <button class="inline" data-help="hull">p. 95</button></p>'+
 rows.map(r=>'<div class="audit-row"><button class="inline" data-component="'+r.p.id+'">'+esc(r.p.name)+' · p. '+r.p.page+'</button><br>'+r.qty+' × '+(r.unitCost===null?'unpriced':credits(r.unitCost))+' = '+credits(r.cost)+' · '+r.qty+' × '+r.unitPower+' Power · '+r.qty+' × '+r.unitMass+' Mass'+(r.costMultiplier>1?' · price ×'+r.costMultiplier:'')+(r.sizeMultiplier>1?' · marked resources ×'+r.sizeMultiplier:'')+(r.p.ammo?' · '+(r.clip*r.qty)+' built-in round capacity · +'+r.ammoMass+' magazine Mass · '+credits(r.ammoCost)+' ammunition':'')+'</div>').join('')+
 '<h3>Draft history</h3><ol>'+ship.log.map(l=>'<li><strong>'+esc(l.action)+'</strong> <span class="hint">'+esc(l.detail)+'</span></li>').join('')+'</ol>';
}
$('parts').addEventListener('change',e=>{
 const el=e.target,[k]=['qty','ammo','price'].filter(k=>el.dataset[k]!==undefined);if(!k)return;
 const x=d().items[+el.dataset[k]];if(!x)return;
 const n=k==='price'&&!el.value?null:integer(el,k==='qty'?5000:k==='ammo'?100000:1e9);
 if((n===null&&!(k==='price'&&!el.value))||(k==='qty'&&n<1)){el.value=x[k]??'';status('Enter a whole number within the allowed range.');return}
 const old=x[k]??(k==='price'?null:0);x[k]=n;
 if(old!==n)record('Changed '+k+' for '+parts[x.id].name,change(old??'default',n??'default'));
 const replacement=$('parts').querySelector('[data-'+k+'="'+el.dataset[k]+'"]');if(replacement&&document.activeElement===document.body)replacement.focus();
});
document.addEventListener('click',e=>{
 const button=e.target.closest('button');if(!button)return;
 if(button.dataset.remove!==undefined){const [r]=d().items.splice(+button.dataset.remove,1);if(r)record('Removed '+parts[r.id].name,r.qty+' removed');return}
 if(button.dataset.help){const [s,p]=help[button.dataset.help];openRule(button.querySelector('small')?.textContent??'Hull rules',s,p);return}
 if(button.dataset.component){
  const p=parts[button.dataset.component],h=hulls[d().hull],t=componentTerms(p,h);
  let s=summaries[p.id]??(p.id.match(/^drive-([2-6])/)?'Choose only the final spike drive rating. Rating 4 or greater normally requires TL5.':'Minimum hull: '+CLASSES[p.cl]+'.'+(p.damage?' Listed damage: '+p.damage+(p.traits?' ('+p.traits+')':'')+'.':''));
  s+=' Per unit on this hull: '+(t.unitCost===null?'GM-set price':credits(t.unitCost))+'; '+t.unitPower+' Power, '+t.unitMass+' Mass'+(p.hard?', '+p.hard+' hardpoint(s)':'')+'.';
  openRule(p.name,s,p.page);
 }
});
render();
