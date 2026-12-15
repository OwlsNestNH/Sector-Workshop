import {getSector,writeSector,sectorArgs,sectorLink} from '../sectors/sector-store.mjs';
import {boundWorld,pullProfile,pushProfile} from '../sectors/sector-world-bridge.mjs';
import {profileKey} from '../sectors/sector-engine.mjs';
import {briefingFragment} from './briefing-share.mjs';
import {tags,stats,job} from './world-data.mjs';
import {fields,worldFields,jobFields,newDraft,spec,apply,diceFor,randomRolls,worldHooks,warnings,outline,playerText,gmText,publicPitch} from './world-engine.mjs';
import {makeId,readSaved,save,importCopy} from './world-store.mjs';

const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const storage=localStorage;
const loc=sectorArgs(location.href);
const choices=readSaved(storage);
const incoming=getSector(storage,loc.sector);
const mapWorld=incoming?.state.systems.find(w=>w.id===loc.world);
let warning='';
let saved=loc.world?choices.find(r=>r.state.id===loc.world)??null:choices[0]??null;
let s=saved?.state??newDraft(makeId());
if(loc.world){
 try{
  if(!mapWorld)throw Error('This system is not in a sector saved in this browser.');
  s=boundWorld(incoming.state,mapWorld,saved?.state);
 }catch(e){warning=e.message;s=newDraft(makeId());saved=null;}
}

let pending=null, linkBrief=null;
const dialog=$('physical');
const helps={
 tags:['Two world tags','132','Choose or roll two distinct tags. The tag names and d100 numbers match the core book. The brief hooks here are original prompts for combining the tags.'],
 jobs:['Problem, person, place','173–175','Give the crew a situation they can change, someone who brings them in, and a concrete place to go. Link the job to both world tags or a consequence from earlier play.'],
 ...Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,[v.name,v.page,v.desc]])),
 ...Object.fromEntries(Object.entries(job).map(([k,v])=>[k,[v.name,v.page,'This is an original d8 prompt row, inspired by the adventure outline and world ingredients in the cited pages. Choose, roll, or edit the result. Rewards are suggestions, not a rule.']]))
};
const status=(m,bad=false)=>{$('status').textContent=m;$('status').classList.toggle('error',bad);};
function store(next,msg,refresh=true){
 const r=save(storage,next,saved?.state.id===next.id?saved.rev:null);
 s=r.state;saved=r;
 if(msg||r.conflict)status(r.conflict?'This draft changed in another tab. Your edits are in a separate copy.':msg);
 invalidateLink();
 if(refresh||r.conflict){updateAddress();render();}else{summaries();updateSaved();}
}
function updateSaved(){
 const list=readSaved(storage);
 const has=list.some(r=>r.state.id===s.id);
 $('saved').innerHTML=(has?'':'<option value="'+esc(s.id)+'">New unsaved world</option>')+
  list.map(r=>'<option value="'+esc(r.state.id)+'"'+(r.state.id===s.id?' selected':'')+'>'+esc((r.state.name||'Unnamed world')+(r.state.title?' · '+r.state.title:''))+'</option>').join('');
}
function setValue(el,v){if(el.value!==v)el.value=v;}
function row(k){
 const d=spec(k), r=s.rows[k],isTag=k.startsWith('tag'),sibling=s.rows[k==='tag1'?'tag2':'tag1']?.value;
 const disabled=r.locked?' disabled':'';
 const chosen=isTag?tags.find(t=>t.face===r.value):null;
 const input=isTag?'<select class="value" id="row-'+k+'" data-tag="'+k+'"'+disabled+'><option value="">Pick or roll a tag</option>'+tags.map(t=>'<option value="'+t.face+'"'+(r.value===t.face?' selected':'')+(sibling===t.face?' disabled':'')+'>'+esc((t.face===100?'00':String(t.face).padStart(2,'0'))+' · '+t.name)+'</option>').join('')+'</select>':
  '<input class="value" id="row-'+k+'" data-row="'+k+'" maxlength="600" list="choices-'+k+'" placeholder="Choose, type, or roll" value="'+esc(r.value)+'"'+disabled+'><datalist id="choices-'+k+'">'+[...new Set(d.table??d.values)].map(v=>'<option value="'+esc(v)+'"></option>').join('')+'</datalist>';
 const help=isTag?'tags':k;
 return '<div class="roll-row"><div class="row-label"><label for="row-'+k+'">'+esc(d.name)+'</label> <button type="button" data-help="'+help+'" class="ref" aria-label="Rules: '+esc(d.name)+'">ⓘ '+esc(d.page)+'</button></div>'+
  input+'<div class="controls"><button type="button" data-roll="'+k+'" aria-label="Roll '+esc(d.name)+'"'+disabled+'>Roll</button>'+
  '<button type="button" data-lock="'+k+'" aria-label="Lock '+esc(d.name)+'" aria-pressed="'+r.locked+'"'+(!r.value?' disabled':'')+'>'+(r.locked?'Locked':'Lock')+'</button></div>'+
  (chosen?'<p class="anchor">Prep hook: '+esc(chosen.hook)+'.</p>':'')+'</div>';
}
function summaries(){
 const o=outline(s);
 $('outline').innerHTML='<h2>'+esc(o.title)+'</h2><p class="muted">'+esc(o.world)+'</p>'+
  (o.objective?'<p><strong>Job:</strong> '+esc(o.objective)+'.</p>':'<p class="inline-note">Pick a world and roll the job rows, or choose what you want to keep.</p>')+
  (o.entry?'<p><strong>Opening:</strong> '+esc(o.entry)+'</p>':'')+
  (s.rows.complication.value?'<p><strong>Complication:</strong> '+esc(s.rows.complication.value)+'</p>':'')+
  (s.rows.reward.value?'<p><strong>Reward:</strong> '+esc(s.rows.reward.value)+'</p>':'')+
  (o.consequence?'<p><strong>If nobody takes the job:</strong> '+esc(o.consequence)+'</p>':'')+
  '<p class="hint">'+esc(o.stakes)+'</p>'+(s.incident?'<p class="hint"><strong>Campaign callback:</strong> '+esc(s.incident)+'</p>':'');
 $('audit').innerHTML=s.audit.length?'<ol class="turnlog" reversed start="'+s.audit.length+'">'+s.audit.slice().reverse().map(a=>'<li><strong>'+esc(helps[a.key]?.[0]??(a.key.startsWith('tag')?spec(a.key).name:a.key))+'</strong> · '+esc(a.kind)+(a.dice?' ['+a.dice.join(' + ')+']':'')+(a.rerolls?' (rerolled duplicate '+a.rerolls.join(', ')+')':'')+' → '+esc(a.result||'cleared')+(a.page?' · p. '+esc(a.page):'')+'</li>').join('')+'</ol>':'<p class="hint">Roll, choose, or lock a result to start the audit.</p>';
 $('worldAlerts').innerHTML=warnings(s).map(m=>'<p class="inline-note hint">'+esc(m)+'</p>').join('');
}
function render(){
 renderSector();invalidateLink();updateSaved();$('worldRows').innerHTML=worldFields.map(row).join('');$('jobRows').innerHTML=jobFields.map(row).join('');
 for(const el of document.querySelectorAll('[data-text]'))setValue(el,s[el.dataset.text]);
 summaries();
}
function die(sides){
 let x;const limit=Math.floor(4294967296/sides)*sides;
 do{x=crypto.getRandomValues(new Uint32Array(1))[0];}while(x>=limit);return 1+x%sides;
}
function rolling(keys){
 const eligible=diceFor(keys,s);
 if(!eligible.length)throw Error('Every selected row is locked.');
 if($('mode').value==='manual'){
  pending=keys;
  $('diceError').textContent='';
  $('diceRows').innerHTML=eligible.map(d=>'<div class="dice-row"><span class="locator-label">'+esc(d.name)+'</span>'+Array.from({length:d.n},(_,i)=>'<label>d'+d.sides+(d.n===2?' · die '+(i+1):'')+'<input inputmode="numeric" name="'+d.key+'-'+i+'" aria-label="'+esc(d.name)+' die '+(i+1)+'" required maxlength="3" pattern="[0-9]+"></label>').join('')+'</div>').join('');
  dialog.showModal();return;
 }
 const out=randomRolls(keys,s,die);
 store(apply(s,{type:'roll',mode:'digital',keys,...out}),'Rolled '+eligible.length+' unlocked '+(eligible.length===1?'row.':'rows.'));
}
$('physical-form').addEventListener('submit',e=>{
 e.preventDefault();
 try{
  const d=new FormData(e.currentTarget);
  const rolls=Object.fromEntries(diceFor(pending,s).map(q=>[q.key,Array.from({length:q.n},(_,i)=>{
   const v=d.get(q.key+'-'+i);return q.sides===100&&v==='00'?100:Number(v);
  })]));
  const next=apply(s,{type:'roll',keys:pending,mode:'manual',rolls});dialog.close();pending=null;store(next,'Physical rolls recorded.');
 }catch(e){$('diceError').textContent=e.message;}
});
$('cancel').onclick=()=>{dialog.close();pending=null;};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 try{
  if(b.dataset.help){const [name,page,copy]=helps[b.dataset.help];$('help-title').textContent=name;$('help-page').textContent='PRINTED RULEBOOK · '+page;$('help-copy').textContent=copy;$('help').showModal();return;}
  if(b.dataset.roll){const key=b.dataset.roll;rolling(key==='world'?worldFields:key==='job'?jobFields:[key]);return;}
  if(b.dataset.lock){store(apply(s,{type:'lock',key:b.dataset.lock}),s.rows[b.dataset.lock].locked?'Row unlocked.':'Row locked.');return;}
 }catch(e){status(e.message,true);}
});
document.addEventListener('change',e=>{
 const t=e.target,k=t.dataset.tag??t.dataset.row;
 if(!k)return;
 try{
  store(apply(s,{type:'set',key:k,value:t.dataset.tag&&t.value?Number(t.value):t.value}),null,!!t.dataset.tag);
  const lock=document.querySelector('[data-lock="'+k+'"]');if(lock)lock.disabled=!s.rows[k].value;
 }catch(e){status(e.message,true);render();}
});
document.addEventListener('input',e=>{
 const t=e.target,k=t.dataset.text;if(!k)return;
 try{
  // Save text immediately; keep typing focus. Only discrete field edits belong to the roll audit.
  const state={...s,[k]:t.value};store(state,null,false);
 }catch(e){status('Draft not saved: '+e.message,true);}
});
$('saved').onchange=e=>{const r=readSaved(storage).find(x=>x.state.id===e.target.value);if(r){saved=r;s=r.state;updateAddress();render();status('Opened '+(s.name||'unnamed world')+'.');}};
$('new').onclick=()=>{try{store(newDraft(makeId()),'New world created. Other drafts remain saved.');}catch(e){status(e.message,true);}};
$('example').onclick=()=>{
 try{
  let n=newDraft(makeId());n.name='Tern Harbor';n.title='A berth no one can claim';n.worldNote='The old customs basins are shared by surface cities and a ring of floating wards.';
  const choose=(key,value)=>n=apply(n,{type:'set',key,value});
  choose('tag1',80);choose('tag2',92);choose('air','Breathable');choose('temperature','Variable warm');choose('biosphere','Human-compatible');choose('population','Several million');choose('tech','TL4 · Postech');
  for(const [key,index] of Object.entries({patron:0,objective:2,opposition:2,object:1,place:6,complication:0,reward:1}))choose(key,job[key].values[index]);
  store(n,'Loaded a separate example world. Lock what you like and reroll the rest.');
 }catch(e){status(e.message,true);}
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>1500000)throw Error('Backup file is too large.');store(importCopy(await f.text(),makeId()),'Imported as a new draft.');}catch(e){status(e.message,true);}};
function download(name,data,mime){
 const a=document.createElement('a');const u=URL.createObjectURL(new Blob([data],{type:mime}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
}
$('gm').onclick=()=>download('SWN job - GM ONLY.txt',gmText(s),'text/plain');
$('backup').onclick=()=>download('SWN world and job - GM ONLY.json',JSON.stringify(s,null,2),'application/json');
$('starter').onclick=()=>{
 const pitch=publicPitch(s);if(!pitch){status('Fill in a world or a job before inserting a pitch.',true);return;}
 try{store(apply(s,{type:'text',key:'brief',value:[s.brief.trim(),pitch].filter(Boolean).join('\n\n')}),'Starter pitch inserted for review.');document.querySelector('[data-text="brief"]').focus();}catch(e){status(e.message,true);}
};
$('player').onclick=()=>{if(!s.brief.trim()){status('Write or insert a player briefing first.',true);return;}download('SWN player job briefing.txt',playerText(s),'text/plain');};
function shareStatus(text,err=false){
 $('shareStatus').textContent=text;$('shareStatus').classList.toggle('error',err);
}
function invalidateLink(){
 if(linkBrief===null||linkBrief===s.brief.trim())return;
 linkBrief=null;$('shareResult').hidden=true;$('shareUrl').value='';$('previewLink').removeAttribute('href');
 shareStatus('Briefing changed. Create a new link to share this version.');
}
$('makeLink').onclick=()=>{
 try{
  const u=new URL('./player-briefing.html',location.href);
  u.hash=briefingFragment(s.brief);
  linkBrief=s.brief.trim();$('shareUrl').value=u.href;$('previewLink').href=u.href;
  $('shareResult').hidden=false;
  shareStatus(u.href.length>1950?'Link ready. Some chat apps may not accept a link this long; share the text file if needed.':'Link ready. Open the player page to review it, then copy the link.');
 }catch(e){shareStatus(e.message,true);}
};
$('shareUrl').onclick=()=>$('shareUrl').select();
$('copyLink').onclick=async()=>{
 const text=$('shareUrl').value;if(!text||linkBrief!==s.brief.trim())return;
 try{
  await navigator.clipboard.writeText(text);
  if($('shareUrl').value===text)shareStatus('Player link copied.');
 }catch{
  if($('shareUrl').value===text){$('shareUrl').focus();$('shareUrl').select();shareStatus('Link selected. Press Ctrl+C or Command+C to copy.');}
 }
};
function updateAddress(){
 const url=s.sectorBinding?sectorLink('worlds.html',s.sectorBinding.sector,s.id):'worlds.html';history.replaceState(null,'',url);
}
function renderSector(){
 const area=$('sector-link'),binding=s.sectorBinding;
 area.hidden=!binding;if(!binding)return;
 const r=getSector(storage,binding.sector),w=r?.state.systems.find(x=>x.id===s.id);
 if(!w){area.innerHTML='<p>Linked system is missing from the map. Your local job draft is still available.</p>';return;}
 const changed=profileKey(w)!==binding.base;
 area.innerHTML='<p><strong>Linked sector:</strong> '+esc(r.state.name)+' · '+esc(w.name)+'</p>'+
  '<p class="hint">'+(changed?'The map profile changed. Pull it before sending new changes.':w.locked?'System is locked on the map. Unlock it there before sending updates.':'Only the name, two tags and world profile sync. Job, GM notes and player briefing stay here.')+'</p>'+
  '<div class="buttons"><a class="button quiet" href="'+esc(sectorLink('sectors.html',r.state.id,w.id))+'">Open sector map</a>'+
  '<button type="button" id="pull-map">Pull world profile from map</button>'+
  '<button type="button" id="push-map" '+(changed||w.locked?'disabled':'')+'>Send world profile to map</button></div>';
}
function currentMap(){
 const r=getSector(storage,s.sectorBinding?.sector),w=r?.state.systems.find(x=>x.id===s.id);
 if(!w)throw Error('The linked map system is missing in this browser.');
 return {r,w};
}
document.addEventListener('click',e=>{
 const k=e.target.closest('button')?.id;
 if(!['pull-map','push-map'].includes(k))return;
 try{
  const {r,w}=currentMap();
  if(k==='pull-map'){
   if(confirm('Replace this draft’s world name, tags and environment with the map profile? The job and notes stay as they are.'))store(pullProfile(s,r.state,w),'Pulled the map profile. The job and notes were kept.');
  }else{
   const latest=readSaved(storage).find(entry=>entry.state.id===s.id);
   if(latest&&latest.rev!==saved?.rev)throw Error('This world draft changed in another tab. Reopen it before syncing.');
   const out=pushProfile(s,r.state);writeSector(storage,out.nextSector,r.rev);store(out.next,'World profile sent to the sector map. The job and notes were not sent.');
  }
 }catch(e){status(e.message,true);renderSector();}
});
render();

if(warning)status(warning,true);
