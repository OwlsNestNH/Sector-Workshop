import {distance,key,validId} from '../sectors/sector-engine.mjs';

export const chartZooms=[1,1.25,1.5,2,2.5,3,4];
export function chartViewport(baseW,baseH,level,cx=.5,cy=.5){
 const z=chartZooms[level]??1,w=baseW/z,h=baseH/z;
 const x=Math.max(0,Math.min(baseW-w,cx*baseW-w/2)),y=Math.max(0,Math.min(baseH-h,cy*baseH-h/2));
 return {x,y,w,h,cx:(x+w/2)/baseW,cy:(y+h/2)/baseH};
}

export function chartWheelStep({shiftKey,ctrlKey,altKey,metaKey,deltaY,deltaX}){
 if(!shiftKey||ctrlKey||altKey||metaKey)return 0;
 // Some browsers report Shift-wheel as horizontal scroll.
 const delta=deltaY||deltaX;
 return delta<0?1:delta>0?-1:0;
}
export function chartZoomAt(baseW,baseH,view,level,mapX,mapY){
 const u=Math.max(0,Math.min(1,(mapX-view.x)/view.w));
 const v=Math.max(0,Math.min(1,(mapY-view.y)/view.h));
 const z=chartZooms[level]??1;
 return chartViewport(baseW,baseH,level,
  (view.x+u*view.w)/baseW+(.5-u)/z,
  (view.y+v*view.h)/baseH+(.5-v)/z);
}

export function chartLabels(nodes,view,mode,scale){
 if(mode==='off')return [];
 const visible=nodes.filter(n=>n.x>=view.x&&n.x<=view.x+view.w&&n.y>=view.y&&n.y<=view.y+view.h);
 const candidates=visible.filter(n=>mode==='on'||scale>=1.5||n.active).sort((a,b)=>Number(b.active)-Number(a.active)||b.degree-a.degree);
 const boxes=[],out=[],space=1;
 const inside=([x,y,w,h])=>x>=view.x+space&&y>=view.y+space&&x+w<=view.x+view.w-space&&y+h<=view.y+view.h-space;
 const overlap=(a,b)=>a[0]<b[0]+b[2]+space&&a[0]+a[2]+space>b[0]&&a[1]<b[1]+b[3]+space&&a[1]+a[3]+space>b[1];
 for(const n of candidates){
  const size=n.active?9:8,w=Math.max(9,[...n.text].length*size*.58),h=size+2;
  const choices=[[n.x-w/2,n.y+5,w,h],[n.x-w/2,n.y-h-5,w,h],[n.x+5,n.y-h/2,w,h],[n.x-w-5,n.y-h/2,w,h]];
  const b=choices.find(b=>inside(b)&&!boxes.some(o=>overlap(b,o))&&!visible.some(o=>o!==n&&overlap(b,[o.x-2,o.y-2,4,4])));
  if(!b)continue;
  boxes.push(b);out.push({...n,size,lx:b[0]+b[2]/2,ly:b[1]+size});
 }
 return out;
}

const whole=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const edge=(a,b)=>[a,b].sort().join('|');
export function atlas(west,east=null){
 if(!west||!Array.isArray(west.systems)||east?.id===west.id)throw Error('Choose distinct sectors.');
 const worlds=[],marked=new Set(),lanes=[],known=new Map();
 const mark=(a,b)=>{const k=edge(a,b);if(!marked.has(k))lanes.push([a,b]);marked.add(k);};
 for(const [index,sector] of [west,east].entries()){
  if(!sector)continue;
  const ids=new Map();
  for(const s of sector.systems){
   const id=index+':'+s.id;ids.set(s.id,id);
   worlds.push({id,name:s.name,sector:sector.name,side:east?(index?'E':'W'):'',hex:key(s.q,s.r),q:s.q+8*index,r:s.r,...(s.offset?{offset:s.offset}:{})});
   if(sector.chart&&s.anchor)known.set(index+'|'+s.anchor,id);
  }
  for(const r of sector.routes)if(ids.has(r.from)&&ids.has(r.to))mark(ids.get(r.from),ids.get(r.to));
 }
 // Only connect explicit records for the actual selected neighboring chart.
 if(east)for(const [i,sector] of [west,east].entries()){
  const other=i?west:east;
  for(const l of sector.chart?.lanes??[]){
   if(l.chart!==other.chart?.id)continue;
   const a=known.get(i+'|'+l.from),b=known.get((1-i)+'|'+l.to);
   if(a&&b)mark(a,b);
  }
 }
 return {worlds,marked,lanes,wide:!!east};
}
export function chartHandoff(url,sectors){
 const p=new URL(url).searchParams;
 const w=p.get('chartWest'),e=p.get('chartEast');
 if(!validId(w)||!validId(e)||w===e)return null;
 const west=sectors.find(s=>s.id===w),east=sectors.find(s=>s.id===e);
 if(!west||!east)return null;
 const selected=(param,prefix)=>[west,east][prefix].systems.some(o=>o.id===p.get(param))?prefix+':'+p.get(param):'';
 return {west:w,east:e,from:selected('chartFrom',0),to:selected('chartTo',0),mode:'marked',cross:false,lastPlotted:false};
}
export function deriveShip(d,engine){
 const s=engine.calculate(d), t=s.totals;
 return {name:d.name||s.h.name,rate:t.drillRating??0,capacity:t.fuel,crew:d.crew,scoop:d.items.some(i=>i.id==='fuel-scoops'&&i.qty>0),warnings:s.warn};
}
export function drill(a,b,rate,trim=false){
 const hexes=distance(a,b), effective=rate+(trim?1:0);
 return {hexes,days:effective?6*hexes/effective:null,inRange:rate>0&&hexes>0&&hexes<=rate,trim};
}
export function plot(map,settings){
 const {origin,destination,rate,capacity,startingFuel,trim=false,mode='all',cross=false,priority='time',fuelPolicy='marked',stops=[],via=[]}=settings;
 if(!whole(rate,1,6))throw Error('This ship has no interstellar spike drive.');
 if(!whole(capacity,1,999)||!whole(startingFuel,0,capacity))throw Error('Enter whole fuel loads within the tank capacity.');
 const byId=new Map(map.worlds.map(w=>[w.id,w])), first=byId.get(origin), last=byId.get(destination);
 if(!first||!last||origin===destination)throw Error('Choose two different systems.');
 if(!Array.isArray(via)||via.length>12||via.some(id=>!byId.has(id))||new Set([origin,...via,destination]).size!==via.length+2)throw Error('Choose up to 12 distinct waypoints on these maps.');
 const targets=[...via,destination];
 const stopSet=new Set(stops), canFuel=w=>fuelPolicy==='assume'||stopSet.has(w.id);
 const speed=rate+(trim?1:0);
 // At most N-1 legs are useful between opportunities to top off: more fuel
 // than the entire simple path cannot improve it. Keep reported tanks exact.
 const graph=new Map(map.worlds.map(w=>[w.id,[]]));
 for(let i=0;i<map.worlds.length;i++)for(let j=i+1;j<map.worlds.length;j++){
  const a=map.worlds[i],b=map.worlds[j],hexes=distance(a,b);
  const marked=map.marked.has(edge(a.id,b.id)),border=a.side!==b.side;
  if(hexes>rate||!hexes||(mode==='marked'&&!marked&&!(cross&&border)))continue;
  graph.get(a.id).push({to:b,hexes,marked,border});graph.get(b.id).push({to:a,hexes,marked,border});
 }
 const cost=n=>priority==='drills'?[n.legs,n.hexes,n.refuels,-n.fuel]:[n.hexes,n.legs,n.refuels,-n.fuel];
 const cmp=(a,b)=>{const x=cost(a),y=cost(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;};
 const queue=[];const best=new Map();
 function push(n){
  const token=n.world.id+'@'+n.next+'@'+Math.min(n.fuel,map.worlds.length*targets.length);
  if(best.has(token)&&cmp(best.get(token),n)<=0)return;
  best.set(token,n);n.token=token;queue.push(n);
  for(let i=queue.length-1;i>0;){const p=(i-1)>>1;if(cmp(queue[p],queue[i])<=0)break;[queue[p],queue[i]]=[queue[i],queue[p]];i=p;}
 }
 function pop(){
  const top=queue[0],t=queue.pop();if(!queue.length)return top;queue[0]=t;
  for(let i=0;;){let j=2*i+1;if(j>=queue.length)break;if(j+1<queue.length&&cmp(queue[j+1],queue[j])<0)j++;if(cmp(queue[i],queue[j])<=0)break;[queue[i],queue[j]]=[queue[j],queue[i]];i=j;}return top;
 }
 push({world:first,fuel:startingFuel,next:0,legs:0,hexes:0,refuels:0,parent:null});
 while(queue.length){
  const n=pop();if(best.get(n.token)!==n)continue;
  if(n.next===targets.length){
   const legs=[];for(let x=n;x.parent;x=x.parent)legs.unshift(x.leg);
   return {legs,hexes:n.hexes,days:6*n.hexes/speed,fuel:n.fuel,refuels:n.refuels,rate,speed};
  }
  for(const g of graph.get(n.world.id)){
   for(const departure of [n.fuel,...(canFuel(n.world)&&n.fuel<capacity?[capacity]:[])]){
    if(!departure)continue;
    const refuel=departure>n.fuel;
    push({world:g.to,fuel:departure-1,next:n.next+Number(g.to.id===targets[n.next]),legs:n.legs+1,hexes:n.hexes+g.hexes,refuels:n.refuels+Number(refuel),parent:n,
     leg:{from:n.world,to:g.to,hexes:g.hexes,days:6*g.hexes/speed,marked:g.marked,border:g.border,refuel,assumedRefuel:refuel&&!stopSet.has(n.world.id),departure,arrival:departure-1}});
   }
  }
 }
 return null;
}
