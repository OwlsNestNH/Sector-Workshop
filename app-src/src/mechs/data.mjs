const sizes=['Suit','Light','Heavy'];
export const sizeOf=n=>sizes.indexOf(n);
export const hulls=Object.fromEntries([
 ['Shock Suit',0,false,150000,500,4,12,15,18,10,5,2],
 ['Specialist Suit',0,false,150000,500,6,8,10,17,5,10,1],
 ['Psi Suit',0,true,300000,500,4,8,15,20,5,5,1],
 ['Light Shock',1,false,500000,1000,3,15,40,16,20,10,3],
 ['Light Specialist',1,false,500000,1000,5,10,30,15,10,20,2],
 ['Light Psimech',1,true,1000000,1000,3,10,40,17,10,10,2],
 ['Heavy Shock',2,false,1000000,2000,2,25,70,15,40,20,6],
 ['Heavy Specialist',2,false,1000000,2000,4,15,50,14,20,40,3],
 ['Heavy Psimech',2,true,2000000,2000,2,15,60,16,15,15,3]
].map(([name,size,psi,cost,maint,speed,armor,hp,ac,power,mass,hard])=>[name,{name,size,grade:sizes[size],psi,cost,maint,speed,armor,hp,ac,power,mass,hard,page:304}]));
// An asterisk on a numeric value below means the book's class-scaled resource column.
const fits=[
 ['Active Camo Surface',25,1,'2*','Suit','Sneak bonus at the minimum distance for your size.'],
 ['Ammunition Cells',10,'1*',1,'Suit','Ignore one failed ammunition check per installed cell until maintenance.','repeat'],
 ['Antigrav Nodes',50,'2*','4*','Suit','Fly at normal movement. Heavy hulls need the rare pretech version.','grav'],
 ['Augmented Enviroseals',15,1,2,'Suit','Four times normal tolerance for corrosive conditions and radiation check intervals.'],
 ['Breaching Tool',20,1,'1*','Suit','Clear an opening in a stationary obstacle. Fortified structures take longer.'],
 ['Bridging Laminates',10,1,'1*','Light','Build a temporary crossing rated for this hull class.'],
 ['Cargo Space',1,0,1,'Suit','Protected, pressurized storage; capacity depends on hull size.','cargo'],
 ['Comm Interceptors',30,2,5,'Light','Intercept local in-game communications; military traffic can require an opposed Program check.'],
 ['Construction Array',50,'1*','3*','Light','Mobile postech workshop with storage for repair parts.'],
 ['Drop Sheathing',10,0,'1*','Suit','Conceals a drop while the coating lasts; does not itself prevent landing damage.'],
 ['Escape Pod',25,1,'1*','Light','Lets the pilot reroll the survival save if the hull is destroyed.'],
 ['Field Medical Unit',25,2,'1*','Suit','Provides battlefield stabilization using the pilot’s Heal skill.'],
 ['Fire Control Unit/Master',100,2,'3*','Light','Links up to five slave units within range for sequential fire resolution.'],
 ['Fire Control Unit/Slave',20,1,'1*','Light','Allows the pilot to join a Master’s linked group.'],
 ['Grav Chutes',20,1,'1*','Suit','Protects the mech against falling damage, including from orbital drops.'],
 ['Inquisitor Probe',60,1,'1*','Suit','Telepathy-1: read a target’s immediate intent on a failed save.','psi'],
 ['Integral Maintenance',30,2,'1*','Light','Self-servicing in 30 minutes; room for seven maintenance supply loads.','maintenance'],
 ['Jump Coil',60,1,'1*','Suit','A teleporter can take additional nearby allied mechs along.','psi'],
 ['Kinesis Boost',60,1,'1*','Suit','Telekinesis-1 can activate +2 Speed and initiative. Not a permanent bonus.','psi'],
 ['Neural Activity Sensors',60,1,'1*','Suit','A psychic detects nearby minds but does not identify individuals.','psi'],
 ['Neural Static Generator',60,1,'1*','Suit','Metapsionics-1 can counter psitech fittings and adds 5 Armor against psi weapons.','psi'],
 ['Omen Tap',60,1,'1*','Suit','A precog can force a visible target to reroll an in-game success.','psi'],
 ['Panoptic Cloud',25,2,'2*','Light','Local sensor swarm provides detection in a 200 m radius.'],
 ['Polyspectral Sensors',40,1,'1*','Suit','Terrain and object scan out to 100 m.'],
 ['Pulse Transceiver',75,2,5,'Suit','In-system long-distance message link for text and still images.'],
 ['Skywatch Drones',40,1,'2*','Light','Remote observation with recoverable sensor drones.'],
 ['Vivification Field',60,1,'1*','Suit','Biopsionics-1 allows passive stabilization of nearby known allies.','psi'],
 ['Void Thrusters',25,'1*','2*','Suit','Move freely in zero or trace gravity and avoid fall damage.']
];
const defs=[
 ['Augmented ECM Projector',75,'2*','1*','Light','+2 AC against vehicles and mechs only; −1 Speed.','ecm'],
 ['Hardened Polyceramic Overlay',50,'1*','1*','Light','Reduce incoming conventional AP by 5. Does not stack with Vanguard.','overlay'],
 ['MES Shunt Channels',25,'1*','2*','Suit','10 Armor against psi weapons. Stacks with Neural Static Generator if active.','shunt'],
 ['Morphic Silhouette Damper',25,'1*','2*','Suit','Halves the attacker’s weapon range while beyond 50 m.'],
 ['Redundant Systems Buffer',75,10,5,'Heavy','Adds 20 HP.','buffer'],
 ['Vanguard Plating',100,15,5,'Heavy','Reduce incoming conventional AP by 15. Does not stack with the Overlay.','vanguard']
];
const weaps=[
 ['Banshee Vox',35,'2d12',5,3,1,'30 m','Light','Cone; anti-personnel; nonlethal'],
 ['Beam Lance',100,'5d8',15,5,3,'1,000 / 2,000 m','Heavy','AP 30'],
 ['Cutter Plates',20,'d12/class',5,3,1,'Melee','Suit','AP 10; Melee'],
 ['Finger of God',300,'4d12',6,3,2,'500 / 1,000 m','Heavy','Psi; Slow','psi'],
 ['Heavy Machine Gun',10,'3d6',3,2,1,'500 / 2,000 m','Suit','AP 5; Ammo; Suppress','tl4'],
 ['Hydra Array',40,'3d6',6,3,1,'2,000 / 4,000 m','Light','AP 5; Ammo; Suppress'],
 ['Inferno Projector',35,'4d6',6,3,2,'20 m','Light','AP 10; Slow; table uses a 20 m cone while the description mentions 30 m'],
 ['Laser, Anti-Air',40,'3d8',5,2,2,'6,000 / 12,000 m','Suit','AP 10; Slow; −4 to hit ground targets'],
 ['Laser, Anti-Vehicle',20,'3d10',7,3,2,'500 / 1,000 m','Suit','AP 15; reroll damage dice showing 1 against armored targets'],
 ['Laser, Heavy',75,'3d12',10,4,3,'1,000 / 2,000 m','Heavy','AP 20'],
 ['Laser, Light',35,'3d8',5,2,1,'500 / 1,000 m','Light','AP 10'],
 ['MES Knife',100,'d12/class',1,1,1,'Melee','Suit','Psi; Melee','psi'],
 ['Mindburner',200,'4d10',2,2,1,'20 m','Light','Cone; Psi','psi'],
 ['Plasma Thrower',50,'4d10',10,2,2,'250 / 500 m','Light','AP 10'],
 ['Rail Cannon',150,'4d12',20,5,4,'2,000 / 4,000 m','Heavy','AP 45; Slow; Ammo'],
 ['Railgun',16,'3d8',7,4,2,'1,000 / 2,000 m','Light','AP 15; Ammo; Suppress'],
 ['Razor Cloud',30,'3d10',4,3,2,'30 / 60 m','Light','Anti-personnel; Ammo; Evasion saves'],
 ['Rocket Launcher',8,'3d10',3,2,1,'2,000 / 4,000 m','Suit','AP 5; Ammo; −4 to hit human-sized or smaller targets','tl4'],
 ['Vortex Cannon',150,'5d12',15,5,3,'1,000 / 2,000 m','Heavy','AP 10'],
 ['Wheatcutter Belt',20,'2d12',2,3,1,'10 / 20 m','Light','Anti-personnel; Ammo; Evasion saves']
];
export const kit=Object.fromEntries([
 ...fits.map(([name,cost,power,mass,min,note,tag])=>({name,cost:cost*1000,power,mass,min:sizeOf(min),note,tag,kind:'Fitting',page:305,hard:0})),
 ...defs.map(([name,cost,power,mass,min,note,tag])=>({name,cost:cost*1000,power,mass,min:sizeOf(min),note,tag,kind:'Defense',page:307,hard:0})),
 ...weaps.map(([name,cost,damage,power,mass,hard,range,min,note,tag])=>({name,cost:cost*1000,power,mass,hard,damage,range,min:sizeOf(min),note,tag,kind:'Weapon',page:309}))
].map(p=>[p.name,p]));
const entry=(hull,page,cost,power,mass,...parts)=>({hull,page,printed:{cost,power,mass},parts});
export const stock={
 Achilles:entry('Shock Suit',310,178000,2,0,['Rocket Launcher',1,true],'Cutter Plates'),
 Ulysses:entry('Specialist Suit',310,266000,0,3,'Cargo Space','Field Medical Unit','Polyspectral Sensors','Antigrav Nodes'),
 Hecate:entry('Psi Suit',310,400000,4,4,'MES Knife'),
 Angurvadal:entry('Light Shock',310,760000,4,0,'Railgun',['Heavy Machine Gun',1,true],'Hardened Polyceramic Overlay',['Ammunition Cells',2]),
 Curtana:entry('Light Specialist',310,1003000,0,3,['Rocket Launcher',1,true],'Field Medical Unit','Panoptic Cloud','Skywatch Drones','Pulse Transceiver'),
 Durandal:entry('Light Psimech',311,1605000,4,2,'Mindburner','Hardened Polyceramic Overlay','Escape Pod','Neural Activity Sensors'),
 Scorn:entry('Heavy Shock',311,1586000,2,1,'Rail Cannon','Railgun','Breaching Tool','Integral Maintenance',['Ammunition Cells',2]),
 Odium:entry('Heavy Specialist',311,2485000,1,1,'Laser, Heavy','Construction Array','Integral Maintenance','Skywatch Drones','Polyspectral Sensors','Pulse Transceiver'),
 Despite:entry('Heavy Psimech',311,3060000,8,8,'Finger of God','MES Knife','Hardened Polyceramic Overlay','Neural Activity Sensors')
};
stock.Despite.capacityNote='The example prints 20 Power and 20 Mass capacity; the standard Heavy Psimech hull on p. 304 has 15 of each. This builder uses the standard hull.';
