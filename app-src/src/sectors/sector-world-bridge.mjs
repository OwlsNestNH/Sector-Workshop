import {asWorldDraft,editSector,profileKey,validId,worldProfile} from './sector-engine.mjs';
import {audit,worldFields} from '../worlds/world-engine.mjs';
const fail=x=>{throw Error(x);};
export function boundWorld(sector,world,saved=null){
 if(!sector||!world||!sector.systems.some(x=>x.id===world.id)||!validId(world.id))fail('That world is not in this sector.');
 if(saved){
  if(saved.id!==world.id||saved.sectorBinding?.sector!==sector.id)fail('That saved world belongs to a different map.');
  return saved;
 }
 const draft=asWorldDraft(world);
 draft.sectorBinding={sector:sector.id,base:profileKey(world)};
 audit(draft,{key:'name',kind:'Opened sector world',result:world.name,page:'130–132'});
 return draft;
}
export function pullProfile(draft,sector,world){
 if(draft.id!==world?.id||draft.sectorBinding?.sector!==sector?.id)fail('The linked system could not be found.');
 const next={...draft,name:world.name,rows:{...draft.rows},audit:[...draft.audit],sectorBinding:{sector:sector.id,base:profileKey(world)}};
 for(const k of worldFields)next.rows[k]={value:world.profile[k],locked:Boolean(draft.rows[k].locked&&world.profile[k])};
 audit(next,{key:'name',kind:'Pulled map profile',result:next.name,page:'130–132'});
 return next;
}
export function pushProfile(draft,sector){
 if(draft.sectorBinding?.sector!==sector?.id)fail('The linked sector could not be found.');
 const world=sector.systems.find(w=>w.id===draft.id);
 if(!world)fail('This system is no longer in the map; your job draft was kept.');
 if(draft.sectorBinding.base!==profileKey(world))fail('The map profile changed since you opened it. Review the map or pull its profile before sending your edits.');
 const nextSector=editSector(sector,{type:'edit',id:draft.id,expected:draft.sectorBinding.base,patch:{name:draft.name,profile:worldProfile(draft)}});
 const nextWorld=nextSector.systems.find(w=>w.id===draft.id);
 const next={...draft,sectorBinding:{sector:sector.id,base:profileKey(nextWorld)},audit:[...draft.audit]};
 audit(next,{key:'name',kind:'Sent map profile',result:nextWorld.name,page:'130–132'});
 return {nextSector,next};
}
