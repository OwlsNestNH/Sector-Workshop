import {catalog} from './data.mjs';
import {blank,template,readDraft,calculate,componentTerms,eligible,installComponent,removeComponent,isDrive,CLASSES} from './engine.mjs';
import {shipMods,modById,modModes,canTarget} from './mods.mjs';
import {openStore,token} from './store.mjs';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v==null?'—':v===Infinity?'Indefinite':Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(v);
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
  status(conflict?'Both edits were kept. Look for the alternate copy in Saved ships.':message);
 }catch(err){status(err.code==='SHIP_REMOVED'?err.message:'Browser storage is unavailable or full. Export JSON to keep this design.')}
}
function addDraft(draft,announce){
 const id=token();
 db.active=id;db.drafts[id]=draft;
 if(announce){persist(announce);render()}
}
if(!db.active)addDraft(db.hasDeletes?blank():template('free-merchant'));
function record(action,detail,stable=false){
 d().log.push({action,detail});
 if(d().log.length>500)d().log.shift();
 persist();render(stable);
}
window.addEventListener('storage',e=>{
 if(store?.watch(e.key))status('Ship drafts changed in another tab. The next save or a fresh selection will pick up those changes.');
});
const change=(a,b)=>String(a)+' → '+String(b);
$('starter').innerHTML='<optgroup label="Book examples">'+catalog.templates.map(t=>option('book:'+t.id,hulls[t.id].name+' · p. '+t.page)).join('')+'</optgroup><optgroup label="Bare hulls">'+catalog.hulls.map(h=>option('hull:'+h.id,h.name)).join('')+'</optgroup>';
$('starter').value='book:free-merchant';
$('hull').innerHTML=catalog.hulls.map(h=>option(h.id,h.name+' · '+CLASSES[h.cl])).join('');
$('start').onclick=()=>{const [mode,id]=$('starter').value.split(':');addDraft(mode==='book'?template(id):blank(id),'Created a new ship. Your other ships are unchanged.')};
$('duplicate').onclick=()=>{const copy=readDraft(structuredClone(d()));copy.name=(copy.name||hulls[copy.hull].name)+' (copy)';addDraft(copy,'Made a separate copy.')};
$('draft').onchange=e=>{
 const selected=e.target.value, revision=db.versions[selected];
 if(!revision){db.active=selected;render();return}
 try{
  const next=store.load(), key=store.follow(next,revision);
  db=next;if(key)db.active=key;
  if(!db.active)addDraft(blank());
  if(db.versions[db.active])store.select(db.active);
  status(key?'Opened saved ship.':'That ship is no longer available. Opened the next design.');
 }catch{status('Could not refresh saved ships from browser storage.')}
 render();
};
let pendingDelete=null;
$('delete-ship').onclick=()=>{
 const revision=db.versions[db.active];if(!revision||!store)return;
 const name=(d().name||hulls[d().hull].name)+(db.alternates.has(db.active)?' (alternate copy)':'');
 pendingDelete={revision,name};
 $('delete-copy').textContent='Delete “'+name+'” from this browser? Other ships and exported JSON files are unchanged. This cannot be undone.';
 $('delete-dialog').showModal();
};
$('cancel-delete').onclick=()=>$('delete-dialog').close();
$('delete-dialog').addEventListener('close',()=>{pendingDelete=null});
$('confirm-delete').onclick=()=>{
 const request=pendingDelete;if(!request)return;
 pendingDelete=null;$('delete-dialog').close();
 try{
  const removed=store.remove(request.revision);
  db=store.load();
  if(!db.active)addDraft(blank());
  if(db.versions[db.active])store.select(db.active);
  render();
  status(removed?'Deleted “'+request.name+'”.':'This ship changed or was removed in another tab. Nothing was deleted here. Review the saved ship before trying again.');
  $('draft').focus();
 }catch{status('Could not complete the deletion in browser storage. Reload to check your saved ships.')}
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
$('name').onchange=e=>{const old=d().name;d().name=e.target.value.trim().slice(0,120);if(old!==d().name)record('Renamed the ship',change(old||'(unnamed)',d().name||'(unnamed)'),true)};
$('hull').onchange=e=>{const old=d().hull;d().hull=e.target.value;d().template=null;record('Changed hull; components retained',change(hulls[old].name,hulls[d().hull].name)+' · p. 95')};
function integer(el,max){const n=el.valueAsNumber;return Number.isSafeInteger(n)&&n>=0&&n<=max?n:null}
$('crew').onchange=e=>{const n=integer(e.target,100000);if(n===null){e.target.value=d().crew;status('Enter a crew count of zero or more.');return}const old=d().crew;d().crew=n;if(n!==old)record('Changed people aboard',change(old,n)+' · p. 94',true)};
$('robots').onchange=e=>{const n=integer(e.target,100000),old=d().robots??0;if(n===null){e.target.value=old;status('Enter a robot crew count of zero or more.');return}if(n!==old){d().robots=n;record('Changed basic robot crew',change(old,n)+' · p. 96',true)}};
$('kind').onchange=choices;$('oversize').onchange=choices;$('part').onchange=preview;
function choices(){
 const old=$('part').value;
 const signature=d().hull+':'+$('kind').value+':'+$('oversize').checked;
 if($('part').dataset.signature===signature){preview();return}
 $('part').dataset.signature=signature;
 $('part').innerHTML=catalog.parts.filter(p=>p.kind===$('kind').value&&(eligible(p,hulls[d().hull])||$('oversize').checked&&eligible(p,hulls[d().hull],true)&&canTarget(modById['oversized-mountings'],p,hulls[d().hull]))).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>option(p.id,p.name+(eligible(p,hulls[d().hull])?'':' · oversized'))).join('');
 if([...$('part').options].some(x=>x.value===old))$('part').value=old;
 preview();
}
function preview(){
 const p=parts[$('part').value],h=hulls[d().hull];$('add').disabled=!p;
 if(!p){$('preview').textContent='No compatible options for this hull.';return}
 const t=componentTerms(p,h);
 const oversized=!eligible(p,h);
 if(oversized&&(d().mods??[]).some(m=>m.id==='oversized-mountings'&&m.target!=null)){$('add').disabled=true;}
 $('preview').textContent=[t.unitCost===null?'GM price':credits(t.unitCost),fmt(t.unitPower)+' Power',fmt(t.unitMass)+' Mass',p.hard?p.hard+' hardpoint(s)':'',oversized?'requires Oversized Mountings':'','p. '+p.page].filter(Boolean).join(' · ');
}
$('add').onclick=()=>{
 const p=parts[$('part').value];if(!p)return;
 if(d().items.length>=200&&!isDrive(p.id)&&!d().items.some(x=>x.id===p.id&&x.qty<5000&&(p.id!=='workshop'||x.workshopClass==null))){status('This draft has reached 200 component lines.');return}
 if(d().items.length>=200&&isDrive(p.id)&&!d().items.some(x=>isDrive(x.id))){status('This draft has reached 200 component lines.');return}
 const h=hulls[d().hull],over=!eligible(p,h);
 const existing=(d().mods??[]).find(m=>m.id==='oversized-mountings');
 if(over&&existing?.target!=null){status('Oversized Mountings already has a target.');return}
 if(over&&(d().mods??[]).length>=100&&!existing){status('This draft has reached its modification limit.');return}
 const {replaced}=installComponent(d(),p.id,over);
 if(over){
  const target=d().items.findLastIndex(x=>x.id===p.id);
  if(existing)existing.target=target;
  else (d().mods??=[]).push({id:'oversized-mountings',mode:'retrofit',target});
  $('mods-panel').open=true;
 }
 record(replaced.length?'Selected '+p.name:'Added '+p.name,(replaced.length?'Replaced '+replaced.map(id=>parts[id].name).join(', '):'+1')+' · p. '+p.page);
};
$('mod-kind').innerHTML=[...shipMods].sort((a,b)=>a.name.localeCompare(b.name)).map(m=>option(m.id,m.name)).join('');
$('mod-kind').value='power-trunk';
$('mod-kind').onchange=previewMod;
function previewMod(){
 const m=modById[$('mod-kind').value],h=hulls[d().hull];
 $('add-mod').disabled=(!m.repeat&&(d().mods??[]).some(x=>x.id===m.id))||(d().mods??[]).length>=100;
 $('mod-preview').textContent=m.summary+' Fix-'+m.fix+' · '+credits(Math.round(h.cost*m.percent/100))+' retrofit · p. 109.';
}
$('add-mod').onclick=()=>{
 const m=modById[$('mod-kind').value];if(!m||$('add-mod').disabled)return;
 const h=hulls[d().hull],ship=d(),x=calculate(ship).totals;
 const target=m.target?ship.items.findIndex((r,i)=>canTarget(m,parts[r.id],h)&&!(ship.mods??[]).some(o=>o.id===m.id&&o.target===i)):-1;
 (ship.mods??=[]).push({id:m.id,mode:'retrofit',
   ...(m.max?{amount:Math.min(m.max,Math.max(1,Math.floor(m.id==='power-trunk'?Math.min(x.mass,Math.max(1,Math.ceil(-x.power/2))):x.power)))}:{}),
   ...(m.installer?{fix:Math.max(1,ship.modEngineer?.fix??1)}:{}),...(m.target?{target:target<0?null:target}:{})});
 record('Added '+m.name,'Ship modification · p. 109');
};
for(const [id,key,limit] of [['mod-fix','fix',4],['mod-upkeep','maintenance',100]]){
 $(id).onchange=e=>{
  const x=e.target.value===''?null:integer(e.target,limit),old=d().modEngineer?.[key]??null;
  if(x===null&&e.target.value!==''){e.target.value=old??'';status('Enter a whole number in the allowed range.');return}
  if(x!==old){(d().modEngineer??={})[key]=x;record('Changed engineer '+key,change(old??'unknown',x??'unknown')+' · p. 108',true)}
 };
}
const summaries={
 'cargo-space':'Each point of Mass buys 2, 20, 200 or 2,000 tons of ordinary cargo capacity, depending on hull class.',
 'atmospheric-configuration':'Choose this when the ship is built. Fighters and frigates can land on most solid or watery surfaces. It is not a retrofit.',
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
 'workshop':'Frigate size handles personal gear mods; cruiser size handles vehicle mods and ship maintenance; capital size can build vehicles. Smaller sizes use their own price and Mass multipliers.',
 'advanced-lab':'Research checks get +1 on frigates, +2 on cruisers and +3 on capital ships when the lab applies.',
 'advanced-nav-computer':'Reduces drill difficulty by 2 on mapped routes with charts less than a year old. It does not chart new routes.',
 'amphibious-operation':'Includes atmospheric landing and lets a fighter or frigate travel submerged.',
 'armory':'Outfits the crew with TL4 military weapons and armor and the means to maintain it.',
 'auto-targeting-system':'One installation handles one weapon without a gunner at a fixed +2 attack bonus.',
 'automation-support':'Allows crew replacements with inexpensive bots, under at least one human, VI or True AI supervisor. Each replacement costs 1,000 credits and needs no wages or life support.',
 'boarding-tubes':'Enables direct boarding of a target whose engines are disabled.',
 'cargo-lighter':'Surface-to-orbit shuttle that attaches to a pressurized container carrying up to 200 tons.',
 'cold-sleep-pods':'Each installation puts up to the ship’s maximum crew complement into long-term stasis.',
 'colony-core':'Permanently converts the ship into a settlement for up to five times its maximum crew.',
 'drill-course-regulator':'A known route can be automatic if its length is no more than twice the pilot’s skill and the course is not trimmed. GM availability applies.',
 'drop-pod':'Stealth-equipped personnel lander that carries up to 100 troops or passengers.',
 'emissions-dampers':'Grants +2 on checks to avoid detection while doubling in-system travel time.',
 'exodus-bay':'Holds 1,000 colonists on a cruiser or 5,000 on a capital ship. Each additional installation doubles capacity.',
 'extended-medbay':'Provides simultaneous medical care for up to the ship’s maximum crew, including critical cases.',
 'hydroponic-production':'Feeds and supplies air for the ship’s maximum crew indefinitely. Additional units double that population. The estimate uses stocked stores only for people not covered.',
 'lifeboats':'Provides single-use escape craft for the ship’s full crew, up to twenty people per boat.',
 'luxury-cabins':'Provides upgraded accommodations for 10% of maximum crew per installation.',
 'mobile-extractor':'With sufficient raw material and at least five crew, each extractor can produce one ton of refined material per day.',
 'mobile-factory':'Uses stored raw materials to maintain and repair the ship away from a yard, or to fabricate equipment and vehicles. Full output needs 100 trained personnel.',
 'precognitive-nav-chamber':'A Precognition-2 operator can automatically handle drill difficulty 9 or below and improves failed-drill outcomes, but expends all Effort.',
 'psionic-anchorpoint':'Allows imprinted psychics in the same system to sense or affect the immediate area around the relic. Availability and price are GM decisions.',
 'sensor-mask':'Imitates another ship’s identity and apparent hull on long-range sensors. Visual identification defeats it.',
 'shiptender-mount':'Each mount carries one smaller ship through a spike drill. It is not for in-system travel.',
 'smugglers-hold':'Adds separately tracked concealed cargo space: 0.2, 2, 20 or 200 tons by hull class.',
 'survey-sensor-array':'Adds +2 on checks using the enhanced sensor array for detailed surveys or detecting hidden craft.',
 'teleportation-pads':'Rare TL5 fitting. Moves up to twelve people or 1,200 kg at a time. Range, targeting, physical barriers and a five-minute reuse interval apply. The printed rare-sector price is 200,000 credits; confirm access and any local price with the referee.',
 'tractor-beams':'Manipulates objects in nearby low-gravity space, up to one hull class smaller. Powered ships can resist.',
 'vehicle-transport-fittings':'Carried vehicles use half their normal cargo tonnage. With trained operators, up to four can load or unload per round.',
 'boarding-countermeasures':'Secures entry points and makes it harder for intruders to reach the bridge.',
 'burst-ecm-generator':'Negates one otherwise successful hit, even after damage is rolled. The effect is useful once per engagement.',
 'foxer-drones':'Use a drone to gain +2 AC until your next turn. Drones are effectively free; additional magazine space still costs Mass.',
 'grav-eddy-displacer':'A hit against the ship has a one-in-six chance to be negated.',
 'planetary-defense-array':'Protects an area from some orbital hazards and bombardment. It has no normal ship-to-ship combat effect.',
 'point-defense-lasers':'Provides +2 AC against weapons using ammunition.',
};
const detailPages={
 'advanced-lab':'96–97','advanced-nav-computer':'96–97','amphibious-operation':'96–97','armory':'96–97',
 'atmospheric-configuration':'96–97','auto-targeting-system':'96–97','automation-support':'96–97','boarding-tubes':'96–97',
 'cargo-lighter':'96–97','cargo-space':'96–97','cold-sleep-pods':'96–98','colony-core':'97–98',
 'drill-course-regulator':'97–98','drop-pod':'97–98','emissions-dampers':'97–98','exodus-bay':'97–98',
 'extended-life-support':'97–98','extended-medbay':'97–98','extended-stores':'97–98','fuel-bunkers':'97–98',
 'fuel-scoops':'97–98','hydroponic-production':'97–98','lifeboats':'97–98','luxury-cabins':'97, 99',
 'mobile-extractor':'97, 99','mobile-factory':'97, 99','precognitive-nav-chamber':'97, 99',
 'psionic-anchorpoint':'97, 99','sensor-mask':'97, 99','ship-bay-fighter':'97, 100','ship-bay-frigate':'97, 100',
 'ships-locker':'97, 100','shiptender-mount':'97, 100','smugglers-hold':'97, 100','survey-sensor-array':'97, 100',
 'system-drive':'97, 100','teleportation-pads':'97, 100','tractor-beams':'97, 100',
 'vehicle-transport-fittings':'97, 100','workshop':'97, 100','foxer-drones':'101–102'
};
function weaponRules(p){
 const tags=p.traits??'', ap=tags.match(/AP (\d+)/)?.[1];
 return [p.damage==='Special'?'Special-use weapon; resolve via the book rather than ordinary ship damage.':'Listed damage: '+p.damage+'.',
   ap?'Ignores up to '+ap+' points of Armor.':'',
   tags.includes('Clumsy')?'Takes −4 on attacks against fighter-class hulls.':'',
   tags.includes('Flak')?'Roll attacks and damage twice and use the better results against fighter-class targets.':'',
   tags.includes('Cloud')?'Targets only fighter-class ships that attacked this ship in the last round; roll separately against each.':'',
   tags.includes('Ammo')?'Track rounds and magazine space.':'',
   p.tl===5?'Rare TL5 equipment.':''].filter(Boolean).join(' ');
}
const help={
 hull:['Hull class sets the base stats, crew range and how certain components scale.',95],
 power:['Base Power minus component draws, adjusted for ship modifications. A negative result is an over-budget design.',94],
 mass:['Base Mass minus components and extra magazines, adjusted for ship modifications. Normal cargo capacity uses Mass too.',94],
 hard:['Open weapon mounts. Some weapons use more than one hardpoint.',94],
 cost:['Base hull plus installed parts. Ordnance is listed separately; embarked ships are not priced here.',94],
 maintenance:['The standard six-month service costs 5% of the ship’s price, excluding crew. An unpriced component makes this estimate incomplete.',94],
 crew:['The operating minimum includes basic robots. Only people needing life support count toward its maximum. Three crew are normally needed for relatively safe spike drills.',94],
 pay:['Budget estimate for paid crew: 100 credits a day each for wages plus 20 each in provisions. PCs need not pay themselves wages.',94],
 stores:['A full crew normally has two months of stores. Each Extended Stores fitting doubles that, and a smaller crew stretches it proportionally. Hydroponics covers up to the capacity shown; any extra people draw from stored supplies.',98],
 hp:['Hull durability. The listed total includes added permanent HP from installed defenses.',94],
 ac:['How hard the ship is to hit. The displayed value includes static AC changes, not conditional defenses.',94],
 armor:['Armor is subtracted from incoming damage, subject to the attack’s armor penetration.',94],
 speed:['Speed is the ship’s handling modifier on Pilot checks, not its interstellar travel rate.',94],
 drive:['A Drive-1 spike drive comes with a bare mobile hull. Buy only the selected upgrade, not the lower levels. A system drive cannot make spike drills.',98],
 cargo:['Ordinary cargo capacity comes from installed Cargo Space. A smuggler’s hold is tracked separately.',96],
 fuel:['One load per drill. A standard spike-drive hull carries one load plus one per Fuel Bunker.',98],
 ammo:['Enter total rounds for the entire line. Each weapon includes a loaded magazine at installation. The purchase estimate charges only rounds beyond that allowance; replacement rounds later cost their listed price. Extra magazines cost Mass. Capacity per magazine doubles for each hull class above the weapon’s minimum.',102],
 days:['A normal yard is estimated at 25,000 credits of work per day. Local conditions can change the rate.',94],
};
function openRule(title,body,page){
 $('rule-title').textContent=title;$('rule-body').textContent=body;$('rule-ref').textContent='Stars Without Number: Revised Edition · printed '+(/[–,]/.test(String(page))?'pp. ':'p. ')+page;$('rules').showModal();
}
$('close').onclick=()=>$('rules').close();
const tile=(label,value,k,bad=false)=>'<button type="button" class="tile'+(bad?' bad':'')+'" data-help="'+k+'"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></button>';
// A change fires on blur, before the next click. Preserve existing controls on
// scalar edits so that the element receiving pointerdown can still receive click.
function syncContent(el,html,stable){
 if(!stable){el.innerHTML=html;return}
 const staged=document.createElement('template');staged.innerHTML=html;
 function sync(a,b){
  if(a.nodeType===3){if(a.data!==b.data)a.data=b.data;return}
  if(a.nodeType===1&&b.nodeType===1){
   for(const {name} of [...a.attributes])if(!b.hasAttribute(name))a.removeAttribute(name);
   for(const {name,value} of b.attributes)if(a.getAttribute(name)!==value)a.setAttribute(name,value);
  }
  for(let i=0;i<b.childNodes.length;i++){
   const prev=a.childNodes[i],next=b.childNodes[i];
   if(!prev)a.append(next.cloneNode(true));
   else if(prev.nodeName!==next.nodeName)prev.replaceWith(next.cloneNode(true));
   else sync(prev,next);
  }
  while(a.childNodes.length>b.childNodes.length)a.lastChild.remove();
 }
 sync(el,staged.content);
}
function render(stable=false){
 const ship=d(),{h,t,rows,mods,totals:x,warn,notes}=calculate(ship);
 $('mod-count').textContent=mods.rows.length?'('+mods.rows.length+')':'';
 $('mod-fix').value=ship.modEngineer?.fix??'';$('mod-upkeep').value=ship.modEngineer?.maintenance??'';
 previewMod();
 syncContent($('mods'),mods.rows.map(r=>{
   const m=r.m,i=r.index;
   const label=m.id==='power-trunk'?'Mass to trade':m.id==='extended-mass'?'Power to trade':'Installer Fix';
   const choices=rows.filter(o=>canTarget(m,o.p,h));
   const targets='<option value="">Choose a component</option>'+choices.map(o=>'<option value="'+o.index+'"'+(r.target===o.index?' selected':'')+'>'+esc(o.p.name)+' · line '+(o.index+1)+'</option>').join('');
   return '<div class="part modline"><div class="description"><button class="inline" data-rulemod="'+m.id+'">'+esc(m.name)+' · p. 109</button><span class="mini">'+esc(r.issue??(r.cost!=null?credits(r.cost)+' · '+r.pretech+' pretech · '+r.effect:''))+'</span></div>'+
   (m.max||m.installer?'<label class="field">'+label+'<input type="number" step="1" min="1" max="'+(m.max??4)+'" data-mod-index="'+i+'" data-mod-field="'+(m.max?'amount':'fix')+'" value="'+(m.max?r.amount:r.fix)+'"></label>':'')+
   (m.target?'<label class="field">Target<select data-mod-index="'+i+'" data-mod-field="target">'+targets+'</select></label>':'')+
   '<label class="field">Installation<select data-mod-index="'+i+'" data-mod-field="mode">'+Object.entries(modModes).map(([k,v])=>'<option value="'+k+'"'+(r.mode===k?' selected':'')+'>'+v+'</option>').join('')+'</select></label>'+
   '<button type="button" data-remove-mod="'+i+'" aria-label="Remove '+esc(m.name)+'">Remove</button></div>';
 }).join('')||'<p class="hint">No modifications installed.</p>',stable);
 $('name').value=ship.name;$('hull').value=ship.hull;$('crew').value=ship.crew;$('robots').value=ship.robots??0;
 const listed=Object.entries(db.drafts);
 $('draft').innerHTML=listed.map(([k,v])=>option(k,(v.name||hulls[v.hull].name+' (unnamed)')+(db.alternates.has(k)?' (alternate copy)':'')+(!db.versions[k]?' (unsaved)':''))).join('');$('draft').value=db.active;
 $('ship-count').textContent='('+Object.keys(db.versions).length+')';
 $('delete-ship').disabled=!db.versions[db.active];
 choices();
 const stat=[['Power free',fmt(x.power)+' / '+h.power,'power',x.power<0],['Mass free',fmt(x.mass)+' / '+h.mass,'mass',x.mass<0],['Hardpoints free',fmt(x.hard)+' / '+h.hard,'hard',x.hard<0],['Build cost',credits(x.cost)+(rows.some(r=>r.unitCost===null)?' (partial)':''),'cost'],['6-mo. maintenance',credits(x.maintenance),'maintenance'],['Crew / life support',x.paidCrew+' / '+x.max,'crew',x.crew<h.crew[0]||x.paidCrew>x.max],['Crew / year',credits(x.pay+x.provisions),'pay'],['Stores (months)',fmt(x.stores),'stores'],...(x.hydroCapacity?[['Hydroponics capacity',fmt(x.hydroCapacity)+' people','stores']]:[]),['Typical yard days',fmt(x.days),'days'],['HP',x.hp,'hp'],['AC',x.ac,'ac'],['Armor',x.armor,'armor'],['Speed',fmt(x.speed),'speed'],['Drive',x.drive+(x.drillRating&&x.drive!=='Spike '+x.drillRating?' · drills as '+x.drillRating:''),'drive'],['Cargo',fmt(x.cargo)+' t','cargo'],['Fuel loads',x.fuel,'fuel'],['Ordnance',credits(x.ammo),'ammo']];
 const compare=t?'<div class="book"><h3>Printed reference · p. '+t.page+'</h3><p>Book: '+credits(t.cost)+' · '+t.power+' free Power'+(t.powerBase!=null?' / '+t.powerBase:'')+' · '+t.mass+' free Mass · '+t.cp+' NPC command points'+(t.ac!=null?' · AC '+t.ac:'')+(t.crewMin!=null?' · Minimum crew '+t.crewMin:'')+(t.cargo!==undefined?' · '+t.cargo+' t cargo':'')+'. Live values above are recalculated from the installed components, not copied from this block.</p>'+((x.cost!==t.cost||x.power!==t.power||x.mass!==t.mass||t.note)?'<p class="hint">Differences can reflect either your edits or a mismatch inside the book. Compare a fresh copy for the stock build.'+(t.note?' '+esc(t.note):'')+'</p>'+(t.revision&&!ship.templateRevision?'<p class="hint">This saved draft predates the template correction. Its parts are unchanged. Load a fresh book example to compare.</p>':''):'')+'</div>':'';
 syncContent($('live'),'<p class="eyebrow">LIVE SHIP SHEET</p><h2>'+esc(ship.name||h.name)+'</h2><p class="hint">'+esc(h.name)+' · '+CLASSES[h.cl]+' · '+h.crew[0]+' minimum crew'+(x.robots?' · '+x.robots+' basic robots':'')+(x.hidden?' · '+fmt(x.hidden)+' t concealed cargo':'')+'</p><div class="nums">'+stat.map(s=>tile(...s)).join('')+'</div>'+
 (warn.length?'<div class="alert"><strong>Design needs review</strong><ul>'+warn.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul></div>':'<p class="hint">Within modeled construction limits.</p>')+
 notes.map(s=>'<p class="hint">'+esc(s)+'</p>').join('')+compare+
 (mods.rows.length?'<h3>Modifications</h3><p>'+mods.a.maintenance+' Maintenance slots · '+mods.a.pretech+' pretech components · '+credits(mods.a.cost)+' in mods</p><ul>'+mods.rows.map(r=>'<li>'+esc(r.m.name)+(r.issue?' · needs review':' · '+esc(r.effect))+'</li>').join('')+'</ul>':'')+
 '<h3>Loadout</h3>'+(rows.length?'<ul>'+rows.map(r=>'<li>'+r.qty+' × '+esc(r.p.name)+(r.p.damage?' · '+esc(r.p.damage)+' · '+esc(r.p.traits):'')+(r.rounds?' · '+r.rounds+' rounds':'')+(r.overcharged?' · overcharged':'')+'</li>').join('')+'</ul>':'<p>No components beyond the bare hull.</p>'),stable);
 syncContent($('parts'),rows.map(r=>'<div class="part"><div class="description"><button class="inline" data-component="'+r.p.id+'" data-line="'+r.index+'">'+esc(r.p.name)+' · p. '+r.p.page+'</button><span class="mini">'+credits(r.cost)+' · '+r.power+' Power · '+r.mass+' Mass'+(r.hard?' · '+r.hard+' HPt':'')+'</span></div><label class="field">Qty<input aria-label="'+esc(r.p.name)+' quantity" '+(isDrive(r.id)?'disabled title="Use Add component to select a different drive" ':'')+'data-qty="'+r.index+'" type="number" min="1" max="5000" value="'+r.qty+'"></label>'+
 (r.clip?'<label class="field">Rounds<input aria-label="'+esc(r.p.name)+' total rounds" data-ammo="'+r.index+'" type="number" min="0" max="100000" value="'+r.rounds+'"></label>':'')+
 (r.p.cost===null&&r.id!=='system-drive'?'<label class="field">Unit price<input aria-label="'+esc(r.p.name)+' unit price" data-price="'+r.index+'" type="number" min="0" max="1000000000" placeholder="GM price" value="'+esc(r.price??'')+'"></label>':'')+
 (r.id==='workshop'?'<label class="field">Workshop size<select aria-label="Workshop size" data-workshop="'+r.index+'">'+['','1','2','3'].filter(v=>v===''||+v<=h.cl||+v===r.workshopClass).map(v=>'<option value="'+v+'"'+(String(r.workshopClass??'')===v?' selected':'')+'>'+(v?CLASSES[+v]:'Hull size')+(v!==''&&+v>h.cl?' (too large)':'')+'</option>').join('')+'</select></label>':'')+
 '<button type="button" data-remove="'+r.index+'" aria-label="Remove '+esc(r.p.name)+'">Remove</button></div>').join('')||'<p class="hint">No components installed.</p>',stable);
 syncContent($('audit'),'<h3>How the totals were built</h3><p>Bare '+esc(h.name)+': '+credits(h.cost)+' · '+h.power+' Power · '+h.mass+' Mass · '+h.hard+' hardpoints. <button class="inline" data-help="hull">p. 95</button></p>'+
 rows.map(r=>'<div class="audit-row"><button class="inline" data-component="'+r.p.id+'" data-line="'+r.index+'">'+esc(r.p.name)+' · p. '+r.p.page+'</button><br>'+r.appliedQty+' × '+(r.unitCost===null?'unpriced':credits(r.unitCost))+' = '+credits(r.cost)+' · '+r.appliedQty+' × '+r.unitPower+' Power · '+r.appliedQty+' × '+r.unitMass+' Mass'+(r.costMultiplier>1?' · price ×'+r.costMultiplier:'')+(r.sizeMultiplier>1?' · marked resources ×'+r.sizeMultiplier:'')+(r.modPower||r.modMass?' · mod adjustment '+r.modPower+' Power / '+r.modMass+' Mass':'')+(r.clip?' · '+r.includedAmmo+' included rounds · '+(r.clip*r.appliedQty)+' built-in capacity · '+r.extraRounds+' extra · +'+r.ammoMass+' magazine Mass · '+credits(r.ammoCost)+' extra ammunition':'')+'</div>').join('')+
 (mods.rows.length?'<h3>Mod audit · pp. 108–109</h3>'+mods.rows.map(r=>'<div class="audit-row"><button class="inline" data-rulemod="'+r.m.id+'">'+esc(r.m.name)+'</button><br>'+esc(r.issue??(credits(r.cost)+' · '+r.pretech+' pretech · '+modModes[r.mode]+' · '+r.effect))+'</div>').join(''):'')+
 (x.robots?'<p>'+x.robots+' basic robot crew × Cr 1,000 = '+credits(x.robotCost)+' · p. 96</p>':'')+
 '<h3>Draft history</h3><ol>'+ship.log.map(l=>'<li><strong>'+esc(l.action)+'</strong> <span class="hint">'+esc(l.detail)+'</span></li>').join('')+'</ol>',stable);
}
$('parts').addEventListener('change',e=>{
 const el=e.target;
 if(el.dataset.workshop!==undefined){
  const row=d().items[+el.dataset.workshop],old=row.workshopClass??null;
  const next=el.value===''?null:Number(el.value);
  if(next!==null&&next>hulls[d().hull].cl){el.value=old??'';status('That workshop does not fit this hull.');return}
  if(next!==old){if(next===null)delete row.workshopClass;else row.workshopClass=next;record('Resized workshop',change(CLASSES[old]??'Hull size',CLASSES[next]??'Hull size')+' · p. 100',true)}
  return;
 }
 const [k]=['qty','ammo','price'].filter(k=>el.dataset[k]!==undefined);if(!k)return;
 const x=d().items[+el.dataset[k]];if(!x)return;
 const n=k==='price'&&!el.value?null:integer(el,k==='qty'?5000:k==='ammo'?100000:1e9);
 if((n===null&&!(k==='price'&&!el.value))||(k==='qty'&&n<1)){el.value=x[k]??'';status('Enter a whole number within the allowed range.');return}
 const old=x[k]??(k==='price'?null:k==='ammo'?(calculate(d()).rows[+el.dataset[k]]?.rounds??0):0);x[k]=n;
 if(old!==n)record('Changed '+k+' for '+parts[x.id].name,change(old??'default',n??'default'),true);
 const replacement=$('parts').querySelector('[data-'+k+'="'+el.dataset[k]+'"]');if(replacement&&document.activeElement===document.body)replacement.focus();
});
$('mods').addEventListener('change',e=>{
 const el=e.target,k=el.dataset.modField;if(!k)return;
 const r=d().mods[+el.dataset.modIndex],m=modById[r?.id];if(!m)return;
 const value=k==='mode'?el.value:k==='target'?(el.value===''?null:Number(el.value)):integer(el,k==='amount'?m.max:4);
 if((k==='amount'||k==='fix')&&(!value||value<1)){el.value=r[k];status('Choose a whole number within the allowed range.');return}
 if(value!==r[k]){const old=r[k];r[k]=value;
  const show=v=>k==='target'?(parts[d().items[v]?.id]?.name??'none'):k==='mode'?modModes[v]:v;
  record('Changed '+k+' for '+m.name,change(show(old),show(value))+' · pp. 108–109',true)}
});
document.addEventListener('click',e=>{
 const button=e.target.closest('button');if(!button)return;
 if(button.dataset.removeMod!==undefined){const [m]=d().mods.splice(+button.dataset.removeMod,1);if(m)record('Removed '+modById[m.id].name,'Ship modification removed · p. 109');return}
 if(button.dataset.rulemod){const m=modById[button.dataset.rulemod];openRule(m.name,m.summary+' Retrofit: Fix-'+m.fix+' minimum; '+m.percent+'% of bare hull cost. A retrofit needs Maintenance; a rebuilt hull pays five times the price and twice the pretech requirement but does not need a mod Maintenance slot.','108–109');return}
 if(button.dataset.remove!==undefined){const r=removeComponent(d(),+button.dataset.remove);if(r)record('Removed '+parts[r.id].name,r.qty+' removed');return}
 if(button.dataset.help){const [s,p]=help[button.dataset.help];openRule(button.querySelector('small')?.textContent??'Hull rules',s,p);return}
 if(button.dataset.component){
  const p=parts[button.dataset.component],h=hulls[d().hull],row=d().items[+button.dataset.line],
   t=componentTerms(p,h,{workshopClass:row?.workshopClass??null});
  let s=summaries[p.id]??(p.id.match(/^drive-([2-6])/)?'Choose only the final spike drive rating. Rating 4 or greater normally requires TL5.':p.damage?weaponRules(p):'Minimum hull: '+CLASSES[p.cl]+'.');
  s+=' Per unit on this hull: '+(t.unitCost===null?'GM-set price':credits(t.unitCost))+'; '+t.unitPower+' Power, '+t.unitMass+' Mass'+(p.hard?', '+p.hard+' hardpoint(s)':'')+'.';
  openRule(p.name,s,detailPages[p.id]??(isDrive(p.id)?'97–98':p.damage?'102–103':p.page));
 }
});
render();
