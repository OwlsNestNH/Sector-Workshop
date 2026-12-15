import {hulls,kit,stock} from './data.mjs';
import {newDraft,readDraft,edit,compute,quote,sizeCheck} from './engine.mjs';
import {openStore,token} from './store.mjs';
const $=s=>document.getElementById(s);
const h=x=>String(x??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const cr=n=>n.toLocaleString('en-US')+' cr';
const option=(v,label=v)=>'<option value="'+h(v)+'">'+h(label)+'</option>';
const hint=(key,label)=>'<button type="button" class="inline" data-help="'+h(key)+'">'+h(label)+'</button>';
let store=null,view,selected='',rev=null,d=null,m=null,deleting=null,focusBack=null;
const status=x=>$('status').textContent=x;
function fail(e){status(e.message||'That edit could not be completed.');}
function sync(){
 if(!store)return;
 view=store.load();
 selected=store.follow(view,rev)??selected;
}
function save(next){
 d=next;
 if(!store){status('Local storage unavailable. Export JSON to preserve this draft.');return;}
 try{rev=store.save(rev?.id??selected,d,rev);sync();store.select(selected);}
 catch(e){status(e.message||'Save failed. Export JSON to keep your work.');}
}
function open(next,key){
 if(key){d=next;selected=key;rev=view?.versions[key]??null;try{store?.select(key);}catch(e){fail(e)}}
 else{rev=null;selected=token();save(next);}
 render();
}
function change(action,rerender=true){
 try{save(edit(d,action));if(rerender)render();return true;}catch(e){fail(e);return false;}
}
const sections={
 Cost:['Hull price plus each component. Fittings and defenses cost 1×, 3× or 6× their base rate on Suit, Light and Heavy hulls. Weapons are not class-scaled in the weapon table.','pp. 304–309'],
 Power:['Available Power minus installation demand. Only marked requirements scale 1×/2×/4× with hull size. A negative total is over capacity.','pp. 304–307'],
 Mass:['Free Mass minus installation demand. Only marked requirements scale 1×/2×/4× with hull size.','pp. 304–307'],
 Hardpoints:['Weapons use hardpoints as listed; fittings and defenses use none. Separate guns may take separate mounts.','pp. 304, 309'],
 Speed:['Suit Speed converts to meters per round at ×10; Light and Heavy at ×20. The ECM speed penalty is permanent; pilot-triggered boosts stay out of this budget.','pp. 302, 307'],
 Armor:['Armor reduces eligible damage and is separate from Armor Class. Suit armor does not apply to Heavy weapons; Light and Heavy are normally immune to non-Heavy attacks.','pp. 302–304'],
 AC:['The target number to hit this mech. The Augmented ECM bonus applies only against vehicles and mechs.','pp. 302, 307'],
 HP:['Maximum hull integrity. Redundant Systems Buffer adds 20 HP. Damage and pilot survival are resolved in play.','pp. 302, 307'],
 Maintenance:['After 24 active hours, delayed servicing adds penalties. Parked time does not count. Supply costs and field requirements depend on chassis class.','pp. 303–304']
};
function preview(){
 const p=kit[$('part').value];
 if(!p){$('preview').textContent='Choose a component.';$('add').disabled=true;return;}
 const q=quote(p,m.h),fit=sizeCheck(p,m.h);
 $('preview').textContent=p.name+' · '+cr(q.cost)+' · '+q.power+' Power · '+q.mass+' Mass'+(q.hard?' · '+q.hard+' hardpoints':'')+' · p. '+p.page+(fit?' · '+fit:'');
 $('add').disabled=Boolean(fit);
}
function refreshCatalog(wanted){
 $('part').innerHTML=Object.values(kit).filter(p=>p.kind===$('kind').value).map(p=>option(p.name,p.name+(sizeCheck(p,m.h)?' (not compatible)':''))).join('');
 if([...$('part').options].some(o=>o.value===wanted))$('part').value=wanted;
 preview();
}
function picker(){
 $('draft').innerHTML=(view?Object.entries(view.drafts):[[selected,d]]).map(([k,v])=>option(k,(v.name||'Untitled')+' · '+v.hull+(view?.alternates.has(k)?' (alternate copy)':''))).join('');
 if([...$('draft').options].some(x=>x.value===selected))$('draft').value=selected;
}
function render(keepRows=false){
 m=compute(d);const {h:base,free,rows}=m;
 $('name').value=d.name;$('hull').value=d.hull;$('budget').value=d.budget??'';
 picker();refreshCatalog($('part').value);
 if(!keepRows)$('parts').innerHTML=rows.length?rows.map(({line,p,q,fit})=>'<div class="part" data-row-id="'+h(line.id)+'"><div class="description"><strong>'+hint('p:'+p.name,p.name)+'</strong><span class="mini">'+h(cr(q.cost)+' · '+q.power+' Power · '+q.mass+' Mass · '+q.hard+' hardpoints'+(fit?' · '+fit:''))+'</span></div>'+
  (p.tag==='repeat'?'<label class="field">Quantity<input type="number" min="1" max="99" value="'+line.qty+'" data-edit="qty" data-id="'+h(line.id)+'"></label>':'')+
  (p.tag==='tl4'?'<label><input type="checkbox" data-edit="tl4" data-id="'+h(line.id)+'" '+(line.tl4?'checked':'')+'> TL4 upgrade</label>':'')+
  (q.pretech?'<label class="field">Pretech price (cr)<input type="number" min="500000" max="1000000000" step="1" value="'+(line.price??500000)+'" data-edit="price" data-id="'+h(line.id)+'"></label>':'')+
  '<button type="button" data-remove="'+h(line.id)+'" aria-label="Remove '+h(p.name)+'">Remove</button></div>').join(''):'<p class="hint">No components installed.</p>';
 if(keepRows)for(const {line,q,fit} of rows){
  const el=[...$('parts').children].find(n=>n.dataset.rowId===line.id);
  if(el)el.querySelector('.mini').textContent=cr(q.cost)+' · '+q.power+' Power · '+q.mass+' Mass · '+q.hard+' hardpoints'+(fit?' · '+fit:'');
 }
 const tiles=[['Cost',cr(m.cost),d.budget!==null&&m.cost>d.budget],['Power',free.power+' / '+base.power+' free',free.power<0],
  ['Mass',free.mass+' / '+base.mass+' free',free.mass<0],['Hardpoints',free.hard+' / '+base.hard+' free',free.hard<0],
  ['Speed',m.speed+' · '+m.move+' m/round'],['Armor',String(base.armor)],['AC',base.ac+(m.acBonus?' / '+(base.ac+m.acBonus)+' vs vehicles':'')],
  ['HP',String(m.hp)],['Maintenance',cr(base.maint)+' / cycle']];
 const notes=[...(base.size===0?['Armor applies to non-Heavy damage.']:['Normally immune to non-Heavy attacks.']),
  ...(m.cargo?[m.cargo.toLocaleString('en-US')+' kg protected cargo.']:[]),...(m.ap?['Incoming conventional AP reduction: '+m.ap+'.']:[]),
  ...(m.psiArmor+m.psiConditional?['Psi Armor: '+m.psiArmor+(m.psiConditional?' plus '+m.psiConditional+' with active Neural Static Generator.':'.')]:[]),
  ...(m.maintLoads?['Integral Maintenance: 30 minutes downtime; storage for '+m.maintLoads+' loads.']:[]),
  'Repair supplies: '+cr(m.repair)+' per hull HP.'];
 const diffs=m.stockDiff.map(x=>x.note??(x.field==='cost'?'Cost':x.field[0].toUpperCase()+x.field.slice(1)+' free')+': printed '+(x.field==='cost'?cr(x.printed):x.printed)+'; standard tables '+(x.field==='cost'?cr(x.table):x.table)+'.');
 $('live').innerHTML='<p class="eyebrow">LIVE MECH SHEET</p><h2>'+h(d.name||'Untitled mech')+'</h2><p>'+h(base.name)+(base.psi?' · Psitech-capable':'')+'</p>'+
  '<div class="nums">'+tiles.map(([k,v,b])=>'<button type="button" data-help="'+k+'" class="tile'+(b?' bad':'')+'"><strong>'+h(v)+'</strong><small>'+h(k)+'</small></button>').join('')+'</div>'+
  (m.errors.length?'<p class="alert"><strong>Needs changes</strong></p><ul>'+m.errors.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul>':'<p>Within construction limits.</p>')+
  (m.warnings.length?'<ul>'+m.warnings.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul>':'')+
  '<h3>Loadout</h3><ul>'+rows.map(({line,p,q})=>'<li>'+h((line.qty>1?line.qty+' × ':'')+(line.tl4?'TL4 ':'')+p.name)+(q.damage?' · '+h(q.damage+' · '+p.range):'')+'</li>').join('')+
  '<li>Improvised melee (not mounted): '+h(m.improvised)+'</li></ul><ul>'+notes.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul>'+
  (diffs.length?'<section class="book"><h3>Stock design notes</h3><p>Original template figures compared with the component tables. Your installed parts were not changed.</p><ul>'+diffs.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul></section>':'');
 $('audit').innerHTML='<p>Hull: '+h(cr(base.cost))+' · p. 304</p>'+rows.map(({p,q})=>'<div class="audit-row"><strong>'+h(p.name)+'</strong><div>'+h(q.arithmetic)+' · '+q.power+' Power · '+q.mass+' Mass · '+q.hard+' hardpoints · '+hint('p:'+p.name,'p. '+p.page)+'</div></div>').join('')+
 '<p><strong>Total:</strong> '+h(cr(m.cost))+' · Used '+m.use.power+' Power, '+m.use.mass+' Mass and '+m.use.hard+' hardpoints.</p>'+
 '<h3>Change history</h3><ol>'+[...d.audit].reverse().map(x=>'<li>'+h(x.text)+' <small>'+h(new Date(x.at).toLocaleString())+'</small></li>').join('')+'</ol>';
}
$('starter').innerHTML='<optgroup label="Book examples">'+Object.keys(stock).map(k=>option('book:'+k,k+' · '+stock[k].hull)).join('')+'</optgroup><optgroup label="Bare hulls">'+Object.keys(hulls).map(k=>option('hull:'+k,k)).join('')+'</optgroup>';
$('starter').value='hull:Shock Suit';
$('hull').innerHTML=Object.keys(hulls).map(k=>option(k)).join('');
$('new').onclick=()=>{try{const [kind,x]=$('starter').value.split(':');open(kind==='book'?newDraft(undefined,x):newDraft(x));status('Started a separate draft.');}catch(e){fail(e)}};
$('duplicate').onclick=()=>{try{const next=readDraft(d);next.name=((d.name||d.hull)+' copy').slice(0,120);open(next);status('Duplicated as a separate draft.');}catch(e){fail(e)}};
$('draft').onchange=()=>{const k=$('draft').value;if(view?.drafts[k]){open(view.drafts[k],k);status('Opened saved mech.');}};
$('kind').onchange=()=>refreshCatalog();$('part').onchange=preview;
$('add').onclick=()=>{if(change({type:'add',value:$('part').value}))status('Component installed.');};
$('name').onchange=()=>{if(change({type:'name',value:$('name').value},false))render(true);};
$('hull').onchange=()=>change({type:'hull',value:$('hull').value});
$('budget').onchange=()=>{if(change({type:'budget',value:$('budget').value===''?null:Number($('budget').value)},false))render(true);else $('budget').value=d.budget??'';};
$('parts').addEventListener('change',e=>{const t=e.target;if(t.dataset.edit){const type=t.dataset.edit,v=type==='tl4'?t.checked:type==='price'&&t.value===''?null:Number(t.value);
 if(change({type,id:t.dataset.id,value:v},false))render(true);
 else render();}});
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({game:'Stars Without Number Revised Deluxe',draft:d},null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=((d.name||d.hull).replace(/[^a-z0-9-]+/gi,'-')||'Mech')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);status('Mech and audit exported.');};
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{const f=$('file').files[0];if(!f)return;try{if(f.size>2_000_000)throw Error('Import must be under 2 MB.');open(readDraft(JSON.parse(await f.text())));status('Imported as a separate draft.');}catch(e){fail(e)}finally{$('file').value='';}};
$('delete').onclick=()=>{if(!rev){status('There is no saved draft to delete.');return;}deleting=rev;$('delete-copy').textContent='Remove '+(d.name||d.hull)+' from this browser? Other drafts and exports stay intact.';$('delete-dialog').showModal();};
$('cancel-delete').onclick=()=>{$('delete-dialog').close();deleting=null;};
$('confirm-delete').onclick=()=>{try{$('delete-dialog').close();if(!store?.remove(deleting)){status('The draft changed while confirmation was open. No draft was deleted.');return;}
 view=store.load();const key=Object.keys(view.drafts)[0];open(key?view.drafts[key]:newDraft(),key);status('Selected mech deleted.');}catch(e){fail(e)}finally{deleting=null;}};
$('print').onclick=()=>window.print();
$('close').onclick=()=>$('rules').close();
$('rules').addEventListener('close',()=>focusBack?.focus());
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.remove){if(change({type:'remove',id:b.dataset.remove}))status('Component removed.');return;}
 const key=b.dataset.help;if(!key)return;
 if(key.startsWith('p:')&&kit[key.slice(2)]){
  const p=kit[key.slice(2)],q=quote(p,m.h);$('rule-title').textContent=p.name;
  $('rule-body').textContent=p.note+' '+cr(q.cost)+' base for this hull; '+q.power+' Power, '+q.mass+' Mass'+(q.hard?', '+q.hard+' hardpoints':'')+'.';
  $('rule-ref').textContent='SWN Revised Deluxe, p. '+p.page+(p.kind==='Weapon'?' (qualities on p. 308).':'.');
 }else if(sections[key]){$('rule-title').textContent=key;$('rule-body').textContent=sections[key][0];$('rule-ref').textContent='SWN Revised Deluxe, '+sections[key][1]+'.';}
 else return;
 focusBack=b;$('rules').showModal();
});
window.addEventListener('storage',e=>{if(store?.watch(e.key)){try{sync();picker();}catch(x){fail(x)}}});
try{store=openStore(localStorage);view=store.load();}catch(e){store=null;fail(e);}
if(view?.active)open(view.drafts[view.active],view.active);else open(newDraft());
