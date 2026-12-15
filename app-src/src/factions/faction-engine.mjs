import {mergeFactionSector,validateSectorIndex} from '../sectors/sector-engine.mjs';
import {byId} from './faction-catalog.mjs';

export const stats=['Force','Cunning','Wealth'];
export const xpTable=[0,1,2,4,6,9,12,16,20];
export const actions={attack:['Attack','214'],buy:['Buy asset','214, 216'],refit:['Refit asset','214'],repair:['Repair asset or faction','215'],sell:['Sell asset','215'],expand:['Expand influence','214, 216'],ability:['Use asset ability','215–216'],relocate:['Change homeworld','214, 216'],seize:['Seize planet','215'],pass:['Pass','213'],abandon:['Abandon goal','213, 217'],moving:['Homeworld relocation in progress','214']};
const stockUpkeep={'mercenaries':1,'pretech-researchers':1,'capital-fleet':2,'scavenger-fleet':2};
const fail=msg=>{throw new Error(msg);};
export const length=(v,max=120)=>typeof v==='string'&&v.length<=max;
const label=v=>length(v)&&v.trim().length>0;
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const positive=n=>integer(n,1,99999);
const cost=n=>integer(n,0,99999999);
const eq=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase();
const idCheck=v=>length(v,80)&&/^[a-z0-9-]+$/i.test(v);
const plus=n=>(n>=0?'+':'')+n;
const clone=x=>JSON.parse(JSON.stringify(x));
const active=a=>a.hp>0&&!a.wait&&!a.missed;
const formula=/^([1-9][0-9]?)d([2-9]|1[0-9]|20)(?:([+-])([0-9]{1,2}))?$/;
const formulaOK=x=>x===''||x==='special'||typeof x==='string'&&formula.test(x);
const scalar=(group,a)=>a?.base?null:group;
export const maxHP=f=>4+stats.reduce((s,k)=>s+xpTable[f.ratings[k]],0);
export const baseIncome=f=>Math.ceil(f.ratings.Wealth/2)+Math.floor((f.ratings.Force+f.ratings.Cunning)/4);
export const dueList=f=>{
 const counts=Object.fromEntries(stats.map(k=>[k,0]));
 return f.assets.filter(a=>a.hp>0).map(a=>{
  const over=Boolean(scalar(a.group,a)&&++counts[a.group]>f.ratings[a.group]);
  return {id:a.id,name:a.name,upkeep:a.upkeep,over,cost:a.upkeep+Number(over)};
 });
};
export const income=f=>baseIncome(f)+f.assets.filter(a=>active(a)||a.wait&&a.hp>0&&!a.missed).reduce((s,a)=>s+a.income,0);
export const repairQuote=(f,a,steps=1)=>{
 if(!integer(steps,1,100))fail('Enter 1–100 repair increments.');
 if(!a)return {cost:1,hp:Math.min(maxHP(f)-f.hp,Math.round((Math.max(...Object.values(f.ratings))+Math.min(...Object.values(f.ratings)))/2))};
 if(a.base)fail('Use Expand Influence to restore or increase a base; check pp. 214 and 216.');
 if(a.rank>f.ratings[a.group])fail('Faction rating is too low to repair that asset.');
 return {cost:steps*(steps+1)/2,hp:Math.min(a.max-a.hp,f.ratings[a.group]*steps)};
};
export const firstDie=n=>[2,3,4,6,8,10,12,20].find(x=>x>=n)??n;
export function diceSpec(s) {
 if(!s||s==='special')return {n:0,sides:0,mod:0};
 const m=formula.exec(s);if(!m)fail('Use dice notation such as 2d6+1.');
 return {n:+m[1],sides:+m[2],mod:m[3]?Number(m[3]+m[4]):0};
}
export function damage(s,faces) {
 const {n,sides,mod}=diceSpec(s);
 if(!Array.isArray(faces)||faces.length!==n||faces.some(d=>!integer(d,1,sides)))fail('Enter '+n+' valid d'+sides+' faces.');
 return Math.max(0,faces.reduce((x,y)=>x+y,mod));
}
export function stockAsset(key,id,world,ready=true){
 const p=byId[key];if(!p)fail('Select a published asset profile.');
 return {id,stock:p.id,name:p.name,world,group:p.group,kind:p.kind,max:p.hp,hp:p.hp,cost:p.cost,rank:p.rank,tl:p.tl,upkeep:stockUpkeep[p.id]??0,income:p.id==='party-machine'?1:0,permission:/\bP\b/.test(p.flags)||p.id==='capital-fleet',attack:p.attack,counter:p.counter,wait:!ready,missed:0,hidden:false,base:false,notes:''};
}
export function baseAsset(id,world,hp,ready=true){
 return {id,name:'Base of Influence',stock:'',world,group:'',kind:'Base',hp,max:hp,cost:hp,rank:0,tl:0,upkeep:0,income:0,permission:false,attack:null,counter:'',wait:!ready,missed:0,hidden:false,base:true,notes:''};
}
export function blankFaction(id,name,home,ratings,credits=0,tl=4){
 const f={id,name,home,ratings,credits,tl,hp:0,xp:0,goal:'',reward:1,tags:'',notes:'',assets:[],moving:null};
 f.hp=maxHP(f);f.assets.push(baseAsset(id+'-home',home,f.hp));return f;
}
export function newCampaign(id='campaign',name='Untitled sector'){
 return {version:1,id,name,factions:[],round:0,order:[],cursor:0,turn:null,log:[],past:[],news:''};
}
function coreValid(s){
 if(!s||s.version!==1||!idCheck(s.id)||!label(s.name)||!Array.isArray(s.factions)||s.factions.length>32||!integer(s.round,0,99999)||!length(s.news,10000))fail('Invalid campaign.');
 if(s.sector!==undefined&&s.sector!==null)validateSectorIndex(s.sector);
 const ids=new Set();
 for(const f of s.factions){
  if(!idCheck(f.id)||ids.has(f.id)||!label(f.name)||!label(f.home)||!integer(f.tl,0,9)||!cost(f.credits)||!cost(f.xp)||!length(f.goal,400)||!length(f.tags,300)||!length(f.notes,4000)||!integer(f.reward,0,99)||!stats.every(k=>integer(f.ratings?.[k],1,8))||!integer(f.hp,0,maxHP(f))||!Array.isArray(f.assets)||f.assets.length>250)fail('Invalid faction profile.');
  ids.add(f.id);
  if(f.moving!==null&&(!label(f.moving?.to)||!positive(f.moving?.left)||!integer(f.moving?.tl,0,9)))fail('Invalid relocation.');
  const bases=[];
  for(const a of f.assets){
   if(!idCheck(a.id)||ids.has(a.id)||!label(a.name)||!label(a.world)||!label(a.kind)||!positive(a.max)||!integer(a.hp,0,a.max)||!cost(a.cost)||!integer(a.tl,0,9)||!integer(a.upkeep,0,999)||!integer(a.income,0,999)||!integer(a.missed,0,2)||!['hidden','base','wait','permission'].every(k=>typeof a[k]==='boolean')||!length(a.notes,2000)||!formulaOK(a.counter)||!length(a.stock,80)||(a.stock&&!byId[a.stock])||(!a.base&&(!stats.includes(a.group)||!integer(a.rank,1,8)))||!(a.attack===null||Array.isArray(a.attack)&&a.attack.length===3&&stats.includes(a.attack[0])&&stats.includes(a.attack[1])&&formulaOK(a.attack[2])))fail('Invalid asset profile.');
   if(a.base&&a.hp>0){if(bases.some(w=>eq(w,a.world)))fail('Only one active base per faction in a system.');bases.push(a.world);}
   ids.add(a.id);
  }
 }
 if(!Array.isArray(s.order)||s.order.length>s.factions.length||new Set(s.order).size!==s.order.length||s.order.some(id=>!s.factions.some(f=>f.id===id))||!integer(s.cursor,0,s.order.length))fail('Invalid turn order.');
 if(s.turn!==null&&(!s.order[s.cursor]||!Array.isArray(s.turn.used)||s.turn.used.length>250||s.turn.used.some(id=>!idCheck(id))||!Array.isArray(s.turn.repaired)||s.turn.repaired.length>251||s.turn.repaired.some(id=>!idCheck(id))||!(s.turn.action===''||Object.hasOwn(actions,s.turn.action))))fail('Invalid active turn.');
 if(!Array.isArray(s.log)||s.log.length>1500||s.log.some(x=>!integer(x?.round,0,99999)||!length(x?.message,12000)||!length(x?.page,30)))fail('Invalid audit log.');
 return s;
}
export function readCampaign(s) {
 coreValid(s);
 if(!Array.isArray(s.past)||s.past.length>20)fail('Invalid undo history.');
 for(const h of s.past){if(!h||!h.state||Object.hasOwn(h.state,'past')||Object.hasOwn(h.state,'log')||!(h.dropped===null||integer(h.dropped?.round,0,99999)&&length(h.dropped?.message,12000)&&length(h.dropped?.page,30)))fail('Invalid undo record.');coreValid({...h.state,log:[]});}
 return clone(s);
}
const events=(s,msg,page)=>{s.log.push({round:s.round,message:msg,page});if(s.log.length>1500)s.log.shift();};
const faction=(s,id)=>s.factions.find(f=>f.id===id)??fail('Select a faction.');
const asset=(f,id)=>f.assets.find(a=>a.id===id)??fail('Select a valid asset.');
const current=s=>faction(s,s.order[s.cursor]);
const liveBase=(f,w)=>f.assets.find(a=>a.base&&active(a)&&eq(a.world,w));
function cash(f,n){if(!Number.isSafeInteger(n)||!cost(f.credits+n))fail('Not enough FacCreds, or balance exceeds the tracker limit.');f.credits+=n;}
function action(s,key){
 if(!s.turn)fail('Open this faction’s turn first.');
 if(s.turn.action&&s.turn.action!==key)fail('Only one type of action per faction turn.');
 s.turn.action=key;
}
function applyDamage(f,a,n){
 const dealt=Math.min(a.hp,n);a.hp-=dealt;
 if(a.base)f.hp=Math.max(0,f.hp-dealt);
 return dealt;
}
function faceList(d){if(!Array.isArray(d)||d.length<1||d.length>8||d.some(n=>!integer(n,1,10)))fail('Enter 1–8 valid d10 faces for each side.');return Math.max(...d);}
function validSite(f,a,w,tl,p,allow,needsBase=true){
 if(needsBase&&!eq(f.home,w)&&!liveBase(f,w))fail('A ready Base of Influence is required away from the homeworld.');
 if(!integer(tl,0,9)||tl<a.tl)fail('This asset needs effective TL '+a.tl+'.');
 if(f.ratings[a.group]<a.rank)fail('This asset needs '+a.group+' '+a.rank+'.');
 if(a.permission&&!p)fail('Confirm planetary permission before acquiring this asset.');
 if(a.kind==='Starship'&&!allow)fail('Confirm the system has population or outside support for a starship asset (p. 216).');
}
export function reduce(original,x){
 if(x.type==='undo'){
  if(!original.past.length)fail('Nothing to undo.');
  const last=original.past.at(-1);return {...clone(last.state),log:[...(last.dropped?[clone(last.dropped)]:[]),...clone(original.log.slice(0,-1))],past:clone(original.past.slice(0,-1))};
 }
 if(x.type==='news'){
  if(!length(x.text,10000))fail('Player news is too long.');
  return {...original,news:x.text};
 }
 const {past,log,...snapshot}=original;const s={...clone(snapshot),log:[...log]};
 let f, a, other, detail='', pg='212–213';
 const ready=!s.order.length||s.cursor===s.order.length;
 switch(x.type){
 case 'sector-link': {
  const merged=mergeFactionSector(s,x.index);
  if(JSON.stringify(s.sector)===JSON.stringify(merged.sector)&&JSON.stringify(s.factions)===JSON.stringify(merged.factions))return original;
  s.sector=merged.sector;s.factions=merged.factions;
  detail='Synced map '+s.sector.name+' · '+s.sector.worlds.filter(w=>!w.retired).length+' systems. Turn state, balances and audit history were kept.';pg='130–131';break;}
 case 'name': s.name=x.name;detail='Renamed sector: '+x.name;break;
 case 'faction-add':
  if(!ready)fail('Add new factions between rounds.');
  s.factions.push(clone(x.faction));detail='Added faction: '+x.faction.name;break;
 case 'faction-edit':
  f=faction(s,x.id);
  if(x.patch.home!==undefined)fail('Use Change Homeworld.');
  if(x.patch.goal!==undefined&&f.goal&&x.patch.goal!==f.goal)fail('Complete or abandon the current goal first.');
  for(const k of ['name','notes','tags','goal','reward','tl'])if(Object.hasOwn(x.patch,k))f[k]=x.patch[k];
  detail='Updated '+f.name+' profile'+(Object.hasOwn(x.patch,'goal')?' · goal: '+(f.goal||'none'):'');break;
 case 'asset-add':
  if(!ready)fail('Seed existing assets between rounds; buy new ones during turns.');
  f=faction(s,x.faction);f.assets.push(clone(x.asset));detail=f.name+' registered '+x.asset.name+' at '+x.asset.world+' (starting asset, no purchase).';break;
 case 'round': {
  if(!ready)fail('Finish the current round before starting another.');
  const list=s.factions.filter(f=>f.hp>0).map(f=>f.id);
  if(!list.length)fail('Add an active faction first.');
  const sides=firstDie(list.length);
  if(!integer(x.roll,1,sides))fail('Starting roll must be on d'+sides+'.');
  if(x.roll>list.length)fail('No faction at that position. Reroll.');
  const i=x.roll-1;s.order=list.slice(i).concat(list.slice(0,i));s.round++;s.cursor=0;
  detail='Order · '+x.mode+' d'+sides+' '+x.roll+(x.rerolled?.length?' (discarded '+x.rerolled.join(', ')+')':'')+' → '+s.order.map(id=>faction(s,id).name).join(' → ');
  break;}
 case 'advance':
  if(!s.order[s.cursor])fail('There is no faction to advance.');
  f=current(s);
  if(f.hp>0&&!s.turn)fail('Open this faction’s turn first.');
  detail=f.name+(f.hp===0?' was eliminated; skipped.':' finished: '+actions[s.turn.action||'pass'][0]+'.');
  s.cursor++;s.turn=null;break;
 case 'start': {
  if(s.turn)fail('This faction already received income.');
  f=current(s);if(!f.hp)fail('This faction was eliminated.');
  if(x.abandon&&(!f.goal||f.moving))fail('No goal can be abandoned at this time.');
  if(x.raise){
   if(!stats.includes(x.raise)||f.ratings[x.raise]===8)fail('That rating cannot be improved.');
   const price=xpTable[f.ratings[x.raise]+1];if(f.xp<price)fail('Not enough faction XP.');
   f.xp-=price;f.ratings[x.raise]++;
   detail='Raised '+x.raise+' to '+f.ratings[x.raise]+' (−'+price+' XP); ';
  }
  const ordinary=baseIncome(f), gross=income(f);
  cash(f,x.abandon?0:gross);
  const list=dueList(f), charge=list.reduce((sum,r)=>sum+r.cost,0);
  const priority=x.priority||[];
  if(!Array.isArray(priority)||new Set(priority).size!==priority.length||priority.some(id=>!list.some(a=>a.id===id)))fail('Invalid upkeep order.');
  const sorted=[...priority.map(id=>list.find(a=>a.id===id)),...list.filter(a=>!priority.includes(a.id))];
  let paid=0;const skipped=[];
  for(const entry of sorted){
   a=asset(f,entry.id);a.wait=false;
   if(f.credits>=entry.cost){cash(f,-entry.cost);paid+=entry.cost;a.missed=0;}
   else{a.missed++;if(a.missed===2)a.hp=0;skipped.push(a.name+(a.hp===0?' lost':' unavailable'));}
  }
  s.turn={action:x.abandon?'abandon':'',used:[],repaired:[]};
  if(f.moving){
   s.turn.action='moving';f.moving.left--;
   if(!f.moving.left){
    const destination=liveBase(f,f.moving.to);
    if(!destination){detail+='Relocation failed: destination base lost; ';}
    else{
     const prior=f.assets.find(a=>a.base&&a.hp>0&&eq(a.world,f.home));
     const old={max:destination.max,hp:destination.hp};
     destination.max=maxHP(f);destination.hp=destination.max;
     if(prior){prior.max=old.max;prior.hp=old.hp;}
     f.home=f.moving.to;f.tl=f.moving.tl;detail+='Relocation completed to '+f.home+'; ';
    }
    f.moving=null;
   }else detail+=f.moving.left+' relocation turn(s) remaining; ';
  }
  if(x.abandon){detail+='abandoned '+f.goal+'; ';f.goal='';}
  detail=f.name+' · '+detail+'income '+(x.abandon?'0 (forfeited '+gross+')':gross+' ('+ordinary+' ratings + '+(gross-ordinary)+' assets)')+'; upkeep paid '+paid+'/'+charge+'; balance '+f.credits+(skipped.length?'; '+skipped.join(', '):'')+'.';pg='213, 217';
  break;}
 case 'goal':
  f=faction(s,x.faction);if(!f.goal)fail('There is no open goal.');
  detail=f.name+' completed '+f.goal+' and earned '+f.reward+' XP.'; f.xp+=f.reward;f.goal='';pg='217';break;
 case 'ruling': {
  f=faction(s,x.faction); if(!label(x.reason)||!length(x.text??'',2000)||!Number.isInteger(x.delta??0))fail('Record a short reason for the GM ruling.');
  if(x.when==='action'){
   if(f.id!==current(s).id)fail('Only the active faction can take an action.');
   if(!['ability','seize','expand','attack','repair','refit','buy','sell'].includes(x.key))fail('Select a supported action type.');
   action(s,x.key);
   if(['buy','refit','sell'].includes(x.key)&&s.turn.used.length)fail('That action already resolved.');
   if(['buy','refit','sell'].includes(x.key))s.turn.used.push(f.id);
  }
  cash(f,x.delta||0);
  if(x.target){a=asset(f,x.target);if(x.world){if(a.base)fail('Bases cannot move.');a.world=x.world;}if(x.hp!==null&&x.hp!==undefined){if(!integer(x.hp,0,a.max))fail('Invalid asset HP.');if(x.hp<a.hp)applyDamage(f,a,a.hp-x.hp);else a.hp=x.hp;}if(typeof x.hidden==='boolean')a.hidden=x.hidden;}
  if(x.factionHP!==null&&x.factionHP!==undefined)f.hp=x.factionHP;
  detail='GM ruling · '+f.name+' · '+x.reason+(x.when==='action'?' ['+actions[x.key][0]+']':'')+(x.delta?' · '+plus(x.delta)+' FacCreds':'')+(a?' · '+a.name+' at '+a.world+', '+a.hp+' HP'+(a.hidden?' (hidden)':''):'')+(x.factionHP!=null?' · faction '+f.hp+' HP':'')+(x.text?' · '+x.text:'');pg=x.when==='action'?actions[x.key][1]:'215';
  break;}
 case 'buy':
 case 'refit': {
  action(s,x.type);f=current(s);if(s.turn.used.length)fail('Only one '+x.type+' per turn.');
  const old=x.type==='refit'?asset(f,x.target):null;
  a=clone(x.asset);
  if(a.base||!a.hp)fail('Choose an ordinary asset.');
  if(old&&(!active(old)||old.base||a.kind!==old.kind||!eq(a.world,old.world)))fail('Refit a ready asset into the same type in the same system.');
  validSite(f,a,a.world,x.tl,x.permission,x.starship,!old);
  const price=x.price??Math.max(0,a.cost-(old?.cost||0));if(!cost(price))fail('Enter a valid approved cost.');
  cash(f,-price);
  if(old){a.hp=Math.min(a.max,old.hp);a.hidden=old.hidden;f.assets.splice(f.assets.indexOf(old),1);}
  a.wait=true;f.assets.push(a);s.turn.used.push(a.id);
  detail=f.name+' '+(old?'refitted '+old.name+' into':'bought')+' '+a.name+' at '+a.world+' for '+price+' FacCreds; ready on their next turn.';pg=actions[x.type][1];break;}
 case 'stealth': {
  action(s,'buy');f=current(s);
  if(s.turn.used.length)fail('Only one purchase per turn.');
  a=asset(f,x.target);
  if(!active(a)||a.kind!=='Special Forces'||a.hidden||f.ratings.Cunning<3)fail('Stealth requires Cunning 3 and a ready, visible Special Forces asset.');
  if(!eq(f.home,a.world)&&!liveBase(f,a.world))fail('A ready base is required to buy Stealth away from home.');
  cash(f,-2);a.hidden=true;s.turn.used.push(a.id);detail=f.name+' added Stealth to '+a.name+' for 2 FacCreds.';pg='219';break;}
 case 'sell':
  action(s,'sell');f=current(s);a=asset(f,x.target);
  if(!active(a))fail('Select an asset that is available to sell.');
  if(s.turn.used.length)fail('Only one sale in this tracker action; record exceptions as a GM ruling.');
  cash(f,a.base?0:Math.floor(a.cost/2));f.assets.splice(f.assets.indexOf(a),1);
  s.turn.used.push(a.id);detail=f.name+' sold '+a.name+' for '+(a.base?0:Math.floor(a.cost/2))+' FacCreds.';pg='215–216';break;
 case 'repair': {
  action(s,'repair');f=current(s);a=x.target?asset(f,x.target):null;
  if(a&&(a.hp===0||a.wait||a.missed))fail('Select a ready asset to repair.');
  if(s.turn.repaired.includes(x.target||f.id))fail('This target has already been repaired this turn. Undo and choose all increments together.');
  if(!a&&s.turn.repaired.length||a&&s.turn.repaired.includes(f.id))fail('Repair faction HP or assets during this action, not both.');
  const repair=repairQuote(f,a,x.steps||1);
  const service=x.price??repair.cost;if(!cost(service)||!repair.hp)fail('No repair needed, or invalid charge.');
  cash(f,-service);(a||f).hp+=repair.hp;s.turn.repaired.push(x.target||f.id);
  detail=f.name+' restored '+repair.hp+' HP to '+(a?a.name:'the faction')+' for '+service+' FacCreds.';pg='215';break;}
 case 'expand': {
  action(s,'expand');f=current(s);
  if(!label(x.world)||!positive(x.hp)||x.hp>maxHP(f))fail('Enter a system and Base HP up to faction maximum.');
  const base=f.assets.find(a=>a.base&&a.hp>0&&eq(a.world,x.world));
  if(base){
   if(!active(base))fail('Wait for the base to become active before upgrading it.');
   if(x.hp<base.max&&eq(f.home,base.world))fail('The homeworld base cannot be downsized.');
   const diff=x.hp-base.max;cash(f,-Math.max(0,diff));base.max=x.hp;base.hp=Math.min(base.max,base.hp+Math.max(0,diff));
   detail=f.name+' adjusted '+base.world+' base to '+base.hp+'/'+base.max+' HP ('+Math.max(0,diff)+' FacCreds).';
  }else{
   if(!f.assets.some(a=>active(a)&&!a.base&&eq(a.world,x.world)))fail('You need a ready asset in the system to establish a base.');
   cash(f,-x.hp);f.assets.push(baseAsset(x.id,x.world,x.hp,false));
   const rivals=s.factions.filter(g=>g.id!==f.id&&g.hp>0&&(eq(g.home,x.world)||g.assets.some(a=>active(a)&&eq(a.world,x.world))));
   let contest='';
   if(rivals.length){
    if(!integer(x.roll,1,10)||x.responses?.length!==rivals.length||x.responses.some((z,i)=>z.id!==rivals[i].id||!integer(z.roll,1,10)))fail('Enter all Cunning contest dice.');
    const score=x.roll+f.ratings.Cunning;
    contest=' Contest: '+x.roll+'+'+f.ratings.Cunning+'='+score+'; '+rivals.map((g,i)=>{const face=x.responses[i].roll,n=face+g.ratings.Cunning;return g.name+' '+face+'+'+g.ratings.Cunning+'='+n+(n>=score?' may attack immediately':'');}).join('; ')+'. Apply immediate attacks as GM rulings.';
   }
   detail=f.name+' founded a '+x.hp+' HP base at '+x.world+' (−'+x.hp+' FacCreds).'+contest;
  }
  pg='214, 216';break;}
 case 'relocate':
  action(s,'relocate');f=current(s);
  if(s.turn.used.length||!label(x.world)||eq(f.home,x.world)||!liveBase(f,x.world)||!integer(x.hexes,0,99)||!integer(x.tl,0,9))fail('Select a different system with a ready base, TL, and distance.');
  // The initial action counts as one turn; the remaining turns are advanced automatically.
  if(x.hexes===0)fail('Use at least one hex for a move between systems.');
  f.moving={to:x.world,left:x.hexes,tl:x.tl};s.turn.used.push(f.id);
  detail=f.name+' began relocating to '+x.world+'; blocks actions for the initial turn and '+x.hexes+' following turn(s).';pg='214, 216';break;
 case 'attack': {
  action(s,'attack');f=current(s);other=faction(s,x.defender);a=asset(f,x.attacker);const b=asset(other,x.target);
  if(!other.hp||f.id===other.id||!active(a)||!active(b)||!a.attack||!eq(a.world,b.world)||s.turn.used.includes(a.id))fail('Select a ready, unused attacker and eligible defender in the same system.');
  if(b.hidden&&!x.acceptHiddenDefender)fail('A hidden asset cannot be targeted; confirm the defender volunteered it.');
  if(a.stock==='lawyers'&&b.group==='Force')fail('Lawyers cannot attack Force assets.');
  if(b.stock==='seductress'&&a.kind!=='Special Forces')fail('Only Special Forces can attack that defender.');
  if(b.stock==='planetary-defenses'&&a.kind!=='Starship')fail('Planetary Defenses only defend against Starships.');
  const [atk,def,dam]=a.attack;
  if(b.stock==='integral-protocols'&&def!=='Cunning')fail('Integral Protocols can only defend against attacks versus Cunning.');
  const left=faceList(x.diceA)+f.ratings[atk], right=faceList(x.diceB)+other.ratings[def];
  const redirect=x.redirect?liveBase(other,b.world):null;
  if(x.redirect&&!redirect)fail('There is no ready base to receive the damage.');
  const landed=left>=right?damage(dam,x.damageA||[]):0;
  const counterType=b.stock==='lawyers'&&a.group==='Force'?'':b.counter;
  const returned=left<=right?damage(counterType,x.damageB||[]):0;
  const hit=applyDamage(other,redirect||b,landed), recoil=applyDamage(f,a,returned);
  a.hidden=false;b.hidden=false;s.turn.used.push(a.id);
  detail=f.name+' · '+a.name+' vs '+other.name+' · '+b.name+' @ '+a.world+' · '+x.mode+' d10 ['+x.diceA.join(',')+']+'+f.ratings[atk]+' '+atk+'='+left+' vs ['+x.diceB.join(',')+']+'+other.ratings[def]+' '+def+'='+right+'; '+(left===right?'tie (both effects)':left>right?'attack wins':'defense wins')+'; damage '+(x.damageA||[]).join(',')+' → '+hit+' HP'+(redirect?' to base and faction':'')+'; counter '+(x.damageB||[]).join(',')+' → '+recoil+' HP'+(dam==='special'||counterType==='special'||byId[a.stock]?.flags.includes('S')||byId[b.stock]?.flags.includes('S')?' · check profile-specific effects; record rulings separately':'')+'.';pg='214, 216';break;}
 default: fail('Unknown tracker action.');
 }
 events(s,detail,pg);coreValid(s);
 return {...s,past:[...past,{state:clone(snapshot),dropped:log.length===1500?clone(log[0]):null}].slice(-20)};
}
export function playerNews(s){return s.news.trim()+'\n';}
export function demo(id,newId){
 const s=newCampaign(id,'Demo · Lantern Reach');
 const a=blankFaction(newId(),'Beacon Council','Lantern',{Force:3,Cunning:2,Wealth:4},8);
 const b=blankFaction(newId(),'Glassline Union','Lantern',{Force:2,Cunning:3,Wealth:3},7);
 a.goal='Keep the station council in power';a.tags='Planetary Government';
 b.goal='Establish a foothold on Far Lantern';b.reward=2;
 a.assets.push(stockAsset('security-personnel',newId(),'Lantern'));
 b.assets.push(stockAsset('union-toughs',newId(),'Lantern'));
 b.assets.push({...stockAsset('cyberninjas',newId(),'Far Lantern'),hidden:true});
 s.factions.push(a,b);return s;
}
