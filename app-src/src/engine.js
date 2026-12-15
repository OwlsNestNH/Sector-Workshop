(function (root, D) {
'use strict';
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const copy=o=>JSON.parse(JSON.stringify(o));
const mod=n=>n===3?-2:n<=7?-1:n<=13?0:n<=17?1:2;
const sum=a=>a.reduce((x,y)=>x+y,0);
const sig=n=>n>=0?'+'+n:String(n);
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const heroicArray=[18,14,13,12,10,9], heroicPage='pp. 274–275';
const heroNames=['Expert','Psychic','Warrior'];
const heroicClasses=[...heroNames,'Expert / Psychic / Warrior',...heroNames.flatMap(full=>heroNames.filter(p=>p!==full).map(part=>full+' + Partial '+part))];
const isHero=s=>s.rulesMode==='heroic';
const isAI=s=>s.trueAI===true;
const isTrans=s=>s.transhuman===true;
const transPage='p. 253',shellPages='pp. 252–258';
const affiliations={'Low-level member':2,'Mid-level member':10,'High-level member':50,'Leadership':500};
const habitatShells=['Birth body',...Object.keys(D.startingShells),'Digital'];
const transGear=x=>x&&x.name!=='Unarmed'&&x.name!=='Field Gear (custom)'&&(x.tl==null||x.tl<=4)&&x.kind!=='cyberware';
const mesAllowed=s=>!isTrans(s)||s.trans.shell!=='Digital'&&(!D.startingShells[s.trans.shell]?.mechanical||s.trans.mes);
const aiPage='p. 285',aiRules='pp. 285–288';
const aiArray=[10,10,10,14,12,9];
const arrayFor=s=>isAI(s)?aiArray:isHero(s)?heroicArray:D.array;
const rollAttrs=s=>isAI(s)?D.attrs.slice(3):D.attrs;
const aiClasses=s=>['True AI','Expert / True AI','True AI / Warrior',...(s.ai.allowPsychic?['Psychic / True AI']:[])];
const magicNames=['Adept','Arcanist','Magister'];
const hasMagic=s=>s.spaceMagic===true;
const allRoles=[...heroNames,...magicNames].sort();
const pairs=allRoles.flatMap((x,i)=>allRoles.slice(i+1).map(y=>x+' / '+y));
const triples=allRoles.flatMap((x,i)=>allRoles.slice(i+1).flatMap((y,j)=>allRoles.slice(i+j+2).map(z=>x+' / '+y+' / '+z)));
const classesFor=s=>isAI(s)?aiClasses(s):!hasMagic(s)?(isHero(s)?heroicClasses:D.classes):isHero(s)?
 [...allRoles,...triples,...allRoles.flatMap(x=>allRoles.filter(y=>y!==x).map(y=>x+' + Partial '+y))]:[...allRoles,...pairs];
const skillList=s=>hasMagic(s)?[...D.skills,'Magic'].sort():D.skills;
const focusPage='pp. 272–273';
const spellPages={Arcanist:'pp. 268–269',Magister:'p. 269',Adept:'pp. 270–271'};
function focusAllowed(s,slot,name){
 const kind=has(D.foci,name)&&D.foci[name][0],roles=archetypes(s.className);
 if(!kind)return false;
 if(isAI(s)&&name==='Wild Psychic Talent'&&!s.ai.allowPsychic)return false;
 if(name==='Psychic Training'&&!roles.includes('Psychic')||name==='Wild Psychic Talent'&&roles.includes('Psychic'))return false;
 if(kind!=='arcane')return slot==='General focus'||slot==='Expert bonus'&&kind==='general'||slot==='Warrior bonus'&&kind==='combat';
 if(!hasMagic(s)||!['General focus','Arcane bonus'].includes(slot))return false;
 const arc=roles.includes('Arcanist'),mag=roles.includes('Magister'),adept=roles.includes('Adept'),caster=arc||mag;
 switch(name){
 case 'Limited Study':return true;
 case 'Imprinted Spell':case 'Vast Erudition':return arc;
 case 'Cross-Disciplinary Study':return mag;
 case 'Initiate of Healing':return caster&&s.magic.healing;
 case 'Armored Technique':case 'War Caster':return caster;
 case 'Psychic Synergy':return roles.includes('Psychic')&&(caster||adept&&s.magic.adeptEffort);
 case 'Savage Sorcery':case 'Petty Sorceries':return caster||adept;
 default:return false;
 }
}
const magicFields=['Arcanist-list','Magister-list','Adept-tradition','Adept-invocations','Adept-fray','limited-0','limited-1','imprinted','cross','Arcanist-prepared','Magister-atwill',...['Arcanist','Magister'].flatMap(n=>[0,1,2,3].map(i=>n+'-spell-'+i))];
const archetypes=c=>c?c.includes(' + Partial ')?c.split(' + Partial '):c.split(' / '):[];
const heroicSum=(g,hero)=>sum(g)-(hero?Math.min(...g):0);
const scoreGroup=s=>isHero(s)&&!isAI(s)?4:3;
const matches=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((n,i)=>n===b[i]);
const assignedTotals=(s)=>s.attrDice?s.attrDice.map(g=>heroicSum(g,scoreGroup(s)===4)):s.attrTotals;
const frayFor=s=>!isHero(s)?[]:archetypes(s.className).map(role=>({role,sides:{'True AI':s.className==='True AI'?6:0,Expert:6,Psychic:4,Warrior:8,Arcanist:4,Magister:4,Adept:s.magic?.text['Adept-fray']==='Martial'?6:4}[role],worthy:role==='Psychic'||magicNames.includes(role)})).filter(f=>f.sides);
function classLabel(s){
 if(!s.className)return 'No class yet';
 if(isAI(s))return s.className==='True AI'?(isHero(s)?'Heroic True AI':'True AI'):'Adventurer · '+s.className;
 if(!isHero(s))return s.className.includes(' / ')?'Adventurer · '+s.className:s.className;
 if(s.className.includes(' + Partial '))return 'Heroic Adventurer · '+s.className;
 if(s.className.includes(' / '))return 'Heroic Adventurer · three partial classes';
 return 'Heroic '+s.className;
}
const powers=Object.keys(D.psionics);
const noncombat=D.skills.filter(k=>!D.combat.includes(k));
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const safeText=(v,n=300)=>String(v??'').slice(0,n);
const pages={
 attributes:'pp. 4, 6',background:'pp. 7, 9–15',class:'pp. 16–18',foci:'pp. 19–23',
 psionics:'pp. 29–43',hp:'pp. 5, 17–18, 24',equipment:'pp. 24–25, 61, 64–70'
};
function initial(id=uid(),at=new Date().toISOString(),options={}){
 const ai=options.trueAI===true,trans=!ai&&options.transhuman===true,magic=options.spaceMagic===true,hero=options.heroic===true,base=ai?aiArray:hero?heroicArray:D.array;
 return {version:1,id,createdAt:at,...(trans?{transhuman:true,trans:{polity:'',ideals:'',rank:'Low-level member',shell:'',affinity:'',physical:'',mes:false,net:'',backup:'',programs:''}}:{}),...(ai?{trueAI:true,ai:{armature:'',affinity:false,selfDestruct:false,allowPsychic:false,backup:'',location:'',purpose:'',node:0,freeRoutine:'',dice:null,totals:null}}:{}),...(magic?{spaceMagic:true,magic:{healing:false,adeptEffort:false,text:{}}}:{}),...(hero?{rulesMode:'heroic',attrOrder:[0,1,2,3,4,5]}:{}),identity:{name:'',goal:'',homeworld:'',languages:'Common',notes:''},
 abilityMode:'array',base:[...base],attrDice:null,attrTotals:null,boost:'',background:'',backgroundMode:'quick',rolls:[null,null,null],
 className:ai?'True AI':'',picks:{},foci:['','',''],equipmentMode:trans?'buy':'pack',pack:'',creditsDice:null,purchases:[],
 placements:{},armor:'auto',shield:'auto',grenadeSkill:'Shoot',hpDie:null,audit:[{at,action:'New character'+(hero?' · Heroic Characters':'')+(magic?' · Space Magic':'')+(ai?' · True AI':'')+(trans?' · Transhuman':''),source:[hero?heroicPage:'',magic?'pp. 266–273':'',ai?aiRules:'',trans?transPage:''].filter(Boolean).join(', '),changes:[...(hero?[{field:'rulesMode',before:'core',after:'heroic'}]:[]),...(magic?[{field:'spaceMagic',before:false,after:true}]:[]),...(ai?[{field:'trueAI',before:false,after:true}]:[]),...(trans?[{field:'transhuman',before:false,after:true}]:[])],dice:null}]};
}
function dices(v,count,sides){
 if(!Array.isArray(v)||v.length!==count||v.some(n=>!integer(n,1,sides)))throw Error('Enter '+count+' separate d'+sides+' result'+(count===1?'':'s')+'.');
 return [...v];
}
function gear(s){
 const trans=isTrans(s),digital=trans&&s.trans.shell==='Digital';
 const pack=!trans&&s.equipmentMode==='pack'&&has(D.packs,s.pack)?D.packs[s.pack]:null;
 const rows=digital?[]:s.equipmentMode==='pack'?(pack?.slice(1)??[]).map((a,i)=>({id:'pack-'+i,name:Array.isArray(a)?a[0]:a,qty:Array.isArray(a)?a[1]:1,paid:0})) : s.purchases;
 const start=trans?null:pack?pack[0]:s.equipmentMode==='buy'&&s.creditsDice?100*sum(s.creditsDice):null;
 const owned=rows.map(r=>({...D.catalog[r.name],...r})).filter(r=>r.kind);
 return {owned,start,spent:sum(owned.map(x=>x.paid)),pack};
}
function learningOptions(token){
 return token==='Combat'?D.combat:token.includes('/')?token.split('/'):[token];
}
function learningGrid(s){
 if(s.backgroundMode!=='pick'||!has(D.backgrounds,s.background))return null;
 const bg=D.backgrounds[s.background], tokens=[...new Set(bg.learning.filter(x=>x!=='Any'))];
 const eligible=[...new Set(tokens.flatMap(learningOptions))].sort((a,b)=>a.localeCompare(b));
 const freeOptions=learningOptions(bg.free);
 const freeSkill=freeOptions.length===1?freeOptions[0]:freeOptions.includes(s.picks['bg-free'])?s.picks['bg-free']:'';
 const slots=[0,1].map(index=>{
  const token=s.picks['bg-pick'+index];
  if(!tokens.includes(token))return null;
  const options=learningOptions(token), choice=s.picks['bg-picked'+index];
  return {index,token,skill:options.length===1?options[0]:options.includes(choice)?choice:''};
 });
 const used=slots.filter(Boolean).length;
 const rows=eligible.map(skill=>{
  const slotsForSkill=slots.filter(x=>x?.skill===skill).map(x=>x.index);
  return {skill,slots:slotsForSkill,count:slotsForSkill.length,limit:skill===freeSkill&&!(hasMagic(s)&&skill==='Know')?1:2,
   token:tokens.includes(skill)?skill:tokens.find(x=>learningOptions(x).includes(skill))};
 });
 return {freeSkill,rows,slots,used,remaining:2-used,page:bg.page};
}
function compute(s){
 const checks=[], trace=[], pending=[], skills={}, psychic={}, focus={};
 const backgroundRolls=[null,null,null], backgroundGrants={};
 const hero=isHero(s), full=s.className.includes(' + Partial ')?s.className.split(' + Partial ')[0]:allRoles.includes(s.className)?s.className:null, standaloneHero=hero&&s.className===full, fullPsi=full==='Psychic';
 const classes=archetypes(s.className),war=classes.includes('Warrior'),expert=classes.includes('Expert'),psi=classes.includes('Psychic');
 const ai=isAI(s),trans=isTrans(s),t=trans?s.trans:null,shellName=ai?s.ai.armature:t?.shell??'';
 const unit=ai&&has(D.armatures,shellName)?D.armatures[shellName]:trans&&has(D.startingShells,shellName)?D.startingShells[shellName]:null;
 // Affinity changes physical values, so compute its funding from mental values first.
 const aiFunded=ai&&(()=>{
  const score=i=>s.abilityMode==='rolled'&&s.base.slice(3).every(n=>n<14)&&s.boost===D.attrs[i]?14:s.base[i];
  return 1+Math.max(mod(score(3)),mod(score(4)))+s.ai.node+
    Number(isHero(s)&&s.className==='True AI')+Number(s.ai.backup==='Campaign excludes backups')>=1;
 })();
 const spend=aiFunded&&s.ai.affinity&&unit?1:0,affinity=!!spend||trans&&t.affinity===shellName&&Boolean(unit);
 const digital=trans&&shellName==='Digital',mes=mesAllowed(s),mechanical=ai||Boolean(unit?.mechanical);
 const physical=unit?[...(affinity&&unit.aff.stats?unit.aff.stats:unit.stats)]:null;
 if(trans&&physical&&shellName==='Nat'){
  if(affinity)physical.fill(14);
  if(D.attrs.slice(0,3).includes(t.physical))physical[D.attrs.indexOf(t.physical)]=affinity?18:14;
 }
 if(trans&&physical&&affinity&&shellName==='Uplift'&&D.attrs.slice(0,3).includes(t.physical))physical[D.attrs.indexOf(t.physical)]=18;
 const magic=hasMagic(s),arc=classes.includes('Arcanist'),mag=classes.includes('Magister'),adept=classes.includes('Adept'),pool=skillList(s);
 const attrPage=ai?aiPage:hero?'p. 274':pages.attributes, classPage=ai?'p. 287':hero?'p. 275':pages.class, canBoost=ai?s.base.slice(3).every(v=>v<14):!hero||!s.base.includes(18);
 const replaceWith=hero&&!ai?18:14;
 const attrs=s.base.map((n,i)=>canBoost&&s.abilityMode==='rolled'&&s.boost===D.attrs[i]?replaceWith:n);
 function warn(section,msg,page,kind='required'){checks.push({section,msg,page,kind});}
 function rule(section,label,value,page){trace.push({section,label,value,page});}
 function choose(key,opts,label,page,section){
  opts=[...new Set(opts)];const v=opts.includes(s.picks[key])?s.picks[key]:'';
  pending.push({key,opts,label,page,section,value:v});
  if(!v)warn(section,label,page);
  else rule(section,label,v,page);
  return v;
 }
 function grant(name,section,key,page){
  if(!name)return;
  if(magic&&name==='Know'){
   const swapKey='magic-know-'+key,opts=['Know','Magic'];
   name=opts.includes(s.picks[swapKey])?s.picks[swapKey]:'Know';
   pending.push({key:swapKey,opts,label:'Keep Know or substitute Magic · '+(key.startsWith('bg-roll')?'background roll '+(Number(key.slice(-1))+1):key.startsWith('bg-quick')?'quick skill '+(Number(key.slice(-1))+1):key.startsWith('bg-picked')?'Learning pick '+(Number(key.slice(-1))+1):key.startsWith('focus')?'focus slot '+(Number(key.slice(-1))+1):section),page:'p. 266',section,value:name});
   rule(section,'Know or Magic',name,'p. 266');
  }
  if(skills[name]===1){
   const old=name;
   name=choose(key+'-replace',pool.filter(k=>skills[k]!==1),'Replace third grant of '+old,page,section);
   if(!name)return;
  }
  skills[name]=has(skills,name)?1:0;
  rule(section,'Skill gain',name+'-'+skills[name],page);
  const result={name,rank:skills[name]};
  if(section==='Background')backgroundGrants[key]=result;
  return result;
 }
 const bgNames=Object.keys(D.backgrounds);
 if(magic)rule('GM Options','Space Magic','Enabled for this draft only. Uses GM-approved lists and traditions.','pp. 266–273');
 if(hero)rule('GM Options','Rules mode','Heroic Characters (Deluxe); Core is unchanged in other drafts.',heroicPage);
 if(ai){
  rule('GM Options','True AI','Enabled for this draft only.',aiRules);
  if(!s.ai.armature)warn('True AI','Choose a starting armature',aiPage);
  if(!s.ai.purpose.trim())warn('Background','Record the AI’s original purpose',aiPage);
  else rule('Background','Original purpose',s.ai.purpose,aiPage);
  if(!s.ai.backup)warn('True AI','Choose what happens to the backup core',aiPage);
  if(['Stored','Installed'].includes(s.ai.backup)&&!s.ai.location.trim())warn('True AI','Record the whereabouts of the backup core',aiPage);
 }
 if(!s.identity.name.trim())warn('Identity','Enter a character name','p. 24');
 if(!s.identity.goal.trim())warn('Identity','Give the character a goal','pp. 3, 5');
 if(!ai){
 if(s.abilityMode==='rolled'&&!s.attrDice&&!s.attrTotals)warn('Attributes','Roll or enter the six attribute totals',attrPage);
 if(s.abilityMode==='rolled'&&s.attrDice)rule('Attributes',hero?'4d6 keep three, assigned by roll':'Ordered 3d6 totals',
  s.attrDice.map((a,i)=>(hero?'Roll '+(i+1):D.attrs[i])+': '+a.join(' + ')+' → '+heroicSum(a,hero)).join('; '),attrPage);
 if(s.abilityMode==='rolled'&&!s.attrDice&&s.attrTotals)rule('Attributes','Physical dice: entered totals only',
  s.attrTotals.map((total,i)=>(hero?'Roll '+(i+1):D.attrs[i])+': '+total).join('; ')+' · individual faces not entered',attrPage);
 if(s.abilityMode==='array'){
  rule('Attributes',hero?'Assigned heroic array':'Assigned standard array',D.attrs.map((a,i)=>a+' '+s.base[i]).join(', '),attrPage);
  if(!matches([...s.base].sort((a,b)=>b-a),arrayFor(s)))warn('Attributes','Assign all six array scores exactly once',attrPage);
 }else{
  if(hero&&(s.attrDice||s.attrTotals))rule('Attributes','Assigned rolls',D.attrs.map((k,i)=>k+' ← roll '+(s.attrOrder[i]+1)+' ('+s.base[i]+')').join('; '),attrPage);
  if(s.boost&&canBoost)rule('Attributes','Optional '+replaceWith,s.boost+': '+s.base[D.attrs.indexOf(s.boost)]+' → '+replaceWith+' before Growth',attrPage);
 }
 }else{
  if(s.abilityMode==='rolled'&&!s.ai.dice&&!s.ai.totals)warn('Attributes','Roll or enter the three mental scores',aiPage);
  if(s.abilityMode==='array'||s.ai.dice||s.ai.totals)rule('Attributes','Mental scores',rollAttrs(s).map((n,i)=>n+' '+s.base[i+3]).join(' · '),aiPage);
  if(s.boost&&canBoost)rule('Attributes','Optional 14',s.boost+' → 14',aiPage);
  if(unit)rule('Attributes','Physical scores from '+s.ai.armature,D.attrs.slice(0,3).map((n,i)=>n+' '+attrs[i]).join(' · '),'p. '+unit.page);
 }
 const bg=D.backgrounds[s.background], pg=bg?'pp. 9, '+bg.page:'p. 9';
 function skillChoice(token,key,label,options=null){
  const opts=options??(token==='Combat'?D.combat:token==='Any'?pool:token?.includes('/')?token.split('/'):null);
  const n=opts?choose(key,opts,label,pg,'Background'):token;
  return grant(n,'Background',key,pg);
 }
 if(ai){
  grant('Program','Background','ai-program',aiPage);
  grant('Fix','Background','ai-fix',aiPage);
  for(let i=0;i<3;i++)grant(choose('ai-skill'+i,pool.filter(n=>skills[n]!==1),'Choose AI starting skill '+(i+1),aiPage,'Background'),'Background','ai-skill'+i,aiPage);
 }
 else if (!s.background)warn('Background','Choose or roll a background','p. 9');
 else if(s.background==='Custom'){
  for(let i=0;i<3;i++)skillChoice('Any','custom'+i,'Custom background skill '+(i+1));
  rule('Background','Custom background','Confirm the three skills with the GM.',pg);
 }else if(bg){
  rule('Background','Background',s.background+' · '+s.backgroundMode,pg);
  skillChoice(bg.free,'bg-free','Background free skill: choose Punch, Shoot, or Stab');
  if(s.backgroundMode==='quick')bg.quick.forEach((token,i)=>skillChoice(token,'bg-quick'+i,'Quick skill '+(i+1)));
  if(s.backgroundMode==='pick')for(let i=0;i<2;i++){
   const opts=bg.learning.filter(x=>x!=='Any');
   const tok=choose('bg-pick'+i,opts,'Choose Learning skill '+(i+1),pg,'Background');
   if(tok)skillChoice(tok,'bg-picked'+i,'Specify Learning skill '+(i+1));
  }
  if(s.backgroundMode==='roll')s.rolls.forEach((entry,i)=>{
   if(!entry){warn('Background','Make background roll '+(i+1)+' of 3',pg);return;}
   const tok=bg[entry.table][entry.die-1];
   const readable={A:'+1 to any attribute',M:'+2 to mental attributes',P:'+2 to physical attributes',Any:'Any non-psychic skill',Combat:'Any combat skill'};
   const outcome=backgroundRolls[i]={table:entry.table,die:entry.die,label:readable[tok]??tok,skill:null,growth:[],choicePending:false,capped:false};
   rule('Background','Roll '+(i+1),entry.table+' d'+(entry.table==='growth'?6:8)+': '+entry.die+' → '+outcome.label,pg);
   if(['A','M','P'].includes(tok)){
    for(let j=0;j<(tok==='A'?1:2);j++){
     const opts=D.attrs.filter((name,index)=>attrs[index]<18&&(tok==='A'||(tok==='P'?index<3:index>=3)));
     if(!opts.length){outcome.capped=true;rule('Background','Growth limit','Point cannot be placed; every eligible attribute is 18.',pg);continue;}
     const k=choose('bg-'+i+'-attr'+j,opts,'Roll '+(i+1)+': allocate '+(readable[tok])+' · point '+(j+1),pg,'Background');
     if(k){const n=D.attrs.indexOf(k),old=attrs[n];attrs[n]++;outcome.growth.push({attribute:k,before:old,after:attrs[n]});rule('Background','Growth applied',k+': '+old+' → '+attrs[n],pg);}
     else outcome.choicePending=true;
    }
   }else{
    outcome.skill=skillChoice(tok,'bg-roll'+i,'Resolve roll '+(i+1)+': '+outcome.label)??null;
    outcome.choicePending=!outcome.skill;
   }
  });
 }
 const birthAttrs=[...attrs];
 if(physical||digital)for(let i=0;i<3;i++)attrs[i]=physical?physical[i]:10;
 if(trans){
  rule('GM Options','Transhuman','Enabled for this separate draft.',transPage);
  if(!t.polity.trim())warn('Transhuman','Name your starting polity',transPage);
  else rule('Transhuman','Polity',t.polity,transPage);
  if(!t.ideals.trim())warn('Transhuman','Explain why the polity’s ideals matter to you',transPage);
  else rule('Transhuman','Reason for belonging',t.ideals,transPage);
  if(!shellName)warn('Transhuman','Choose a starting body',transPage);
  if(shellName==='Nat'||shellName==='Uplift'&&affinity){
   if(!t.physical)warn('Transhuman','Choose the shell’s favored physical attribute','pp. 254–255');
  }
  if(digital&&!t.net.trim())warn('Transhuman','Record the host Net or computing home','p. 258');
  if(unit)rule('Attributes','Starting body replaces physical scores',shellName+': '+physical.join(' / ')+'; the birth scores stay on record.','pp. 252, '+unit.page);
  if(digital)rule('Attributes','Digital shell','No physical scores; unmodified HP and no MES powers.','pp. 252, 258');
  if(!mes&&(psi||s.foci.includes('Wild Psychic Talent')))warn('Psionics','This shell cannot use the learned psychic abilities. Choose a MES-rated body to use them.','p. 252','advisory');
 }
 if(!s.className)warn('Class','Choose a class',classPage);
 else rule('Class','Class',classLabel(s),arc||mag||adept?(hero?'pp. 268–275':'pp. 268–270'):classPage);
 if(arc||mag)grant('Magic','Space Magic','magic-class','pp. 268–269');
 if(psi){
  const count=fullPsi?(standaloneHero?4:2):1;
  for(let i=0;i<count;i++){
   const allowed=hero?powers.filter(k=>(psychic[k]??-1)<1):powers;
   const key=choose('psi'+i,allowed,'Choose psychic discipline '+(i+1),hero?classPage:pages.psionics,'Psionics');
   if(key)psychic[key]=(psychic[key]??-1)+1;
  }
 }
 const slotNames=['General focus',...(expert?['Expert bonus']:[]),...(war?['Warrior bonus']:[]),...(full==='Arcanist'?['Arcane bonus']:[])];
 let wild=null;
 for(let i=0;i<slotNames.length;i++){
  const name=s.foci[i];const x=D.foci[name];
  if(!has(D.foci,name)||!x){warn('Foci','Choose '+slotNames[i].toLowerCase(),pages.foci);continue;}
  const [kind,bonus,page]=x, pg='p. '+page, section='Foci';
  if(!focusAllowed(s,slotNames[i],name)){
   warn(section,slotNames[i]+' does not qualify: '+name,pg);continue;
  }
  if((name==='Psychic Training'&&!psi)||(name==='Wild Psychic Talent'&&psi)){
   warn(section,name+' is not available to this class',pg);continue;
  }
  let specialty='';
  if(name==='Specialist'){
   const opts=(magic?[...noncombat,'Magic']:noncombat).filter(k=>!has(focus,'Specialist: '+k)||focus['Specialist: '+k]<2);
   specialty=choose('specialty'+i,opts,'Choose Specialist skill',pg,section);
   if(!specialty)continue;
  }
  const id=specialty?'Specialist: '+specialty:name;
  const before=focus[id]??0; if(before>=2||(['Unique Gift','Petty Sorceries'].includes(name)&&before)){
   warn(section,'Cannot add another rank of '+name,pg);continue;
  }
  focus[id]=before+1;rule(section,slotNames[i],id+' · rank '+focus[id],pg);
  if(before)continue;
  if(bonus==='Discipline'){
   const opts=fullPsi?powers:Object.keys(psychic);
   const key=choose('training'+i,opts,'Choose Psychic Training discipline',pg,section);
   if(key){if(psychic[key]===1){const alt=choose('training-alt'+i,pool.filter(k=>skills[k]!==1),'Redirect repeat grant at skill rank 1',pg,section);if(alt)grant(alt,section,'training-extra'+i,pg);}else psychic[key]=(psychic[key]??-1)+1;}
  }else if(bonus==='Wild'){
   const k=choose('wild'+i,powers,'Choose a wild talent discipline',pg,section);
   if(k){const choices=[D.psionics[k].core,...(k==='Telekinesis'?['Telekinetic Armory','Pressure Field','Kinetic Transversal']:k==='Precognition'?['Intuitive Response','Sense the Need','Terminal Reflection']:k==='Teleportation'?['Spatial Awareness']:[])];
    const name=choose('wild-tech'+i,choices,'Choose the core power or a standalone technique',pg,section);
    if(name)wild={discipline:k,name,page:D.psionics[k].page};
   }
  }else if(bonus){
   const which=specialty||(bonus==='Combat'?choose('focus-skill'+i,D.combat,'Bonus skill from '+name,pg,section):bonus.includes('/')?choose('focus-skill'+i,bonus.split('/'),'Bonus skill from '+name,pg,section):bonus);
   if(which)grant(which,section,'focus'+i,pg);
  }
 }
 if(focus['Unique Gift']&&!s.picks.gift?.trim())warn('Foci','Describe the GM-approved Unique Gift','p. 23');
 if(focus['Unique Gift']&&s.picks.gift?.trim())rule('Foci','GM-approved Unique Gift',s.picks.gift,'p. 23');
 const hobby=!ai&&choose('Hobby',pool.filter(k=>skills[k]!==1),'Pick one outside-interest skill','p. 24','Training');
 if(hobby)grant(hobby,'Training','hobby','p. 24');
 const techniques={};
 for(const [k,v] of Object.entries(psychic)){
  const disc=D.psionics[k], pg='pp. '+disc.page+'–'+(disc.page+1);
  rule('Psionics','Core power',k+'-'+v+' · '+disc.core,pg);
  if(v===1){
   const opts=disc.tech.filter(n=>n!=='Synthetic Adaptation'|| has(skills,'Program')||has(skills,'Fix'));
   const t=choose('tech-'+k,opts,'Choose a level-1 '+k+' technique',pg,'Psionics');if(t)techniques[k]=t;
  }
 }
 const mods=Object.fromEntries(D.attrs.map((k,i)=>[k,mod(attrs[i])]));
 if(affinity&&['Omen','Sledge'].includes(shellName))mods.STR=3;
 rule('Attributes','Final modifiers',D.attrs.map((k,i)=>digital&&i<3?k+' —':k+' '+attrs[i]+' ('+sig(mods[k])+')').join(', '),trans?'p. 252':'p. 6');
 const arcanePenalty=arc||mag?1:0;
 const con=mods.CON,dex=mods.DEX, fullWarrior=!hero&&full==='Warrior',
  beforeFloor=fullWarrior?2:0, afterFloor=war&&!fullWarrior?2:0, tough=focus['Die Hard']?2:0;
 const floor=s.hpDie===null?null:Math.max(1,s.hpDie+con-arcanePenalty+beforeFloor);
 const heroMax=Math.ceil((6+con-arcanePenalty+(war?2:0))/2)+(focus['Die Hard']?2:0);
 const shellHP=unit?(affinity?(unit.aff.hp??unit.hp):unit.hp):0;
 const hp=hero?(s.className?heroMax+shellHP:null):floor===null?null:floor+afterFloor+tough+shellHP, bab=war?Math.max(0,1-arcanePenalty):0;
 const hpPage=ai?(hero?'pp. 256–257, 274, 287':'pp. 256–257, 287'):trans?(hero?'pp. 252–258, 274':'pp. 24, 252–258'):hero?'p. 274':war?'pp. 18, 21, 24':pages.hp;
 if(hero&&hp!==null)rule('Hit Points','Maximum HP','Round up half of (6 '+sig(con)+' CON'+(arcanePenalty?' −1 casting class':'')+' '+sig(war?2:0)+' Warrior)'+(focus['Die Hard']?' +2 Die Hard focus':'')+(shellHP?' +'+shellHP+' armature HP':'')+' = '+hp,hpPage);
 else if(!hero&&hp===null)warn('Hit Points','Roll or enter the starting d6',pages.hp);
 else if(!hero)rule('Hit Points','Maximum HP','max(1, '+s.hpDie+' '+sig(con)+' CON'+(arcanePenalty?' −1 casting class':'')+(beforeFloor?' +2 Warrior':'')+')'+(afterFloor?' +2 Partial Warrior':'')+(tough?' +2 Die Hard':'')+(shellHP?' +'+shellHP+' armature HP':'')+' = '+hp,hpPage);
 rule('Class','Base attack bonus','Level 1 '+(war?'Warrior or Partial Warrior +1':'base +0')+(war&&arcanePenalty?' −1 casting partial':'')+' = '+sig(bab),arcanePenalty?'pp. 268–269':pages.class);
 const saves={};
 for(const [k,options] of Object.entries({Physical:['STR','CON'],Evasion:['DEX','INT'],Mental:['WIS','CHA']})){
  if(digital&&k!=='Mental'){saves[k]=null;continue;}
  const best=Math.max(...options.map(n=>mods[n]));saves[k]=15-best;
  rule('Final stats',k+' save','15 − max('+options.map(n=>n+' '+sig(mods[n])).join(', ')+') = '+saves[k],'pp. 24, 46');
 }
 let effort=null;
 if(mes&&psi&&Object.keys(psychic).length){
  const best=ai?mods.WIS:Math.max(mods.CON,mods.WIS), highest=Math.max(...Object.values(psychic));
  const refinement=psychic.Metapsionics>=1?1:0, training=focus['Psychic Training']?1:0;
  const base=Math.max(1,1+highest+best);
  const heroicEffort=standaloneHero&&fullPsi?1:0;
  effort=base+refinement+training+heroicEffort;
  rule('Psionics','Maximum Effort','max(1, 1 + '+highest+' highest skill '+sig(best)+(ai?' WIS only) ':' best WIS/CON) ')+sig(refinement)+' Refinement '+sig(training)+' Training'+(heroicEffort?' +1 Heroic Psychic':'')+' = '+effort,ai?'pp. 285, 287':heroicEffort?'pp. 17, 275':'pp. 17–18, 22, 31, 34');
 }else if(mes&&wild){effort=focus['Wild Psychic Talent']===2?2:1;rule('Psionics','Wild Effort',String(effort),'p. 23');}
 const g=gear(s); const {owned,start,spent}=g;
 if(trans&&!digital)rule('Equipment','Starting equipment','Approved human-portable gear up to TL4, limited by storage and body compatibility. No starting credit roll.',transPage);
 if(!trans&&start===null)warn('Equipment',s.equipmentMode==='pack'?'Choose an equipment package':'Roll or enter the starting-credit dice','pp. 24–25');
 const cash=(start??0)-spent;
 if(start!==null)rule('Equipment','Credits',s.equipmentMode==='pack'?s.pack+' package: '+start+' credits included; no credit roll.': '('+s.creditsDice.join(' + ')+') × 100 − '+spent+' spent = '+cash,'pp. 24–25');
 if(start!==null&&cash<0)warn('Equipment','Purchases exceed available credits by '+(-cash),'p. 25');
 const armors=owned.filter(x=>x.kind==='armor'),shields=owned.filter(x=>x.kind==='shield');
 const carried=x=>s.placements[x.id]!=='Not carried';
 function equip(items,which){
  const available=items.filter(carried);
  return which==='auto'?available.sort((a,b)=>b.ac-a.ac)[0]:available.find(x=>x.id===which);
 }
 const armor=equip(armors,mechanical&&s.armor==='auto'?'none':s.armor),shield=equip(shields,mechanical&&s.shield==='auto'?'none':s.shield);
 const shellDefense=unit?(affinity?(unit.aff.ac??unit.ac):unit.ac)+(shellName==='Sledge'?-dex:0):10;
 const defense=Math.max(armor?.ac??10,focus.Ironhide?16:10,shellDefense);
 const defended=shield?(defense>=shield.ac?defense+1:shield.ac):defense;
 const ac=digital?null:defended+dex;
 if(!digital)rule('Final stats','Armor Class',(unit?shellName+' shell base '+shellDefense+(armor?' or '+armor.name+' '+armor.ac+', whichever is higher':''):armor?armor.name+' '+armor.ac:'Unarmored 10')+(focus.Ironhide?' or Ironhide 16, whichever is higher':'')+(shield?' · '+shield.name+' → '+defended:'')+' '+sig(dex)+' DEX = '+ac,unit?'pp. 64–65, '+unit.page:'pp. 22, 25, 64–65');
 if(shield)rule('Equipment','Shield caveat','AC shown where the shield applies. Primitive shields do not protect against firearms.','p. 64');
 const enc={Ready:0,Stowed:0,readyLimit:Math.floor((attrs[0]+((['Storm Armor','Field Emitter Panoply'].includes(armor?.name))?4:0))/2),stowLimit:attrs[0]+((['Storm Armor','Field Emitter Panoply'].includes(armor?.name))?4:0)};
 const items=owned.map(x=>{
  const equipped=[armor?.id,shield?.id].includes(x.id);
  const place=equipped?'Ready':(s.placements[x.id]??(x.name.startsWith('Backpack')?'Ready':'Stowed'));
  const units=x.bundle&&place==='Stowed'?Math.ceil(x.qty/x.bundle):x.qty;
  const load=place==='Not carried'?0:x.enc*units;if(place!=='Not carried')enc[place]+=load;
  return {...x,equipped,place,load};
 });
 rule('Equipment','Encumbrance',enc.Ready+'/'+enc.readyLimit+' Readied; '+enc.Stowed+'/'+enc.stowLimit+' Stowed. Packable gear is assumed bundled when Stowed.','pp. 61, 70');
 if(enc.Ready>enc.readyLimit||enc.Stowed>enc.stowLimit)warn('Equipment','Carried gear exceeds a normal encumbrance limit. Move, bundle, or leave gear behind.','p. 61','advisory');
 const omen=unit&&shellName==='Omen';
 const internal=omen?['Large Advanced Weapon','Plasma Projector']:unit&&shellName==='Jack'&&affinity?['Large Advanced Weapon','Rifle']:shellName==='Uplift'?['Monoblade Sword']:[];
 if(omen)rule('Weapons','Omen armature','+4 to hit, +2 damage and Shock; installed projector does not use ammunition.','p. 257');
 const weapons=digital?[]:[D.catalog.Unarmed,...internal.filter(n=>has(D.catalog,n)).map(n=>({...D.catalog[n],integral:true,mag:null})),...owned.filter(x=>x.kind==='weapon'&&carried(x))].map(template=>{
  const grenade=template.name==='Grenade', melee=!template.range;
  const w=grenade?{...template,skill:s.grenadeSkill==='Exert'?'Exert':'Shoot'}:template;
  const a=w.attrs.reduce((best,k)=>mods[k]>mods[best]?k:best,w.attrs[0]), at=mods[a];
  const trained=has(skills,w.skill), skill=trained?skills[w.skill]:-2, level=trained?skills[w.skill]:0;
  const energy=w.flags?.includes('e')?1:0;
  const addSk=w.skill==='Punch'||(w.skill==='Stab'&&focus.Armsman)||(w.skill==='Shoot'&&focus.Gunslinger);
  let dmg=w.dmg, base=w.shock??0, vs=w.vs??0, shockSkill=(w.skill==='Stab'&&focus.Armsman&&base)?level:0;
  if(w.name==='Unarmed'&&focus['Unarmed Combatant']){dmg=level>0?'1d8':'1d6';if(level>0){base=level;vs=15;}}
  if(melee&&focus['Shocking Assault']>=2){base+=2;if(!vs)vs=10;}
  if(base&&melee&&(focus['Shocking Assault']||focus['Close Combatant']>=2))vs='any';
  const parts=dmg.split('+'),damageAdjust=Number(parts[1]??0)+at+(addSk?level:0)+(omen?2:0);
  const damage=grenade?dmg:parts[0]+(damageAdjust?sig(damageAdjust):''),hit=bab+at+skill+energy+(omen?4:0);
  const shock=!hero&&base?Math.max(0,base+at+shockSkill+(omen?2:0)):0;
  rule('Weapons',w.name,'Hit '+sig(bab)+' BAB '+sig(at)+' '+a+' '+sig(skill)+' '+(trained?w.skill:'untrained '+w.skill)+' '+sig(energy)+' energy'+(omen?' +4 Omen':'')+' = '+sig(hit)+(grenade?' vs AC 10; fixed '+damage+' blast damage before target adjustments':'; damage '+dmg+' '+sig(at)+' attribute '+sig(addSk?level:0)+' skill'+(omen?' +2 Omen':'')+' = '+damage)+(base&&!hero?'; Shock '+shock+' vs '+(vs==='any'?'any eligible AC':'AC ≤ '+vs):''),grenade?'pp. 66–67':'pp. 5, 20–25, 67–68');
  return {...w,...(shellName==='Uplift'&&w.integral?{displayName:'Natural weapon (Uplift)'}:{}),hit,damage,shock,vs,attr:a,energy};
 });
 const strain=digital?null:attrs[2];if(!digital)rule('Final stats','Maximum System Strain','CON score = '+strain,'pp. 5, 32');
 const classNotes=[],fray=frayFor(s),magicRows=[];
 if(magic){
  const field=(key,label,page,required=true,list=null)=>{
   const value=s.magic.text[key]??'';
   if(required&&(!value.trim()||list&&!list.includes(value)))warn('Space Magic',label,page);
   if(value.trim()&&(!list||list.includes(value)))rule('Space Magic',label,value,page);
   return {key,label,page,value:list&&!list.includes(value)?'':value,list};
  };
  for(const name of ['Arcanist','Magister','Adept'].filter(x=>classes.includes(x))){
   const page=spellPages[name],isAdept=name==='Adept',heroFull=standaloneHero&&full===name;
   const row={name,page,fields:[],note:''};
   if(isAdept){
    row.note='Record the GM-approved level-one invocations and limits. Adept abilities do not need the Magic skill by default.';
    row.fields.push(field('Adept-tradition','Adept tradition',page),field('Adept-invocations','Level-one invocations and limits',page));
    if(hero)row.fields.push(field('Adept-fray','Adept Fray category','p. 275',true,['Martial','Not martial']));
   }else{
    const isArc=name==='Arcanist',all=isArc&&focus['Vast Erudition'];
    const count=isArc?2+mods.INT:2+(heroFull?1:0);
    row.fields.push(field(name+'-list',isArc?'GM-approved Arcanist spell list':'Magister school and spell list',page));
    for(let i=0;!all&&i<count;i++)row.fields.push(field(name+'-spell-'+i,'Known level-one spell '+(i+1),page));
    const names=row.fields.slice(1).map(f=>f.value.trim()).filter(Boolean);
    if(new Set(names.map(n=>n.toLowerCase())).size!==names.length)warn('Space Magic','Record distinct known '+name+' spells.',page);
    row.note=isArc?(all?'Knows the standard level-one spells on the approved list.':count+' level-one spells known.')+
      (heroFull?' Prepare two level-one slots; one additional flexible slot.':' Prepare one level-one slot.'):
      count+' level-one spells known; three castings per day, with no preparation.'+(heroFull?' One known spell can also be cast at will.':'');
    if(isArc)row.fields.push(field('Arcanist-prepared',heroFull?'Prepared spells (up to two slots)':'Prepared spell (one slot)',page,false));
    if(!isArc&&heroFull)row.fields.push(field('Magister-atwill','At-will spell','p. 275',true,[...new Set(names)]));
    if(heroFull&&isArc)rule('Space Magic','Heroic Arcanist','Two prepared slots and one flexible slot at level one.','p. 275');
    rule('Space Magic',name+' starting casting',row.note,heroFull?'p. 275':page);
   }
   magicRows.push(row);
  }
  const extra=[];
  for(let i=0;i<(focus['Limited Study']??0);i++)extra.push(field('limited-'+i,'Limited Study spell '+(i+1),'p. 272'));
  if(focus['Imprinted Spell'])extra.push(field('imprinted','Imprinted spell (must be known)','p. 272'));
  if(focus['Cross-Disciplinary Study'])extra.push(field('cross','Spell learned outside the school','p. 272'));
  if(extra.length)magicRows.push({name:'Spells from foci',page:focusPage,fields:extra,note:'Use the GM-approved spell list. Limited Study spells have their own daily casting.'});
 }
 if(full==='Expert')classNotes.push(standaloneHero?'Once per scene, treat a noncombat, nonpsychic check tied to your concept or background as a natural 12, even after rolling (p. 275).':'Reroll one failed skill check per scene; keep the better result (p. 17).');
 if(full==='Warrior')classNotes.push('Once per scene, negate a hit against you or turn your miss into a hit (p. 18).');
 if(standaloneHero&&full==='Warrior')classNotes.push('Attacks hit lesser foes automatically. Act first unless surprised; against other Heroic Warriors, roll initiative among them (p. 275).');
 if(expert)classNotes.push('On advancement, gain one extra non-combat, non-psychic skill point (pp. 17–18).');
 if(psi)classNotes.push(fullPsi?'Unrestricted psychic (pp. 17, 30).':'Restricted to your chosen discipline (pp. 18, 30).');
 if(standaloneHero&&fullPsi)classNotes.push('Start with four discipline grants and +1 maximum Effort. Gain one additional point for psychic training at each advancement (p. 275).');
 if(hero){
  if(fray.length)rule('Class','Fray options',fray.map(x=>x.role+' 1d'+x.sides+(x.worthy?' (any foe)':' (lesser foes)')).join('; ')+'; choose only one each round','pp. 275–276');
  rule('Weapons','Heroic combat','Convert personal damage and healing at the table. Shock is off. Resolve auto-stabilization and other campaign rules in play.','pp. 276–277');
 }
 let aiProfile=null;
 if(ai){
  const fullAI=s.className==='True AI',core=1+Math.max(mods.INT,mods.WIS),heroBonus=hero&&fullAI?1:0,backupBonus=s.ai.backup==='Campaign excludes backups'?1:0;
  const max=Math.max(0,core+s.ai.node+heroBonus+backupBonus),remaining=max-spend;
  const routines=fullAI?Object.keys(D.coreRoutines):[];
  const backup=s.ai.backup;
  aiProfile={core,max,spend,remaining,unit,routines,heroBonus,backupBonus,shellHP};
  rule('True AI','Maximum Processing',core+' core + '+s.ai.node+' node + '+heroBonus+' Heroic + '+backupBonus+' no-backup bonus = '+max,'pp. 286–287');
  rule('True AI','Processing available',max+' maximum − '+spend+' Affinity = '+Math.max(0,remaining),'pp. 285–287');
  if(core+s.ai.node+heroBonus+backupBonus<0)rule('True AI','Processing floor','Capacity cannot be spent below zero.','p. 286');
  if(s.ai.affinity&&!spend)warn('True AI','Affinity is inactive without an armature and one available Processing point',aiPage);
  rule('True AI','Core Routines',routines.join(' · ')||'Partial True AI has none at level one','pp. 287–288');
  if(s.ai.freeRoutine&&heroBonus&&routines.includes(s.ai.freeRoutine))rule('True AI','Free daily Routine',s.ai.freeRoutine,'p. 287');
  if(backup)rule('True AI','Backup core',backup+(s.ai.location?' · '+s.ai.location:''),aiPage);
  if(unit)rule('True AI','Armature safeguards',(s.ai.selfDestruct?'Self-destruct enabled':'No self-destruct')+' · '+(spend?'Affinity committed':'No Affinity'),aiPage);
 }
 let transProfile=null;
 if(trans){
  const faceBonus=shellName==='Birth body'?50:0,monthly=affiliations[t.rank];
  transProfile={unit,digital,mes,affinity,faceBonus,monthly,birthAttrs,mechanical,programLimit:Math.floor(attrs[3]/2)};

  rule('Transhuman','Starting body',shellName||'Not selected',transPage);
  rule('Transhuman','Starting Affinity',t.affinity||'Not selected',transPage);
  if(!t.affinity)warn('Transhuman','Choose one body type for starting Affinity',transPage);
  rule('Transhuman','Face from birth body',String(faceBonus),transPage);
  rule('Transhuman','Reputation allowance',t.rank+' · '+monthly+' Face/month, not bankable','pp. 250–251');
  if(t.backup)rule('Transhuman','Backup plan',t.backup,'p. 252');
  if(digital){
   rule('Transhuman','Host Net',t.net,'p. 258');
   rule('Transhuman','Program inventory capacity',String(transProfile.programLimit),'p. 261');
   if(t.programs)rule('Transhuman','Program notes',t.programs,'p. 261');
  }
 }
 return {transProfile,aiProfile,attrs,mods,skills,psychic,techniques,wild,effort,focus,slots:slotNames,ac,hp,bab,saves,strain,enc,items,cash,start,spent,armor,shield,weapons,pending,checks,trace,classNotes,backgroundRolls,backgroundGrants,fray,magicRows};
}
function apply(original,a,at=new Date().toISOString()){
 const s=copy(original), before=copy(original);let action='',source='',dice=null,entered=null;
 const page=(k)=>pages[k]??'';
 const ai=isAI(s),hero=isHero(s), attrPage=ai?aiPage:hero?'p. 274':pages.attributes, classPage=ai?'p. 287':hero?'p. 275':pages.class;
 function note(label,src){action=label;source=src;}
 function roll(count,sides,detail,src){
  const faces=dices(a.dice,count,sides);
  dice={count,sides,faces,total:sum(faces),input:a.method==='manual'?'Physical dice':'Digital dice'};
  note(detail,src);return faces;
 }
 switch(a.type){
 case 'IDENTITY':
  if(!has(s.identity,a.key))throw Error('Unknown identity field.');
  s.identity[a.key]=safeText(a.value, a.key==='notes'?4000:350);note('Set '+a.key,'p. 24');break;
 case 'ATTRIBUTE_MODE':
  if(!['array','rolled'].includes(a.value))throw Error('Invalid attribute method.');
  if(s.abilityMode!==a.value){
   s.abilityMode=a.value;s.boost='';
   const scores=assignedTotals(s);
   s.base=a.value==='array'?[...arrayFor(s)]:ai?[10,10,10,...(s.ai.dice?s.ai.dice.map(sum):s.ai.totals??[10,10,10])]:scores?(hero?s.attrOrder.map(i=>scores[i]):[...scores]):[10,10,10,10,10,10];
  }
  note('Attribute method: '+a.value,attrPage);break;
 case 'ASSIGN':
  if(s.abilityMode!=='array'||!integer(a.index,ai?3:0,5)||!(ai?aiArray.slice(3):arrayFor(s)).includes(a.value))throw Error('Assign one score from the standard array.');
  {const j=s.base.indexOf(a.value);[s.base[a.index],s.base[j]]=[s.base[j],s.base[a.index]];}
  note('Assign '+D.attrs[a.index]+' '+a.value+' (swap)',attrPage);break;
 case 'ASSIGN_HERO_ROLL': {
  const scores=assignedTotals(s);
  if(ai||!hero||s.abilityMode!=='rolled'||!scores||!integer(a.index,0,5)||!integer(a.value,0,5))throw Error('Choose a recorded Heroic roll.');
  const j=s.attrOrder.indexOf(a.value),old=s.attrOrder[a.index];
  [s.attrOrder[a.index],s.attrOrder[j]]=[s.attrOrder[j],s.attrOrder[a.index]];
  s.base=s.attrOrder.map(i=>scores[i]);
  if(s.boost&&j!==a.index){if(s.boost===D.attrs[a.index])s.boost=D.attrs[j];else if(s.boost===D.attrs[j])s.boost=D.attrs[a.index];}
  note('Assign roll '+(a.value+1)+' to '+D.attrs[a.index]+' (swap with roll '+(old+1)+')',attrPage);break;
 }
 case 'AI_DICE':
 case 'AI_TOTALS': {
  if(!ai||s.abilityMode!=='rolled')throw Error('Select rolled True AI attributes first.');
  if(a.type==='AI_DICE'){
   const f=roll(9,6,'Roll ordered True AI mental attributes',aiPage);
   s.ai.dice=[f.slice(0,3),f.slice(3,6),f.slice(6,9)];
   s.ai.totals=null;
   dice.groups=s.ai.dice.map((g,i)=>({attribute:D.attrs[i+3],faces:g,total:sum(g)}));
   s.base=[10,10,10,...s.ai.dice.map(sum)];
  }else{
   if(!Array.isArray(a.totals)||a.totals.length!==3||a.totals.some(n=>!integer(n,3,18)))throw Error('Enter three valid mental totals.');
   s.ai.totals=[...a.totals];s.ai.dice=null;s.base=[10,10,10,...a.totals];
   entered={method:'True AI: physical dice totals',scores:rollAttrs(s).map((attribute,i)=>({attribute,total:a.totals[i]}))};
   note('Enter True AI mental totals',aiPage);
  }
  s.boost='';break;
 }
 case 'TRANS_OPTION': {
  if(!isTrans(s))throw Error('Enable Transhuman Characters first.');
  const k=a.key,v=a.value;
  if(k==='shell'&&['',...habitatShells].includes(v)){
   s.trans.shell=v;s.trans.physical='';s.trans.mes=false;
   if(!s.trans.affinity)s.trans.affinity=v;
  }else if(k==='affinity'&&(v===''||habitatShells.includes(v)||has(D.unavailableShells,v))){s.trans.affinity=v;}
  else if(k==='rank'&&has(affiliations,v))s.trans.rank=v;
  else if(k==='physical'&&['',...D.attrs.slice(0,3)].includes(v))s.trans.physical=v;
  else if(k==='mes'&&D.startingShells[s.trans.shell]?.mechanical&&typeof v==='boolean')s.trans.mes=v;
  else if(['polity','ideals','net','backup','programs'].includes(k))s.trans[k]=safeText(v,650).trim();
  else throw Error('Invalid transhuman option or starting body exceeds 50 Face.');
  note('Transhuman · '+({rank:'reputation',shell:'starting body',affinity:'starting Affinity',mes:'GM-approved MES compatibility',physical:'favored physical attribute',programs:'digital programs'}[k]??k),k==='rank'?'p. 251':k==='mes'||k==='backup'?'p. 252':k==='net'?'p. 258':k==='programs'?'p. 261':transPage);break;
 }
 case 'AI_OPTION': {
  if(!ai)throw Error('True AI must be enabled.');
  const k=a.key,v=a.value;
  if(['affinity','selfDestruct','allowPsychic'].includes(k)&&typeof v==='boolean'){
   if(k==='allowPsychic'&&!v&&s.className==='Psychic / True AI'){s.className='True AI';s.foci=s.foci.map(f=>f==='Psychic Training'?'':f);}
   if(k==='affinity'&&v&&(!s.ai.armature||compute(s).aiProfile.max<1))throw Error('Select an armature and have at least one Processing point.');
   s.ai[k]=v;
  }else if(k==='armature'&&(v===''||has(D.armatures,v))){s.ai.armature=v;s.ai.affinity=false;}
  else if(k==='node'&&integer(v,0,6))s.ai.node=v;
  else if(k==='backup'&&['','Stored','Installed','None','Campaign excludes backups'].includes(v))s.ai.backup=v;
  else if(k==='freeRoutine'&&(v===''||hero&&s.className==='True AI'&&has(D.coreRoutines,v)))s.ai.freeRoutine=v;
  else if(['location','purpose'].includes(k))s.ai[k]=safeText(v,650).trim();
  else throw Error('Invalid True AI option.');
  if(compute(s).aiProfile.max<1)s.ai.affinity=false;
  note('True AI · '+({armature:'armature',affinity:'Affinity',selfDestruct:'self-destruct',node:'processing node',backup:'backup choice',location:'backup location',purpose:'original purpose',allowPsychic:'GM permits Psychic AI',freeRoutine:'free daily Routine'}[k]),['node','freeRoutine'].includes(k)?aiRules:aiPage);
  break;
 }
 case 'ATTR_DICE':
  if(ai||s.abilityMode!=='rolled')throw Error('Switch to the appropriate rolled attribute method first.');
  {const n=scoreGroup(s),f=roll(6*n,6,hero?'Roll six Heroic 4d6 groups':'Roll six ordered attributes',attrPage);
   s.attrDice=Array.from({length:6},(_,i)=>f.slice(i*n,i*n+n));dice.groups=s.attrDice.map((g,i)=>({attribute:D.attrs[i],faces:g,total:heroicSum(g,hero),...(hero?{drop:Math.min(...g)}:{})}));
   if(hero)s.attrOrder=[0,1,2,3,4,5];
   s.base=s.attrDice.map(g=>heroicSum(g,hero));s.attrTotals=null;s.boost='';}
  break;
 case 'ATTR_TOTALS':
  if(ai||s.abilityMode!=='rolled')throw Error('Switch to the appropriate rolled attribute method first.');
  if(!Array.isArray(a.totals)||a.totals.length!==6||a.totals.some(n=>!integer(n,3,18)))throw Error('Enter six whole attribute totals from 3 through 18.');
  s.attrTotals=[...a.totals];s.base=[...a.totals];s.attrDice=null;s.boost='';if(hero)s.attrOrder=[0,1,2,3,4,5];
  entered={method:hero?'Physical Heroic 4d6 (keep three) totals; no individual faces entered':'Physical dice totals; no individual faces entered',scores:D.attrs.map((key,i)=>({attribute:key,total:a.totals[i]}))};
  note('Enter physical attribute totals',attrPage);break;
 case 'BOOST':
  if(ai){
   if(s.abilityMode!=='rolled'||(!s.ai.dice&&!s.ai.totals)||a.value&&(!rollAttrs(s).includes(a.value)||s.base.slice(3).some(x=>x>=14)))throw Error('The AI may raise one mental score only if all three rolls were below 14.');
   s.boost=a.value;note(a.value?'Replace '+a.value+' with 14':'Remove the 14 replacement',aiPage);break;
  }
  if(s.abilityMode!=='rolled'||(!s.attrDice&&!s.attrTotals)||!(a.value===''||D.attrs.includes(a.value)))throw Error('Only rolled attributes may use the optional 14.');
  if(hero&&a.value&&s.base.includes(18))throw Error('The Heroic replacement is only available when no rolled total is 18.');
 s.boost=a.value;{const n=hero?18:14;note(a.value?'Replace '+a.value+' with '+n:'Remove the '+n+' replacement',attrPage);}break;
 case 'BACKGROUND': {
  if(ai)throw Error('A True AI records an original purpose instead of a human background.');
  let name=a.value;
  if(a.dice)name=Object.keys(D.backgrounds)[roll(1,20,'Roll background','p. 9')[0]-1];
  else note('Set background: '+name,'p. 9');
  if(!has(D.backgrounds,name)&&!['','Custom'].includes(name))throw Error('Unknown background.');
  if(s.background!==name){
   s.background=name;s.rolls=[null,null,null];
   for(const k of Object.keys(s.picks))if(/^(?:magic-know-)?(?:bg-|custom)/.test(k))delete s.picks[k];
  }
  if(dice)dice.result=name;
  break;
 }
 case 'BACKGROUND_MODE':
  if(ai)throw Error('True AI training uses three direct choices.');
  if(!['quick','pick','roll'].includes(a.value))throw Error('Invalid background method.');
  s.backgroundMode=a.value;note('Background training: '+a.value,page('background'));break;
 case 'BG_ROLL': {
  const b=D.backgrounds[s.background];
  if(!b||!has(D.backgrounds,s.background)||s.backgroundMode!=='roll'||!integer(a.index,0,2)||!['growth','learning'].includes(a.table))throw Error('Choose a listed background and the Roll method.');
  const sides=a.table==='growth'?6:8;
  const die=roll(1,sides,(s.rolls[a.index]?'Replace':'Make')+' background roll '+(a.index+1)+' ('+a.table+')','pp. 9, '+b.page)[0];
  s.rolls[a.index]={table:a.table,die};dice.result=b[a.table][die-1];
  for(const k of Object.keys(s.picks))if(k.startsWith('bg-'+a.index+'-')||k.startsWith('bg-roll'+a.index)||k==='magic-know-bg-roll'+a.index)delete s.picks[k];
  break;
 }
 case 'CLASS_ROLL':
 case 'CLASS':
  if(a.type==='CLASS_ROLL'){const pool=classesFor(s),n=roll(1,pool.length,'Roll class (tool option)',classPage)[0];a={...a,value:pool[n-1]};dice.result=a.value;}
  if(ai&&!a.value||a.value&&!classesFor(s).includes(a.value))throw Error('Unknown class.');
  if(s.className!==a.value){s.className=a.value;if(ai)s.ai.freeRoutine='';s.foci=s.foci.slice(0,1).concat('','');if(hasMagic(s)){s.magic={healing:false,adeptEffort:false,text:{}};if(!focusAllowed(s,'General focus',s.foci[0]))s.foci[0]='';}for(const k of Object.keys(s.picks))if(/^(psi|tech-|wild|training|focus|specialty)/.test(k))delete s.picks[k];}
  if(!dice)note('Set class: '+(a.value||'none'),hasMagic(s)&&archetypes(a.value).some(n=>magicNames.includes(n))?'pp. 268–270':classPage);break;
 case 'LEARNING_PICK': {
  const grid=learningGrid(s),row=grid?.rows.find(x=>x.skill===a.skill);
  if(!row||!integer(a.step,1,2)||typeof a.checked!=='boolean')throw Error('That Learning skill is not available.');
  if(a.checked){
   if(grid.remaining===0)throw Error('Both Learning picks are used. Uncheck one first.');
   if(a.step!==row.count+1||a.step>row.limit)throw Error('This Learning skill has reached its starting rank cap.');
   const index=grid.slots.indexOf(null);
   s.picks['bg-pick'+index]=row.token;
   if(learningOptions(row.token).length>1)s.picks['bg-picked'+index]=a.skill;
   else delete s.picks['bg-picked'+index];
   delete s.picks['bg-picked'+index+'-replace'];
   delete s.picks['magic-know-bg-picked'+index];
   note('Add Learning pick: '+a.skill,'pp. 9, '+grid.page);
  }else{
   if(a.step!==row.count)throw Error('Uncheck the last pick for this skill first.');
   const index=row.slots.at(-1);
   for(const k of ['bg-pick'+index,'bg-picked'+index,'bg-picked'+index+'-replace','magic-know-bg-picked'+index])delete s.picks[k];
   note('Remove Learning pick: '+a.skill,'pp. 9, '+grid.page);
  }
  break;
 }
 case 'CLEAR_LEGACY_LEARNING': {
  const grid=learningGrid(s);
  if(!grid||!integer(a.index,0,1)||!grid.slots[a.index]||grid.slots[a.index].skill)throw Error('That saved Learning pick can already be edited in the checklist.');
  for(const k of ['bg-pick'+a.index,'bg-picked'+a.index,'bg-picked'+a.index+'-replace','magic-know-bg-picked'+a.index])delete s.picks[k];
  note('Clear unresolved Learning pick','pp. 9, '+grid.page);
  break;
 }
 case 'PICK': {
  const p=compute(s).pending.find(v=>v.key===a.key);
  if(!p||(a.value&&!p.opts.includes(a.value)))throw Error('That choice is not available.');
  if(a.value)s.picks[a.key]=a.value;else delete s.picks[a.key];
  note(p.label,p.page);break;
 }
 case 'FOCUS': {
  const m=compute(s),slot=m.slots[a.index];
  if(!slot||(a.value&&!has(D.foci,a.value)))throw Error('Focus slot or name is invalid.');
  if(a.value){
   if(!focusAllowed(s,slot,a.value))throw Error('This focus does not match the slot.');
  }
  if(s.foci[a.index]!==a.value){
   s.foci[a.index]=a.value;for(const k of ['training','training-alt','wild','wild-tech','specialty','focus-skill','focus'])delete s.picks[k+a.index];
  }
  note(slot+': '+a.value,a.value?'p. '+D.foci[a.value][2]:pages.foci);break;
 }
 case 'MAGIC_TEXT': {
  const entry=hasMagic(s)&&compute(s).magicRows.flatMap(r=>r.fields).find(f=>f.key===a.key);
  if(!entry||a.value&&entry.list&&!entry.list.includes(a.value))throw Error('That arcane entry is not available.');
  const value=safeText(a.value,600).trim();
  if(value)s.magic.text[a.key]=value;else delete s.magic.text[a.key];
  const oldFree=s.magic.text['Magister-atwill'];
  if(a.key.startsWith('Magister-spell-')&&oldFree&&
     !compute(s).magicRows.flatMap(r=>r.fields).some(f=>f.key==='Magister-atwill'&&f.list.includes(oldFree))){
   delete s.magic.text['Magister-atwill'];
   note(entry.label+'; cleared the at-will spell that is no longer known',entry.page);
  }else note(entry.label,entry.page);
  break;
 }
 case 'MAGIC_FLAG':
  if(!hasMagic(s)||!['healing','adeptEffort'].includes(a.key)||typeof a.value!=='boolean')throw Error('Invalid arcane option.');
  s.magic[a.key]=a.value;note('GM confirmed '+(a.key==='healing'?'native healing spells':'an Adept Effort pool')+': '+(a.value?'yes':'no'),focusPage);break;
 case 'GIFT':
  s.picks.gift=safeText(a.value,650);note('Describe the approved Unique Gift','p. 23');break;
 case 'HP':
  if(hero)throw Error('Heroic starting HP is calculated, not rolled.');
  s.hpDie=roll(1,6,'Roll starting HP',ai?'p. 287':pages.hp)[0];break;
 case 'GEAR_MODE':
  if(isTrans(s))throw Error('A Transhuman draft uses approved portable equipment.');
  if(!['pack','buy'].includes(a.value))throw Error('Unknown gear mode.');
  if(s.equipmentMode!==a.value){s.armor='auto';s.shield='auto';}
  s.equipmentMode=a.value;note('Equipment method: '+a.value,page('equipment'));break;
 case 'PACK':
  if(a.value&&!has(D.packs,a.value))throw Error('Unknown pack.');
  if(s.pack!==a.value){s.pack=a.value;s.armor='auto';s.shield='auto';for(const k of Object.keys(s.placements))if(k.startsWith('pack-'))delete s.placements[k];}
  note('Equipment package: '+a.value,'p. 25');break;
 case 'CREDITS':
  if(isTrans(s))throw Error('A Transhuman draft does not roll starting credits.');
  if(s.equipmentMode!=='buy')throw Error('Package credits and rolled credits are alternative methods.');
  s.creditsDice=roll(2,6,'Roll starting credits','pp. 5, 24–25');dice.result=100*sum(s.creditsDice);break;
 case 'TRANS_GEAR':
 case 'BUY': {
  const x=D.catalog[a.value],q=a.qty??1;
  const t=isTrans(s);
  if(t!== (a.type==='TRANS_GEAR')||t&&(!transGear(x)||!has(D.catalog,a.value)||s.trans.shell==='Digital'||!integer(q,1,1000)))throw Error('Choose an allowed portable item and a valid quantity.');
  if(!t&&(s.equipmentMode!=='buy'||!s.creditsDice||!has(D.catalog,a.value)||!x||a.value==='Unarmed'||!integer(q,1,1000)))throw Error('Roll starting credits, then select an item and a valid quantity.');
  const costs=t?0:x.cost*q;if(!t&&costs>compute(s).cash)throw Error('Not enough starting credits for that purchase.');
  const old=s.purchases.find(v=>v.name===x.name&&!v.custom);
  if(old){old.qty+=q;old.paid+=costs;}else s.purchases.push({id:uid(),name:x.name,qty:q,paid:costs});
  note((t?'Add approved gear: ':'Buy ')+q+' × '+x.name,t?transPage:'p. '+x.page);break;
 }
 case 'REMOVE':
  s.purchases=s.purchases.filter(x=>x.id!==a.id);delete s.placements[a.id];
  if(s.armor===a.id)s.armor='auto';if(s.shield===a.id)s.shield='auto';
  note('Remove purchase and restore credits','pp. 24–25');break;
 case 'PLACE':
  if(!gear(s).owned.some(x=>x.id===a.id)||!['Ready','Stowed','Not carried'].includes(a.value))throw Error('Invalid equipment position.');
  if(compute(s).items.find(x=>x.id===a.id)?.equipped)throw Error('Unequip this armor or shield before moving it.');
  s.placements[a.id]=a.value;note('Carry position: '+gear(s).owned.find(x=>x.id===a.id).name,'pp. 61, 70');break;
 case 'EQUIP':
  if(!['armor','shield'].includes(a.kind)||(!['auto','none'].includes(a.value)&&!gear(s).owned.some(x=>x.id===a.value&&x.kind===a.kind)))throw Error('Select owned armor or shield.');
  s[a.kind]=a.value;
  if(s.placements[a.value]==='Not carried')s.placements[a.value]='Ready';
  note('Set equipped '+a.kind,'pp. 64–65');break;
 case 'GRENADE_SKILL':
  if(!['Shoot','Exert'].includes(a.value)||!gear(s).owned.some(x=>x.name==='Grenade'&&s.placements[x.id]!=='Not carried'))throw Error('Carry a grenade to select Shoot or Exert.');
  s.grenadeSkill=a.value;note('Use '+a.value+' for grenades','p. 66');break;
 case 'IMPORT':
  note('Import character JSON','');break;
 default: throw Error('Unsupported operation.');
 }
 if(ai&&a.type!=='IMPORT'&&s.ai.affinity&&!compute(s).aiProfile.spend){
  s.ai.affinity=false;action+='; released Affinity because one Processing was not available';
 }
 const {audit:oldAudit,...origFields}=before;const {audit,...newFields}=s;
 const changes=Object.keys(newFields).flatMap(key=>JSON.stringify(origFields[key])===JSON.stringify(newFields[key])?[]:[{field:key,before:origFields[key],after:newFields[key]}]);
 if(changes.length||dice||entered||a.type==='IMPORT'){
  const k=compute(s);
  audit.push({at,action,source,changes,dice,...(entered?{entered}:{}),derived:{hp:k.hp,ac:k.ac,bab:k.bab,saves:k.saves,strain:k.strain,effort:k.effort,cash:k.cash,...(hasMagic(s)?{magicRank:k.skills.Magic??null}:{}),...(k.aiProfile?{processing:k.aiProfile.max,processingFree:Math.max(0,k.aiProfile.remaining)}:{}),required:k.checks.filter(c=>c.kind==='required').length}});
 }
 return s;
}
function scoreDice(count,sides,rand=Math.random){return Array.from({length:count},()=>Math.floor(rand()*sides)+1);}
function auditEntryValid(e){
 if(!e||typeof e.action!=='string'||!Array.isArray(e.changes)||e.changes.some(c=>!c||typeof c.field!=='string'))return false;
 if(e.dice!=null){
  const d=e.dice;
  if(!integer(d.count,1,24)||!integer(d.sides,2,100)||!Array.isArray(d.faces)||d.faces.length!==d.count||d.faces.some(n=>!integer(n,1,d.sides))||d.total!==sum(d.faces))return false;
  if(d.groups!=null&&(!Array.isArray(d.groups)||![3,6].includes(d.groups.length)||d.groups.some((g,i)=>!g||g.attribute!==D.attrs[i+(d.groups.length===3?3:0)]||!Array.isArray(g.faces)||g.faces.length!==d.count/d.groups.length||![3,4].includes(g.faces.length)||g.faces.some(n=>!integer(n,1,6))||g.total!==heroicSum(g.faces,g.faces.length===4)||(g.faces.length===4?g.drop!==Math.min(...g.faces):g.drop!=null))||d.groups.flatMap(g=>g.faces).some((face,i)=>face!==d.faces[i])))return false;
 }
 if(e.entered!=null&&(typeof e.entered.method!=='string'||!Array.isArray(e.entered.scores)||![3,6].includes(e.entered.scores.length)||
    e.entered.scores.some((g,i)=>!g||g.attribute!==D.attrs[i+(e.entered.scores.length===3?3:0)]||!integer(g.total,3,18))))return false;
 return true;
}
function validateState(s){
 const bag=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 if(!s||s.trueAI!=null&&typeof s.trueAI!=='boolean'||isAI(s)&&(!bag(s.ai)||typeof s.ai.allowPsychic!=='boolean')||!['core','heroic'].includes(s.rulesMode??'core')||s.version!==1||!Array.isArray(s.base)||s.base.length!==6||s.base.some(n=>!integer(n,3,18))||
    !Array.isArray(s.audit)||!bag(s.identity)||!bag(s.picks)||!bag(s.placements)||!Array.isArray(s.foci)||!Array.isArray(s.rolls)||s.rolls.length!==3||
    !Array.isArray(s.purchases)||!['array','rolled'].includes(s.abilityMode)||!['pack','buy'].includes(s.equipmentMode)||
    !['','Custom',...Object.keys(D.backgrounds)].includes(s.background)||!['',...classesFor(s)].includes(s.className)||
    !['quick','pick','roll'].includes(s.backgroundMode))throw Error('This is not a supported SWN character export.');
 for(const k of ['name','goal','homeworld','languages','notes'])if(typeof s.identity[k]!=='string')throw Error('Invalid identity data.');
 if(Object.values(s.picks).some(v=>typeof v!=='string')||Object.values(s.placements).some(v=>!['Ready','Stowed','Not carried'].includes(v)))throw Error('Invalid choices or carry positions.');
 if(s.transhuman!=null&&typeof s.transhuman!=='boolean'||isTrans(s)&&(!bag(s.trans)||isAI(s)||s.equipmentMode!=='buy'||s.creditsDice!==null||
    !['',...habitatShells].includes(s.trans.shell)||s.trans.affinity&&(!habitatShells.includes(s.trans.affinity)&&!has(D.unavailableShells,s.trans.affinity))||
    typeof s.trans.affinity!=='string'||!has(affiliations,s.trans.rank)||!['',...D.attrs.slice(0,3)].includes(s.trans.physical)||typeof s.trans.mes!=='boolean'||
    ['polity','ideals','net','backup','programs'].some(k=>typeof s.trans[k]!=='string'||s.trans[k].length>650)))throw Error('Invalid Transhuman metadata.');
 if(s.spaceMagic!=null&&typeof s.spaceMagic!=='boolean'||hasMagic(s)&&(!bag(s.magic)||typeof s.magic.healing!=='boolean'||typeof s.magic.adeptEffort!=='boolean'||!bag(s.magic.text)||Object.keys(s.magic.text).some(k=>!magicFields.includes(k)||typeof s.magic.text[k]!=='string'||s.magic.text[k].length>600)))throw Error('Invalid Space Magic metadata.');
 if(s.attrDice!==null){if(!Array.isArray(s.attrDice)||s.attrDice.length!==6)throw Error('Invalid attribute dice.');s.attrDice.forEach(g=>dices(g,scoreGroup(s),6));}
 if(s.attrTotals!=null&&(!Array.isArray(s.attrTotals)||s.attrTotals.length!==6||s.attrTotals.some(n=>!integer(n,3,18))))throw Error('Invalid entered attribute totals.');
 if(isAI(s)){
  const a=s.ai;
  if(!['',...Object.keys(D.armatures)].includes(a.armature)||!['','Stored','Installed','None','Campaign excludes backups'].includes(a.backup)||
     !integer(a.node,0,6)||typeof a.affinity!=='boolean'||a.affinity&&!a.armature||typeof a.selfDestruct!=='boolean'||
     ['location','purpose'].some(k=>typeof a[k]!=='string'||a[k].length>650)||
     !['',...Object.keys(D.coreRoutines)].includes(a.freeRoutine)||a.freeRoutine&&(!isHero(s)||s.className!=='True AI')||
     s.attrDice!==null||s.attrTotals!=null||!s.className||!matches(s.base.slice(0,3),[10,10,10]))throw Error('Invalid True AI metadata.');
  if(a.dice!==null){if(!Array.isArray(a.dice)||a.dice.length!==3||a.totals!==null)throw Error('Invalid True AI dice.');a.dice.forEach(g=>dices(g,3,6));}
  if(a.totals!==null&&(!Array.isArray(a.totals)||a.totals.length!==3||a.totals.some(n=>!integer(n,3,18))))throw Error('Invalid True AI mental totals.');
  const values=a.dice?a.dice.map(sum):a.totals;
  if(s.abilityMode==='array'&&!matches(s.base.slice(3).sort((a,b)=>b-a),aiArray.slice(3))||
     s.abilityMode==='rolled'&&!matches(s.base.slice(3),values??[10,10,10])||
     s.boost&&(s.abilityMode!=='rolled'||!values||values.some(n=>n>=14)||!rollAttrs(s).includes(s.boost))||
     isHero(s)&&s.hpDie!==null)throw Error('True AI scores do not match the saved method.');
 }
 if(isHero(s)&&!isAI(s)){
  if(!Array.isArray(s.attrOrder)||!matches([...s.attrOrder].sort((a,b)=>a-b),[0,1,2,3,4,5])||s.hpDie!==null)throw Error('Invalid Heroic character rules metadata.');
  if(s.attrDice&&s.attrTotals)throw Error('Choose either Heroic dice faces or entered totals.');
  const rolls=assignedTotals(s);
  if(s.abilityMode==='rolled'&&rolls&&!matches(s.base,s.attrOrder.map(i=>rolls[i])))throw Error('Heroic assignments do not match the recorded rolls.');
  if(s.abilityMode==='array'&&!matches([...s.base].sort((a,b)=>b-a),heroicArray))throw Error('Invalid Heroic array.');
  if(s.boost&&(s.abilityMode!=='rolled'||!rolls||s.base.includes(18)||!D.attrs.includes(s.boost)))throw Error('Invalid Heroic 18 replacement.');
 }
 if(s.creditsDice!==null)dices(s.creditsDice,2,6);
 if(s.hpDie!==null)dices([s.hpDie],1,6);
 if(!s.rolls.every(x=>x===null||(['growth','learning'].includes(x.table)&&integer(x.die,1,x.table==='growth'?6:8))))throw Error('Invalid background dice.');
 const allowedPurchase=new Set(['id','name','qty','paid','custom']);
 if(s.purchases.some(x=>!x||typeof x.id!=='string'||!has(D.catalog,x.name)||!integer(x.qty,1,1000000)||!integer(x.paid,0,1000000000)||Object.keys(x).some(k=>!allowedPurchase.has(k)))||new Set(s.purchases.map(x=>x.id)).size!==s.purchases.length)throw Error('Invalid equipment data.');
 if(isTrans(s)&&s.purchases.some(x=>x.paid!==0||!transGear(D.catalog[x.name])))throw Error('Invalid Transhuman starting gear.');
 if(s.audit.some(e=>!auditEntryValid(e)))throw Error('Invalid audit entries.');
 return s;
}
function importState(raw){
 const s=validateState(raw?.character??raw);
 return apply({...copy(s),id:uid()},{type:'IMPORT'});
}
const api={initial,compute,apply,scoreDice,importState,validateState,learningGrid,sig,pages,isHero,isAI,isTrans,transGear,affiliations,hasMagic,focusAllowed,arrayFor,rollAttrs,classesFor,classLabel,assignedTotals,scoreGroup};
if(typeof module==='object'&&module.exports)module.exports=api;else root.SWNEngine=api;
})(globalThis,typeof module==='object'&&module.exports?require('./data.js'):globalThis.SWNData);
