import {sectorIndex,key as hexKey,distance as hexDistance} from '../sectors/sector-engine.mjs';
import {getSector,listSectors,sectorArgs,sectorLink} from '../sectors/sector-store.mjs';
import {profiles,byId} from './faction-catalog.mjs';
import {stats,actions,maxHP,baseIncome,dueList,income,firstDie,diceSpec,stockAsset,blankFaction,newCampaign,reduce,playerNews,demo} from './faction-engine.mjs';
import {makeId,readSaved,persist,importCopy} from './faction-store.mjs';

const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pnum=(s,lo=0,hi=99999999)=>Number.isInteger(s)&&s>=lo&&s<=hi;
const h=(label,name,value='',opt={})=>'<label'+(opt.wide?' class="wide"':'')+'>'+esc(label)+'<input name="'+name+'" type="'+(opt.num?'number':'text')+'" value="'+esc(value)+'" '+(opt.num?'min="'+(opt.min??0)+'" max="'+(opt.max??99999)+'" step="1"':'maxlength="'+(opt.max??120)+'"')+(opt.optional?'':' required')+(['home','world'].includes(name)?' list="sector-systems"':'')+'></label>';
const area=(label,name,value='',max=2000)=>'<label class="wide">'+esc(label)+'<textarea name="'+name+'" rows="2" maxlength="'+max+'">'+esc(value)+'</textarea></label>';
const list=(label,name,rows,value='',empty=null)=>'<label>'+esc(label)+'<select name="'+name+'">'+(empty===null?'':'<option value="">'+esc(empty)+'</option>')+rows.map(([key,title])=>'<option value="'+esc(key)+'"'+(key===value?' selected':'')+'>'+esc(title)+'</option>').join('')+'</select></label>';
const box=(label,name)=>'<label class="check wide"><input name="'+name+'" type="checkbox">'+esc(label)+'</label>';
const submit=(label,primary=true)=>'<button'+(primary?' class="primary"':'')+' type="submit">'+esc(label)+'</button>';
const fields=content=>'<div class="fields">'+content+'</div>';
const form=(kind,body,button)=>'<form data-kind="'+kind+'">'+body+(button?submit(button):'')+'</form>';
const flabel=f=>[f.id,f.name];
const alabel=a=>[a.id,a.name+' · '+a.world+' · '+a.hp+'/'+a.max+' HP'];
const ready=a=>a.hp>0&&!a.wait&&!a.missed;
const same=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase();
const rules={
 'order':['Turn order','213','Roll once to find the first faction on the list, then work down the list and wrap. If a roll points beyond the end of the list, roll again. This tracker records the die and the resulting order.'],
 'income':['Income and upkeep','213, 217','Income is half Wealth rounded up, plus one quarter of Force and Cunning combined rounded down. Pay maintenance and one additional FacCred per asset beyond its rating limit. Bases do not count. If an asset cannot be maintained, it is unusable; missing two consecutive payments loses it. Change the priority order when funds are short.'],
 'profile':['Faction HP and advancement','212, 217','Maximum HP is 4 plus the HP value of each of the three ratings. Complete a goal to earn its agreed difficulty as XP. Spend XP when opening that faction’s turn, before income.'],
 'attack':['Opposed attacks','214, 216','Each side rolls a d10 and adds the attribute named on the attacker’s profile. High attack deals damage; high defense counters; a tie triggers both. A defender may redirect damage to a ready local base, which also damages the faction, capped by the base’s remaining HP. Use extra dice only when a rule grants them; keep each side’s highest.'],
 'buy':['Asset purchases and refits','214, 216','A purchase needs sufficient faction rating and local tech level, plus a homeworld or local base. Some assets also need government permission or starship infrastructure. Purchases and refits are unavailable until the buyer’s next turn. A refit stays in the same asset type and costs the positive difference. Enter effective TL and any approved discounts.'],
 'repair':['Repair','215','For assets, each increment restores HP equal to its ruling rating. Costs are 1, then 2, then 3 FacCreds and so on in the same action. A faction repair costs 1 and restores the rounded average of its highest and lowest ratings.'],
 'expand':['Bases and influence','214, 216','An existing asset provides the foothold to build a base. Price is 1 FacCred per maximum HP, capped by faction maximum HP. Rival factions at the system contest the build with Cunning. A rival that ties or beats the owner may attack immediately; record any resulting HP changes as a ruling.'],
 'edge':['GM-resolved effects','215–225','Use GM rulings for special asset abilities, tag effects, contest reactions, or events decided by the players. The tracker records changes but does not decide permissions, narrative outcomes, or planetary seizure.'],
 'audit':['Audit and player news','213','The audit is private GM material. It records the turn order, income, upkeep, actions, dice, and changes. Use the separate news box to rewrite events as information the players may know.'],
 'goal':['Faction goals','213, 217','A faction pursues one goal at a time. Completion awards its difficulty in XP. Abandoning a goal forfeits that turn’s income and ends action-taking for the turn.']
};
const info=k=>'<button type="button" class="ref" data-help="'+k+'" aria-label="Rules: '+esc(rules[k][0])+'" title="'+esc(rules[k][0])+'">ⓘ p. '+esc(rules[k][1])+'</button>';
const data=f=>new FormData(f);
const val=(d,k)=>String(d.get(k)||'').trim();
const num=(d,k,fallback=0)=>val(d,k)===''?fallback:Number(d.get(k));
const ck=(d,k)=>d.has(k);
const optnum=(d,k)=>num(d,k,null);
let storage=localStorage;
let saved=readSaved(storage)[0]??null;
let s=saved?.state??newCampaign(makeId());
const loc=sectorArgs(location.href);let selectedMap=loc.sector;
let editFaction='', actionKey='attack', mode='digital', buyProfile='', sourceAsset='', defFaction='', defTarget='', site='';
const find=id=>s.factions.find(f=>f.id===id);
const cur=()=>find(s.order[s.cursor]);
const idle=()=>!cur();
const pick=(values,v)=>values.some(([k])=>k===v)?v:values[0]?.[0]??'';
function say(msg,error=false){$('message').textContent=msg;$('message').classList.toggle('error',error);}
function keepState(next,msg){
 const row=persist(storage,next,saved?.state.id===next.id?saved.rev:null);
 s=row.state;saved=row;if(row.conflict)msg='Another tab changed that campaign. Kept this work in a separate conflicted copy.';
 if(msg)say(msg);render();
}
function execute(x){
 const next=reduce(s,x);
 if(x.type==='undo')next.news=s.news;
 keepState(next,x.type==='undo'?'Last step undone.':next.log.at(-1)?.message||'Saved.');
}
function draw(sides){
 const limit=Math.floor(4294967296/sides)*sides;let n;
 do{n=crypto.getRandomValues(new Uint32Array(1))[0];}while(n>=limit);
 return 1+n%sides;
}
function dieFields(key,label,formula){
 if(!formula||formula==='special')return '';
 const d=diceSpec(formula);return mode==='manual'?h(label+' ('+formula+'; comma-separated faces)',key,'',{optional:true,max:120}):'';
}
function faces(x){return x?x.split(/[\s,]+/).map(Number):[];}
function rollDamage(d,k,expression){
 if(!expression||expression==='special')return [];
 const spec=diceSpec(expression);return mode==='manual'?faces(val(d,k)):Array.from({length:spec.n},()=>draw(spec.sides));
}
function diceMode(){return list('Dice mode','mode',[['digital','Digital dice'],['manual','Enter physical rolls']],mode);}
function profileSelect(name='profile',value=buyProfile,allowCustom=true,kind=''){
 const rows=profiles.filter(p=>!kind||p.kind===kind).map(p=>[p.id,p.name+' · '+p.group+' '+p.rank+' · TL'+p.tl+' · '+p.cost+' FC']);
 if(allowCustom)rows.push(['custom','Custom asset profile']);
 return list('Asset profile',name,rows,value,'Choose profile');
}
function describe(key){
 const p=byId[key];return p?'<p class="hint inline-note">'+esc(p.name)+' · '+p.hp+' HP · '+esc(p.kind)+(p.attack?' · '+esc(p.attack.join(' / ')):'')+(p.counter?' · counter '+esc(p.counter):'')+' · p. '+p.page+(p.flags?' · special rules or permission: '+esc(p.flags):'')+'</p>':'';
}
function custom(w=''){
 return fields(h('Asset name','assetName')+h('Location','world',w)+list('Requirement attribute','group',stats.map(x=>[x,x]))+h('Minimum rating','rank',1,{num:true,min:1,max:8})+h('Asset type','kind','Facility')+h('Max HP','max',4,{num:true,min:1})+h('Purchase cost','price',2,{num:true})+h('Minimum TL','minTL',0,{num:true,max:9})+h('Upkeep each turn','upkeep',0,{num:true,max:999})+h('Passive income','passive',0,{num:true,max:999})+list('Attack uses','atk',stats.map(x=>[x,x]),'','No attack')+list('Defense uses','def',stats.map(x=>[x,x]))+h('Attack dice','dam','',{optional:true})+h('Counter dice','counter','',{optional:true})+box('Planetary permission required','requiresPermission'));
}
function fromProfile(d,key,w){
 if(key!=='custom')return stockAsset(key,makeId(),w);
 const dam=val(d,'dam'),atk=val(d,'atk');
 return {id:makeId(),stock:'',name:val(d,'assetName'),world:w,group:val(d,'group'),rank:num(d,'rank'),kind:val(d,'kind'),hp:num(d,'max'),max:num(d,'max'),cost:num(d,'price'),tl:num(d,'minTL'),upkeep:num(d,'upkeep'),income:num(d,'passive'),permission:ck(d,'requiresPermission'),attack:atk?[atk,val(d,'def'),dam||'special']:null,counter:val(d,'counter'),wait:false,missed:0,hidden:false,base:false,notes:''};
}
function overview(){
 const counts=s.factions.length;
 $('overview').innerHTML='<h2>'+esc(s.name)+'</h2><div class="reserve"><span><strong>'+s.round+'</strong>Round</span><span><strong>'+counts+'</strong>Factions</span><span><strong>'+s.factions.reduce((n,f)=>n+f.assets.filter(a=>a.hp>0&&!a.base).length,0)+'</strong>Assets</span></div>'+form('name',fields(h('Campaign name','name',s.name)),'Save name')+(counts?'<div class="sectionlet">'+s.factions.map(f=>'<p><strong>'+esc(f.name)+'</strong><br><span class="muted">'+esc(f.home)+' · '+f.hp+'/'+maxHP(f)+' HP · '+f.credits+' FacCreds</span></p>').join('')+'</div>':'');
}
function mainTurn(){
 const f=cur();
 if(!f){
  const n=s.factions.filter(f=>f.hp>0).length,sides=firstDie(n);
  $('turn').innerHTML='<h2>'+(s.round?'Ready for round '+(s.round+1):'Start a faction round')+' '+info('order')+'</h2><p class="muted">Act in rotated roster order. Each faction receives income and pays upkeep when its own turn opens.</p>'+
   (n?form('round',fields(diceMode()+(mode==='manual'?h('First faction · d'+sides,'roll',1,{num:true,min:1,max:sides}):'')),'Start round'):'<p class="inline-note">Add a faction below or try the demo campaign.</p>');
  return;
 }
 const header='<h2>'+esc(f.name)+'</h2><p class="muted">Round '+s.round+' · Faction '+(s.cursor+1)+' of '+s.order.length+'</p><div class="pills">'+s.order.map((id,i)=>'<span class="pill'+(i===s.cursor?' current':'')+'">'+esc(find(id).name)+(i<s.cursor?' ✓':'')+'</span>').join('')+'</div>';
 if(!f.hp){$('turn').innerHTML=header+form('advance','<p>Eliminated faction. Skip its turn.</p>','Skip faction');return;}
 if(!s.turn){
  const due=dueList(f).filter(a=>a.cost);
  const ups=stats.filter(k=>f.ratings[k]<8).map(k=>[k,k+' (current '+f.ratings[k]+')']);
  const out=due.map((a,i)=>h(a.name+' · '+a.cost+' FC','priority-'+a.id,i+1,{num:true,min:1,max:250})).join('');
  $('turn').innerHTML=header+'<div class="reserve"><span><strong>'+f.credits+'</strong>Current FC</span><span><strong>+'+income(f)+'</strong>Income</span><span><strong>'+due.reduce((n,a)=>n+a.cost,0)+'</strong>Upkeep due</span></div>'+form('start','<p>Ratings income '+baseIncome(f)+'; ready or activating asset income '+(income(f)-baseIncome(f))+'. '+info('income')+'</p>'+
   (out?'<details><summary>Upkeep priority (lowest number pays first)</summary>'+fields(out)+'</details>':'')+
   fields(list('Optional XP upgrade','raise',ups,'','No upgrade')+(f.goal&&!f.moving?box('Abandon the current goal (forfeit all income and the action)','abandon'):'')+(f.moving?'<p class="wide inline-note">Relocating to '+esc(f.moving.to)+': no normal action this turn.</p>':'')),'Open turn');
  return;
 }
 const a=s.turn.action||actionKey;
 const restricted=['moving','abandon'].includes(a);
 let actionOptions=Object.entries(actions).filter(([k])=>!['moving','abandon'].includes(k)).map(([k,[v]])=>[k,v]);
 if(s.turn.action)actionOptions=[[a,actions[a][0]]];
 $('turn').innerHTML=header+'<p><strong>'+f.credits+' FacCreds</strong> available. '+(s.turn.action?'Action locked: '+esc(actions[a][0])+'.':'Choose one action type; use it wherever the rules allow.')+'</p>'+
  (restricted?'<p class="inline-note">No other actions this turn.</p>':fields(list('Action type','action',actionOptions,a)+diceMode())+actionForm(a,f))+
  '<div class="sectionlet">'+form('advance','',s.turn.action?'Finish faction turn':'Pass and finish faction turn')+'</div>';
}
function actionForm(key,f){
 const assets=f.assets.filter(ready), normal=assets.filter(a=>!a.base), worldList=[...new Set(f.assets.filter(a=>a.hp>0).map(a=>a.world))];
 if(key==='pass')return '<p class="hint">Finish the turn without another action.</p>';
 if(key==='attack'){
  const aa=normal.filter(a=>a.attack&&!s.turn.used.includes(a.id));
  if(!aa.length)return '<p>No ready unused asset with an Attack profile. '+info('attack')+'</p>';
  sourceAsset=pick(aa.map(alabel),sourceAsset);
  const acting=aa.find(a=>a.id===sourceAsset);
  const rivals=s.factions.filter(g=>g.id!==f.id&&g.hp>0&&g.assets.some(a=>ready(a)&&same(a.world,acting.world)));
  if(!rivals.length)return fields(list('Attacking asset','source',aa.map(alabel),sourceAsset))+'<p>No rival targets in '+esc(acting.world)+'. '+info('attack')+'</p>';
  defFaction=pick(rivals.map(flabel),defFaction);const defender=find(defFaction);
  const bb=defender.assets.filter(a=>ready(a)&&same(a.world,acting.world));
  defTarget=pick(bb.map(alabel),defTarget);const target=bb.find(a=>a.id===defTarget);
  return form('attack','<p>Match a ready attacker with the defender’s chosen asset. '+info('attack')+'</p>'+
   fields(list('Attacking asset','source',aa.map(alabel),sourceAsset)+list('Defending faction','rival',rivals.map(flabel),defFaction)+list('Defending asset','target',bb.map(alabel),defTarget)+
    h('Extra attacker d10s','extraA',0,{num:true,max:7})+h('Extra defender d10s','extraB',target.stock==='integral-protocols'?1:0,{num:true,max:7})+
    (mode==='manual'?h('Attacker d10 faces','diceA','',{max:60})+h('Defender d10 faces','diceB','',{max:60})+dieFields('damageA','Damage if attack hits',acting.attack[2])+dieFields('damageB','Damage if defender counters',target.counter):'')+
    (bb.some(a=>a.base)?box('Defender redirects damage to local base','redirect'):'')+(target.hidden?box('Defender volunteers this hidden asset; reveal it after fighting','hiddenDef'):'')
   )+'<p class="hint">'+esc(acting.attack.join(' · '))+' vs '+esc(defender.name)+(target.counter?' · counter '+esc(target.counter):'')+'. Profile-specific effects use GM rulings.</p>','Resolve attack');
 }
 if(['buy','refit'].includes(key)){
  if(s.turn.used.length)return '<p>This action has already resolved.</p>';
  const old=key==='refit'?normal.find(a=>a.id===sourceAsset)??normal[0]:null;
  if(key==='refit'&&!old)return '<p>No ready asset to refit.</p>';
  if(old)sourceAsset=old.id;
  return form(key,'<p>'+info('buy')+' '+(key==='buy'?'Pick an asset to buy.':'The replacement stays in the same system and asset type.')+'</p>'+
    fields((old?list('Existing asset','source',normal.map(alabel),old.id):'')+profileSelect('buyProfile',buyProfile,true,old?.kind))+
    (buyProfile==='custom'?custom(old?.world||f.home):buyProfile?fields(h('Location','world',old?.world||f.home))+describe(buyProfile):'')+
    fields(h('System effective TL','siteTL',f.tl,{num:true,max:9})+h('GM-approved total cost override','override','',{num:true,optional:true})+box('Government permission confirmed if required','permission')+box('Starship infrastructure or outside support confirmed','starship')),'Apply '+key)+
    (key==='buy'&&normal.some(a=>a.kind==='Special Forces'&&!a.hidden)?form('stealth','<div class="sectionlet">'+fields(list('Buy Stealth for a Special Forces asset','target',normal.filter(a=>a.kind==='Special Forces'&&!a.hidden).map(alabel)))+'</div>','Buy Stealth · 2 FC'):'');
 }
 if(key==='repair'){
  const choices=[['','Faction HP'],...normal.map(alabel)];
  return form('repair','<p>'+info('repair')+' The quote goes into the audit.</p>'+fields(list('Repair target','repairTarget',choices,site)+h('Asset repair increments','steps',1,{num:true,min:1,max:100})+h('GM-approved cost override','override','',{num:true,optional:true})),'Apply repair');
 }
 if(key==='sell'){
  if(!assets.length||s.turn.used.length)return '<p>No further sale available.</p>';
  return form('sell',fields(list('Asset to sell','target',assets.map(a=>[a.id,a.name+' · '+a.world+' · +'+(a.base?0:Math.floor(a.cost/2))+' FC']))),'Sell selected asset');
 }
 if(key==='expand'){
  const sites=worldList.map(w=>[w,w]);site=pick(sites,site);
  if(!site)return '<p>Register or move a foothold asset first.</p>';
  const opponents=s.factions.filter(g=>g.id!==f.id&&g.hp>0&&(same(g.home,site)||g.assets.some(a=>ready(a)&&same(a.world,site))));
  const existing=assets.find(a=>a.base&&same(a.world,site));
  return form('expand','<p>'+info('expand')+' '+(existing?'Set the maximum HP of the current base.':'Found a base where you already have an asset.')+'</p>'+
   fields(list('System','site',sites,site)+h('Desired base HP','hp',existing?.max??1,{num:true,min:1,max:maxHP(f)})+
    (!existing&&mode==='manual'&&opponents.length?h('Your Cunning contest d10','roll',1,{num:true,min:1,max:10})+opponents.map(g=>h(g.name+' contest d10','roll-'+g.id,1,{num:true,min:1,max:10})).join(''):'')
   ),'Apply influence change');
 }
 if(key==='relocate'){
  const options=assets.filter(a=>a.base&&!same(f.home,a.world));
  return options.length?form('relocate','<p>Moving uses the current action, then blocks one turn per hex.</p>'+
   fields(list('Destination base','site',options.map(w=>[w.world,w.world]))+h('Destination TL','siteTL',f.tl,{num:true,max:9})+h('Distance in hexes','hexes',1,{num:true,min:1,max:99})),'Begin relocation'):'<p>No ready base away from the homeworld.</p>';
 }
 return '<p class="inline-note">'+esc(actions[key][0])+': use <strong>GM rulings</strong> below, select <strong>Use this turn’s action</strong>, and record the effects. '+info('edge')+'</p>';
}
function roster(){
 const groups=s.factions;
 if(!find(editFaction))editFaction=groups[0]?.id??'';
 const f=find(editFaction);
 let inner=list('Inspect faction','factionPick',groups.map(flabel),editFaction,'No faction selected');
 if(f){
  const counts=dueList(f);
  inner+='<div class="sectionlet"><h2>'+esc(f.name)+' '+info('profile')+'</h2><div class="pills">'+stats.map(k=>'<span class="pill">'+k+' '+f.ratings[k]+'</span>').join('')+'</div><p>'+esc(f.home)+' · TL'+f.tl+' · '+f.xp+' XP · '+f.credits+' FacCreds</p>'+
   '<details class="entry"><summary>Faction profile and goals</summary>'+form('profile',fields(h('Faction name','name',f.name)+h('Homeworld TL','tl',f.tl,{num:true,max:9})+h('Tags','tags',f.tags,{max:300,optional:true})+h('Goal','goal',f.goal,{max:400,optional:true,wide:true})+h('Goal reward XP','reward',f.reward,{num:true,max:99})+area('GM notes','notes',f.notes,4000)),'Save profile')+(f.goal?form('goal','<p>'+info('goal')+' Complete only after the goal is achieved in play.</p>','Mark goal complete'):'')+'</details>'+
   '<h3>Assets</h3>'+f.assets.map(a=>{
    const p=byId[a.stock], cost=counts.find(x=>x.id===a.id)?.cost;
    const status=[a.hp===0?'Lost':a.wait?'Activating next turn':a.missed?'Unmaintained':'Ready',a.hidden?'Hidden':''].filter(Boolean).join(' · ');
    return '<details class="entry"><summary>'+esc(a.name)+' <span class="muted">· '+esc(a.world)+' · '+a.hp+'/'+a.max+' HP · '+status+'</span></summary><p>'+esc(a.kind)+(a.group?' · '+a.group+' '+a.rank:'')+' · upkeep '+(cost??0)+' FC (including over-cap)'+(a.income?' · +'+a.income+' income':'')+(p?' · printed p. '+p.page:'')+'</p><p>'+(a.attack?'Attack: '+esc(a.attack.join(' / ')):'No normal attack')+(a.counter?' · counter '+esc(a.counter):'')+'</p></details>';
   }).join('')+'</div>';
  if(idle()){
   const key=seedProfile;
   inner+='<details class="entry" data-preserve="asset"><summary>Register an existing asset</summary>'+form('asset',fields(profileSelect('seedProfile',key))+(
    key==='custom'?custom(f.home):fields(h('Location','world',f.home))+describe(key)
   )+fields(box('Hidden from other factions','hidden')),'Add existing asset')+'</details>';
  }
 }
 if(idle())inner+='<details class="entry" data-preserve="add" '+(!groups.length?'open':'')+'><summary>Add a faction</summary>'+form('faction',fields(h('Faction name','name')+h('Home system','home')+h('Homeworld TL','tl',4,{num:true,max:9})+
 stats.map(k=>h(k,k,2,{num:true,min:1,max:8})).join('')+h('Starting FacCreds','credits',0,{num:true}))+ '<p class="hint">Adds a home base at full faction HP. Register initial assets separately, without charging the treasury.</p>','Create faction')+'</details>';
 $('roster').innerHTML=inner;
}
let seedProfile='';
function rulings(){
 const f=find(rulingFaction)||cur()||find(editFaction);
 if(!f){$('rulings').innerHTML='<p>Add a faction first.</p>';return;}
 rulingFaction=f.id;
 $('rulings').innerHTML='<p>Record a special effect, a PC-driven change, or a rule the table resolved. The tracker does not automate special abilities, seizure, or contested-base reaction attacks. '+info('edge')+'</p>'+form('ruling',fields(
  list('Affected faction','rulingFaction',s.factions.map(flabel),f.id)+
  h('Ruling reason','reason','',{wide:true})+
  (s.turn&&cur()?.id===f.id?box('Use this turn’s action','actionUsed')+list('Action to record','key',Object.entries(actions).filter(([k])=>!['moving','abandon','pass','relocate'].includes(k)).map(([k,[v]])=>[k,v]),s.turn.action||actionKey):'')+
  '<label>Net FacCred change<input name="delta" type="number" value="0" min="-999999" max="999999"></label>'+
  h('Set faction HP (optional)','factionHP','',{num:true,max:maxHP(f),optional:true})+
  list('Affected asset','target',f.assets.map(alabel),'','No asset change')+
  h('Set asset location (optional)','world','',{optional:true})+
  h('Set asset HP (optional)','hp','',{num:true,optional:true})+
  list('Asset visibility','visibility',[['keep','Leave unchanged'],['hidden','Mark hidden'],['visible','Mark visible']])+
  area('Private notes or special rolls','notes')
 ),'Record ruling');
}
let rulingFaction='';
function sectorHandoff(){
 const views=listSectors(storage);
 const bound=s.sector?.id;
 const preferred=bound||selectedMap;
 if(preferred)selectedMap=preferred;
 const latest=getSector(storage,preferred);
 const heading='<h2>Sector map</h2>';
 const options=views.map(r=>[r.state.id,r.state.name+' · '+r.state.systems.length+' systems']);
 $('sector-systems').innerHTML=(s.sector?.worlds??[]).filter(w=>!w.retired).map(w=>'<option value="'+esc(w.name)+'">'+esc(hexKey(w.q,w.r)+(w.tl?' · '+w.tl:''))+'</option>').join('');
 if(bound&&!latest){
  $('sector-link').innerHTML=heading+'<p class="hint">This campaign is linked to '+esc(s.sector.name)+', but its map is not in this browser. Stored system names and turns are intact.</p>';
  return;
 }
 if(!options.length){
  $('sector-link').innerHTML=heading+'<p class="hint">You can link a local map when one is available. <a href="sectors.html">Open Sector Creator</a></p>';
  return;
 }
 const offer=loc.sector&&bound&&loc.sector!==bound?'<p class="hint inline-note">This campaign is linked to a different map. Open another campaign or create a new one to link the sector you just opened.</p>':'';
 $('sector-link').innerHTML=heading+'<p class="hint">'+(bound?'Match renamed systems by ID. Sync does not change turns, balances, or asset statistics.':'Link a saved map to the selected campaign. This does not replace the campaign, factions, or turn history.')+'</p>'+offer+
  (bound?'<p><strong>'+esc(s.sector.name)+'</strong> · '+s.sector.worlds.filter(w=>!w.retired).length+' linked systems</p>':'')+
  form('link-sector',bound?'':fields(list('Map to link','mapChoice',options,preferred,'Choose saved sector')),bound?'Sync system names from map':'Link map to this campaign')+
  (latest?'<div class="buttons sectionlet"><a class="button quiet" href="'+esc(sectorLink('sectors.html',latest.state.id))+'">Open sector map</a></div>':'')+
  (bound?'<details class="entry"><summary>Linked systems and trade routes</summary><ul>'+s.sector.worlds.map(w=>'<li>'+esc(hexKey(w.q,w.r)+' · '+w.name+(w.tl?' · '+w.tl:'')+(w.retired?' · off map':''))+'</li>').join('')+'</ul>'+
    '<p><strong>Trade routes</strong></p><ul>'+((s.sector.routes??[]).map(r=>{
      const a=s.sector.worlds.find(w=>w.id===r.from), b=s.sector.worlds.find(w=>w.id===r.to);
      return '<li>'+esc(a.name+' ↔ '+b.name+' · '+hexDistance(a,b)+' hex'+(hexDistance(a,b)===1?'':'es')+(r.label?' · '+r.label:''))+'</li>';
    }).join('')||'<li>No trade routes recorded.</li>')+'</ul></details>':'');
}
function render(){
 sectorHandoff();
 const open=[...document.querySelectorAll('details[data-preserve][open]')].map(x=>x.dataset.preserve);
 const rows=readSaved(storage);
 $('campaign').innerHTML=(rows.some(r=>r.state.id===s.id)?'':'<option value="'+esc(s.id)+'">New unsaved sector</option>')+
  rows.map(r=>'<option value="'+esc(r.state.id)+'"'+(r.state.id===s.id?' selected':'')+'>'+esc(r.state.name)+'</option>').join('');
 $('undo').disabled=!s.past.length;
 $('news').value=s.news;overview();mainTurn();roster();rulings();
 for(const value of open)document.querySelector('details[data-preserve="'+value+'"]')?.setAttribute('open','');
 $('audit').innerHTML='<p>'+info('audit')+' Showing newest steps first. Undo restores game state, not the text in player news.</p>'+(s.log.length?'<ol class="turnlog" reversed start="'+s.log.length+'">'+s.log.slice().reverse().map(x=>'<li><strong>Round '+x.round+'</strong> · '+esc(x.message)+' <span class="muted">[p. '+esc(x.page)+']</span></li>').join('')+'</ol>':'<p>No steps recorded yet.</p>');
}
function download(name,contents,mime){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([contents],{type:mime}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function run(kind,d){
 const f=cur();
 switch(kind){
 case 'link-sector': {
  const r=getSector(storage,s.sector?.id||val(d,'mapChoice'));
  if(!r)throw Error('Choose a sector saved in this browser.');
  if(!r.state.systems.length)throw Error('Add at least one system to the map before linking it.');
  const next=reduce(s,{type:'sector-link',index:sectorIndex(r.state)});
  if(next===s){say('This campaign is already up to date with the map.');return;}
  selectedMap=r.state.id;keepState(next,'Linked '+r.state.name+'. Existing faction turns were preserved.');return;
 }
 case 'name':return execute({type:'name',name:val(d,'name')});
 case 'faction': {
  const q=blankFaction(makeId(),val(d,'name'),val(d,'home'),Object.fromEntries(stats.map(k=>[k,num(d,k)])),num(d,'credits'),num(d,'tl'));
  editFaction=q.id;return execute({type:'faction-add',faction:q});
 }
 case 'profile':return execute({type:'faction-edit',id:editFaction,patch:{name:val(d,'name'),tl:num(d,'tl'),tags:val(d,'tags'),goal:val(d,'goal'),reward:num(d,'reward'),notes:val(d,'notes')}});
 case 'goal':return execute({type:'goal',faction:editFaction});
 case 'asset': {const a=fromProfile(d,val(d,'seedProfile'),val(d,'world'));a.hidden=ck(d,'hidden');return execute({type:'asset-add',faction:editFaction,asset:a});}
 case 'round':{
  const n=s.factions.filter(f=>f.hp>0).length,sides=firstDie(n);
  const rerolled=[];let roll=mode==='manual'?num(d,'roll'):draw(sides);
  if(mode==='digital')while(roll>n){rerolled.push(roll);roll=draw(sides);}
  return execute({type:'round',mode,roll,rerolled});
 }
 case 'start':return execute({type:'start',abandon:ck(d,'abandon'),raise:val(d,'raise'),priority:dueList(f).filter(a=>a.cost).sort((a,b)=>num(d,'priority-'+a.id)-num(d,'priority-'+b.id)).map(a=>a.id)});
 case 'advance':return execute({type:'advance'});
 case 'attack': {
  const aa=f.assets.find(a=>a.id===sourceAsset),g=find(defFaction),b=g.assets.find(a=>a.id===defTarget);
  const xa=num(d,'extraA'),xb=num(d,'extraB');
  if(!pnum(xa,0,7)||!pnum(xb,0,7))throw Error('Use 0–7 extra d10s per side.');
  const A=mode==='manual'?faces(val(d,'diceA')):Array.from({length:1+xa},()=>draw(10));
  const B=mode==='manual'?faces(val(d,'diceB')):Array.from({length:1+xb},()=>draw(10));
  if(A.length!==1+xa||B.length!==1+xb)throw Error('Enter the exact number of dice indicated for each side.');
  const n=Math.max(...A)+f.ratings[aa.attack[0]],m=Math.max(...B)+g.ratings[aa.attack[1]];
  const counter=b.stock==='lawyers'&&aa.group==='Force'?'':b.counter;
  return execute({type:'attack',mode,attacker:aa.id,defender:g.id,target:b.id,diceA:A,diceB:B,damageA:n>=m?rollDamage(d,'damageA',aa.attack[2]):[],damageB:n<=m?rollDamage(d,'damageB',counter):[],redirect:ck(d,'redirect'),acceptHiddenDefender:ck(d,'hiddenDef')});
 }
 case 'buy':
 case 'refit': {
  const a=fromProfile(d,val(d,'buyProfile'),val(d,'world'));
  return execute({type:kind,asset:a,target:sourceAsset,tl:num(d,'siteTL'),price:optnum(d,'override'),permission:ck(d,'permission'),starship:ck(d,'starship')});
 }
 case 'sell':case 'stealth':return execute({type:kind,target:val(d,'target')});
 case 'repair':return execute({type:'repair',target:val(d,'repairTarget'),steps:num(d,'steps'),price:optnum(d,'override')});
 case 'expand':{
  const world=val(d,'site'), rivals=s.factions.filter(g=>g.id!==f.id&&g.hp>0&&(same(g.home,world)||g.assets.some(a=>ready(a)&&same(a.world,world))));
  return execute({type:'expand',world,id:makeId(),hp:num(d,'hp'),roll:mode==='manual'?num(d,'roll'):draw(10),responses:rivals.map(g=>({id:g.id,roll:mode==='manual'?num(d,'roll-'+g.id):draw(10)}))});
 }
 case 'relocate':return execute({type:'relocate',world:val(d,'site'),tl:num(d,'siteTL'),hexes:num(d,'hexes')});
 case 'ruling':{
  const v=val(d,'visibility'),target=val(d,'target');
  if(!target&&(val(d,'world')||val(d,'hp')||v!=='keep'))throw Error('Select an asset for asset changes.');
  return execute({type:'ruling',faction:rulingFaction,reason:val(d,'reason'),delta:num(d,'delta'),factionHP:optnum(d,'factionHP'),target,world:val(d,'world'),hp:optnum(d,'hp'),hidden:v==='keep'?undefined:v==='hidden',when:ck(d,'actionUsed')?'action':'event',key:val(d,'key'),text:val(d,'notes')});
 }
 default:throw Error('Unknown action.');
 }
}
document.addEventListener('submit',e=>{
 const f=e.target;if(!f.dataset.kind)return;e.preventDefault();const kind=f.dataset.kind;
 const panel=f.closest('.panel');
 try{run(kind,data(f));}catch(e){say(e.message,true);panel?.querySelector('summary')?.focus();}
});
function resetSelectors(){editFaction='';rulingFaction='';selectedMap=loc.sector;buyProfile='';sourceAsset='';defFaction='';defTarget='';site='';seedProfile='';actionKey='attack';}
document.addEventListener('change',e=>{
 const x=e.target;
 switch(x.name){
 case 'mapChoice': selectedMap=x.value;break;
 case 'source': sourceAsset=x.value;if(actionKey==='refit')buyProfile='';mainTurn();break;
 case 'target':if(x.closest('form[data-kind="attack"]')){defTarget=x.value;mainTurn();}break;
 case 'rival':defFaction=x.value;defTarget='';mainTurn();break;
 case 'action':actionKey=x.value;site='';sourceAsset='';buyProfile='';mainTurn();break;
 case 'mode':mode=x.value;mainTurn();break;
 case 'buyProfile':buyProfile=x.value;mainTurn();break;
 case 'seedProfile':seedProfile=x.value;roster();document.querySelector('[data-preserve="asset"]')?.setAttribute('open','');break;
 case 'site':if(x.closest('form[data-kind="expand"]')){site=x.value;mainTurn();}break;
 case 'factionPick':editFaction=x.value;seedProfile='';roster();rulings();break;
 case 'rulingFaction':rulingFaction=x.value;rulings();break;
 }
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-help]');if(!b)return;
 const [title,page,copy]=rules[b.dataset.help];$('help-title').textContent=title;$('help-page').textContent='PRINTED RULEBOOK · '+page;$('help-copy').textContent=copy;$('help').showModal();
});
$('campaign').addEventListener('change',e=>{const r=readSaved(storage).find(x=>x.state.id===e.target.value);if(r){saved=r;s=r.state;resetSelectors();say('Opened '+s.name+'.');render();}});
$('new').onclick=()=>{try{resetSelectors();keepState(newCampaign(makeId()),'New sector created. Existing sectors are still saved.');}catch(e){say(e.message,true);}};
$('demo').onclick=()=>{try{resetSelectors();keepState(demo(makeId(),makeId),'Loaded a separate demo campaign. Start a round or inspect its two factions.');}catch(e){say(e.message,true);}};
$('undo').onclick=()=>{try{execute({type:'undo'});}catch(e){say(e.message,true);}};
$('backup').onclick=()=>download('SWN faction campaign - GM ONLY.json',JSON.stringify(s,null,2),'application/json');
$('share').onclick=()=>{if(!s.news.trim()){say('Enter a player-facing briefing first.',true);$('news').focus();return;}download('SWN player news.txt',playerNews(s),'text/plain');};
$('importBtn').onclick=()=>$('file').click();
$('file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{if(file.size>4500000)throw Error('Campaign file is too large.');const n=importCopy(await file.text(),makeId());resetSelectors();keepState(n,'Imported a new copy; existing campaigns are untouched.');}catch(e){say(e.message,true);}};
$('news').addEventListener('input',e=>{
 try{
  const next=reduce(s,{type:'news',text:e.target.value});
  const row=persist(storage,next,saved?.rev??null);s=row.state;saved=row;
  if(row.conflict){say('Another tab changed this campaign. Your edit is in a separate conflicted copy.');render();}
 }catch(e){say('Could not save player news: '+e.message,true);}
});
$('coverage').innerHTML='<p>Rules: faction stats, order, income and upkeep, actions, goal XP, and bases (pp. 212–217); published asset mechanical profiles (pp. 219, 221, 223). '+info('profile')+'</p><p>Tag bonuses, restrictions specific to a named asset, and campaign outcomes remain GM decisions. Use digital or physical dice; record overrides in GM rulings. No sector map or background simulation.</p>';
render();
