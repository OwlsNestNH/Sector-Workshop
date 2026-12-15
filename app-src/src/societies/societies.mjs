import {sections,tables} from './data.mjs';
import {newDraft,readDraft,edit,current,job,playerText} from './engine.mjs';
import {openStore,token} from './store.mjs';
const $=id=>document.getElementById(id);
const h=x=>String(x??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const status=s=>$('status').textContent=s;
const openSections=new Set(['Origins']);
let s,store=null,view,key,rev,opener,fieldTimer;
const fieldKeys=['name','world','situation','secret','briefing'];
let fieldsDirty=false;
function flushFields(updateUI=true){
 clearTimeout(fieldTimer);
 if(!fieldsDirty||!s)return;
 fieldsDirty=false;
 let next=s;
 for(const k of fieldKeys)if($(k).value.trim()!==next[k])next=edit(next,{type:'field',key:k,value:$(k).value});
 if(next===s)return;
 const saved=save(next);
 if(updateUI){picker();renderNotes();if(saved)status('Saved in this browser.');}
}

const tips={
 Origins:'Use the past to explain a current advantage or dispute. The prompts are original; use the printed page if you prefer the book’s own mapping.',
 Rulers:'Name who makes decisions, why others accept their rule, and what makes the arrangement fragile.',
 'The Ruled':'Decide what the people want, what they disagree about, and what leverage they have without the government.',
 Flavor:'Give the crew one thing they’ll notice on arrival and one local who might need outside help.'
};
function save(next){
 s=next;
 if(!store){status('Local storage unavailable. Export GM JSON before closing.');return false;}
 try{rev=store.save(rev?.id??key,s,rev);view=store.load();key=store.follow(view,rev)??key;store.select(key);return true;}
 catch(e){status(e.message);return false;}
}
function select(next,k){
 if(k){s=next;key=k;rev=view.versions[k];try{store.select(key);}catch(e){status(e.message);}}
 else{rev=null;key=token();save(next);}
 fieldsDirty=false;clearTimeout(fieldTimer);
 for(const f of fieldKeys)$(f).value=s[f];render();
}
function handle(a,redraw=true){
 try{flushFields(false);const next=edit(s,a);const saved=save(next);
  if(redraw)render();else{picker();renderNotes();}
  if(saved)status('Saved in this browser.');return true;
 }catch(e){status(e.message);return false;}
}
function picker(){
 const map=view?.drafts??{[key]:s};
 $('draft').innerHTML=Object.entries(map).map(([k,v])=>'<option value="'+h(k)+'">'+h((v.name||'Unnamed society')+(view?.alternates.has(k)?' (alternate copy)':''))+'</option>').join('');
 if(Object.hasOwn(map,key))$('draft').value=key;
}
function renderNotes(){
 const j=job(s);
 $('hook').innerHTML=(j.patron?'<p><strong>Contact:</strong> '+h(j.patron)+'</p>':'')+
  (j.pressure?'<p><strong>Pressure:</strong> '+h(j.pressure)+'</p>':'')+(j.advantage?'<p><strong>Local leverage:</strong> '+h(j.advantage)+'</p>':'')+
  (j.place?'<p><strong>Place or resource:</strong> '+h(j.place)+'</p>':'')+
  (j.prompt?'<p class="hint">'+h(j.prompt)+'</p>':'<p class="hint">Roll a possible patron and a pressure to start the job outline.</p>');
 $('audit').innerHTML=s.audit.length?'<ol>'+[...s.audit].reverse().map(x=>'<li>'+h(x.detail)+' · <small>'+h(x.at)+'</small></li>').join('')+'</ol>':'<p class="hint">No rolls or edits yet.</p>';
}
function render(){
 picker();renderNotes();
 $('groups').innerHTML=sections.map(g=>'<details data-group="'+h(g.name)+'" class="card"'+(openSections.has(g.name)?' open':'')+'><summary>'+h(g.name)+' · '+g.rows.filter(t=>current(s.rows[t.id],t)).length+'/6</summary><div class="detail-content">'+
  '<p><button type="button" class="button quiet" data-section="'+h(g.name)+'">Roll '+h(g.name)+'</button> <button type="button" class="inline" data-help="'+h(g.name)+'">p. '+g.page+'</button></p>'+
  g.rows.map(t=>{const r=s.rows[t.id],v=current(r,t);return '<div class="prompt"><strong>'+h(t.label)+'</strong><p>'+h(v||'Not rolled')+(r.die!==null?' <small>· d'+t.sides+' = '+r.die+'</small>':'')+'</p><div class="controls">'+
  '<button type="button" class="button quiet" data-roll="'+t.id+'" aria-label="Roll '+h(t.label)+'" '+(r.locked?'disabled':'')+'>Roll d'+t.sides+'</button>'+
  '<label class="field">Enter d'+t.sides+'<input type="number" min="1" max="'+t.sides+'" step="1" data-manual="'+t.id+'" aria-label="Manual roll for '+h(t.label)+'" '+(r.locked?'disabled':'')+'></label>'+
  '<button type="button" class="button quiet" data-set="'+t.id+'" aria-label="Record roll for '+h(t.label)+'" '+(r.locked?'disabled':'')+'>Record</button>'+
  '<label class="lock"><input type="checkbox" data-lock="'+t.id+'" aria-label="Lock '+h(t.label)+'" '+(r.locked?'checked':'')+'> Lock</label></div>'+
  '<label class="field">GM override<input maxlength="300" data-choice="'+t.id+'" value="'+h(r.choice)+'" '+(r.locked?'disabled':'')+'></label></div>';}).join('')+
  '</div></details>').join('');
}
function download(name,value,mime){
 const url=URL.createObjectURL(new Blob([value],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
}
const base=()=>s.name.replace(/[^a-z0-9-]+/ig,'-').replace(/^-|-$/g,'')||'Society';
$('new').onclick=()=>{flushFields(false);select(newDraft());};
$('all').onclick=()=>handle({type:'all'});
$('draft').onchange=()=>{const k=$('draft').value;flushFields(false);if(view?.drafts[k])select(view.drafts[k],k);};
$('export').onclick=()=>{flushFields();download(base()+'-GM.json',JSON.stringify({draft:s},null,2),'application/json');};
$('player').onclick=()=>{flushFields();download(base()+'-Players.txt',playerText(s),'text/plain');};
$('import').onclick=()=>{flushFields();$('file').click();};
$('file').onchange=async()=>{try{const f=$('file').files[0];if(!f)return;if(f.size>2_000_000)throw Error('Import must be under 2 MB.');select(readDraft(JSON.parse(await f.text())));status('Imported as a separate society.');}catch(e){status(e.message);}finally{$('file').value='';}};
$('close').onclick=()=>$('rules').close();$('rules').addEventListener('close',()=>opener?.focus());
document.addEventListener('toggle',e=>{const n=e.target;if(n.dataset.group){if(n.open)openSections.add(n.dataset.group);else openSections.delete(n.dataset.group);}},true);
document.addEventListener('input',e=>{
 if(e.target.dataset.field){fieldsDirty=true;clearTimeout(fieldTimer);fieldTimer=setTimeout(flushFields,250);}
});
window.addEventListener('pagehide',()=>flushFields(false));
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.dataset.field){fieldsDirty=true;flushFields();}
 if(t.dataset.lock){const k=t.dataset.lock;handle({type:'lock',key:k,value:t.checked});document.querySelector('[data-lock="'+k+'"]')?.focus();}
 if(t.dataset.choice){
  if(handle({type:'choice',key:t.dataset.choice,value:t.value},false)){
   const row=t.closest('.prompt'),r=s.rows[t.dataset.choice],p=tables[t.dataset.choice];
   row.querySelector('p').textContent=(current(r,p)||'Not rolled')+(r.die!==null?' · d'+p.sides+' = '+r.die:'');
  }
 }
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.help){const n=b.dataset.help;$('rule-title').textContent=n+' · p. '+sections.find(s=>s.name===n).page;$('rule-text').textContent=tips[n];opener=b;$('rules').showModal();}
 if(b.dataset.section){const k=b.dataset.section;openSections.add(k);handle({type:'section',key:k});[...document.querySelectorAll('[data-section]')].find(x=>x.dataset.section===k)?.focus();}
 if(b.dataset.roll){const k=b.dataset.roll;handle({type:'roll',key:k});document.querySelector('[data-roll="'+k+'"]')?.focus();}
 if(b.dataset.set){const k=b.dataset.set;const v=Number(document.querySelector('[data-manual="'+k+'"]').value);if(handle({type:'manual',key:k,value:v}))document.querySelector('[data-manual="'+k+'"]')?.focus();}
});
window.addEventListener('storage',e=>{if(store?.watch(e.key)){try{view=store.load();key=store.follow(view,rev)??key;picker();}catch(x){status(x.message);}}});
try{store=openStore(localStorage);view=store.load();}catch(e){store=null;status(e.message);}
if(view?.active)select(view.drafts[view.active],view.active);else select(newDraft());
