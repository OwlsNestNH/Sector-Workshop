import {parseSector} from '../sectors/sector-engine.mjs';
import {getSector,listSectors,writeSector} from '../sectors/sector-store.mjs';
export function openPreset(storage,s){
 const template=parseSector(s);
 const exact=getSector(storage,template.id);
 if(exact?.state.chart?.id===template.chart?.id&&exact)return exact.state;
 // Reuse previously imported, compatible copies without rewriting GM edits.
 const imported=template.chart&&listSectors(storage).find(r=>r.state.chart?.id===template.chart.id);
 if(imported)return imported.state;
 return writeSector(storage,template).state;
}
export function starfieldPlannerLink(storage,west,east){
 const a=openPreset(storage,west),b=openPreset(storage,east);
 const byAnchor=name=>a.systems.find(s=>s.anchor===west.systems.find(w=>w.name===name)?.anchor)?.id;
 const p=new URLSearchParams({chartWest:a.id,chartEast:b.id});
 const alpha=byAnchor('Alpha Centauri'),sirius=byAnchor('Sirius');
 if(alpha&&sirius){p.set('chartFrom',alpha);p.set('chartTo',sirius);}
 return 'navigation.html?'+p;
}
