(function(D,E,H,S){
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let memory={active:'',states:Object.create(null),dice:'digital'},storageOkay=true,view='build',store=null;
let versions=Object.create(null),alternate=new Set(),conflicts=0,invalidDrafts=0;
try{
 store=S.open(localStorage,E.validateState);
 const data=store.load();
 memory={...data.prefs,states:data.states};versions=data.versions;alternate=data.alternate;conflicts=data.conflicts;invalidDrafts=data.invalid;
}catch{storageOkay=false;}
if(!memory.states[memory.active])memory.active=Object.keys(memory.states)[0]??'';
if(!memory.active){const n=E.initial();memory.states[n.id]=n;memory.active=n.id;}
let s=memory.states[memory.active],m,basis=versions[s.id]??null,savedState=basis?JSON.stringify(s):null;
let opened=new Set(['Identity','Attributes']),manual=null,gearCategory='all';
const labels={STR:'Strength',DEX:'Dexterity',CON:'Constitution',INT:'Intelligence',WIS:'Wisdom',CHA:'Charisma'};
const pretty={quick:'Quick skills',pick:'Choose Learning skills',roll:'Roll Growth / Learning',array:'Assign standard array',rolled:'Roll 3d6 in order'};
const status=(t='',error=false)=>{const n=$('#notice');n.textContent=t;n.classList.toggle('error',error);};
const fmt=n=>Number(n).toLocaleString('en-US');
const opts=(list,v,placeholder='Select…')=>(placeholder===null?'':'<option value="">'+h(placeholder)+'</option>')+list.map(it=>{
 const [val,label]=Array.isArray(it)?it:[it,it];
 return '<option value="'+h(val)+'"'+(String(val)===String(v)?' selected':'')+'>'+h(label)+'</option>';
}).join('');
const sel=(field,v,list,placeholder,extra='')=>'<select data-field="'+h(field)+'" '+extra+'>'+opts(list,v,placeholder)+'</select>';
const selectLabel=(label,field,v,list,ph,extra)=>'<label>'+h(label)+sel(field,v,list,ph,extra)+'</label>';
const details=(kind,key,label=key,css='chip topic-chip')=>'<button type="button" class="'+css+'" data-action="topic-details" data-kind="'+h(kind)+'" data-topic="'+h(key)+'" title="'+h(key+' details')+'">'+h(label)+'</button>';
const skillChips=(scores)=>Object.keys(scores).length?'<div class="chips">'+Object.entries(scores).sort(([a],[b])=>a.localeCompare(b)).map(([n,v])=>details('skill',n,n+'-'+v)).join('')+'</div>':'';
const focusChips=()=>Object.keys(m.focus).length?'<div class="chips">'+Object.entries(m.focus).map(([n,v])=>details('focus',n,n+' '+v)).join('')+'</div>':'';
function psiChips(){
 const names=Object.entries(m.psychic).map(([k,v])=>details('skill',k,k+'-'+v+' · '+D.psionics[k].core));
 const techniques=Object.entries(m.techniques).map(([skill,n])=>details('skill',skill,n));
 if(m.wild)techniques.push(details('skill',m.wild.discipline,m.wild.name));
 return names.length+techniques.length?'<div class="chips">'+names.concat(techniques).join('')+'</div>':'';
}
const bookPagePattern=/^pp?\.\s*\d+(?:\s*[-–,]\s*\d+)*$/i;
const cited=(p,kind='',topic='')=>!p?'':bookPagePattern.test(p.trim())
 ?'<button type="button" class="cite cite-button" data-action="page-rule" data-page="'+h(p)+'" data-kind="'+h(kind)+'" data-topic="'+h(topic)+'" aria-haspopup="dialog" title="Read a short rule summary for '+h(p)+'">'+h(p)+'</button>'
 :'<span class="cite">'+h(p)+'</span>';
const referenceNotes={
 Identity:[['Hero goals and the character concept','p. 3'],['Homeworld, background, and setting approval','p. 9'],['Final touches and starting languages','p. 24']],
 Attributes:[['Arrange the standard array or roll six ordered 3d6 groups; only rolled characters may replace a score with 14','p. 6'],['Growth bonuses, permitted attributes, and the score cap of 18','p. 9']],
 Background:[['Choose or roll a background, then use Quick Skills, pick two Learning skills, or make three Growth/Learning rolls','p. 9'],['All twenty background tables','pp. 10–15']],
 Class:[['Pick the class that represents your adventuring training','p. 16'],['Expert and Psychic abilities','p. 17'],['Warriors and Adventurers with two partial classes','p. 18']],
 Foci:[['Focus slots, bonus-skill grants, and rank-two stacking','p. 19'],['Full core focus descriptions','pp. 20–23']],
 Training:[['Skill ranks, repeated grants, and starting rank limits','pp. 7, 9'],['Outside-interest skill','p. 24'],['Base Effort is at least 1 for full and partial Psychics, before bonuses','pp. 17–18'],['Psychic skills and discipline techniques','pp. 29–43']],
 Equipment:[['Take a package and its listed cash, or roll 2d6 × 100 credits and buy gear','pp. 24–25'],['Readied/Stowed limits and item bundling','pp. 61, 70'],['Armor and shields','pp. 64–65'],['Weapon attributes, damage and Shock','pp. 66–68']],
 'Hit Points & Saves':[['This tool uses the final-touches formula: floor ordinary HP at 1 before adding Warrior and focus bonuses','pp. 21, 24'],['The Warrior class text groups the +2 with the die roll; a GM may prefer that reading for very low rolls','p. 18'],['Physical, Evasion, and Mental saves','pp. 24, 46']]
};
const attributeExamples={
 STR:[['Exert','Lift, force a door, wrestle, or do a feat of raw power.'],['Punch or Stab','A forceful attack can use Strength if the weapon lists it. This is an attack roll, not a 2d6 check.']],
 DEX:[['Sneak','Move quietly past a guard or slip a small object into a pocket.'],['Pilot','Make a precise or fast maneuver under pressure.'],['Shoot','Most ranged weapons use Dexterity for attack rolls.']],
 CON:[['Exert','Keep swimming, climbing, or running after fatigue sets in.'],['Survive','Enduring harsh conditions can use CON when stamina matters. Poison or exposure may call for a Physical save instead.']],
 INT:[['Know','Recall a fact, identify a subject, or reason through a problem.'],['Program or Fix','Debug a computer or diagnose a damaged machine.'],['Administer','Work through technical paperwork or reconcile records.']],
 WIS:[['Notice','Spot an ambush, a hidden object, or a detail that seems out of place.'],['Survive','Read a trail, judge the weather, or choose a safe route.'],['Heal','Use judgment in triage when the situation calls for it.']],
 CHA:[['Talk','Persuade, charm, or bluff someone.'],['Lead','Rally people or convince them to follow your direction.'],['Connect or Perform','Make a contact, call in a favor, or win over a crowd.']],
};
function openRules(title,body,trigger){
 clearPageNote();
 $('#rules-title').textContent=title;
 $('#rules-refs').innerHTML=body;
 const dialog=$('#rules-dialog');dialog.showModal();$('#rules-close').focus();
 dialog.addEventListener('close',()=>trigger?.focus(),{once:true});
}
function showAttributeRules(key,trigger){
 const rows=attributeExamples[key];if(!rows)return;
 openRules(labels[key]+' skill pairings',
 '<li><strong>Current score: '+m.attrs[D.attrs.indexOf(key)]+' · modifier '+E.sig(m.mods[key])+'</strong></li>'+
 '<li class="rule-note">These are typical examples, not fixed assignments. The GM picks the attribute that fits what you are doing.</li>'+
 rows.map(([skill,why])=>'<li><strong>'+h(skill)+':</strong> '+h(why)+'</li>').join('')+
 '<li class="rule-note">Ordinary skill checks: 2d6 + skill rank + relevant attribute modifier. Untrained skill gives −1 when a check is allowed. '+cited('pp. 6–8')+' '+cited('pp. 47–48')+'</li>',trigger);
}
function showTopic(kind,key,trigger){
 const valid=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const li=(title,content)=>'<li>'+(title?'<strong>'+h(title)+':</strong> ':'')+h(content)+'</li>';
 const book=p=>'<li class="rule-note">Printed rulebook '+cited(p,kind,key)+'</li>';
 let html='',title=key;
 if(kind==='skill'&&valid(H.skills,key)){
  const ps=D.psionics[key],rank=(ps?m.psychic:m.skills)[key];
  html=li('',H.skills[key]);
  if(rank!==undefined)html+=li('Your rank',String(rank));
  if(ps){
   html+=li('Core technique',ps.core);
   if(m.techniques[key])html+=li('Chosen technique',m.techniques[key]);
   if(m.wild?.discipline===key)html+=li('Wild talent',m.wild.name);
   html+=book('pp. '+ps.page+'–'+(ps.page+1));
  }else{
   html+=li('Checks','2d6 + skill rank + the attribute modifier that fits the task. When permitted, an untrained check is −1.')+book(key==='Magic'?'p. 266':'pp. 7–8, 47');
   if(key==='Punch')html+=li('Related focus',D.source.crossReferences.punchFocus+' (p. 23).');
  }
 }else if(kind==='focus'){
  const name=key.split(': ')[0];if(!valid(D.foci,name)||!valid(H.foci,name))return;
  const current=m.focus[key];
  if(current)html+=li('Your rank',String(current));
  H.foci[name].forEach((line,i)=>{html+=li(name==='Unique Gift'?'Ruling '+(i+1):'Rank '+(i+1),line);});
  if(name==='Unique Gift'&&s.picks.gift)html+=li('Your approved effect',s.picks.gift);
  html+=book('p. '+D.foci[name][2]);
  if(name==='Tinker')html+='<li>Personal gear modification: '+cited('p. 90')+'</li>';
 }else if(kind==='gear'&&valid(D.catalog,key)){
  const x=D.catalog[key], owned=m.items.filter(i=>i.name===key), w=m.weapons.find(k=>k.name===key);
  const generic=x.kind==='weapon'?(x.skill==='Shoot'?'Ranged weapon.':'Close-combat weapon.'):x.kind==='shield'?'A shield provides defensive cover.':x.kind==='armor'?'Protective equipment. Only one worn suit sets your base AC.':'Personal equipment.';
  html=li('',valid(H.gear,key)?H.gear[key]:generic);
  if(x.kind==='weapon'){
   html+=li('Weapon profile','Base damage '+x.dmg+' · '+(key==='Grenade'?'Shoot or Exert':x.skill)+' · '+x.attrs.join(' or '));
   if(x.range)html+=li('Range & magazine',x.range+' m (normal/max)'+(x.mag?' · '+x.mag+' shots':''));
   if(x.shock)html+=li('Base Shock',x.shock+' against AC '+x.vs+' or lower');
   if(x.flags?.includes('e'))html+=li('Energy weapon','+1 to hit, already included in any character total shown below.');
   if(x.flags?.includes('b'))html+=li('Burst','Can fire in burst mode.');
   if(key==='Grenade')html+=li('Attack','Roll against AC 10. The blast does 2d6 before the target’s save or armor adjustments.')+book('p. 66');
   if(w)html+=li('On this character','Attack '+E.sig(w.hit)+(key==='Grenade'?' ('+w.skill+')':'')+' · damage '+w.damage+(w.shock?' · Shock '+w.shock:''));
  }
  if(x.kind==='armor'||x.kind==='shield')html+=li('Armor Class',x.kind==='shield'?'Base '+x.ac+' or +1 to an equal or higher AC when the shield applies.':String(x.ac)+' before Dexterity.');
  if(owned.length)html+=li('Carried',owned.map(i=>i.qty+' × '+i.place+(i.equipped?' (equipped)':'')).join(' · '));
  if(x.name!=='Unarmed')html+=li('Catalog',fmt(x.cost)+' credits per item · TL '+x.tl+' · encumbrance '+x.enc+(x.bundle?' (bundle size '+x.bundle+' when Stowed)':''));
  html+=book('p. '+x.page);
 }else return;
 openRules(title,html,trigger);
}
let pageOpener=null;
function clearPageNote(restore=false){
 const target=pageOpener;pageOpener=null;
 if(target){
  target.setAttribute('aria-expanded','false');
  if(restore)target.focus();
 }
 const panel=$('#rules-page-note');
 if(panel)panel.hidden=true;
}
function pageNotes(p,kind,topic){
 const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 if(kind==='stat'&&owns(H.statPages,topic))return [[statHelp[topic][1],H.statPages[topic]]];
 if(kind==='focus'){
  const name=topic.split(': ')[0];
  if(owns(H.foci,name))return [[name+' · rank 1',H.foci[name][0]]];
 }
 if(kind==='skill'&&owns(H.skills,topic)&&!owns(D.psionics,topic))return [[topic,H.skills[topic]]];
 if(kind==='gear'&&owns(D.catalog,topic)){
  const gear=D.catalog[topic];
  if(owns(H.gear,topic))return [[topic,H.gear[topic]]];
  if(gear.kind==='weapon'){
   const rule=gear.range?'Compare distance with the listed normal and maximum ranges.':'Check the listed Shock and AC threshold before applying damage from a miss.';
   return [[topic,'Base damage '+gear.dmg+'. '+rule]];
  }
 }
 const selected=p.replace(/^pp?\.\s*/i,'').split(',').map(piece=>piece.trim().split(/[-–]/).map(Number));
 if(kind==='skill'&&owns(D.psionics,topic)){
  const from=D.psionics[topic].page;
  return H.pages.filter(([a])=>a===from).map(([, ,title,body])=>[title,body]);
 }
 if(/29\s*[-–]\s*43/.test(p))return [['Psionics','A trained psychic discipline grants its core technique. As the discipline improves, choose techniques for that discipline. Follow the ability’s rules for committing and recovering Effort.']];
 return H.pages.filter(([a,b])=>selected.some(([start,end=start])=>start<=b&&end>=a)).slice(0,3).map(([, ,title,body])=>[title,body]);
}
function showPageNote(trigger){
 const {page,kind='',topic=''}=trigger.dataset;
 if(!page||!bookPagePattern.test(page))return;
 const inside=Boolean(trigger.closest('#rules-dialog'));
 if(inside&&pageOpener===trigger){clearPageNote(true);return;}
 const notes=pageNotes(page,kind,topic);
 if(!notes.length)return;
 const body=notes.map(([title,rule])=>'<li><strong>'+h(title)+':</strong> '+h(rule)+'</li>').join('');
 if(!inside){openRules('Rule summary · '+page,body,trigger);return;}
 clearPageNote();
 pageOpener=trigger;trigger.setAttribute('aria-expanded','true');
 const panel=$('#rules-page-note');
 $('#rules-page-heading').textContent='Rule summary · '+page;
 $('#rules-page-body').innerHTML=body;
 panel.hidden=false;$('#rules-page-heading').focus();
}
function showRules(name,trigger){
 const references=[...(referenceNotes[name]??[])];
 if(E.isHero(s)){
  const bySection={Attributes:[['Heroic array, rolled assignment and optional 18','p. 274']],Class:[['Heroic class choices and Fray dice','pp. 275–276']],Foci:[['Starting slots and later focus advancement','p. 274']],'Hit Points & Saves':[['Heroic HP uses half the maximum, rounded up','p. 274']]};
  if(bySection[name])references.unshift(...bySection[name]);
 }
 if(E.isAI(s)&&['True AI','Attributes','Background','Class','Hit Points & Saves'].includes(name))references.unshift(['True AI character creation and starting class','pp. 285–288']);
 if(name==='Transhuman')references.push(['Polity and Face','pp. 250–251'],['Starting body and Affinity','pp. 252–253'],['Shell profiles','pp. 254–258']);
 if(name==='Space Magic')references.push(['Magic, traditions and casting','pp. 266–271'],['Arcane focus prerequisites','pp. 272–273']);
 if(name==='Background'&&Object.prototype.hasOwnProperty.call(D.backgrounds,s.background)) references.unshift([s.background+' background table','p. '+D.backgrounds[s.background].page]);
 if(name==='Foci') for(const f of [...new Set(s.foci)]) if(Object.prototype.hasOwnProperty.call(D.foci,f))references.push([f,'p. '+D.foci[f][2]]);
 if(name==='Training') for(const d of Object.keys(m.psychic))references.push([d+' discipline','p. '+D.psionics[d].page]);
 openRules((name==='Training'?'Skills & Psionics':name)+' rules',
  references.map(([caption,p])=>'<li>'+h(caption)+' '+cited(p)+'</li>').join(''),trigger);
}
const help=(t,p='')=>'<p class="help">'+h(t)+(p?' '+cited(p):'')+'</p>';
const button=(text,act,opts={})=>'<button type="button" class="'+(opts.primary?'primary':'secondary')+'" data-action="'+h(act)+'"'+(opts.extra?' '+opts.extra:'')+'>'+h(text)+'</button>';
const actions=(v)=>'<div class="actions">'+v+'</div>';
const section=(name,tail,b)=>'<details class="section" data-section="'+h(name)+'"'+(opened.has(name)?' open':'')+'><summary><span>'+h(name)+'</span><span class="tail">'+h(tail)+'</span><button type="button" class="section-info" data-action="info" data-info="'+h(name==='Skills & Psionics'?'Training':name)+'" aria-label="'+h(name+' rules and page references')+'" title="Rules and page references">i</button></summary><div class="block">'+b+'</div></details>';
const fociNames=slot=>Object.keys(D.foci).filter(n=>E.focusAllowed(s,slot,n));
const optionsFor=q=>q.opts.map(o=>[o,{A:'+1 any attribute',M:'+2 mental attributes',P:'+2 physical attributes',Combat:'Any combat skill',Any:'Any non-psychic skill'}[o]??labels[o]??o]);
const choices=(name)=>{const x=m.pending.filter(v=>v.section===name);return x.length?'<div class="choices">'+x.map(q=>selectLabel(q.label,'pick:'+q.key,q.value,optionsFor(q))).join('')+'</div>':'';};
function afterDraftDeletion(latest){
 if(manual){manual=null;$('#dice-dialog').close();}
 const first=Object.keys(latest.states)[0];
 const keep=latest.states[latest.prefs.active]?latest.prefs.active:first;
 s=keep?latest.states[keep]:E.initial();basis=latest.versions[s.id]??null;savedState=basis?JSON.stringify(s):null;
 refreshDrafts(latest);opened=new Set(['Identity','Attributes']);persist();showView('build');render();
}
function handleDeletedElsewhere(){
 if(!store?.deleted(s.id,basis))return false;
 afterDraftDeletion(store.load());status('This draft was deleted in another tab.');
 return true;
}
function persist(){
 try{
  if(!store)throw Error('Local storage is unavailable.');
  if(handleDeletedElsewhere())return false;
  if(JSON.stringify(s)!==savedState){
   const saved=store.save(s,basis);
   const latest=store.load();
   const id=Object.keys(latest.versions).find(k=>S.same(latest.versions[k],saved));
   if(id&&id!==s.id)s={...s,id};
   basis=saved;savedState=JSON.stringify(s);
   refreshDrafts(latest);
  }
  store.prefs(s.id,memory.dice);storageOkay=true;
 }catch{
  try{if(handleDeletedElsewhere())return false;}catch{}
  storageOkay=false;
 }
 memory.states[s.id]=s;memory.active=s.id;
}
function refreshDrafts(latest){
 // The newest branch owns the main picker label. Follow our own copy if
 // another tab becomes the newest, without disturbing the open form.
 const current=Object.keys(latest.versions).find(k=>S.same(latest.versions[k],basis));
 if(current&&current!==s.id&&JSON.stringify(s)===savedState){
  s={...s,id:current};savedState=JSON.stringify(s);memory.active=current;
 }
 memory.states=latest.states;memory.states[s.id]=s;
 versions=latest.versions;alternate=latest.alternate;conflicts=latest.conflicts;invalidDrafts=latest.invalid;
}
function renderDraftPicker(){
 $('#draft-select').innerHTML=opts(Object.values(memory.states).map((v,i)=>[v.id,(v.identity.name.trim()||'Untitled character '+(i+1))+(alternate.has(v.id)?' (other tab’s copy)':'')]),s.id,null);
}
function reportError(e){status(e?.message??String(e),true);}
function record(a,redraw=true){
 try{s=E.apply(s,a);if(persist()===false)return false;status('');render(redraw);return true;}
 catch(e){reportError(e);return false;}
}
function showView(id){
 if(!['build','audit','sheet'].includes(id))return;
 view=id;
 for(const b of $$('[role=tab]')){const on=b.dataset.view===id;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;}
 for(const p of ['build','audit','sheet'])$('#view-'+p).hidden=p!==id;
 render(false);
}
function sectionIdentity(){
 const v=s.identity;
 const inp=(key,label,ph='')=>'<label>'+h(label)+'<input data-field="identity:'+key+'" value="'+h(v[key])+'" placeholder="'+h(ph)+'" maxlength="350"></label>';
 return section('Identity',v.name||'Name and goal','<div class="form-grid">'+inp('name','Character name','e.g., Mira Vale')+inp('homeworld','Homeworld','World or habitat')+inp('languages','Languages')+inp('goal','Personal goal','What gets them offworld?')+'<label class="span">Notes<textarea data-field="identity:notes" maxlength="4000" placeholder="Appearance, background details, or GM rulings">'+h(v.notes)+'</textarea></label></div>');
}
function aiAttributeCards(){
 const hasRoll=Boolean(s.ai.dice||s.ai.totals);
 const pending=s.abilityMode==='rolled'&&!hasRoll;
 const scores=D.attrs.map((a,i)=>'<div class="attr"><button type="button" class="attr-head" data-action="attribute-info" data-attr="'+a+'" aria-label="'+labels[a]+' skill pairings"><span>'+a+'</span><span class="stat-info" aria-hidden="true">i</span></button>'+
 (i<3?'<span class="big">'+(m.aiProfile.unit?m.attrs[i]:'—')+'</span>':
 s.abilityMode==='array'?sel('attr:'+i,s.base[i],E.arrayFor(s).slice(3),null,'aria-label="'+labels[a]+'"'):
 '<span class="big">'+(hasRoll?m.attrs[i]:'—')+'</span>')+
 '<small>'+(i<3?(m.aiProfile.unit?E.sig(m.mods[a])+' · armature':'Pick an armature'):pending?'—':E.sig(m.mods[a]))+'</small></div>').join('');
 const controls=s.abilityMode==='rolled'?'<div class="control-row">'+
 button(memory.dice==='manual'?'Enter mental dice faces':hasRoll?'Reroll mental scores':'Roll mental scores','attr-dice',{primary:!hasRoll})+
 (memory.dice==='manual'?button('Enter three totals','attr-totals'):'')+
 (hasRoll&&s.base.slice(3).every(x=>x<14)?selectLabel('Optional replacement','boost',s.boost,E.rollAttrs(s).map((k,i)=>[k,labels[k]+' '+s.base[i+3]+' → 14']),'Keep all original scores'):'')+'</div>':'';
 return section('Attributes',s.abilityMode==='array'?'Mental array · 14, 12, 9':hasRoll?'Mental rolls recorded':'Mental rolls pending',
  selectLabel('Attribute method','ability',s.abilityMode,[['array','Assign the mental array'],['rolled','Roll INT, WIS, CHA in order']],null)+
  help('Your armature sets STR, DEX, and CON. Assign 14, 12, and 9 to mental attributes or roll 3d6 each in order. If all three totals are below 14, you may raise one to 14.','p. 285')+
  '<div class="attrs">'+scores+'</div>'+controls);
}
function sectionAttributes(){
 if(E.isAI(s))return aiAttributeCards();
 const trans=E.isTrans(s),hasRoll=Boolean(s.attrDice||s.attrTotals),hero=E.isHero(s),sides=hero?18:14,source=hero?'p. 274':'p. 6';
 const rolls=hero?E.assignedTotals(s):null;
 const scores=D.attrs.map((a,i)=>'<div class="attr"><button type="button" class="attr-head" data-action="attribute-info" data-attr="'+a+'" aria-label="'+labels[a]+' skill pairings" title="'+labels[a]+' skill pairings"><span>'+a+'</span><span class="stat-info" aria-hidden="true">i</span></button>'+
  (s.abilityMode==='array'?sel('attr:'+i,s.base[i],E.arrayFor(s),null,'aria-label="'+labels[a]+'"'):rolls?sel('hero-attr:'+i,s.attrOrder[i],rolls.map((v,k)=>[k,'Roll '+(k+1)+': '+v]),null,'aria-label="'+labels[a]+' assigned roll"'):'<span class="big">'+(hasRoll?m.attrs[i]:'—')+'</span>')+
  '<small>'+(s.abilityMode==='rolled'&&!hasRoll?'—':E.sig(m.mods[a]))+(trans&&m.transProfile.digital&&i<3?' · no physical body':m.attrs[i]!==s.base[i]?' · '+(trans&&i<3&&m.transProfile.unit?'shell ':'final ')+m.attrs[i]:'')+'</small></div>').join('');
 const detail=s.abilityMode==='array'?help('Choose a score to swap it with the attribute holding that number. Modifiers reflect any Growth bonuses.',source):
  hero?help('Roll six groups of 4d6, keep the highest three in each, then assign any roll to any attribute. If none is 18, you may replace one score with 18 before Growth.',source):help('Roll STR, DEX, CON, INT, WIS, and CHA in order. After rolling, you may replace one score with 14 before applying Growth.','pp. 4, 6');
 const physical=memory.dice==='manual';
 const controls=s.abilityMode==='rolled'?'<div class="control-row">'+
  button(physical?'Enter die faces':hasRoll?'Roll attributes again':'Roll attributes','attr-dice',{primary:!hasRoll})+
  (physical?button('Enter six totals','attr-totals'):'')+
  (hasRoll&&(!hero||!s.base.includes(18))?selectLabel('Optional replacement','boost',s.boost,D.attrs.map(k=>[k,labels[k]+' '+s.base[D.attrs.indexOf(k)]+' → '+sides]),'Keep all original scores'):'')+'</div>':'';
 const grow=!m.transProfile?.digital&&m.attrs.some((v,i)=>v!==s.base[i])?'<div class="ruleline">Final scores: '+D.attrs.map((k,i)=>k+' '+m.attrs[i]).join(' · ')+'</div>':'';
 return section('Attributes',s.abilityMode==='array'?(hero?'Heroic array':'Standard array'):s.attrTotals?'Physical dice · totals entered':s.attrDice?(hero?'4d6 · keep three':'3d6 · rolled'):'Roll pending',
 (trans?help('Keep the original birth scores here. The selected body determines your active physical scores.','pp. 252–253'):'')+selectLabel('Attribute method','ability',s.abilityMode,[['array',hero?'Assign Heroic array':pretty.array],['rolled',hero?'Roll 4d6, keep three, then assign':pretty.rolled]],null)+detail+'<div class="attrs">'+scores+'</div>'+controls+grow);
}
function renderLearning(grid){
 const free=grid.freeSkill, actualFree=m.backgroundGrants['bg-free']?.name??free, canSwapKnow=E.hasMagic(s);
 const freeNote=free?'<span class="free-mark" aria-hidden="true">✓</span><strong>'+details('skill',actualFree,actualFree+'-0','topic-name')+'</strong><span class="free-tag">Free skill · locked</span><span class="free-cost">Does not use a pick</span>':'<strong>Free combat skill</strong><span class="free-tag">Choose Punch, Shoot, or Stab</span>';
 const rowMarkup=(row)=>{
  const {skill,count,limit}=row;
  const actual=row.slots.map(index=>m.backgroundGrants['bg-picked'+index]).filter(Boolean);
  const actualRank=actual.at(-1)?.rank;
  const switched=actual.some(entry=>entry.name!==skill);
  const label=skill+(!switched&&actualRank!=null?'-'+actualRank:'');
  const swapNote=switched?' <small>→ '+actual.map(entry=>h(entry.name+'-'+entry.rank)).join(', ')+'</small>':'';
  const cells=[1,2].map(step=>{
   const on=step<=count;
   if(step>limit&&!on)return '<span class="pick-unavailable" aria-label="Unavailable">—</span>';
   const disabled=on?step!==count:(!free||grid.remaining===0||step!==count+1);
   return '<input class="learning-check" type="checkbox" data-learning="'+h(skill)+'" data-step="'+step+'" aria-label="'+(step===1?'First':'Second')+' Learning pick: '+h(skill)+'"'+(on?' checked':'')+(disabled?' disabled':'')+'>';
  }).join('');
  return '<div class="learning-row'+(count?' chosen':grid.remaining===0?' capped':'')+'"><span>'+details('skill',skill,label,'topic-name')+(skill===actualFree&&!switched&&!(canSwapKnow&&skill==='Know')?' <small>upgrade</small>':'')+swapNote+'</span>'+cells+'</div>';
 };
 const half=Math.ceil(grid.rows.length/2);
 const column=x=>'<div class="learning-column"><div class="learning-colhead"><span>Skill</span><span>1st</span><span>2nd</span></div>'+x.map(rowMarkup).join('')+'</div>';
 const unresolved=grid.slots.filter(z=>z&&!z.skill);
 const legacy=m.pending.filter(c=>c.section==='Background'&&(
   c.key==='bg-free'||c.key.startsWith('magic-know-bg-')||c.key.endsWith('-replace')||unresolved.some(z=>c.key==='bg-picked'+z.index)
 ));
 const prior=legacy.map(q=>selectLabel(q.label,'pick:'+q.key,q.value,optionsFor(q))).join('');
 const footer=!free?'Choose the free combat skill to enable the checklist.':grid.remaining===0?'Uncheck a selected pick to free a slot.':grid.remaining+' '+(grid.remaining===1?'pick':'picks')+' remaining.';
 return '<div class="learning-free">'+freeNote+'</div>'+
  (prior?'<div class="choices">'+prior+'</div>':'')+
  (unresolved.length?actions(unresolved.map(z=>button('Clear saved pick '+(z.index+1),'clear-learning',{extra:'data-index="'+z.index+'"'})).join('')):'')+
  '<div class="learning-head"><h3>Learning skills</h3><span class="learning-count" role="status">'+grid.used+' of 2 picks used</span></div>'+
  help('Use both picks on one skill to reach rank 1. A free skill only needs one pick to reach rank 1.','pp. 9, '+grid.page)+
  (canSwapKnow&&(free==='Know'||grid.rows.some(row=>row.skill==='Know'))?help('Choose Know in the checklist, then decide whether each grant stays Know or becomes Magic. Each grant still costs the same number of picks.','p. 266'):'')+
  '<div class="learning-grid" role="group" aria-label="Learning skill picks">'+column(grid.rows.slice(0,half))+column(grid.rows.slice(half))+'</div>'+
  '<p class="learning-foot">'+h(footer)+'</p>';
}
function backgroundResult(outcome,i){
 if(!outcome)return '';
 const {table,die,label,skill,growth,choicePending,capped}=outcome;
 const caption=(table==='growth'?'Growth d6':'Learning d8')+': '+die+' → ';
 let result=skill?details('skill',skill.name,skill.name+'-'+skill.rank,'topic-name'):'<strong>'+h(label)+'</strong>';
 if(skill&&label!==skill.name)result+=' <span class="small">(rolled '+h(label)+')</span>';
 if(growth.length)result+=' <span>· '+h(growth.map(x=>x.attribute+' '+x.before+' → '+x.after).join(', '))+'</span>';
 if(choicePending)result+=' <span class="warning">· Choose below</span>';
 if(capped)result+=' <span class="small">· Eligible attributes capped at 18</span>';
 return '<p class="ruleline background-roll-result" aria-label="Roll '+(i+1)+' result">'+h(caption)+result+'</p>';
}
function sectionBackground(){
 if(E.isAI(s))return section('Background',s.ai.purpose||'Original purpose and starting skills',
 '<label>Original purpose<input data-field="ai:purpose" maxlength="650" value="'+h(s.ai.purpose)+'"></label>'+
 help('Start with Program-0 and Fix-0, then choose three further skill grants. Taking a trained skill raises it to rank 1; no standard background or extra hobby grant.','p. 285')+choices('Background'));

 const bg=D.backgrounds[s.background];
 const grid=E.learningGrid(s);
 if(grid){
  const controls='<div class="form-grid learning-controls">'+
    '<div class="control-row">'+selectLabel('Background','background',s.background,[...Object.keys(D.backgrounds),'Custom'])+button('Roll d20','bg-dice')+'</div>'+
    selectLabel('Training method','background-mode',s.backgroundMode,['quick','pick','roll'].map(k=>[k,pretty[k]]),null)+'</div>';
  return section('Background',s.background,controls+renderLearning(grid));
 }
 const skillTxt=bg?(bg.free==='Combat'?'Any combat skill':bg.free)+' · '+(s.backgroundMode==='quick'?bg.quick.map(x=>x==='Combat'?'Any combat skill':x.replace('/',' or ')).join(', '):pretty[s.backgroundMode]):'';
 let text='<div class="control-row">'+selectLabel('Background','background',s.background,[...Object.keys(D.backgrounds),'Custom'])+button('Roll d20','bg-dice')+'</div>';
 if(bg){
  text+=selectLabel('Training method','background-mode',s.backgroundMode,['quick','pick','roll'].map(k=>[k,pretty[k]]),null);
  text+=help('Receive the free skill, then use Quick Skills, select two Learning entries, or roll three times across Growth and Learning.','pp. 9, '+bg.page);
  if(s.backgroundMode==='quick')text+='<p class="ruleline">Quick skills with the free skill: '+h(skillTxt)+'</p>';
  if(s.backgroundMode==='roll')text+=s.rolls.map((row,i)=>
   '<div class="control-row"><label>Roll '+(i+1)+' table<select id="table-'+i+'">'+opts([['growth','Growth (d6)'],['learning','Learning (d8)']],row?.table??'learning',null)+'</select></label>'+button(row?'Replace '+row.die:'Roll','bg-roll',{extra:'data-index="'+i+'"',primary:!row})+'</div>'+backgroundResult(m.backgroundRolls[i],i)).join('');
 }else if(s.background==='Custom')text+=help('Choose three skills that fit your background, with GM approval. Put the background name in your notes.','p. 9');
 return section('Background',s.background||'Past and training',text+choices('Background'));
}
function showFray(){
 return m.fray.length?'<p class="ruleline"><strong>Fray:</strong> '+m.fray.map(f=>h(f.role+' 1d'+f.sides+(f.worthy?' (any foe)':' (lesser foes)'))).join(' · ')+' '+cited('pp. 275–276')+'</p>':'';
}
function sectionClass(){
 const hero=E.isHero(s),cl=E.classesFor(s).map(k=>[k,E.classLabel({...s,className:k})]);
 return section('Class',s.className?E.classLabel(s):'Choose class','<div class="control-row">'+selectLabel('Class','class',s.className,cl)+button('Roll class','class-roll')+'</div>'+
  (E.isAI(s)?help('Choose full True AI or pair Partial True AI with Expert or Warrior. A GM may also approve a Partial Psychic AI in the True AI section.','p. 287'):E.hasMagic(s)?help(hero?'Choose a Heroic class or a Heroic Adventurer combination. Heroic Adept details require a GM-approved tradition.':'Arcanist, Magister, Adept, and Adventurer combinations are available. Regular classes are still available. The roll button samples the listed choices.','pp. 268–275'):hero?help('A Heroic Adventurer takes three partial classes or one full normal class plus a different partial class. This release supports the nonmagical core classes. The random class button is a tool option.','p. 275'):
  help('Adventurers combine two partial classes. The random-class button uses a uniform d6 over the six listed choices; that is a tool option, not a printed table.','pp. 16–18'))+
  showFray()+(m.classNotes.length?'<ul class="todo-list">'+m.classNotes.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul>':''));
}
function sectionFoci(){
 const f=m.slots.map((label,i)=>selectLabel(label,'focus:'+i,s.foci[i],fociNames(label))+
  (D.foci[s.foci[i]]?'<p class="ruleline">'+details('focus',s.foci[i],s.foci[i]+' details','topic-name')+' · '+h(D.foci[s.foci[i]][3])+' '+cited('p. '+D.foci[s.foci[i]][2],'focus',s.foci[i])+'</p>':'')).join('');
 const tags=Object.entries(m.focus).map(([n,v])=>n+' '+v);
 return section('Foci',tags.join(' · ')||m.slots.length+' focus slot'+(m.slots.length===1?'':'s'),
  help('One general focus plus class bonus slots where applicable. A qualifying second pick can raise the same focus to rank 2. The GM decides uncertain combat classifications.','pp. 19–23')+
  (E.isHero(s)?help('Starting focus slots stay the same. A Heroic character gains a new focus at each even-numbered level. This builder creates level-one characters only.','p. 274'):'')+
  '<div class="choices">'+f+'</div>'+choices('Foci')+
  (m.focus['Unique Gift']?'<label>GM-approved effect<textarea data-field="gift" maxlength="650">'+h(s.picks.gift??'')+'</textarea></label>':'')+focusChips());
}
function sectionTraining(){
 const display=Object.entries(m.skills).sort(([a],[b])=>a.localeCompare(b)).map(([n,l])=>n+'-'+l);
 return section('Skills & Psionics',display.length+' trained · '+(m.effort===null?'no active Effort':m.effort+' Effort'),
  (E.isAI(s)?help('Your original-purpose picks and ordinary focus training determine your starting skill ranks. Processing is separate from Psychic Effort.','pp. 285–287'):help('Your background and foci supply the first skill ranks. Choose one final non-psychic interest if its starting rank is below 1.','pp. 7, 9, 19, 24'))+choices('Training')+skillChips(m.skills)+
  (m.pending.some(p=>p.section==='Psionics')||m.wild?'<h3>Psionics</h3>'+help('A known discipline grants its core technique. A discipline raised to rank 1 also grants a technique choice.','pp. 29–43')+
   choices('Psionics')+psiChips():'')); 
}
function equipmentRows(print=false){
 if(!m.items.length)return '<p class="help">No equipment selected.</p>';
 return '<div class="table-scroll"><table><thead><tr><th scope="col">Gear</th><th scope="col">Qty</th><th scope="col">Carry</th><th scope="col">Enc.</th>'+
        (!print&&s.equipmentMode==='buy'?'<th scope="col">Remove</th>':'')+'</tr></thead><tbody>'+
   m.items.map(x=>'<tr><td>'+details('gear',x.name,x.name,'topic-name')+(x.equipped?'<br><span class="small">Equipped</span>':'')+(print&&x.page?' <span class="item-ref">'+cited('p. '+x.page,'gear',x.name)+'</span>':'')+'</td><td>'+x.qty+'</td><td>'+
      (print||x.equipped?h(x.place):sel('place:'+x.id,x.place,['Ready','Stowed','Not carried'],null,'aria-label="Carry position for '+h(x.name)+'"'))+
      '</td><td>'+x.load+'</td>'+(!print&&s.equipmentMode==='buy'?'<td>'+button('Remove','remove',{extra:'data-id="'+h(x.id)+'" aria-label="Remove '+h(x.name)+'"'})+'</td>':'')+'</tr>').join('')+'</tbody></table></div>';
}
function shopOptions(){
 return Object.values(D.catalog).filter(x=>(!E.isTrans(s)||E.transGear(x))&&x.name!=='Unarmed'&&x.name!=='Field Gear (custom)'&&(gearCategory==='all'||x.kind===gearCategory||(gearCategory==='armor'&&x.kind==='shield'))).sort((a,b)=>a.name.localeCompare(b.name)).map(x=>[x.name,x.name+(E.isTrans(s)?'': ' · '+fmt(x.cost)+' cr')]);
}
function magicCards(print=false){
 if(!E.hasMagic(s))return '';
 const rows=m.magicRows.map(r=>'<div class="desk"><h3>'+h(r.name)+' '+cited(r.page)+'</h3><p class="help">'+h(r.note)+'</p>'+
 r.fields.map(f=>print?(f.value.trim()?'<p><strong>'+h(f.label)+':</strong> '+h(f.value)+'</p>':''):
 f.list?selectLabel(f.label,'magic:'+f.key,f.value,f.list.filter(Boolean)):
 '<label>'+h(f.label)+'<input maxlength="600" data-field="magic:'+h(f.key)+'" value="'+h(f.value)+'"></label>').join('')+'</div>').join('');
 return print?(rows?'<div class="desk"><h2>Space Magic</h2>'+rows+'</div>':''):
 section('Space Magic',m.magicRows.length?'Spells and traditions':'GM-approved magic',
 help('Use your GM’s approved spells or invocations; no spell list is supplied by this chapter. Record choices here, then resolve casts and expenditure at the table.','pp. 266–273')+
 (s.className.includes('Arcanist')||s.className.includes('Magister')?'<label class="gm-checkbox"><input type="checkbox" data-field="magic-flag:healing" '+(s.magic.healing?'checked':'')+'> My class list includes healing spells</label>':'')+
 (s.className.includes('Adept')?'<label class="gm-checkbox"><input type="checkbox" data-field="magic-flag:adeptEffort" '+(s.magic.adeptEffort?'checked':'')+'> My Adept tradition uses its own Effort pool</label>':'')+
 choices('Space Magic')+(rows||help('Choose a magic class or Limited Study to record spells or invocations. Regular classes remain available.','p. 266')));
}
function trueAICards(print=false){
 if(!E.isAI(s))return '';
 const a=s.ai,r=m.aiProfile,unit=r.unit;
 const routines=r.routines.length?'<h3>Core Routines</h3><ul>'+r.routines.map(n=>'<li><strong>'+h(n)+':</strong> '+h(D.coreRoutines[n])+' '+cited('p. 288')+'</li>').join('')+'</ul>':'<p>Partial True AI has no Routines at level one.</p>';
 const stats='<p class="ruleline"><strong>Processing:</strong> '+Math.max(0,r.remaining)+' available / '+r.max+' maximum'+(r.spend?' · 1 committed to Affinity':'')+' '+cited('pp. 286–287')+'</p>';
 const shell=unit?'<p><strong>'+h(a.armature)+':</strong> '+h(unit.description)+(r.spend?' '+h(unit.affinity):'')+' '+cited('p. '+unit.page)+'</p>':'';
 if(print)return '<div class="desk"><h2>True AI</h2><p><strong>Original purpose:</strong> '+h(a.purpose||'—')+'</p>'+shell+stats+routines+
  (r.heroBonus&&a.freeRoutine?'<p><strong>Today’s free Routine:</strong> '+h(a.freeRoutine)+'</p>':'')+
  '<p><strong>Backup:</strong> '+h(a.backup||'—')+(a.location?' · '+h(a.location):'')+' · '+(a.selfDestruct?'Self-destruct enabled':'No self-destruct')+'</p></div>';
 const check=(key,label)=>'<label class="gm-checkbox"><input type="checkbox" data-field="ai-flag:'+key+'" '+(a[key]?'checked':'')+'> '+label+'</label>';
 return section('True AI',a.armature||'Armature, Processing, and backup core',
  selectLabel('Starting armature','ai:armature',a.armature,Object.keys(D.armatures))+
  (unit?check('affinity','Commit 1 Processing to armature Affinity'):'')+shell+
  check('selfDestruct','Enable the armature’s self-destruct')+check('allowPsychic','GM permits a Partial Psychic True AI')+
  selectLabel('Available Processing node','ai:node',a.node,[[0,'None'],[1,'+1 · 1,000 cr'],[2,'+2 · 5,000 cr'],[3,'+3 · 10,000 cr'],[4,'+4 · 50,000 cr'],[5,'+5 · 250,000 cr'],[6,'+6 · 5,000,000 cr']],null)+
  help('Select only a node you actually have access to. The listed price is a reference, not a purchase. Only the strongest available node counts.','p. 286')+stats+routines+
  (r.heroBonus?selectLabel('Free daily Routine','ai:freeRoutine',a.freeRoutine,r.routines,'Choose at refresh'):'')+
  selectLabel('Backup core','ai:backup',a.backup,[['Stored','Stored safely; needs an armature'],['Installed','Installed in a backup armature'],['None','No backup prepared'],['Campaign excludes backups','GM removed backups from the campaign (+1 Processing)']])+
  (['Stored','Installed'].includes(a.backup)?'<label>Backup core location<input data-field="ai:location" maxlength="650" value="'+h(a.location)+'"></label>':'')+
  help('A disabled armature needs mechanical repair, not ordinary healing. Only equip gear it can use; conventional armor and shields are not auto-equipped.','pp. 285–287'));
}
function transCards(print=false){
 if(!E.isTrans(s))return '';
 const t=s.trans,r=m.transProfile,unit=r.unit,types=['Birth body',...Object.keys(D.startingShells),'Digital'];
 const label=k=>k==='Birth body'?'Birth body · +50 starting Face':k==='Digital'?'Digital · up to 10 Face':k+' · '+D.startingShells[k].face+' Face';
 const fmtBody=unit?h(t.shell)+' · '+unit.face+' Face':h(t.shell||'Not selected');
 const birth=r.birthAttrs.slice(0,3).map((x,i)=>D.attrs[i]+' '+x).join(' · ');
 const totals='<p class="ruleline"><strong>Face:</strong> '+r.faceBonus+' one-time starting bonus · '+r.monthly+' per month from reputation '+cited('pp. 250–253')+'</p>';
 const traits=unit?'<p>'+h(unit.description)+(r.affinity?' '+h(unit.affinity):'')+' '+cited('p. '+unit.page)+'</p>':'';
 const psiNote='<p class="small">'+(r.mes?'MES-capable body.':'Not MES-rated; learned psychic abilities remain recorded but cannot be used.')+' '+cited('p. 252')+'</p>';
 const shellBasics=traits+(r.mechanical?'<p class="small">Visible mechanical bodies normally take −1 on CHA checks other than intimidation. Synths are exempt. '+cited('pp. 256–257')+'</p>':'')+psiNote;
 const netNote=r.digital?'<p class="small">No physical scores or carried gear. Up to '+r.programLimit+' carried programs from INT. '+cited('pp. 258, 261')+'</p>':'';
 const field=(key,label)=>'<label>'+h(label)+'<input maxlength="650" data-field="trans:'+h(key)+'" value="'+h(t[key])+'"></label>';
 const textArea=(key,label)=>'<label>'+h(label)+'<textarea maxlength="650" data-field="trans:'+h(key)+'">'+h(t[key])+'</textarea></label>';
 if(print)return '<div class="desk"><h2>Transhuman</h2><p><strong>Polity:</strong> '+h(t.polity||'—')+' · '+h(t.rank)+'</p><p><strong>Reason for belonging:</strong> '+h(t.ideals||'—')+'</p>'+
 '<p><strong>Starting body:</strong> '+fmtBody+' · <strong>Affinity:</strong> '+h(t.affinity||'—')+'</p><p class="small">Recorded birth scores: '+h(birth)+'</p>'+shellBasics+totals+netNote+
 (r.digital?'<p><strong>Host Net:</strong> '+h(t.net||'—')+'</p>'+(t.programs?'<p class="sheet-note"><strong>Programs:</strong> '+h(t.programs)+'</p>':''):'')+
 (t.backup?'<p><strong>Backup plan:</strong> '+h(t.backup)+'</p>':'')+'</div>';
 return section('Transhuman',t.shell||'Polity, starting body, and Affinity',
  '<div class="form-grid">'+field('polity','Starting polity')+selectLabel('Reputation rank','trans:rank',t.rank,Object.keys(E.affiliations),null)+'</div>'+
  textArea('ideals','Why do its ideals matter to you?')+
  '<div class="form-grid">'+selectLabel('Starting body','trans:shell',t.shell,types.map(k=>[k,label(k)]))+
  selectLabel('Starting Affinity','trans:affinity',t.affinity,[...types,...Object.keys(D.unavailableShells)])+'</div>'+
  help('The starting replacement shell is provided during creation, up to 50 Face. Higher-cost types can be recorded as prior familiarity, not chosen as the starting body.','p. 253')+
  ((t.shell==='Nat'||t.shell==='Uplift'&&r.affinity)?selectLabel('Favored shell attribute','trans:physical',t.physical,D.attrs.slice(0,3)):'' )+
  (r.mechanical?'<label class="gm-checkbox"><input type="checkbox" data-field="trans-flag:mes" '+(t.mes?'checked':'')+'> GM approved this mechanical body as MES-rated</label>':'')+
  shellBasics+totals+netNote+(r.digital?field('net','Host Net or computing home')+textArea('programs','GM-approved programs and notes'):'')+
  field('backup','Soulstone or backup plan'));
}
const optRules=()=>[E.isTrans(s)?'Transhuman, Deluxe, pp. 248–265':'',E.isAI(s)?'True AI, Deluxe, pp. 285–289':'',E.isHero(s)?'Heroic Characters, Deluxe, pp. 274–279':'',E.hasMagic(s)?'Space Magic, Deluxe, pp. 266–273':''].filter(Boolean).join('; ');
function sectionGear(){
 const trans=E.isTrans(s);
 if(m.transProfile?.digital)return section('Equipment','Digital body',help('Physical equipment stays stored while you are in a digital body. Record programs in the Transhuman section.','pp. 258, 261'));
 const mode=selectLabel('Starting equipment','gear-mode',s.equipmentMode,[['pack','Select a package'],['buy','Roll credits and shop']],null);
 const buy=(trans?'':'<div class="control-row">'+button(s.creditsDice?'Roll credits again':'Roll starting credits','credits',{primary:!s.creditsDice})+(s.creditsDice?'<span class="money">'+fmt(m.cash)+' credits left</span>':'')+'</div>')+
  '<div class="control-row"><label>Category<select id="gear-filter">'+opts([['all','All gear'],['weapon','Weapons'],['armor','Armor & shields'],['gear','Supplies']],gearCategory,null)+'</select></label><label>Catalog item<select id="gear-item">'+opts(shopOptions(),'')+'</select></label><label style="max-width:100px">Qty<input id="gear-qty" type="number" value="1" min="1" max="1000" step="1"></label>'+button('Item details','catalog-details',{extra:'id="catalog-details" disabled'})+button(trans?'Add approved item':'Buy item','buy')+'</div>';
 const armor=m.items.filter(i=>i.kind==='armor'),shield=m.items.filter(i=>i.kind==='shield');
 const eq=armor.length||shield.length?'<div class="form-grid">'+(armor.length?selectLabel('Wear armor','equip:armor',s.armor,[['auto','Best carried armor'],['none','None'],...armor.map(x=>[x.id,x.name+' · AC '+x.ac+(x.place==='Not carried'?' · take and equip':'')])],null):'')+(shield.length?selectLabel('Use shield','equip:shield',s.shield,[['auto','Best carried shield'],['none','None'],...shield.map(x=>[x.id,x.name+' · base '+x.ac+(x.place==='Not carried'?' · take and equip':'')])],null):'')+'</div>':'';
 const grenade=m.weapons.some(x=>x.name==='Grenade')?selectLabel('Grenade attack skill','grenade-skill',s.grenadeSkill??'Shoot',['Shoot','Exert'],null):'';
 if(trans)return section('Equipment','Approved portable gear',help('Add approved portable equipment up to TL4. No credit roll. Check your body’s fit and what you can plausibly carry or store.','p. 253')+buy+eq+grenade+equipmentRows()+
 '<p class="small">Readied '+m.enc.Ready+'/'+m.enc.readyLimit+' · Stowed '+m.enc.Stowed+'/'+m.enc.stowLimit+'</p>');
 return section('Equipment',m.start===null?'Pack or 2d6 × 100':fmt(m.cash)+' cr · AC '+m.ac,mode+
  help('Take one standard package and its included cash, or roll 2d6 × 100 credits and buy gear. The two methods do not stack.','pp. 24–25')+
  (s.equipmentMode==='pack'?selectLabel('Equipment package','pack',s.pack,Object.keys(D.packs)):buy)+eq+grenade+equipmentRows()+
  '<p class="small">Readied '+m.enc.Ready+'/'+m.enc.readyLimit+' · Stowed '+m.enc.Stowed+'/'+m.enc.stowLimit+'. Stowed small gear uses bundles where noted. '+cited('pp. 61, 70')+'</p>');
}
function sectionHP(){
 if(E.isHero(s)){
  const calc=m.trace.find(x=>x.label==='Maximum HP');
  return section('Hit Points & Saves',m.hp===null?'Choose a Heroic class':m.hp+' HP · '+(m.saves.Physical??'—')+'/'+(m.saves.Evasion??'—')+'/'+m.saves.Mental,
   help('Heroic starting HP is calculated, not rolled. The Die Hard focus bonus is added after the class and CON calculation.','p. 274')+
   (calc?'<p class="ruleline">'+h(calc.value)+'</p>':'')+
   '<p>Physical <strong>'+(m.saves.Physical??'—')+'</strong> · Evasion <strong>'+(m.saves.Evasion??'—')+'</strong> · Mental <strong>'+m.saves.Mental+'</strong></p>');
 }
 return section('Hit Points & Saves',m.hp===null?'HP roll pending':m.hp+' HP · '+(m.saves.Physical??'—')+'/'+(m.saves.Evasion??'—')+'/'+m.saves.Mental,
 help('Add Constitution to the d6. Both full and Partial Warriors add +2 after the 1 HP minimum, following the Final Touches order on p. 24. Die Hard adds HP after the class calculation. Saves recalculate as scores change.','pp. 5, 17–18, 21, 24, 46')+
 actions(button(m.hp===null?'Roll hit points':'Roll hit points again','hp',{primary:m.hp===null}))+
 (m.hp===null?'':'<p class="ruleline">'+h(m.trace.find(x=>x.label==='Maximum HP')?.value??'')+' maximum HP</p>')+
 '<p>Physical <strong>'+(m.saves.Physical??'—')+'</strong> · Evasion <strong>'+(m.saves.Evasion??'—')+'</strong> · Mental <strong>'+m.saves.Mental+'</strong></p>');
}
const statHelp={
 hp:['Hit points','Maximum hit points',['Maximum HP'],'pp. 17–18, 24, 51',
  'How much damage you can take before you go down. Subtract damage from your current HP; reaching 0 makes you mortally wounded. This tile shows your starting maximum, not damage taken.',
  'Roll starting hit points in Hit Points & Saves to fill this in.'],
 ac:['Armor class','Armor Class (AC)',['Armor Class'],'pp. 25, 49, 64–65',
  'The number an attacker must meet or beat on an attack roll to hit you. Higher AC is better. Armor, Dexterity, shields and some foci can change it.'],
 bab:['Base attack','Base attack bonus',['Base attack bonus'],'pp. 17–18, 49',
  'Your class-based bonus to attack rolls. It is only one part of your to-hit total: roll 1d20 and add this bonus, the relevant combat skill and attribute modifier, and applicable weapon modifiers.'],
 physical:['Physical','Physical saving throw',['Physical save'],'pp. 24, 46',
  'Resist poison, disease, radiation, or exhaustion. Roll 1d20 and meet or beat this number when the GM calls for a Physical save. Lower is better. A natural 1 fails; a natural 20 succeeds.'],
 evasion:['Evasion','Evasion saving throw',['Evasion save'],'pp. 24, 46',
  'Dodge an explosion or react to a sudden hazard. Roll 1d20 and meet or beat this number when the GM calls for an Evasion save. Lower is better. A natural 1 fails; a natural 20 succeeds.'],
 mental:['Mental','Mental saving throw',['Mental save'],'pp. 24, 46',
  'Resist psychic influence, hallucinations, or mind control. Roll 1d20 and meet or beat this number when the GM calls for a Mental save. Lower is better. A natural 1 fails; a natural 20 succeeds.'],
 strain:['Strain max','Maximum System Strain',['Maximum System Strain'],'pp. 5, 32',
  'The most System Strain your body can handle, equal to your Constitution score. Psychic healing, some drugs, and cyberware can add Strain. If a beneficial treatment would push you over this cap, it cannot help. This tile shows the cap, not accumulated Strain.'],
 effort:['Effort','Maximum Effort',['Maximum Effort','Wild Effort'],'pp. 17–18, 22–23, 31, 34',
  'The pool you commit to power psionic abilities. Available Effort drops while points are committed; the ability tells you when they return. This tile shows the maximum, not points currently available.',
  'No Effort pool is set. Choose a psychic discipline or finish choosing a Wild Psychic Talent if your character has one.'],
 processing:['Processing','Maximum Processing',['Maximum Processing'],'pp. 286–287','This is the full pool. Your True AI section shows what is available after committing a point to armature Affinity.'],
 credits:['Credits','Credits available',['Credits'],'pp. 24–25',
  'The starting money you have left to spend after buying gear. Take a package with its included cash, or roll starting credits and subtract your purchases.',
  'Choose a package or roll starting credits in Equipment to fill this in.']
};
function statValues(){
 return {hp:m.hp,ac:m.ac,bab:E.sig(m.bab),physical:m.saves.Physical,evasion:m.saves.Evasion,mental:m.saves.Mental,
  strain:m.strain,effort:m.effort,...(m.aiProfile?{processing:m.aiProfile.max}:{}),credits:m.start===null?null:fmt(m.cash)};
}
function showStatHelp(key,trigger){
 if(!Object.prototype.hasOwnProperty.call(statHelp,key))return;
 let [,title,calcLabels,pages,meaning,pending]=statHelp[key];const value=statValues()[key];
 if(m.transProfile?.digital&&['ac','evasion','physical','strain'].includes(key)){pages='pp. 258, 260';meaning='A digital shell has no physical body. Resolve its digital actions and damage at the table.';pending='Not applicable in this shell.';}
 if(key==='credits'&&E.isTrans(s)){pages='pp. 250–253';meaning='Transhuman starting gear is approved separately. See your polity’s Face allowance in the Transhuman section.';pending='No starting credit roll in this mode.';}
 if(key==='effort'&&m.transProfile&&!m.transProfile.mes){pages='p. 252';meaning='The active shell is not rated for psychic abilities.';pending='Use a MES-rated shell to regain access.';}
 if(key==='hp'&&E.isAI(s)){pages='pp. 256–257, 285, 287';meaning='At zero HP an armature stops working. Use mechanical repair; core survival depends on the kind of damage and whether self-destruct is enabled.';pending='Record starting HP to complete the armature’s maximum.';}
 else if(key==='hp'&&E.isHero(s)){pages='pp. 274, 277';meaning='Heroic starting HP is calculated from the maximum class roll and Constitution. A survivable injury at zero HP normally auto-stabilizes a Heroic PC.';pending='Choose a Heroic class to calculate HP.'}
 const calculation=m.trace.find(entry=>calcLabels.includes(entry.label));
 const items=['<li>'+h(meaning)+'</li>'];
 if(value===null)items.push('<li><strong>Current value:</strong> Not set. '+h(pending)+'</li>');
 else items.push('<li><strong>Current value:</strong> '+h(value)+'</li>');
 if(calculation)items.push('<li><strong>How it’s calculated:</strong> '+h(calculation.value)+'</li>');
 items.push('<li class="rule-note">Printed rulebook '+cited(pages,'stat',key)+'</li>');
 openRules(title,items.join(''),trigger);
}
function summaryStats(){
 return '<div class="stats">'+Object.entries(statValues()).map(([key,value])=>{
  const [label,title]=statHelp[key];
  return '<button type="button" class="stat" data-action="stat-help" data-stat="'+key+'" aria-haspopup="dialog" title="'+h('Explain '+title)+'" aria-label="'+h(label+': '+(value??'not set')+'. Open explanation')+'"><strong>'+h(value??'—')+'</strong><small>'+h(label)+'</small></button>';
 }).join('')+'</div>';
}
const classLabel=()=>E.classLabel(s);
function sidebar(){
 const checks=m.checks.filter(x=>x.kind==='required'), extra=m.checks.filter(x=>x.kind!=='required');
 return '<div class="card"><p class="kicker">LIVE CHARACTER</p><h2 class="card-title">'+h(s.identity.name||'Unnamed character')+'</h2><p class="small">Level 1 · '+h(classLabel(s.className))+(s.background?' · '+h(s.background):'')+'</p>'+summaryStats()+
 (checks.length?'<p class="warning"><strong>'+checks.length+' '+(checks.length===1?'choice':'choices')+' remaining</strong></p><ul class="todo-list">'+checks.slice(0,5).map(c=>'<li>'+h(c.msg)+'</li>').join('')+'</ul>':'<p class="good"><strong>All core choices recorded</strong></p>')+
 extra.map(c=>'<p class="small warning">'+h(c.msg)+'</p>').join('')+
 actions(button('Review audit','view-audit')+button('Export JSON','export'))+'</div><div class="card"><p class="small">'+(storageOkay?'Draft auto-saves locally. Export JSON to move it to another browser.':'Could not save locally. Export JSON before closing this tab.')+'</p>'+
 (conflicts?'<p class="small warning">Both versions of a draft edited in two tabs are saved. See the Local character menu.</p>':'')+
 (invalidDrafts?'<p class="small warning">One or more stored drafts could not be opened. The original saved data was left in place.</p>':'')+'</div>';
}
const summarize=v=>v===undefined?'—':Array.isArray(v)||typeof v==='object'&&v!==null?JSON.stringify(v):String(v||v===0?v:'—');
const diceNotation=d=>d.groups?d.groups.length+' × '+d.groups[0].faces.length+'d'+d.sides:d.count+'d'+d.sides;
function time(at){
 try{return new Date(at).toLocaleString();}catch{return at||'';}
}
function audit(){
 const events=[...s.audit].map((e,i)=>({e,i:i+1})).reverse();
 const tr='<div class="table-scroll"><table><thead><tr><th>Step</th><th>Derivation or decision</th><th>Book</th></tr></thead><tbody>'+m.trace.map(t=>'<tr><td>'+h(t.label)+'</td><td>'+h(t.value)+'</td><td>'+cited(t.page)+'</td></tr>').join('')+'</tbody></table></div>';
 return '<div class="desk"><p class="kicker">RULES VERIFICATION</p><h2>Audit trail</h2>'+help('Rules reference: '+D.source.label+'. Page references use the printed numbers.')+help('The rules engine records each change and the state it produced. Dice show raw faces and source. Export the trail with the build or as readable Markdown.')+
 actions(button('Export audit','audit-export',{primary:true})+button('Export character JSON','export')+button('Import JSON','import'))+
 (m.checks.length?'<h3>Open checks</h3><ul class="todo-list">'+m.checks.map(c=>'<li>'+h(c.msg)+' '+cited(c.page)+'</li>').join('')+'</ul>':'<p class="good">No pending character-creation checks.</p>')+
 '<details class="audit-record" open><summary>Current decisions and formulas</summary>'+tr+'</details>'+
 '<h3 style="margin-top:1rem">Change history · '+events.length+' entries</h3><div class="audit-list">'+events.map(({e,i})=>'<details class="audit-record"><summary>#'+i+' '+h(e.action)+'<small>'+h(time(e.at))+' '+cited(e.source||'')+'</small></summary>'+
 (e.dice?'<p><strong>'+h(e.dice.input)+'</strong> · '+diceNotation(e.dice)+' · '+h(e.dice.faces.join(', '))+(e.dice.groups?'':' = '+e.dice.total)+(e.dice.result!==undefined?' · '+h(e.dice.result):'')+'</p>'+
  (e.dice.groups?'<ul class="todo-list">'+e.dice.groups.map(g=>'<li>'+h(g.drop!=null?'Roll '+(e.dice.groups.indexOf(g)+1):g.attribute)+': '+h(g.faces.join(' + '))+(g.drop!=null?' − '+g.drop+' dropped':'')+' = '+g.total+'</li>').join('')+'</ul>':''):'')+
 (e.entered?'<p><strong>'+h(e.entered.method)+'</strong></p><ul class="todo-list">'+e.entered.scores.map(g=>'<li>'+h(g.attribute)+': '+h(g.total)+'</li>').join('')+'</ul>':'')+
 e.changes.map(c=>'<p><strong>'+h(c.field)+'</strong><br>'+h(summarize(c.before))+' → '+h(summarize(c.after))+'</p>').join('')+
 (e.derived?'<p class="small">After this step: HP '+h(e.derived.hp??'—')+' · AC '+h(e.derived.ac)+' · BAB '+h(E.sig(e.derived.bab))+' · Effort '+h(e.derived.effort??'—')+' · '+h(e.derived.required)+' open checks</p>':'')+'</details>').join('')+'</div></div>';
}
function weaponRows(){
 return '<div class="table-scroll"><table><thead><tr><th>Weapon</th><th>Attack</th><th>Damage</th><th>Shock</th><th>Range / magazine</th></tr></thead><tbody>'+
 m.weapons.map(w=>'<tr><td>'+details('gear',w.name,w.displayName??w.name,'topic-name')+(w.integral?' <small>Integral</small>':'')+(w.page?' <span class="item-ref">'+cited('p. '+w.page,'gear',w.name)+'</span>':'')+'</td><td>'+E.sig(w.hit)+' ('+h(w.attr+(w.name==='Grenade'?', '+w.skill:'') )+')</td><td>'+h(w.damage)+'</td><td>'+(w.shock?h(w.shock+' / '+(w.vs==='any'?'any AC':w.vs)):'—')+'</td><td>'+h(w.range?w.range+(w.mag?' m · '+w.mag+' shots':' m'):'—')+'</td></tr>').join('')+'</tbody></table></div>';
}
function sheet(){
 return '<div class="desk"><p class="kicker">LEVEL 1 · CHARACTER RECORD</p><h2>'+h(s.identity.name||'Unnamed character')+'</h2><p class="small">'+h(classLabel(s.className))+(s.background?' · '+h(s.background):'')+'</p><p class="small">Rules reference: '+h(D.source.label)+(optRules()?' + '+h(optRules()):'')+'</p>'+
    actions(button('Print / Save PDF','print',{primary:true})+button('Export JSON','export')+button('Import JSON','import'))+
    (m.checks.some(c=>c.kind==='required')?'<p class="warning">Draft: some required choices are still open.</p>':'')+
    '<p class="sheet-info"><span><strong>Homeworld:</strong> '+h(s.identity.homeworld||'—')+'</span><span><strong>Languages:</strong> '+h(s.identity.languages||'—')+'</span></p><p><strong>Goal:</strong> '+h(s.identity.goal||'—')+'</p>'+summaryStats()+
    '<div class="chips sheet-attributes" aria-label="Attributes and skill pairings">'+D.attrs.map((k,i)=>m.transProfile?.digital&&i<3?'<span class="chip">'+k+' —</span>':
    '<button type="button" class="chip attr-chip" data-action="attribute-info" data-attr="'+k+'" aria-label="'+labels[k]+' '+m.attrs[i]+', '+E.sig(m.mods[k])+' modifier; skill pairings" title="'+labels[k]+' skill pairings">'+k+' '+m.attrs[i]+' ('+E.sig(m.mods[k])+')</button>').join('')+'</div></div>'+
    '<div class="desk"><h2>Skills & Foci</h2>'+skillChips(m.skills)+focusChips()+psiChips()+
    showFray()+m.classNotes.map(n=>'<p class="small">'+h(n)+'</p>').join('')+(m.focus['Unique Gift']?'<p><strong>Unique Gift:</strong> '+h(s.picks.gift)+'</p>':'')+'</div>'+
    trueAICards(true)+transCards(true)+magicCards(true)+'<div class="desk"><h2>Combat & Equipment</h2>'+(E.isHero(s)?help('Heroic damage and healing use the conversion on p. 276. Ignore Shock; a survivable injury at zero HP normally auto-stabilizes. Vehicle and ship damage is handled separately.','pp. 276–277'):'')+(m.transProfile?.digital?help('Digital shell: no physical weapon or gear loadout.','pp. 258, 260–261'):weaponRows()+equipmentRows(true))+'</div>'+
    (s.identity.notes?'<div class="desk"><h2>Notes</h2><p class="sheet-note">'+h(s.identity.notes)+'</p></div>':'');
}
function render(full=true){
 m=E.compute(s);
 $('#heroic-mode').checked=E.isHero(s);
 $('#space-magic').checked=E.hasMagic(s);
 if($('#true-ai'))$('#true-ai').checked=E.isAI(s);
 if($('#transhuman-mode'))$('#transhuman-mode').checked=E.isTrans(s);
 $('#gm-rules-mode').textContent='· '+(E.isHero(s)?'Heroic':'Core')+(E.hasMagic(s)?' + Space Magic':'')+(E.isAI(s)?' + True AI':'')+(E.isTrans(s)?' + Transhuman':'');
 $('#rules-reference').textContent='Rules reference: '+D.source.label+(optRules()?' + '+optRules():'');
 if(full)$('#sections').innerHTML=[sectionIdentity(),sectionAttributes(),sectionBackground(),sectionClass(),sectionFoci(),sectionTraining(),magicCards(),trueAICards(),transCards(),sectionGear(),sectionHP()].join('');
 renderDraftPicker();
 $('#audit-count').textContent=s.audit.length;
 for(const b of $$('[data-dice]'))b.setAttribute('aria-pressed',String(b.dataset.dice===(memory.dice??'digital')));
 $('#sidebar').innerHTML=sidebar();
 if(view==='audit')$('#audit-panel').innerHTML=audit();
 if(view==='sheet')$('#sheet-panel').innerHTML=sheet();
}
function openManual(title,groups,act,after){
 manual={title,groups,act,after};
 $('#dice-title').textContent=title;
 $('#dice-tip').textContent=['ATTR_TOTALS','AI_TOTALS'].includes(act.type)?(E.isAI(s)?'Enter INT, WIS, and CHA totals (3–18) in order. The audit records the totals.':E.isHero(s)?'Enter each 4d6 group total after dropping the lowest die (3–18). Assign the totals after entry.':'Enter each 3d6 total (3–18) in order. Audit will record the totals, not individual dice.'):'Enter the actual die faces, not totals.';
 $('#dice-form button[type=submit]').textContent=['ATTR_TOTALS','AI_TOTALS'].includes(act.type)?'Record totals':'Record roll';
 let i=0;
 $('#dice-fields').innerHTML=groups.map(({count,sides,label})=>'<fieldset class="dice-group"><legend>'+h(label)+'</legend><div class="dice-grid">'+
  Array.from({length:count},(_,j)=>'<label>'+(['ATTR_TOTALS','AI_TOTALS'].includes(act.type)?'Total':'Die '+(j+1))+'<input name="die-'+(i++)+'" aria-label="'+h(['ATTR_TOTALS','AI_TOTALS'].includes(act.type)?label+' total':label+' die '+(j+1))+'" type="number" inputmode="numeric" min="'+(['ATTR_TOTALS','AI_TOTALS'].includes(act.type)?3:1)+'" max="'+sides+'" required step="1"></label>').join('')+'</div></fieldset>').join('');
 $('#dice-dialog').showModal();$('#dice-fields input').focus();
}
function runRoll(title,groups,act,after){
 if(memory.dice==='manual'){openManual(title,groups,act,after);return;}
 const dice=groups.flatMap(g=>E.scoreDice(g.count,g.sides));
 if(record({...act,dice,method:'digital'}))status(after?.(dice)??(title+': '+dice.join(', ')+'.'));
}
function download(name,contents,mime){
 const url=URL.createObjectURL(new Blob([contents],{type:mime}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
}
const fileName=()=>s.identity.name.trim().replace(/[^\w-]+/g,'-').replace(/^-|-$/g,'').slice(0,55)||'SWN-Character';
function auditFile(){
 return ['# SWN Character Audit · '+(s.identity.name||'Unnamed character'),
  'Source: '+D.source.name+' ('+D.source.edition+', '+D.source.pdfDate+'). Printed page references below.',
  '\n## Current checks',...m.checks.map(x=>'- '+x.msg+' ('+x.page+')'),
  '\n## Current calculations',...m.trace.map(t=>'- '+t.section+' / '+t.label+': '+t.value+' ('+t.page+')'),
  '\n## History',...s.audit.flatMap((e,i)=>['\n### '+(i+1)+'. '+e.action,'Time (UTC): '+e.at+(e.source?' · '+e.source:''),
   ...(e.dice?['Dice: '+e.dice.input+'; '+diceNotation(e.dice)+'; '+e.dice.faces.join(', ')+(e.dice.groups?'':' = '+e.dice.total)+(e.dice.result!==undefined?' · '+e.dice.result:''),...((e.dice.groups??[]).map(g=>'- '+(g.drop!=null?'Roll '+(e.dice.groups.indexOf(g)+1):g.attribute)+': '+g.faces.join(' + ')+(g.drop!=null?' − '+g.drop+' dropped':'')+' = '+g.total))]:[]),
   ...(e.entered?[e.entered.method,...e.entered.scores.map(x=>'- '+x.attribute+': '+x.total)]:[]),
   ...e.changes.map(c=>'- '+c.field+': '+summarize(c.before)+' → '+summarize(c.after)),
   ...(e.derived?['After this event: '+JSON.stringify(e.derived)]:[])]),''].join('\n');
}
function sampleDraft(which){
 if(!memory.states[which])return;
 const next=memory.states[which], origin=versions[which]??null;
 openDraft(next,origin);
}
function openDraft(next,origin=null){
 persist();
 if(store?.deleted(next.id,origin)){status('That draft was deleted in another tab.');return;}
 s=next;basis=origin;savedState=origin?JSON.stringify(s):null;
 opened=new Set(['Identity','Attributes']);status('');persist();showView('build');render();
}
window.addEventListener('storage',ev=>{
 if(!store?.watches(ev.key))return;
 try{if(handleDeletedElsewhere())return;refreshDrafts(store.load());renderDraftPicker();$('#sidebar').innerHTML=sidebar();}catch{}
});
document.addEventListener('toggle',ev=>{
 const n=ev.target;if(n.matches?.('details[data-section]')){if(n.open)opened.add(n.dataset.section);else opened.delete(n.dataset.section);}
},true);
document.addEventListener('change',ev=>{
 const n=ev.target, field=n.dataset.field,v=n.value;
 if(n.id==='draft-select'){sampleDraft(v);return;}
 if(['heroic-mode','space-magic','true-ai','transhuman-mode'].includes(n.id)){
  const heroic=$('#heroic-mode').checked,spaceMagic=$('#space-magic').checked,trueAI=$('#true-ai').checked&&!(n.id==='transhuman-mode'&&n.checked),transhuman=($('#transhuman-mode')?.checked??false)&&!(n.id==='true-ai'&&n.checked);
  if(heroic===E.isHero(s)&&spaceMagic===E.hasMagic(s)&&trueAI===E.isAI(s)&&transhuman===E.isTrans(s))return;
  openDraft(E.initial(undefined,undefined,{heroic,spaceMagic,trueAI,transhuman}));$('#gm-options').open=true;
  status('New '+(heroic?'Heroic':'Core')+(spaceMagic?' + Space Magic':'')+(trueAI?' + True AI':'')+(transhuman?' + Transhuman':'')+' draft started. Your previous draft was kept.');return;
 }
 if(n.id==='gear-filter'){gearCategory=v;$('#gear-item').innerHTML=opts(shopOptions(),'');$('#catalog-details').disabled=true;return;}
 if(n.id==='gear-item'){$('#catalog-details').disabled=!v;return;}
 if(n.dataset.learning){
  const skill=n.dataset.learning,step=Number(n.dataset.step);
  if(record({type:'LEARNING_PICK',skill,step,checked:n.checked})){
   const controls=$$('[data-learning]').filter(x=>x.dataset.learning===skill&&!x.disabled);
   (controls.find(x=>Number(x.dataset.step)===step)??controls[0])?.focus({preventScroll:true});
  }else{n.checked=!n.checked;}
  return;
 }
 if(!field)return;
 let action=null, redraw=true;
 if(field.startsWith('identity:')){action={type:'IDENTITY',key:field.split(':')[1],value:v};redraw=false;}
 else if(field.startsWith('hero-attr:'))action={type:'ASSIGN_HERO_ROLL',index:+field.split(':')[1],value:+v};
 else if(field.startsWith('attr:'))action={type:'ASSIGN',index:+field.split(':')[1],value:+v};
 else if(field.startsWith('trans:'))action={type:'TRANS_OPTION',key:field.split(':')[1],value:v};
 else if(field.startsWith('trans-flag:'))action={type:'TRANS_OPTION',key:field.split(':')[1],value:n.checked};
 else if(field.startsWith('ai:')){const key=field.split(':')[1];action={type:'AI_OPTION',key,value:key==='node'?+v:v};}
 else if(field.startsWith('ai-flag:'))action={type:'AI_OPTION',key:field.split(':')[1],value:n.checked};
 else if(field.startsWith('magic:'))action={type:'MAGIC_TEXT',key:field.split(':')[1],value:v};
 else if(field.startsWith('magic-flag:'))action={type:'MAGIC_FLAG',key:field.split(':')[1],value:n.checked};
 else if(field.startsWith('focus:'))action={type:'FOCUS',index:+field.split(':')[1],value:v};
 else if(field.startsWith('equip:'))action={type:'EQUIP',kind:field.split(':')[1],value:v};
 else if(field.startsWith('place:'))action={type:'PLACE',id:field.split(':')[1],value:v};
 else if(field.startsWith('pick:'))action={type:'PICK',key:field.split(':')[1],value:v};
 else if(field==='gift'){action={type:'GIFT',value:v};redraw=false;}
 else{const simple={ability:'ATTRIBUTE_MODE',boost:'BOOST',background:'BACKGROUND','background-mode':'BACKGROUND_MODE',class:'CLASS','gear-mode':'GEAR_MODE',pack:'PACK','grenade-skill':'GRENADE_SKILL'};if(simple[field])action={type:simple[field],value:v};}
 if(action){const yes=record(action,redraw);if(yes&&redraw&&document.activeElement===document.body)$$('[data-field]').find(x=>x.dataset.field===field)?.focus({preventScroll:true});}
});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;
 if(b.dataset.view){showView(b.dataset.view);return;}
 if(b.dataset.dice){memory.dice=b.dataset.dice;persist();render();return;}
 if(b.id==='delete-draft'){
  if(!store||!basis){reportError(Error('This character is not saved in this browser.'));return;}
  const id=s.id,origin=basis;
  const title=s.identity.name.trim()||$('#draft-select').selectedOptions?.[0]?.textContent||'Untitled character';
  if(!window.confirm('Permanently delete "'+title+'" from this browser? This cannot be undone.'))return;
  try{store.remove(id,origin);afterDraftDeletion(store.load());status('Deleted '+title+'.');$('#draft-select').focus();}catch(e){reportError(e);}
  return;
 }
 if(b.id==='new'){openDraft(E.initial());status('New character started. Previous drafts remain in the menu.');return;}
 if(b.id==='all-open'||b.id==='all-close'){
  const open=b.id==='all-open';for(const el of $$('[data-section]')){el.open=open;if(open)opened.add(el.dataset.section);else opened.delete(el.dataset.section);}
  return;
 }
 const idx=Number(b.dataset.index);
 switch(b.dataset.action){
 case 'info':ev.preventDefault();ev.stopPropagation();showRules(b.dataset.info,b);break;
 case 'stat-help':showStatHelp(b.dataset.stat,b);break;
 case 'page-rule':ev.preventDefault();ev.stopPropagation();showPageNote(b);break;
 case 'attribute-info':showAttributeRules(b.dataset.attr,b);break;
 case 'topic-details':showTopic(b.dataset.kind,b.dataset.topic,b);break;
 case 'catalog-details':{const key=$('#gear-item')?.value;if(key)showTopic('gear',key,b);break;}
 case 'view-sheet':showView('sheet');$('#tab-sheet').focus();break;
 case 'clear-learning':record({type:'CLEAR_LEGACY_LEARNING',index:idx});break;
 case 'attr-totals':
  openManual('Enter physical attribute totals',E.rollAttrs(s).map(k=>({count:1,sides:18,label:E.isHero(s)&&!E.isAI(s)?'Roll '+(D.attrs.indexOf(k)+1):labels[k]})),{type:E.isAI(s)?'AI_TOTALS':'ATTR_TOTALS'},()=> 'Recorded physical dice totals in Audit.');break;
 case 'attr-dice':
  runRoll('Starting attributes',E.rollAttrs(s).map(k=>({count:E.scoreGroup(s),sides:6,label:E.isHero(s)&&!E.isAI(s)?'Roll '+(D.attrs.indexOf(k)+1):labels[k]})),{type:E.isAI(s)?'AI_DICE':'ATTR_DICE'},()=> 'Recorded the dice groups in Audit.');break;
 case 'bg-dice':
  runRoll('Background',[{count:1,sides:20,label:'Background d20'}],{type:'BACKGROUND'},d=>'Rolled '+d[0]+': '+s.background+'.');break;
 case 'bg-roll':{
  const table=$('#table-'+idx)?.value??'learning', label=table==='growth'?'Growth':'Learning';
  runRoll('Background '+label,[{count:1,sides:table==='growth'?6:8,label}],{type:'BG_ROLL',index:idx,table},d=>label+' roll '+(idx+1)+': '+d[0]+'.');break;
 }
 case 'class-roll':
  runRoll('Random class',[{count:1,sides:E.classesFor(s).length,label:'Class d'+E.classesFor(s).length}],{type:'CLASS_ROLL'},()=>classLabel(s.className)+'.');break;
 case 'hp':
  runRoll('Starting hit points',[{count:1,sides:6,label:'Hit points d6'}],{type:'HP'},d=>'Rolled '+d[0]+'. Maximum HP is '+m.hp+'.');break;
 case 'credits':
  runRoll('Starting credits',[{count:2,sides:6,label:'Starting credits'}],{type:'CREDITS'},()=> 'Starting credits: '+fmt(m.start)+'.');break;
 case 'buy':{const v=$('#gear-item')?.value,q=Number($('#gear-qty')?.value);
  if(!v){status('Choose a catalog item first.',true);break;}
  if(record({type:E.isTrans(s)?'TRANS_GEAR':'BUY',value:v,qty:q})){status('Added '+q+' × '+v+'.');$('#gear-item').value=v;$('#catalog-details').disabled=false;}
  break;}
 case 'remove':record({type:'REMOVE',id:b.dataset.id});break;
 case 'view-audit':showView('audit');$('#tab-audit').focus();break;
 case 'export':
  download(fileName()+'.json',JSON.stringify({game:'Stars Without Number Revised',format:'swn-character-v1',source: D.source,...(optRules()?{optionalRules:optRules()}:{}),character:s,calculations:m.trace,validation:m.checks},null,2),'application/json');status('Exported character JSON with its audit trail.');break;
 case 'audit-export': download(fileName()+'-Audit.md',auditFile(),'text/markdown');status('Exported the readable audit.');break;
 case 'import':$('#import-file').click();break;
 case 'print':showView('sheet');window.print();break;
 }
});
$('.tabs').addEventListener('keydown',ev=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))return;
 const tabs=$$('.tabs [role=tab]'),current=tabs.indexOf(document.activeElement);
 if(current<0)return;
 ev.preventDefault();const pos=ev.key==='Home'?0:ev.key==='End'?tabs.length-1:(current+(ev.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
 showView(tabs[pos].dataset.view);tabs[pos].focus();
});
$('#dice-form').addEventListener('submit',ev=>{
 ev.preventDefault();if(!manual)return;
 const {act,after,title}=manual, dice=$$('#dice-fields input').map(x=>Number(x.value));
 const event=['ATTR_TOTALS','AI_TOTALS'].includes(act.type)?{...act,totals:dice}:{...act,dice,method:'manual'};
 if(record(event)){
  $('#dice-dialog').close();manual=null;
  status(after?.(dice)??(title+' recorded.'));
 }
});
$('#dice-cancel').addEventListener('click',()=>{$('#dice-dialog').close();manual=null;});
$('#dice-dialog').addEventListener('cancel',()=>{manual=null;});
$('#import-file').addEventListener('change',async e=>{
 const [f]=e.target.files;if(!f)return;
 try{if(f.size>10*1024*1024)throw Error('Character imports must be smaller than 10 MB.');
  const next=E.importState(JSON.parse(await f.text()));openDraft(next);status('Imported the character and its audit as a separate local draft.');}
 catch(err){reportError(err);}finally{e.target.value='';}
});
$('#rules-close').addEventListener('click',()=>$('#rules-dialog').close());
$('#rules-page-back').addEventListener('click',()=>clearPageNote(true));
$('#rules-reference').textContent='Rules reference: '+D.source.label;
persist();render();
})(globalThis.SWNData,globalThis.SWNEngine,globalThis.SWNHelp,globalThis.SWNDraftStore);
