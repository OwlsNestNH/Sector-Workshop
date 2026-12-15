import {readBriefing} from './briefing-share.mjs';
const panel=document.getElementById('briefing');
const missing=document.getElementById('missing');
const actions=document.getElementById('actions');
function show(){
 const text=readBriefing(location.hash);
 panel.textContent=text??'';
 panel.hidden=text===null;actions.hidden=text===null;
 missing.hidden=text!==null;
 if(text===null)missing.textContent=location.hash?'This briefing link is incomplete or invalid. Ask your GM to send the full link again.':'No briefing is available. Open the player link sent by your GM.';
}
document.getElementById('print').onclick=()=>window.print();
window.addEventListener('hashchange',show);
show();
