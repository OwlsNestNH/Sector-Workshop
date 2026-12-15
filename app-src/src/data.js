(function (root) {
'use strict';
const attrs=['STR','DEX','CON','INT','WIS','CHA'];
const attrNames=['Strength','Dexterity','Constitution','Intelligence','Wisdom','Charisma'];
const array=[14,12,11,10,9,7];
const skills='Administer Connect Exert Fix Heal Know Lead Notice Perform Pilot Program Punch Shoot Sneak Stab Survive Talk Trade Work'.split(' ');
const combat=['Punch','Shoot','Stab'];
const bgRows=[
 ['Barbarian',10,'Survive','Notice|Combat','A P P M Exert Any','Combat Connect Exert Lead Notice Punch Sneak Survive'],
 ['Clergy',10,'Talk','Perform|Know','A M P M Connect Any','Administer Connect Know Lead Notice Perform Talk Talk'],
 ['Courtesan',11,'Perform','Notice|Connect','A M M P Connect Any','Combat Connect Exert Notice Perform Survive Talk Trade'],
 ['Criminal',11,'Sneak','Connect|Talk','A M P M Connect Any','Administer Combat Connect Notice Program Sneak Talk Trade'],
 ['Dilettante',11,'Connect','Know|Talk','A A A A Connect Any','Any Any Connect Know Perform Pilot Talk Trade'],
 ['Entertainer',11,'Perform','Talk|Connect','A M M P Connect Any','Combat Connect Exert Notice Perform Perform Sneak Talk'],
 ['Merchant',12,'Trade','Talk|Connect','A M M M Connect Any','Administer Combat Connect Fix Know Notice Trade Talk'],
 ['Noble',12,'Lead','Connect|Administer','A M M M Connect Any','Administer Combat Connect Know Lead Notice Pilot Talk'],
 ['Official',12,'Administer','Talk|Connect','A M M M Connect Any','Administer Any Connect Know Lead Notice Talk Trade'],
 ['Peasant',12,'Exert','Sneak|Survive','A P P P Exert Any','Connect Exert Fix Notice Sneak Survive Trade Work'],
 ['Physician',13,'Heal','Know|Notice','A P M M Connect Any','Administer Connect Fix Heal Know Notice Talk Trade'],
 ['Pilot',13,'Pilot','Fix|Shoot/Trade','A P P M Connect Any','Connect Exert Fix Notice Pilot Pilot Shoot Trade'],
 ['Politician',14,'Talk','Lead|Connect','A M M M Connect Any','Administer Connect Connect Lead Notice Perform Talk Talk'],
 ['Scholar',14,'Know','Connect|Administer','A M M M Connect Any','Administer Connect Fix Know Notice Perform Program Talk'],
 ['Soldier',14,'Combat','Exert|Survive','A P P P Exert Any','Administer Combat Exert Fix Lead Notice Sneak Survive'],
 ['Spacer',14,'Fix','Pilot|Program','A P P M Exert Any','Administer Connect Exert Fix Know Pilot Program Talk'],
 ['Technician',15,'Fix','Exert|Notice','A P M M Connect Any','Administer Connect Exert Fix Fix Know Notice Pilot'],
 ['Thug',15,'Combat','Talk|Connect','A M P P Connect Any','Combat Connect Exert Notice Sneak Stab/Shoot Survive Talk'],
 ['Vagabond',15,'Survive','Sneak|Notice','A P P M Exert Any','Combat Connect Notice Perform Pilot Sneak Survive Work'],
 ['Worker',15,'Work','Connect|Exert','A A A A Exert Any','Administer Any Connect Exert Fix Pilot Program Work'],
];
const backgrounds=Object.fromEntries(bgRows.map(([name,page,free,quick,growth,learning])=>[name,{page,free,quick:quick.split('|'),growth:growth.split(' '),learning:learning.split(' ')}]));
const foci={
 'Alert':['combat','Notice',20,'Harder to surprise; at rank 2, usually acts first.'],
 'Armsman':['combat','Stab',20,'Quick draw and Stab bonus to melee damage and Shock. Rank 2 adds miss damage and better armor penetration.'],
 'Assassin':['combat','Sneak',20,'Conceal small weapons and improve execution attacks.'],
 'Authority':['general','Lead',20,'Persuade NPCs to obey in the moment. Rank 2 strengthens followers.'],
 'Close Combatant':['combat','Combat',20,'Better control up close; rank 2 improves Shock and withdrawal.'],
 'Connected':['general','Connect',20,'Call on a network of contacts and favors.'],
 'Die Hard':['combat','',21,'+2 maximum HP per level; steadier survival at zero HP.'],
 'Diplomat':['general','Talk',21,'Broad languages and better negotiation checks.'],
 'Gunslinger':['combat','Shoot',21,'Quick ranged draw and Shoot to ranged damage; rank 2 helps reload and adds miss damage.'],
 'Hacker':['general','Program',21,'Improves hacking checks and duration.'],
 'Healer':['general','Heal',21,'Improves healing checks and treatment; rank 2 strengthens tech healing.'],
 'Henchkeeper':['general','Lead',21,'Attract and retain loyal hirelings.'],
 'Ironhide':['combat','',22,'Innate AC starting at 16; does not stack with armor.'],
 'Psychic Training':['psychic','Discipline',22,'Gain a psychic skill increase and +1 Effort. Class restrictions apply.'],
 'Savage Fray':['combat','Stab',22,'Improves melee pressure against groups.'],
 'Shocking Assault':['combat','Punch/Stab',22,'Extends Shock to higher-AC targets. Rank 2 adds +2 melee Shock.'],
 'Sniper':['combat','Shoot',22,'Better aimed execution and target-shooting checks.'],
 'Specialist':['general','Specialty',22,'Improve checks in a chosen non-combat, non-psychic skill. Can repeat for different skills.'],
 'Star Captain':['general','Lead',22,'Improves ship command and crisis performance.'],
 'Starfarer':['general','Pilot',22,'Improves spike drill reliability and ship handling.'],
 'Tinker':['general','Fix',23,'Improve equipment modification and maintenance.'],
 'Unarmed Combatant':['combat','Punch',23,'Improves unarmed damage and adds Shock once Punch reaches level 1.'],
 'Unique Gift':['general','',23,'Describe a GM-approved ability. Apply any custom numerical effects at the table.'],
 'Wanderer':['general','Survive',23,'Helps with transport, papers, and travel obstacles.'],
 'Wild Psychic Talent':['psychic','Wild',23,'Non-psychic characters gain one narrow power; they do not gain a psychic skill.'],
};
const psionics={
 Biopsionics:{page:32,core:'Psychic Succor',tech:['Mastered Succor','Organic Purification Protocols','Remote Repair']},
 Metapsionics:{page:34,core:'Psychic Refinement',tech:['Cloak Powers','Mindtracing','Synthetic Adaptation']},
 Precognition:{page:36,core:'Oracle',tech:['Intuitive Response','Sense the Need','Terminal Reflection']},
 Telekinesis:{page:38,core:'Telekinetic Manipulation',tech:['Kinetic Transversal','Pressure Field','Telekinetic Armory']},
 Telepathy:{page:40,core:'Telepathic Contact',tech:['Facile Mind','Transmit Thought']},
 Teleportation:{page:42,core:'Personal Apportation',tech:['Spatial Awareness','Proficient Apportation']},
};
const catalog={};
const add=(name,x)=>{catalog[name]={name,...x};};
for(const [name,dmg,range,cost,mag,enc,tl,flags=''] of [
 ['Primitive Bow','1d6','50/75',15,1,2,1],['Advanced Bow','1d6','100/150',50,1,2,3],
 ['Conversion Bow','1d8','150/300',500,1,2,4],['Grenade','2d6','10/30',25,0,1,3],
 ['Crude Pistol','1d6','5/15',20,1,1,2,'r'],['Musket','1d12','25/50',30,1,2,2,'r'],
 ['Revolver','1d8','30/100',50,6,1,2],['Rifle','1d10+2','200/400',75,6,2,2],
 ['Shotgun','3d4','10/30',50,2,2,2],['Semi-Auto Pistol','1d6+1','30/100',75,12,1,3],
 ['Submachine Gun','1d8','30/100',200,20,1,3,'b'],['Combat Rifle','1d12','100/300',300,30,2,3,'b'],
 ['Combat Shotgun','3d4','10/30',300,12,2,3,'b'],['Sniper Rifle','2d8','1000/2000',400,1,2,3],
 ['Void Carbine','2d6','100/300',400,10,2,4],['Mag Pistol','2d6+2','100/300',400,6,1,4],
 ['Mag Rifle','2d8+2','300/600',500,10,2,4],['Spike Thrower','3d8','20/40',600,15,2,4,'b'],
 ['Laser Pistol','1d6','100/300',200,10,1,4,'e'],['Laser Rifle','1d10','300/500',300,20,2,4,'eb'],
 ['Thermal Pistol','2d6','25/50',300,5,1,4,'e'],['Plasma Projector','2d8','50/100',400,6,2,4,'e'],
 ['Shear Rifle','2d8','100/300',600,10,2,5,'eb'],['Thunder Gun','2d10','100/300',1000,6,2,5,'e'],
 ['Distortion Cannon','2d12','100/300',1250,6,2,5,'e']
]) add(name,{kind:'weapon',dmg,range,cost,mag,enc,tl,flags,skill:'Shoot',attrs:['DEX'],page:67});
for(const [name,dmg,shock,vs,cost,enc,tl,attr='STR/DEX',skill='Stab'] of [
 ['Knife','1d4',1,15,0,1,0],['Spear','1d6+1',2,13,20,1,0],
 ['Large Primitive Weapon','1d8+1',2,15,30,2,0,'STR'],['Monoblade Knife','1d6',1,15,40,1,4],
 ['Thermal Knife','1d6',1,15,40,1,4],['Monoblade Sword','1d8+1',2,13,60,1,4],
 ['Large Advanced Weapon','1d10+1',2,15,80,2,4,'STR'],['Stun Baton','1d8',1,15,50,1,4],
 ['Suit Ripper','1d6',0,0,75,1,4],['Unarmed','1d2',0,0,0,0,0,'STR/DEX','Punch']
]) add(name,{kind:'weapon',dmg,shock,vs,cost,enc,tl,skill,attrs:attr.split('/'),page:68});
for(const [name,ac,cost,enc,tl,kind='armor'] of [
 ['Primitive Shield',13,10,2,0,'shield'],['Primitive Hide Armor',13,10,1,0],['Cuirass',15,50,1,1],['Full Plate',17,100,2,1],
 ['Warpaint',12,300,0,4],['Armored Undersuit',13,600,0,4],['Secure Clothing',13,300,1,4],['Armored Vacc Suit',13,400,2,4],
 ['Deflector Array',18,30000,0,5],['Force Pavis',15,10000,1,5,'shield'],['Security Armor',14,700,1,4],['Woven Body Armor',15,400,2,3],
 ['Combat Field Uniform',16,1000,1,4],['Icarus Harness',16,8000,1,4],['Vestimentum',18,15000,0,5],
 ['Assault Suit',18,10000,2,4],['Storm Armor',19,20000,2,5],['Field Emitter Panoply',20,40000,1,5]
]) add(name,{kind,ac,cost,enc,tl,page:65});
for(const [name,cost,enc,tl,bundle=0,unitRound=0] of [
 ['Ammo (20 rounds)',10,1,2,3,20],['Type A Cell',10,1,4,6],['Type B Cell',100,1,4],['Compad',100,0,4],
 ['Backpack (TL0)',5,1,0],['Backpack (TL4)',50,0,4],['Rations (1 day)',5,1,1,3],
 ['Rope (20 m, TL0)',4,2,0],['Rope (20 m, TL4)',40,1,4],
 ['Binoculars (TL3)',20,1,3],['Binoculars (TL4)',200,1,4],['Lazarus Patch',30,1,4,3],
 ['Survey Scanner',250,1,4],['Survival Kit',60,1,4],['Medkit',100,2,4],['Lift (1 dose)',50,0,4],
 ['Bioscanner',300,1,4],['Climbing Harness',50,1,3],['Low-light Goggles',200,1,3],
 ['Metatool',200,1,4],['Dataslab',300,1,4],['Postech Toolkit',300,3,4],['Pretech Toolkit',1000,1,5],
 ['Spare Parts',50,1,4,3],['Line Shunt',100,0,4],['Vacc Suit',100,2,4],
 ['Field Radio',200,1,4],['Translator Torc',200,0,4],['Navcomp',500,1,4],['Pressure Tent',100,4,3],
 ['Thermal Flare',5,0,3],['Solar Recharger',500,3,4],['Field Gear (custom)',0,0,0]
]) add(name,{kind:'gear',cost,enc,tl,bundle,unitRound,page:70});
const packs={
 'Barbarian':[500,'Spear','Primitive Hide Armor','Primitive Shield','Knife','Backpack (TL0)',['Rations (1 day)',7],'Rope (20 m, TL0)'],
 'Blade':[50,'Monoblade Sword','Woven Body Armor','Secure Clothing','Thermal Knife','Backpack (TL0)','Compad','Lazarus Patch'],
 'Civilian':[700,'Secure Clothing','Compad'],
 'Gunslinger':[100,'Laser Pistol','Armored Undersuit','Monoblade Knife',['Type A Cell',8],'Backpack (TL0)','Compad'],
 'Hacker':[100,'Laser Pistol','Secure Clothing','Postech Toolkit',['Spare Parts',3],['Type A Cell',2],'Dataslab','Metatool',['Line Shunt',2]],
 'Medic':[25,'Laser Pistol','Secure Clothing',['Lazarus Patch',4],['Lift (1 dose)',2],'Backpack (TL0)','Medkit','Compad','Bioscanner'],
 'Scout':[25,'Laser Rifle','Armored Vacc Suit','Knife','Survey Scanner','Survival Kit','Binoculars (TL3)',['Type A Cell',8],'Backpack (TL0)','Compad'],
 'Soldier':[100,'Combat Rifle','Woven Body Armor','Knife',['Ammo (20 rounds)',4],'Backpack (TL0)','Compad'],
 'Technician':[200,'Laser Pistol','Armored Undersuit','Monoblade Knife',['Type A Cell',4],'Backpack (TL0)','Dataslab','Postech Toolkit','Metatool',['Spare Parts',6]],
 'Thief':[25,'Laser Pistol','Armored Undersuit','Monoblade Knife','Climbing Harness','Low-light Goggles',['Type A Cell',2],'Backpack (TL0)','Compad','Metatool']
};
const arcaneFoci={
 'Armored Technique':['arcane',null,272,'Cast in some armor'],
 'Cross-Disciplinary Study':['arcane',null,272,'Learn an off-list spell'],
 'Imprinted Spell':['arcane',null,272,'Swap a prepared spell at casting time'],
 'Initiate of Healing':['arcane',null,272,'Convert a spell slot to healing'],
 'Limited Study':['arcane',null,272,'Learn a separate daily spell'],
 'Petty Sorceries':['arcane',null,273,'Produce harmless minor effects'],
 'Psychic Synergy':['arcane',null,273,'Trade between psychic and magical resources'],
 'Savage Sorcery':['arcane',null,273,'Unleash magical damage'],
 'Vast Erudition':['arcane',null,273,'Know the standard Arcanist list'],
 'War Caster':['arcane',null,273,'Hold a spell through injury']
};
Object.assign(foci,arcaneFoci);
const classes=['Expert','Psychic','Warrior','Expert / Psychic','Expert / Warrior','Psychic / Warrior'];
const armatures={
 Angel:{stats:[12,12,12],ac:13,hp:5,aff:{},page:256,description:'Medical support and shell repair; integrated medkit and selected stims.',affinity:'Improved stabilization and repair; ranged treatment.'},
 Box:{stats:[12,8,12],ac:15,hp:0,aff:{stats:[14,12,12],hp:10},page:256,description:'Basic mechanical body with minimal manipulators.',affinity:'Improved Strength and Dexterity, plus 10 HP.'},
 Falcon:{stats:[8,14,12],ac:15,hp:5,aff:{ac:18,hp:10},page:256,description:'Silent flight (20 m per Move), enhanced sensors and limited passenger lift.',affinity:'Remote manipulation, better defenses and increased shell HP.'},
 Jack:{stats:[12,12,12],ac:15,hp:10,aff:{},page:257,description:'Integrated toolkit, small advanced-weapon-equivalent hand tools, and +1 to Fix and Program checks.',affinity:'Jury-rig small tech and use stronger integrated weapons.'},
 Omen:{stats:[18,14,14],ac:18,hp:15,aff:{},page:257,description:'Integrated weaponry, cutting tools, night operation, and microgravity movement. +4 to attack and +2 damage and Shock.',affinity:'Effective STR modifier +3, no incoming Shock, and an optional overheat attack ability.'},
 Sledge:{stats:[18,8,18],ac:15,hp:15,aff:{hp:25},page:257,description:'Heavy work shell with tools, stabilizers, and great lifting capacity.',affinity:'Effective STR modifier +3, stronger shell HP, and better breach capability.'},
 Synth:{stats:[12,12,12],ac:10,hp:0,aff:{stats:[14,14,12],hp:5},page:257,description:'Human-passing android body; no ordinary mechanical-shell social penalty.',affinity:'Improved Strength and Dexterity, plus 5 HP.'}
};
const organicShells={
 Nat:{face:30,stats:[12,12,12],ac:10,hp:0,aff:{},page:254,description:'Baseline human shell. Give one physical attribute a starting score of 14.',affinity:'That attribute rises to 18; the other physical scores become 14.'},
 Prime:{face:50,stats:[14,14,14],ac:12,hp:5,aff:{},page:254,description:'Improved human shell with built-in resilience and automatic stabilization except after devastating damage.',affinity:'Spend System Strain in play for temporary physical boosts.'},
 Uplift:{face:50,stats:[14,14,14],ac:13,hp:0,aff:{hp:10},page:255,description:'Predator body with a natural weapon.',affinity:'One appropriate physical score rises to 18; Move 15 m and +10 HP.'}
};
const mechanicalFace={Angel:40,Box:20,Falcon:40,Jack:30,Omen:40,Sledge:30,Synth:30};
const startingShells={...organicShells,...Object.fromEntries(Object.entries(armatures).map(([k,v])=>[k,{...v,mechanical:true,face:mechanicalFace[k]}]))};
const unavailableShells={Mentem:60,Vision:60,Pontifex:70,Scourge:70,Terminus:100};
const coreRoutines={
 'Query Data':'Spend Processing for the scene and use a Main Action to ask a question of a database you can access.',
 'Split Focus':'Commit Processing On Turn to fill several operational roles at once. At level one, one point lets you count as three operators; extra points multiply capacity. It does not create independent PCs.'
};
const source=Object.freeze({
 name:'Stars Without Number: Revised Edition',
 edition:'Deluxe Edition, Lightweight PDF',
 label:'Revised Edition · Lightweight PDF (Jan 2018)',
 author:'Kevin Crawford',pdfDate:'2018-01-14',pdfPageOffset:4,
 pages:'3–25, 29–43, 46–48, 61, 64–70 and 90',
 crossReferences:Object.freeze({tinker:'p. 90',punchFocus:'Unarmed Combatant'})
});
const api={attrs,attrNames,array,skills,combat,backgrounds,foci,psionics,catalog,packs,classes,source,armatures,coreRoutines,startingShells,unavailableShells};
if(typeof module==='object'&&module.exports) module.exports=api;else root.SWNData=api;
})(globalThis);
