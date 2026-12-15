import {atlas} from '../navigation/nav-engine.mjs';
import {markerPoint,point,distance,parseSector} from '../sectors/sector-engine.mjs';
import {sectorLink} from '../sectors/sector-store.mjs';
import {openPreset,starfieldPlannerLink} from './starfield-preset.mjs';
const q=id=>document.getElementById(id), ns='http://www.w3.org/2000/svg';
const el=(name,attrs={},txt)=>{const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(txt!==undefined)n.textContent=txt;return n;};
const routes=async side=>{
 const r=await fetch('starfield-'+side+'.json');if(!r.ok)throw Error('Could not load the '+side+' sector.');
 return parseSector(await r.json());
};
const target='Alpha Centauri|Sirius';
function draw(map,view){
 const wide=view==='all',cols=wide?16:8,size=34;
 const byId=new Map(map.worlds.map(w=>[w.id,w]));
 const left=view==='E'?8:0,side=left?2:1;
 const [minX]=point(1+left,1,size);
 const svg=el('svg',{viewBox:[minX-size-7,0,cols*size*1.5+30,625].join(' '),role:'img','aria-label':wide?'Two Starfield sectors with charted lanes':'Starfield '+(side===1?'West':'East')+' sector'});
 if(!wide)svg.setAttribute('data-side',view);
 for(let c=left+1;c<=left+cols;c++)for(let r=1;r<=10;r++){
  const [x,y]=point(c,r,size);
  const points=Array.from({length:6},(_,i)=>[x+size*Math.cos(i*Math.PI/3),y+size*Math.sin(i*Math.PI/3)].join(',')).join(' ');
  svg.append(el('polygon',{points,fill:(Math.floor((c-1)/4)+Math.floor((r-1)/5))%2?'#1a3247':'#15293c',stroke:'#496476','stroke-width':'.65'}));
 }
 if(wide)svg.append(el('line',{x1:416,y1:0,x2:416,y2:625,stroke:'#8fa9be','stroke-width':1,'stroke-dasharray':'3 5'}));
 const visible=w=>wide||w.side===view;
 const deferred=[];
 for(const [a,b] of map.lanes){
  const u=byId.get(a),v=byId.get(b);
  if(!visible(u)&&!visible(v))continue;
  const [x1,y1]=markerPoint(u,size),[x2,y2]=markerPoint(v,size),long=distance(u,v)>3;
  const featured=[u.name,v.name].sort().join('|')===target;
  const lane=el('line',{class:'atlas-lane',x1,y1,x2,y2,stroke:featured?'#9ff4d0':long?'#f1c582':'#70b9ba','stroke-width':featured?3:1.55,'stroke-dasharray':long?'5 3':'none',opacity:featured?1:.75});
  lane.append(el('title',{},u.name+' to '+v.name+' · '+distance(u,v)+' hex'+(distance(u,v)===1?'':'es')));
  if(featured)deferred.push(lane);else svg.append(lane);
 }
 svg.append(...deferred);
 const hubs=new Map();for(const pair of map.lanes)for(const id of pair)hubs.set(id,(hubs.get(id)??0)+1);
 for(const w of map.worlds.filter(visible)){
  const [x,y]=markerPoint(w,size),major=hubs.get(w.id)>=5||['Sirius','Tau Ceti'].includes(w.name);
  const dot=el('circle',{cx:x,cy:y,r:major?4.7:3,fill:major?'#ffe0af':'#b9edf5',stroke:'#0a1724','stroke-width':1});
  dot.append(el('title',{},w.name+' · '+w.side+'-'+w.hex));svg.append(dot);
  if(!wide||major)svg.append(el('text',{x,y:y+14,class:'atlas-label'+(major?' major':''),'font-size':wide?10:12,'text-anchor':'middle'},w.name));
 }
 q('chart').replaceChildren(svg);
 for(const btn of document.querySelectorAll('[data-view]'))btn.setAttribute('aria-pressed',String(btn.dataset.view===view));
}
const error=err=>{q('status').textContent='Unable to open the atlas: '+err.message;};
async function start(){
 const [west,east]=await Promise.all([routes('west'),routes('east')]),map=atlas(west,east);
 draw(map,'all');
 for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>draw(map,button.dataset.view);
 for(const [id,fn] of Object.entries({
  'open-west':()=>sectorLink('sectors.html',openPreset(localStorage,west).id),
  'open-east':()=>sectorLink('sectors.html',openPreset(localStorage,east).id),
  'open-navigation':()=>starfieldPlannerLink(localStorage,west,east)
 })){
  q(id).disabled=false;q(id).onclick=()=>{try{location.assign(fn());}catch(err){error(err);}};
 }
 q('status').textContent='';
}
start().catch(error);
