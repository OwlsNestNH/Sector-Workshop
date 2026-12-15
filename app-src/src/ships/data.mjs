// Numeric game mechanics and loadouts, SWN Revised print pp. 94–107. No copied prose or art.
export const catalog = {
 "hulls": [
  {
   "id": "strike-fighter",
   "name": "Strike Fighter",
   "cost": 200000,
   "speed": 5,
   "armor": 5,
   "hp": 8,
   "crew": [
    1,
    1
   ],
   "ac": 16,
   "power": 5,
   "mass": 2,
   "hard": 1,
   "cl": 0
  },
  {
   "id": "shuttle",
   "name": "Shuttle",
   "cost": 200000,
   "speed": 3,
   "armor": 0,
   "hp": 15,
   "crew": [
    1,
    10
   ],
   "ac": 11,
   "power": 3,
   "mass": 5,
   "hard": 1,
   "cl": 0
  },
  {
   "id": "free-merchant",
   "name": "Free Merchant",
   "cost": 500000,
   "speed": 3,
   "armor": 2,
   "hp": 20,
   "crew": [
    1,
    6
   ],
   "ac": 14,
   "power": 10,
   "mass": 15,
   "hard": 2,
   "cl": 1
  },
  {
   "id": "patrol-boat",
   "name": "Patrol Boat",
   "cost": 2500000,
   "speed": 4,
   "armor": 5,
   "hp": 25,
   "crew": [
    5,
    20
   ],
   "ac": 14,
   "power": 15,
   "mass": 10,
   "hard": 4,
   "cl": 1
  },
  {
   "id": "corvette",
   "name": "Corvette",
   "cost": 4000000,
   "speed": 2,
   "armor": 10,
   "hp": 40,
   "crew": [
    10,
    40
   ],
   "ac": 13,
   "power": 15,
   "mass": 15,
   "hard": 6,
   "cl": 1
  },
  {
   "id": "heavy-frigate",
   "name": "Heavy Frigate",
   "cost": 7000000,
   "speed": 1,
   "armor": 10,
   "hp": 50,
   "crew": [
    30,
    120
   ],
   "ac": 15,
   "power": 25,
   "mass": 20,
   "hard": 8,
   "cl": 1
  },
  {
   "id": "bulk-freighter",
   "name": "Bulk Freighter",
   "cost": 5000000,
   "speed": 0,
   "armor": 0,
   "hp": 40,
   "crew": [
    10,
    40
   ],
   "ac": 11,
   "power": 15,
   "mass": 25,
   "hard": 2,
   "cl": 2
  },
  {
   "id": "fleet-cruiser",
   "name": "Fleet Cruiser",
   "cost": 10000000,
   "speed": 1,
   "armor": 15,
   "hp": 60,
   "crew": [
    50,
    200
   ],
   "ac": 14,
   "power": 50,
   "mass": 30,
   "hard": 10,
   "cl": 2
  },
  {
   "id": "battleship",
   "name": "Battleship",
   "cost": 50000000,
   "speed": 0,
   "armor": 20,
   "hp": 100,
   "crew": [
    200,
    1000
   ],
   "ac": 16,
   "power": 75,
   "mass": 50,
   "hard": 15,
   "cl": 3
  },
  {
   "id": "carrier",
   "name": "Carrier",
   "cost": 60000000,
   "speed": 0,
   "armor": 10,
   "hp": 75,
   "crew": [
    300,
    1500
   ],
   "ac": 14,
   "power": 50,
   "mass": 100,
   "hard": 4,
   "cl": 3
  },
  {
   "id": "small-station",
   "name": "Small Station",
   "cost": 5000000,
   "speed": null,
   "armor": 5,
   "hp": 120,
   "crew": [
    20,
    200
   ],
   "ac": 11,
   "power": 50,
   "mass": 40,
   "hard": 10,
   "cl": 2
  },
  {
   "id": "large-station",
   "name": "Large Station",
   "cost": 40000000,
   "speed": null,
   "armor": 20,
   "hp": 120,
   "crew": [
    100,
    1000
   ],
   "ac": 17,
   "power": 125,
   "mass": 75,
   "hard": 30,
   "cl": 3
  }
 ],
 "parts": [
  {
   "id": "advanced-lab",
   "name": "Advanced lab",
   "kind": "Fitting",
   "page": 97,
   "cost": 10000,
   "cs": true,
   "power": 1,
   "ps": true,
   "mass": 2,
   "ms": false,
   "cl": 1
  },
  {
   "id": "advanced-nav-computer",
   "name": "Advanced nav computer",
   "kind": "Fitting",
   "page": 97,
   "cost": 10000,
   "cs": true,
   "power": 1,
   "ps": true,
   "mass": 0,
   "ms": false,
   "cl": 1
  },
  {
   "id": "amphibious-operation",
   "name": "Amphibious operation",
   "kind": "Fitting",
   "page": 97,
   "cost": 25000,
   "cs": true,
   "power": 1,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 0
  },
  {
   "id": "armory",
   "name": "Armory",
   "kind": "Fitting",
   "page": 97,
   "cost": 10000,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 0,
   "ms": false,
   "cl": 1
  },
  {
   "id": "atmospheric-configuration",
   "name": "Atmospheric configuration",
   "kind": "Fitting",
   "page": 97,
   "cost": 5000,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 0
  },
  {
   "id": "auto-targeting-system",
   "name": "Auto-targeting system",
   "kind": "Fitting",
   "page": 97,
   "cost": 50000,
   "cs": false,
   "power": 1,
   "ps": false,
   "mass": 0,
   "ms": false,
   "cl": 0
  },
  {
   "id": "automation-support",
   "name": "Automation support",
   "kind": "Fitting",
   "page": 97,
   "cost": 10000,
   "cs": true,
   "power": 2,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 0
  },
  {
   "id": "boarding-tubes",
   "name": "Boarding tubes",
   "kind": "Fitting",
   "page": 97,
   "cost": 5000,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "cargo-lighter",
   "name": "Cargo lighter",
   "kind": "Fitting",
   "page": 97,
   "cost": 25000,
   "cs": false,
   "power": 0,
   "ps": false,
   "mass": 2,
   "ms": false,
   "cl": 1
  },
  {
   "id": "cargo-space",
   "name": "Cargo space",
   "kind": "Fitting",
   "page": 97,
   "cost": 0,
   "cs": false,
   "power": 0,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 0
  },
  {
   "id": "cold-sleep-pods",
   "name": "Cold sleep pods",
   "kind": "Fitting",
   "page": 97,
   "cost": 5000,
   "cs": true,
   "power": 1,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "colony-core",
   "name": "Colony core",
   "kind": "Fitting",
   "page": 97,
   "cost": 100000,
   "cs": true,
   "power": 4,
   "ps": false,
   "mass": 2,
   "ms": true,
   "cl": 1
  },
  {
   "id": "drill-course-regulator",
   "name": "Drill course regulator",
   "kind": "Fitting",
   "page": 97,
   "cost": 25000,
   "cs": true,
   "power": 1,
   "ps": true,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "drive-2-upgrade",
   "name": "Drive-2 upgrade",
   "kind": "Fitting",
   "page": 97,
   "cost": 10000,
   "cs": true,
   "power": 1,
   "ps": true,
   "mass": 1,
   "ms": true,
   "cl": 0
  },
  {
   "id": "drive-3-upgrade",
   "name": "Drive-3 upgrade",
   "kind": "Fitting",
   "page": 97,
   "cost": 20000,
   "cs": true,
   "power": 2,
   "ps": true,
   "mass": 2,
   "ms": true,
   "cl": 0
  },
  {
   "id": "drive-4-upgrade",
   "name": "Drive-4 upgrade",
   "kind": "Fitting",
   "page": 97,
   "cost": 40000,
   "cs": true,
   "power": 2,
   "ps": true,
   "mass": 3,
   "ms": true,
   "cl": 1
  },
  {
   "id": "drive-5-upgrade",
   "name": "Drive-5 upgrade",
   "kind": "Fitting",
   "page": 97,
   "cost": 100000,
   "cs": true,
   "power": 3,
   "ps": true,
   "mass": 3,
   "ms": true,
   "cl": 1
  },
  {
   "id": "drive-6-upgrade",
   "name": "Drive-6 upgrade",
   "kind": "Fitting",
   "page": 97,
   "cost": 500000,
   "cs": true,
   "power": 3,
   "ps": true,
   "mass": 4,
   "ms": true,
   "cl": 2
  },
  {
   "id": "drop-pod",
   "name": "Drop pod",
   "kind": "Fitting",
   "page": 97,
   "cost": 300000,
   "cs": false,
   "power": 0,
   "ps": false,
   "mass": 2,
   "ms": false,
   "cl": 1
  },
  {
   "id": "emissions-dampers",
   "name": "Emissions dampers",
   "kind": "Fitting",
   "page": 97,
   "cost": 25000,
   "cs": true,
   "power": 1,
   "ps": true,
   "mass": 1,
   "ms": true,
   "cl": 0
  },
  {
   "id": "exodus-bay",
   "name": "Exodus bay",
   "kind": "Fitting",
   "page": 97,
   "cost": 50000,
   "cs": true,
   "power": 1,
   "ps": true,
   "mass": 2,
   "ms": true,
   "cl": 2
  },
  {
   "id": "extended-life-support",
   "name": "Extended life support",
   "kind": "Fitting",
   "page": 97,
   "cost": 5000,
   "cs": true,
   "power": 1,
   "ps": true,
   "mass": 1,
   "ms": true,
   "cl": 0
  },
  {
   "id": "extended-medbay",
   "name": "Extended medbay",
   "kind": "Fitting",
   "page": 97,
   "cost": 5000,
   "cs": true,
   "power": 1,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "extended-stores",
   "name": "Extended stores",
   "kind": "Fitting",
   "page": 97,
   "cost": 2500,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 0
  },
  {
   "id": "fuel-bunkers",
   "name": "Fuel bunkers",
   "kind": "Fitting",
   "page": 97,
   "cost": 2500,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 0
  },
  {
   "id": "fuel-scoops",
   "name": "Fuel scoops",
   "kind": "Fitting",
   "page": 97,
   "cost": 5000,
   "cs": true,
   "power": 2,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 1
  },
  {
   "id": "hydroponic-production",
   "name": "Hydroponic production",
   "kind": "Fitting",
   "page": 97,
   "cost": 10000,
   "cs": true,
   "power": 1,
   "ps": true,
   "mass": 2,
   "ms": true,
   "cl": 2
  },
  {
   "id": "lifeboats",
   "name": "Lifeboats",
   "kind": "Fitting",
   "page": 97,
   "cost": 2500,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "luxury-cabins",
   "name": "Luxury cabins",
   "kind": "Fitting",
   "page": 97,
   "cost": 10000,
   "cs": true,
   "power": 1,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 1
  },
  {
   "id": "mobile-extractor",
   "name": "Mobile extractor",
   "kind": "Fitting",
   "page": 97,
   "cost": 50000,
   "cs": false,
   "power": 2,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "mobile-factory",
   "name": "Mobile factory",
   "kind": "Fitting",
   "page": 97,
   "cost": 50000,
   "cs": true,
   "power": 3,
   "ps": false,
   "mass": 2,
   "ms": true,
   "cl": 2
  },
  {
   "id": "precognitive-nav-chamber",
   "name": "Precognitive nav chamber",
   "kind": "Fitting",
   "page": 97,
   "cost": 100000,
   "cs": true,
   "power": 1,
   "ps": false,
   "mass": 0,
   "ms": false,
   "cl": 1
  },
  {
   "id": "psionic-anchorpoint",
   "name": "Psionic anchorpoint",
   "kind": "Fitting",
   "page": 97,
   "cost": null,
   "cs": false,
   "power": 3,
   "ps": false,
   "mass": 0,
   "ms": false,
   "cl": 1
  },
  {
   "id": "sensor-mask",
   "name": "Sensor mask",
   "kind": "Fitting",
   "page": 97,
   "cost": 10000,
   "cs": true,
   "power": 1,
   "ps": true,
   "mass": 0,
   "ms": false,
   "cl": 1
  },
  {
   "id": "ship-bay-fighter",
   "name": "Ship bay/fighter",
   "kind": "Fitting",
   "page": 97,
   "cost": 200000,
   "cs": false,
   "power": 0,
   "ps": false,
   "mass": 2,
   "ms": false,
   "cl": 2
  },
  {
   "id": "ship-bay-frigate",
   "name": "Ship bay/frigate",
   "kind": "Fitting",
   "page": 97,
   "cost": 1000000,
   "cs": false,
   "power": 1,
   "ps": false,
   "mass": 4,
   "ms": false,
   "cl": 3
  },
  {
   "id": "ships-locker",
   "name": "Ship’s locker",
   "kind": "Fitting",
   "page": 97,
   "cost": 2000,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 0,
   "ms": false,
   "cl": 1
  },
  {
   "id": "shiptender-mount",
   "name": "Shiptender mount",
   "kind": "Fitting",
   "page": 97,
   "cost": 25000,
   "cs": true,
   "power": 1,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "smugglers-hold",
   "name": "Smuggler’s hold",
   "kind": "Fitting",
   "page": 97,
   "cost": 2500,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 0
  },
  {
   "id": "survey-sensor-array",
   "name": "Survey sensor array",
   "kind": "Fitting",
   "page": 97,
   "cost": 5000,
   "cs": true,
   "power": 2,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "system-drive",
   "name": "System drive",
   "kind": "Fitting",
   "page": 97,
   "cost": null,
   "cs": false,
   "power": 1,
   "ps": true,
   "mass": 2,
   "ms": true,
   "cl": 0
  },
  {
   "id": "teleportation-pads",
   "name": "Teleportation pads",
   "kind": "Fitting",
   "page": 97,
   "cost": null,
   "cs": false,
   "power": 1,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "tractor-beams",
   "name": "Tractor beams",
   "kind": "Fitting",
   "page": 97,
   "cost": 10000,
   "cs": true,
   "power": 2,
   "ps": false,
   "mass": 1,
   "ms": false,
   "cl": 1
  },
  {
   "id": "vehicle-transport-fittings",
   "name": "Vehicle transport fittings",
   "kind": "Fitting",
   "page": 97,
   "cost": 2500,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 1
  },
  {
   "id": "workshop",
   "name": "Workshop",
   "kind": "Fitting",
   "page": 97,
   "cost": 500,
   "cs": true,
   "power": 1,
   "ps": false,
   "mass": 0.5,
   "ms": true,
   "cl": 1
  },
  {
   "id": "ablative-hull-compartments",
   "name": "Ablative Hull Compartments",
   "kind": "Defense",
   "page": 101,
   "cost": 100000,
   "cs": true,
   "power": 5,
   "ps": false,
   "mass": 2,
   "ms": true,
   "cl": 3
  },
  {
   "id": "augmented-plating",
   "name": "Augmented Plating",
   "kind": "Defense",
   "page": 101,
   "cost": 25000,
   "cs": true,
   "power": 0,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 0
  },
  {
   "id": "boarding-countermeasures",
   "name": "Boarding Countermeasures",
   "kind": "Defense",
   "page": 101,
   "cost": 25000,
   "cs": true,
   "power": 2,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 1
  },
  {
   "id": "burst-ecm-generator",
   "name": "Burst ECM Generator",
   "kind": "Defense",
   "page": 101,
   "cost": 25000,
   "cs": true,
   "power": 2,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 1
  },
  {
   "id": "foxer-drones",
   "ammo": 0,
   "traits": "Ammo 5",
   "name": "Foxer Drones",
   "kind": "Defense",
   "page": 101,
   "cost": 10000,
   "cs": true,
   "power": 2,
   "ps": false,
   "mass": 1,
   "ms": true,
   "cl": 2
  },
  {
   "id": "grav-eddy-displacer",
   "name": "Grav Eddy Displacer",
   "kind": "Defense",
   "page": 101,
   "cost": 50000,
   "cs": true,
   "power": 5,
   "ps": false,
   "mass": 2,
   "ms": true,
   "cl": 1
  },
  {
   "id": "multifocal-laser",
   "name": "Multifocal Laser",
   "kind": "Weapon",
   "page": 103,
   "cost": 100000,
   "damage": "1d4",
   "power": 5,
   "mass": 1,
   "hard": 1,
   "cl": 0,
   "tl": 4,
   "traits": "AP 20",
   "ammo": null
  },
  {
   "id": "reaper-battery",
   "name": "Reaper Battery",
   "kind": "Weapon",
   "page": 103,
   "cost": 100000,
   "damage": "3d4",
   "power": 4,
   "mass": 1,
   "hard": 1,
   "cl": 0,
   "tl": 4,
   "traits": "Clumsy",
   "ammo": null
  },
  {
   "id": "fractal-impact-charge",
   "name": "Fractal Impact Charge",
   "kind": "Weapon",
   "page": 103,
   "cost": 200000,
   "damage": "2d6",
   "power": 5,
   "mass": 1,
   "hard": 1,
   "cl": 0,
   "tl": 4,
   "traits": "AP 15, Ammo 4",
   "ammo": 500
  },
  {
   "id": "polyspectral-mes-beam",
   "name": "Polyspectral MES Beam",
   "kind": "Weapon",
   "page": 103,
   "cost": 2000000,
   "damage": "2d4",
   "power": 5,
   "mass": 1,
   "hard": 1,
   "cl": 0,
   "tl": 5,
   "traits": "AP 25",
   "ammo": null
  },
  {
   "id": "sandthrower",
   "name": "Sandthrower",
   "kind": "Weapon",
   "page": 103,
   "cost": 50000,
   "damage": "2d4",
   "power": 3,
   "mass": 1,
   "hard": 1,
   "cl": 0,
   "tl": 4,
   "traits": "Flak",
   "ammo": null
  },
  {
   "id": "flak-emitter-battery",
   "name": "Flak Emitter Battery",
   "kind": "Weapon",
   "page": 103,
   "cost": 500000,
   "damage": "2d6",
   "power": 5,
   "mass": 3,
   "hard": 1,
   "cl": 1,
   "tl": 4,
   "traits": "AP 10, Flak",
   "ammo": null
  },
  {
   "id": "torpedo-launcher",
   "name": "Torpedo Launcher",
   "kind": "Weapon",
   "page": 103,
   "cost": 500000,
   "damage": "3d8",
   "power": 10,
   "mass": 3,
   "hard": 1,
   "cl": 1,
   "tl": 4,
   "traits": "AP 20, Ammo 4",
   "ammo": 2500
  },
  {
   "id": "charged-particle-caster",
   "name": "Charged Particle Caster",
   "kind": "Weapon",
   "page": 103,
   "cost": 800000,
   "damage": "3d6",
   "power": 10,
   "mass": 1,
   "hard": 2,
   "cl": 1,
   "tl": 4,
   "traits": "AP 15, Clumsy",
   "ammo": null
  },
  {
   "id": "plasma-beam",
   "name": "Plasma Beam",
   "kind": "Weapon",
   "page": 103,
   "cost": 700000,
   "damage": "3d6",
   "power": 5,
   "mass": 2,
   "hard": 2,
   "cl": 1,
   "tl": 4,
   "traits": "AP 10",
   "ammo": null
  },
  {
   "id": "mag-spike-array",
   "name": "Mag Spike Array",
   "kind": "Weapon",
   "page": 103,
   "cost": 1000000,
   "damage": "2d6+2",
   "power": 5,
   "mass": 2,
   "hard": 2,
   "cl": 1,
   "tl": 4,
   "traits": "Flak, AP 10, Ammo 5",
   "ammo": 5000
  },
  {
   "id": "nuclear-missiles",
   "name": "Nuclear Missiles",
   "kind": "Weapon",
   "page": 103,
   "cost": 50000,
   "damage": "Special",
   "power": 5,
   "mass": 1,
   "hard": 2,
   "cl": 1,
   "tl": 4,
   "traits": "Ammo 5",
   "ammo": 5000
  },
  {
   "id": "spinal-beam-cannon",
   "name": "Spinal Beam Cannon",
   "kind": "Weapon",
   "page": 103,
   "cost": 1500000,
   "damage": "3d10",
   "power": 10,
   "mass": 5,
   "hard": 3,
   "cl": 2,
   "tl": 4,
   "traits": "AP 15, Clumsy",
   "ammo": null
  },
  {
   "id": "smart-cloud",
   "name": "Smart Cloud",
   "kind": "Weapon",
   "page": 103,
   "cost": 2000000,
   "damage": "3d10",
   "power": 10,
   "mass": 5,
   "hard": 2,
   "cl": 2,
   "tl": 4,
   "traits": "Cloud, Clumsy",
   "ammo": null
  },
  {
   "id": "gravcannon",
   "name": "Gravcannon",
   "kind": "Weapon",
   "page": 103,
   "cost": 2000000,
   "damage": "4d6",
   "power": 15,
   "mass": 4,
   "hard": 3,
   "cl": 2,
   "tl": 4,
   "traits": "AP 20",
   "ammo": null
  },
  {
   "id": "spike-inversion-projector",
   "name": "Spike Inversion Projector",
   "kind": "Weapon",
   "page": 103,
   "cost": 2500000,
   "damage": "3d8",
   "power": 10,
   "mass": 3,
   "hard": 3,
   "cl": 2,
   "tl": 4,
   "traits": "AP 15",
   "ammo": null
  },
  {
   "id": "vortex-tunnel-inductor",
   "name": "Vortex Tunnel Inductor",
   "kind": "Weapon",
   "page": 103,
   "cost": 5000000,
   "damage": "3d20",
   "power": 20,
   "mass": 10,
   "hard": 4,
   "cl": 3,
   "tl": 4,
   "traits": "AP 20, Clumsy",
   "ammo": null
  },
  {
   "id": "mass-cannon",
   "name": "Mass Cannon",
   "kind": "Weapon",
   "page": 103,
   "cost": 5000000,
   "damage": "2d20",
   "power": 10,
   "mass": 5,
   "hard": 4,
   "cl": 3,
   "tl": 4,
   "traits": "AP 20, Ammo 4",
   "ammo": 50000
  },
  {
   "id": "lightning-charge-mantle",
   "name": "Lightning Charge Mantle",
   "kind": "Weapon",
   "page": 103,
   "cost": 4000000,
   "damage": "1d20",
   "power": 15,
   "mass": 5,
   "hard": 2,
   "cl": 3,
   "tl": 4,
   "traits": "AP 5, Cloud",
   "ammo": null
  },
  {
   "id": "singularity-gun",
   "name": "Singularity Gun",
   "kind": "Weapon",
   "page": 103,
   "cost": 20000000,
   "damage": "5d20",
   "power": 25,
   "mass": 10,
   "hard": 5,
   "cl": 3,
   "tl": 5,
   "traits": "AP 25",
   "ammo": null
  },
  {
   "id": "hardened-polyceramic-overlay",
   "name": "Hardened Polyceramic Overlay",
   "kind": "Defense",
   "page": 101,
   "cost": 25000,
   "cs": true,
   "power": 0,
   "mass": 1,
   "ms": true,
   "cl": 0
  },
  {
   "id": "planetary-defense-array",
   "name": "Planetary Defense Array",
   "kind": "Defense",
   "page": 101,
   "cost": 50000,
   "cs": true,
   "power": 4,
   "mass": 2,
   "ms": true,
   "cl": 1
  },
  {
   "id": "point-defense-lasers",
   "name": "Point Defense Lasers",
   "kind": "Defense",
   "page": 101,
   "cost": 10000,
   "cs": true,
   "power": 3,
   "mass": 2,
   "ms": true,
   "cl": 1
  }
 ],
 "templates": [
  {
   "id": "strike-fighter",
   "page": 104,
   "crew": 1,
   "cost": 305000,
   "power": 1,
   "mass": 0,
   "cp": 4,
   "items": [
    {
     "id": "reaper-battery",
     "qty": 1
    },
    {
     "id": "atmospheric-configuration",
     "qty": 1
    }
   ]
  },
  {
   "id": "shuttle",
   "page": 104,
   "crew": 1,
   "cost": 210000,
   "power": 2,
   "mass": 0,
   "cp": 4,
   "items": [
    {
     "id": "atmospheric-configuration",
     "qty": 1
    },
    {
     "id": "extended-life-support",
     "qty": 1
    },
    {
     "id": "cargo-space",
     "qty": 3,
     "ammo": 0
    }
   ]
  },
  {
   "id": "free-merchant",
   "page": 104,
   "crew": 3,
   "cost": 775000,
   "power": 0,
   "mass": 0,
   "cp": 4,
   "items": [
    {
     "id": "multifocal-laser",
     "qty": 1
    },
    {
     "id": "sandthrower",
     "qty": 1
    },
    {
     "id": "atmospheric-configuration",
     "qty": 1
    },
    {
     "id": "fuel-scoops",
     "qty": 1
    },
    {
     "id": "fuel-bunkers",
     "qty": 1
    },
    {
     "id": "cargo-space",
     "qty": 8,
     "ammo": 0
    }
   ]
  },
  {
   "id": "patrol-boat",
   "page": 105,
   "crew": 15,
   "cost": 3523000,
   "power": 1,
   "mass": 0,
   "cp": 5,
   "items": [
    {
     "id": "drive-2-upgrade",
     "qty": 1
    },
    {
     "id": "plasma-beam",
     "qty": 1
    },
    {
     "id": "atmospheric-configuration",
     "qty": 1
    },
    {
     "id": "extended-stores",
     "qty": 1
    },
    {
     "id": "boarding-tubes",
     "qty": 1
    },
    {
     "id": "armory",
     "qty": 1
    },
    {
     "id": "ships-locker",
     "qty": 1
    },
    {
     "id": "survey-sensor-array",
     "qty": 1
    }
   ],
   "note": "The listed fittings and weapon give 6 free Power and a build cost of Cr 3,595,000 at the construction-table prices. The example prints 1 free Power and Cr 3,523,000. No parts were changed."
  },
  {
   "id": "corvette",
   "page": 105,
   "crew": 30,
   "cost": 5973000,
   "power": 0,
   "mass": 0,
   "cp": 5,
   "items": [
    {
     "id": "drive-2-upgrade",
     "qty": 1
    },
    {
     "id": "plasma-beam",
     "qty": 2,
     "ammo": 0
    },
    {
     "id": "sandthrower",
     "qty": 1
    },
    {
     "id": "hardened-polyceramic-overlay",
     "qty": 1
    },
    {
     "id": "cargo-lighter",
     "qty": 1
    },
    {
     "id": "extended-stores",
     "qty": 1
    },
    {
     "id": "boarding-tubes",
     "qty": 1
    },
    {
     "id": "armory",
     "qty": 1
    },
    {
     "id": "ships-locker",
     "qty": 1
    },
    {
     "id": "fuel-bunkers",
     "qty": 1
    }
   ],
   "note": "The listed parts cost Cr 6,045,000 at the construction-table prices; the example prints Cr 5,973,000. Power and Mass agree. No parts were changed."
  },
  {
   "id": "heavy-frigate",
   "page": 105,
   "crew": 90,
   "cost": 9783000,
   "power": 0,
   "mass": 0,
   "cp": 5,
   "items": [
    {
     "id": "drive-2-upgrade",
     "qty": 1
    },
    {
     "id": "plasma-beam",
     "qty": 2,
     "ammo": 0
    },
    {
     "id": "torpedo-launcher",
     "qty": 1,
     "ammo": 16
    },
    {
     "id": "hardened-polyceramic-overlay",
     "qty": 1
    },
    {
     "id": "drop-pod",
     "qty": 1
    },
    {
     "id": "fuel-scoops",
     "qty": 1
    },
    {
     "id": "fuel-bunkers",
     "qty": 1
    },
    {
     "id": "armory",
     "qty": 1
    },
    {
     "id": "ships-locker",
     "qty": 1
    },
    {
     "id": "boarding-tubes",
     "qty": 1
    }
   ],
   "note": "The listed fittings leave 1 free Power. The example prints 0. Of the 16 torpedoes, 4 are included with the launcher and 12 cost Cr 30,000 separately (p. 102)."
  },
  {
   "id": "bulk-freighter",
   "page": 106,
   "crew": 15,
   "cost": 6088000,
   "power": 2,
   "mass": 0,
   "cp": 4,
   "items": [
    {
     "id": "drive-2-upgrade",
     "qty": 1
    },
    {
     "id": "plasma-beam",
     "qty": 1
    },
    {
     "id": "cargo-lighter",
     "qty": 1
    },
    {
     "id": "fuel-bunkers",
     "qty": 1
    },
    {
     "id": "ships-locker",
     "qty": 1
    },
    {
     "id": "cargo-space",
     "qty": 17,
     "ammo": 0
    }
   ],
   "note": "The hull table lists base Power 15; the example lists 10. Applying the listed parts to the hull table leaves 7 free, not the printed 2. Cargo still matches at 3,400 tons.",
   "powerBase": 10
  },
  {
   "id": "fleet-cruiser",
   "page": 106,
   "crew": 150,
   "cost": 17170000,
   "power": 4,
   "mass": 0,
   "cp": 5,
   "items": [
    {
     "id": "drive-3-upgrade",
     "qty": 1
    },
    {
     "id": "gravcannon",
     "qty": 1
    },
    {
     "id": "smart-cloud",
     "qty": 1
    },
    {
     "id": "multifocal-laser",
     "qty": 2,
     "ammo": 0
    },
    {
     "id": "hardened-polyceramic-overlay",
     "qty": 1
    },
    {
     "id": "drop-pod",
     "qty": 1
    },
    {
     "id": "armory",
     "qty": 1
    },
    {
     "id": "ships-locker",
     "qty": 1
    },
    {
     "id": "boarding-tubes",
     "qty": 1
    },
    {
     "id": "fuel-scoops",
     "qty": 1
    },
    {
     "id": "advanced-nav-computer",
     "qty": 1
    }
   ],
   "revision": 2,
   "note": "Template correction: removed the assumed 3 Mass of cargo (600 tons). The book prints 60 tons; a full cruiser cargo unit holds 200 tons (p. 96). The unassigned Mass is available for your ruling rather than converted automatically.",
   "cargo": 60
  },
  {
   "id": "battleship",
   "page": 106,
   "crew": 800,
   "cost": 79060000,
   "power": 8,
   "mass": 0,
   "cp": 6,
   "items": [
    {
     "id": "drive-3-upgrade",
     "qty": 1
    },
    {
     "id": "vortex-tunnel-inductor",
     "qty": 1
    },
    {
     "id": "lightning-charge-mantle",
     "qty": 1
    },
    {
     "id": "multifocal-laser",
     "qty": 2,
     "ammo": 0
    },
    {
     "id": "gravcannon",
     "qty": 1
    },
    {
     "id": "hardened-polyceramic-overlay",
     "qty": 1
    },
    {
     "id": "ablative-hull-compartments",
     "qty": 1
    },
    {
     "id": "drop-pod",
     "qty": 1
    },
    {
     "id": "armory",
     "qty": 1
    },
    {
     "id": "ships-locker",
     "qty": 1
    },
    {
     "id": "boarding-tubes",
     "qty": 1
    },
    {
     "id": "fuel-scoops",
     "qty": 1
    },
    {
     "id": "advanced-nav-computer",
     "qty": 1
    },
    {
     "id": "ship-bay-fighter",
     "qty": 1
    },
    {
     "id": "fuel-bunkers",
     "qty": 2,
     "ammo": 0
    }
   ],
   "revision": 2,
   "note": "Template correction: removed the assumed 1 Mass of cargo (2,000 tons); the book reports 200 tons (p. 106). The listed equipment still exceeds Power and Mass, even before cargo. Two extra fuel loads remain a builder assumption because the example does not specify a quantity. The carried shuttle is not included in the price.",
   "cargo": 200
  },
  {
   "id": "carrier",
   "page": 107,
   "crew": 1000,
   "cost": 126880000,
   "power": 9,
   "mass": 0,
   "cp": 6,
   "items": [
    {
     "id": "drive-3-upgrade",
     "qty": 1
    },
    {
     "id": "gravcannon",
     "qty": 1
    },
    {
     "id": "hardened-polyceramic-overlay",
     "qty": 1
    },
    {
     "id": "ablative-hull-compartments",
     "qty": 1
    },
    {
     "id": "drop-pod",
     "qty": 1
    },
    {
     "id": "armory",
     "qty": 1
    },
    {
     "id": "ships-locker",
     "qty": 1
    },
    {
     "id": "workshop",
     "qty": 1
    },
    {
     "id": "fuel-scoops",
     "qty": 1
    },
    {
     "id": "advanced-nav-computer",
     "qty": 1
    },
    {
     "id": "lifeboats",
     "qty": 1
    },
    {
     "id": "fuel-bunkers",
     "qty": 2,
     "ammo": 0
    },
    {
     "id": "ship-bay-fighter",
     "qty": 20,
     "ammo": 0
    },
    {
     "id": "ship-bay-frigate",
     "qty": 5,
     "ammo": 0
    }
   ],
   "revision": 2,
   "note": "Template correction: removed the assumed 1 Mass of cargo (2,000 tons). The example prints 1,000 tons. The wing (20 fighters and 5 corvettes) is excluded from the builder price. The example lists AC 14 and a 200 minimum crew; construction uses AC 15 with the installed defense and a 300 minimum from the hull table. Two extra fuel loads remain a builder assumption.",
   "cargo": 1000,
   "ac": 14,
   "crewMin": 200
  }
 ]
};
