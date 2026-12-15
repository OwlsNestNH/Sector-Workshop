import {openStore as ships} from '../ships/store.mjs';
import * as shipEngine from '../ships/engine.mjs';
import {makeConsole,openStore,transition,importBackup,snapshotCrew,snapshotShip,stations,key} from './crew-engine.mjs';
const q=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const msg=(s='',bad=false)=>{q('console-status').textContent=s;q('console-status').dataset.level=bad?'error':'';};
const opt=(v,l)=>new Option(l,v);
const select=(el,pairs)=>{const prior=el.value;el.replaceChildren(...pairs.map(([v,l])=>opt(v,l)));if(pairs.some(([v])=>v===prior))el.value=prior;};
const E=globalThis.SWNEngine;
let store, current, shipDrafts={}, characterDrafts={};
const verify={station:['Station leads','pp. 114–117','The five combat departments are Captain, Bridge, Gunnery, Engineering, and Comms. Assign one lead to each department and leave extra crew Unassigned. This console records who is on duty; Command Points, reassignment timing, and the effects of actions are resolved at the table.'],
 hull:['Hull hit points','pp. 95, 115–117','This is the ship’s current HP. Apply the damage that gets through armor, or enter HP restored after resolving repairs. Changing HP here does not repair a disabled fitting or modify the design.'],
 fuel:['Spike-drill fuel','pp. 97, 110–111','Fuel is counted in full drill loads. A spike drill uses one load regardless of its length; Fuel Bunkers increase how many loads the ship carries. The console does not resolve navigation or deduct fuel automatically.'],
 hp:['Crew hit points','pp. 24, 52','Starting HP comes from your saved draft or manual entry. Track damage and recovery here. Zero HP is flagged for the table to resolve; the console does not automate stabilization, death, or healing.'],
 strain:['System Strain','pp. 5, 32','A character can usually accumulate System Strain up to their Constitution score. Track increases and recovery as they happen. No automatic nightly recovery or eligibility checks are applied.'],
 repair:['Damage and repairs','pp. 116–117','Track disabled systems, degraded drives, and jobs awaiting the crew. Completing a task changes the log only. Change hull HP separately if the repair restores HP.']};
function run(f){try{f()}catch(e){msg(e?.message||'That change could not be saved.',true);}}
function sources(){
 const sw=ships(localStorage).load();
 shipDrafts=sw.drafts;
 characterDrafts=globalThis.SWNDraftStore.open(localStorage,E.validateState).load().states;
 select(q('source-ship'),[['','Choose a ship'],...Object.entries(shipDrafts).map(([id,s])=>[id,s.name||shipEngine.calculate(s).h.name]),['sample:free-merchant','Example: Free Merchant']]);
 select(q('source-character'),[['',Object.keys(characterDrafts).length?'Choose a draft':'No saved character drafts'],...Object.entries(characterDrafts).map(([id,s])=>[id,s.identity.name.trim()||'Unnamed character'])]);
 q('add-draft').disabled=!Object.keys(characterDrafts).length;
}
function reload(prefer){
 const v=store.read();current=v.saves.find(x=>x.id===prefer)??v.saves.find(x=>x.id===v.active)??v.saves[0];
 select(q('saved'),v.saves.length?v.saves.map(x=>[x.id,x.name]):[['','No play consoles yet']]);
 q('saved').value=current?.id??'';q('saved').disabled=!current;render();
}
const ctrl=(k,id,label,value,max,rule)=>{const p=k+(id?'-'+id:'');return '<div class="meter"><div class="meter-line"><label for="'+p+'">'+esc(label)+'</label><button type="button" class="rule-link" data-help="'+rule+'" aria-label="'+esc(label)+' rules">Info</button></div>'+(max?'<div class="stepper"><button type="button" data-step="-1" data-target="'+p+'" '+(value===0?'disabled':'')+' aria-label="Decrease '+esc(label)+'">−</button><input type="number" id="'+p+'" min="0" max="'+max+'" step="1" value="'+value+'" data-meter="'+k+'" data-member="'+id+'"><button type="button" data-step="1" data-target="'+p+'" '+(value===max?'disabled':'')+' aria-label="Increase '+esc(label)+'">+</button><span>of '+max+'</span></div>':('<span class="muted">'+(k==='fuel'?'No spike-drill tank':'Not tracked')+'</span>'))+'</div>';};
function render(){
 const f=document.activeElement;
 const focusId=f?.id||null,focusStep=f?.dataset.step,focusTarget=f?.dataset.target;
 q('empty').hidden=Boolean(current);q('play').hidden=!current;q('backup').disabled=!current;
 if(!current)return;
 const {ship,crew,repairs}=current.body;
 q('ship-heading').textContent=current.name;
 q('ship-profile').textContent=[ship.name!==current.name?ship.name:'',ship.hull,ship.drive].filter(Boolean).join(' · ');
 q('ship-readout').innerHTML='<span class="chip">'+crew.length+' on roster · design range '+ship.minCrew+'–'+ship.maxCrew+'</span>';
 q('ship-stats').innerHTML=ctrl('ship-hp','','Hull HP',ship.hp,ship.maxHp,'hull')+ctrl('fuel','','Fuel loads',ship.fuel,ship.maxFuel,'fuel');
 q('crew-list').innerHTML=crew.length?crew.map(m=>'<article class="crew-row"><div class="topline"><div><h3>'+esc(m.name)+'</h3><span class="'+(m.hp===0?'alert':'muted')+'">'+(m.hp===0?'At zero HP':m.source?'From Character Creator':'Manual crew member')+'</span></div><label class="station-label">Station lead<select id="st-'+m.id+'" data-station="'+m.id+'">'+stations.map(role=>'<option'+(m.station===role?' selected':'')+(role!=='Unassigned'&&crew.some(x=>x.id!==m.id&&x.station===role)?' disabled':'')+'>'+role+'</option>').join('')+'</select></label><button class="button quiet" type="button" data-remove="'+m.id+'" aria-label="Remove '+esc(m.name)+'">Remove</button></div><div class="metrics">'+ctrl('crew-hp',m.id,m.name+' HP',m.hp,m.maxHp,'hp')+ctrl('strain',m.id,'System Strain',m.strain,m.maxStrain,'strain')+'</div></article>').join(''):'<p class="muted">No crew aboard yet.</p>';
 q('repair-list').innerHTML=repairs.length?repairs.map(r=>'<div class="repair-row '+(r.done?'done':'')+'"><label><input type="checkbox" id="r-'+r.id+'" data-repair="'+r.id+'" '+(r.done?'checked':'')+'><span>'+esc(r.label)+'</span></label></div>').join(''):'<p class="muted">No repairs logged.</p>';
 renderAudit();
 if(focusStep&&focusTarget){
  const successor=[...document.querySelectorAll('[data-step]')].find(b=>b.dataset.step===focusStep&&b.dataset.target===focusTarget);
  (successor?.disabled?q(focusTarget):successor)?.focus({preventScroll:true});
 }else if(focusId&&f!==q(focusId))q(focusId)?.focus({preventScroll:true});
}
function renderAudit(){
 q('audit-count').textContent='('+current.audit.length+')';q('undo').disabled=!current.undo.length;
 q('audit').innerHTML=current.audit.length?current.audit.toReversed().map(a=>'<li><time datetime="'+esc(a.at)+'">'+esc(new Date(a.at).toLocaleString())+'</time> · '+esc(a.note)+'</li>').join(''):'<li>No changes yet.</li>';
}
function paintMeter(i){
 // Numeric edits can commit on blur just before a different control is clicked.
 // Refresh only their dependent fields so that the intended click reaches its target.
 const d=i.dataset,m=current.body.crew.find(a=>a.id===d.member),h=current.body.ship;
 const val=d.meter==='fuel'?h.fuel:d.meter==='ship-hp'?h.hp:d.meter==='strain'?m.strain:m.hp;
 i.value=val;
 const row=i.closest('.stepper');
 row.querySelector('[data-step="-1"]').disabled=val===0;
 row.querySelector('[data-step="1"]').disabled=val===Number(i.max);
 if(d.meter==='crew-hp'){
  const tag=i.closest('.crew-row').querySelector('.topline > div > span');
  tag.className=val===0?'alert':'muted';
  tag.textContent=val===0?'At zero HP':m.source?'From Character Creator':'Manual crew member';
 }
 renderAudit();
}
function change(a,input=null){
 const n=transition(current,a);
 if(n!==current){current=store.save(n,current.rev);if(input)paintMeter(input);else render();msg(n.audit.at(-1)?.note||'Saved.');}
}
function listen(){
 q('saved').addEventListener('change',e=>run(()=>{store.select(e.target.value);reload(e.target.value);msg();}));
 q('new-console').addEventListener('submit',e=>{e.preventDefault();run(()=>{
  const v=q('source-ship').value, d=v==='sample:free-merchant'?shipEngine.template('free-merchant'):Object.hasOwn(shipDrafts,v)?shipDrafts[v]:null;
  if(!d)throw Error('Choose a ship first.');
  const n=store.save(makeConsole(snapshotShip(d,shipEngine,v),q('console-name').value));reload(n.id);q('console-name').value='';msg('Created '+n.name+'.');
 });});
 q('add-saved').addEventListener('submit',e=>{e.preventDefault();run(()=>{
  sources();const v=q('source-character').value;
  if(!Object.hasOwn(characterDrafts,v))throw Error('Choose a saved character in this browser.');
  change({type:'add',...snapshotCrew(characterDrafts[v],E,v)});
 });});
 q('add-manual').addEventListener('submit',e=>{e.preventDefault();run(()=>{
  const f=new FormData(e.target);change({type:'add',name:f.get('name'),maxHp:Number(f.get('hp')),maxStrain:Number(f.get('strain'))});e.target.reset();
 });});
 q('repair-form').addEventListener('submit',e=>{e.preventDefault();run(()=>{change({type:'repair-add',label:q('repair-label').value});q('repair-label').value='';});});
 q('undo').addEventListener('click',()=>run(()=>change({type:'undo'})));
 q('backup').addEventListener('click',()=>run(()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({format:'swn-crew-console',version:1,console:current},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=(current.name.replace(/[^a-z0-9]+/gi,'-').slice(0,55)||'SWN')+'-crew-console.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }));
 q('import').addEventListener('click',()=>q('file').click());
 q('file').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{if(f.size>3000000)throw Error('Backup is too large.');const n=store.save(importBackup(JSON.parse(await f.text())));reload(n.id);msg('Imported '+n.name+' as a separate console.');}catch(err){msg(err.message,true);}
 });
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.help){
   const v=verify[b.dataset.help];q('rule-title').textContent=v[0];q('rule-page').textContent=v[1];q('rule-body').textContent=v[2];q('rules').showModal();return;
  }
  if(b.dataset.step)run(()=>{const i=q(b.dataset.target);change({type:i.dataset.meter,id:i.dataset.member,value:Number(i.value)+Number(b.dataset.step)});});
  if(b.dataset.remove)run(()=>{const m=current.body.crew.find(x=>x.id===b.dataset.remove);if(m&&confirm('Remove '+m.name+' from this play console? The original character is unchanged.'))change({type:'remove',id:m.id});});
 });
 q('play').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.meter)e.target.blur();});
 q('play').addEventListener('change',e=>{
  const i=e.target,d=i.dataset;
  if(d.meter||d.station||d.repair)try{
   if(d.meter){if(i.value==='')throw Error('Enter a whole number.');change({type:d.meter,id:d.member,value:Number(i.value)},i);}
   if(d.station)change({type:'station',id:d.station,value:i.value});
   if(d.repair)change({type:'repair-toggle',id:d.repair});
  }catch(err){if(d.meter)paintMeter(i);else render();msg(err.message,true);}
 });
 window.addEventListener('storage',e=>run(()=>{
  if(e.key===key||e.key===null)reload(current?.id);
  if(e.key!==key)sources();
 }));
 window.addEventListener('focus',()=>run(()=>{const old=current?.rev;sources();const newer=store.read().saves.find(x=>x.id===current?.id);if(newer?.rev!==old)reload(current?.id);}));
}
run(()=>{store=openStore(localStorage);sources();reload();listen();});
