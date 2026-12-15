import test from 'node:test';
import assert from 'node:assert/strict';
import {briefingFragment,readBriefing} from '../src/worlds/briefing-share.mjs';
import {newDraft,apply} from '../src/worlds/world-engine.mjs';
import {readFileSync} from 'node:fs';

test('copies multiline Unicode text into a versioned fragment without query data',()=>{
 const text='Dock 12 · 月港\n\nAsk Yára at gate #2. 🚀';
 const url=new URL('player-briefing.html','https://example.test/worlds');url.hash=briefingFragment(text);
 assert.equal(url.search,'');assert.match(url.hash,/^#briefing-v1\.[-\w]+$/);
 assert.equal(readBriefing(new URL(url.href).hash),text);
});
test('snapshot contains only explicitly approved briefing text and survives later GM edits',()=>{
 const s={...newDraft('fixture'),name:'PRIVATE WORLD',title:'PRIVATE TITLE',gmNotes:'PRIVATE NOTES',incident:'PRIVATE STORY',brief:'Notify the dock master.'};
 assert.throws(()=>briefingFragment(s),/Write or insert/);
 const link=briefingFragment(s.brief);
 const t=apply(s,{type:'text',key:'brief',value:'Tell the pilot.'});
 assert.equal(readBriefing(link),'Notify the dock master.');
 assert.notEqual(briefingFragment(t.brief),link);
 const gm=readFileSync(new URL('../src/worlds/worlds.mjs',import.meta.url),'utf8');
 assert.match(gm,/u\.hash=briefingFragment\(s\.brief\)/);
});
test('rejects empty, invalid version, truncated, noncanonical, or over-limit fragments',()=>{
 for (const v of [undefined,'','#other','?briefing-v1.YQ','#briefing-v2.YQ','#briefing-v1.Y','#briefing-v1.YQ==','#briefing-v1.YR','#briefing-v1._w','#briefing-v1.'+'a'.repeat(6000)])assert.equal(readBriefing(v),null,String(v).slice(0,50));
 assert.throws(()=>briefingFragment(' '),/briefing first/);
 assert.throws(()=>briefingFragment('字'.repeat(2000)),/too long/);
 assert.equal(readBriefing(briefingFragment('a'.repeat(4000))),'a'.repeat(4000));
});
test('player page renders link content as literal text without local drafts or HTML insertion',()=>{
 const text='<em>Literal</em> & <img src="https://private.example">';
 assert.equal(readBriefing(briefingFragment(text)),text);
 const view=readFileSync(new URL('../src/worlds/player-briefing.mjs',import.meta.url),'utf8');
 assert.match(view,/panel\.textContent=text/);assert.doesNotMatch(view,/innerHTML|localStorage|sessionStorage|world-store|fetch\(/);
});
