const def=(id,name,fix,percent,pretech,summary,extra={})=>({id,name,fix,percent,pretech,summary,...extra});
export const shipMods=[
 def('cargo-efficiency','Cargo Efficiency Bays',1,10,'class','Deduct 10% of the hull Mass budget (round the deduction up). Each Mass assigned to ordinary cargo yields twice the usual tonnage. The builder uses the bare hull budget for this deduction.'),
 def('compact-magazines','Compact Magazines',1,5,0,'Doubles storage capacity in built-in and extra magazines; it does not buy additional rounds.'),
 def('drill-velocity','Drill Velocity Upgrade',2,10,'class','Raises effective spike rating by one for drill range and transit time, capped at 6.',{spike:true}),
 def('emergency-drill','Emergency Drill Activation',3,20,'double-class','Allows an emergency one-round drill under the rule’s location, difficulty and frequency limits.',{spike:true}),
 def('emergency-thruster','Emergency Thruster Boost',1,10,0,'Once per combat, Speed improves by 2 for three rounds. Not included in ordinary Speed.',{mobile:true}),
 def('engine-optimization','Engine Optimization',2,10,'class','Raises ordinary Speed by one.',{mobile:true}),
 def('eternal-reactor','Eternal Reactor',2,5,'double-class','No routine fuel replenishment required. Does not turn a system drive into a spike drive.'),
 def('extended-mass','Extended Mass Support',1,10,1,'Trade up to 10 free Power for half as much free Mass, rounded down. May be installed more than once.',{max:10,repeat:true}),
 def('low-emissions','Low Emissions',1,10,'class','Raises checks to detect the ship by two points.'),
 def('nemesis-tracker','Nemesis Tracker',3,5,'double-class','Once per ship combat, its gunner can make a shot automatically hit as an Instant action.'),
 def('oversized-mountings','Oversized Mountings',2,15,'class','Permits one specified weapon or fitting normally requiring a hull exactly one class larger. Its other costs and restrictions still apply.',{target:'oversized'}),
 def('power-trunk','Power Trunk Streamlining',1,10,1,'Trade 1–5 free Mass for twice as much free Power. Each installation costs 10% of base hull price and one pretech component. Repeatable.',{max:5,repeat:true}),
 def('q-ship','Q-Ship Cladding',1,5,0,'Hides stowed weapons from external observation and normal scans.'),
 def('regenerative-armor','Regenerative Armor',3,15,'double-class','Adds five Armor.'),
 def('reinforced-armor','Reinforced Armor',1,5,0,'Spend one Power and one Mass to gain Armor equal to the installer’s Fix rating.',{installer:true}),
 def('specialized-mountings','Specialized Mountings',1,10,0,'One selected weapon or fitting uses half its ordinary Power and Mass, rounded down, with positive costs never reduced below one.',{target:'specialized'}),
 def('volley-capacitors','Volley Capacitors',2,10,0,'Once per space combat, gives the gunner four Command Points for gunnery only.'),
 def('weapon-overcharge','Weapon Overcharge',2,5,0,'One selected weapon uses 50% more Power and rolls damage twice, keeping the better result. Repeatable on separate weapons.',{target:'weapon',repeat:true}),
];
export const modById=Object.fromEntries(shipMods.map(m=>[m.id,m]));
export const modModes={retrofit:'Retrofit',new:'Built into new hull',rebuild:'Integrated by rebuild'};
const int=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export function modDraft(v){
 if(v==null)return [];
 if(!Array.isArray(v)||v.length>100)throw Error('Invalid ship mods or too many modifications.');
 return v.map(x=>{
  const m=x&&Object.hasOwn(modById,x.id)&&modById[x.id],mode=x?.mode??'retrofit';
  if(!m||!Object.hasOwn(modModes,mode)||!int(x.amount??1,10)||!int(x.fix??1,4)||!(x.target==null||int(x.target,199)))throw Error('Invalid ship modification.');
  return {id:x.id,mode,...(m.max?{amount:x.amount??1}:{}),...(m.installer?{fix:x.fix??1}:{}),...(m.target?{target:x.target??null}:{})};
 });
}
export function canTarget(m,p,h){
 if(!m?.target||!p)return false;
 if(m.target==='oversized')return ['Weapon','Fitting'].includes(p.kind)&&p.cl===h.cl+1;
 if(m.target==='weapon')return p.kind==='Weapon';
 return ['Fitting','Weapon'].includes(p.kind)&&p.id!=='system-drive';
}
export function evaluateMods(d,h,parts,baseEligible,spike){
 const seen=new Set(), overcharged=new Set(), warn=[], notes=[], chosen=new Map();
 const a={power:0,mass:0,armor:0,speed:0,drill:0,cargo:1,magazines:1,pretech:0,maintenance:0,integrated:0,cost:0,minFix:0,yardWork:0};
 const rows=(d.mods??[]).map((x,index)=>{
  const m=modById[x.id],p=parts.get(d.items[x.target]?.id);
  let issue;
  if(!m.repeat&&seen.has(m.id))issue='only one installation allowed';
  else if(m.max&&(!int(x.amount,m.max)||x.amount<1))issue='choose an amount from 1 to '+m.max;
  else if(m.installer&&(!int(x.fix,4)||x.fix<1))issue='enter the installer’s Fix rating (1–4)';
  else if(m.spike&&!spike)issue='requires a spike drive';
  else if(m.mobile&&h.speed===null)issue='requires a mobile hull';
  else if(m.target&&!canTarget(m,p,h))issue='choose an eligible installed component';
  else if(m.target==='weapon'&&overcharged.has(x.target))issue='this weapon row is already overcharged; install separately tracked copies on separate rows';
  if(issue){warn.push(m.name+': '+issue+'.');return {...x,m,index,issue};}
  const mode=x.mode??'retrofit', components=m.pretech==='class'?h.cl+1:m.pretech==='double-class'?2*(h.cl+1):m.pretech;
  const cost=Math.round(h.cost*m.percent/100)*(mode==='rebuild'?5:1),pretech=components*(mode==='rebuild'?2:1);
  let power=0,mass=0,armor=0,speed=0,effect=m.summary;
  switch(m.id){
   case 'power-trunk':power=x.amount*2;mass=-x.amount;effect='+'+power+' Power / −'+x.amount+' Mass';break;
   case 'extended-mass':power=-x.amount;mass=Math.floor(x.amount/2);effect='−'+x.amount+' Power / +'+mass+' Mass';break;
   case 'cargo-efficiency':mass=-Math.ceil(h.mass/10);a.cargo=2;break;
   case 'compact-magazines':a.magazines=2;break;
   case 'drill-velocity':a.drill=1;break;
   case 'engine-optimization':speed=1;break;
   case 'regenerative-armor':armor=5;break;
   case 'reinforced-armor':power=-1;mass=-1;armor=x.fix;break;
   case 'eternal-reactor':notes.push('Eternal Reactor: routine refueling is no longer required.');break;
  }
  if(m.target){
   if(m.target==='weapon')overcharged.add(x.target);
   const effects=chosen.get(x.target)??new Set();effects.add(m.target);chosen.set(x.target,effects);
   effect=p.name+' · '+effect;
   if(d.items[x.target].qty>1)notes.push(m.name+' applies to one '+p.name+' in the selected component line.');
  }
  seen.add(m.id);
  Object.assign(a,{power:a.power+power,mass:a.mass+mass,armor:a.armor+armor,speed:a.speed+speed,cost:a.cost+cost,pretech:a.pretech+pretech,minFix:Math.max(a.minFix,m.fix,m.installer?x.fix:0),maintenance:a.maintenance+Number(mode==='retrofit'),integrated:a.integrated+Number(mode!=='retrofit'),yardWork:a.yardWork+cost});
  return {...x,mode,m,index,cost,pretech,power,mass,effect};
 });
 const fix=d.modEngineer?.fix, capacity=d.modEngineer?.maintenance;
 if(fix!=null&&a.minFix>fix)warn.push('Listed engineer has Fix-'+fix+'; this build needs Fix-'+a.minFix+' for installation. A qualified engineer can do the work.');
 if(fix!=null&&a.integrated>2*fix)warn.push('Integrated modifications exceed twice the listed engineer’s Fix score (p. 108).');
 if(capacity!=null&&a.maintenance>capacity)warn.push('Retrofit upkeep exceeds the listed available Maintenance capacity (p. 108).');
 if(rows.length&&fix==null)notes.push('Confirm the installer’s Fix skill and pretech supply with the referee. Retrofit Maintenance is tracked separately from routine service.');
 for(const [i,eff] of chosen){
  const p=parts.get(d.items[i]?.id);
  if(!baseEligible(p,h)&&!eff.has('oversized'))warn.push(p.name+' has a mod but still needs a compatible hull.');
 }
 return {rows,a,warn,notes,chosen};
}
