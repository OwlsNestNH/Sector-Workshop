import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const read=f=>fs.readFileSync(path.join(root,'src',f),'utf8');
const style='<style>\n'+read('style.css')+'\n</style>';
const scripts=['data.js','engine.js','help.js','storage.js','app.js'].map(f=>'<script>\n'+read(f).replace(/<\/script/ig,'<\\/script')+'\n</script>').join('\n');
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
const creator=read('index.html').replace('<!-- STYLE -->',()=>style).replace('<!-- SCRIPTS -->',()=>scripts);
fs.writeFileSync(path.join(root,'dist','index.html'),creator.replace('<!-- HUB LINK -->',''));
const hub=path.join(root,'dist','hub');
fs.mkdirSync(hub,{recursive:true});
for(const name of fs.readdirSync(path.join(root,'src','hub'))) fs.copyFileSync(path.join(root,'src','hub',name),path.join(hub,name));
fs.writeFileSync(path.join(hub,'creator.html'),creator.replace('<!-- HUB LINK -->','<a class="hub-link" href="index.html">Tool Hub</a>'));

for (const [input,output] of [
 ['shipyard.html','shipyard.html'],['shipyard.css','shipyard.css'],['shipyard.mjs','shipyard.mjs'],
 ['store.mjs','ships-store.mjs'],['engine.mjs','ships-engine.mjs'],['data.mjs','ships-data.mjs'],['mods.mjs','ships-mods.mjs'],
]){
 const text=read('ships/'+input).replaceAll("'./engine.mjs'","'./ships-engine.mjs'").replaceAll("'./data.mjs'","'./ships-data.mjs'").replaceAll("'./mods.mjs'","'./ships-mods.mjs'");
 fs.writeFileSync(path.join(hub,output),text.replaceAll("'./store.mjs'","'./ships-store.mjs'"));
}

for(const [input,output] of [['mechyard.html','mechyard.html'],['mechyard.mjs','mechyard.mjs'],['data.mjs','mechs-data.mjs'],['engine.mjs','mechs-engine.mjs'],['store.mjs','mechs-store.mjs']]){
 const text=read('mechs/'+input).replaceAll("'./data.mjs'","'./mechs-data.mjs'").replaceAll("'./engine.mjs'","'./mechs-engine.mjs'").replaceAll("'./store.mjs'","'./mechs-store.mjs'");
 fs.writeFileSync(path.join(hub,output),text);
}

for(const [input,output] of [['societies.html','societies.html'],['societies.css','societies.css'],['societies.mjs','societies.mjs'],['data.mjs','societies-data.mjs'],['engine.mjs','societies-engine.mjs'],['store.mjs','societies-store.mjs']]){
 const text=read('societies/'+input).replaceAll("'./data.mjs'","'./societies-data.mjs'").replaceAll("'./engine.mjs'","'./societies-engine.mjs'").replaceAll("'./store.mjs'","'./societies-store.mjs'");
 fs.writeFileSync(path.join(hub,output),text);
}

for(const name of ['factions.html','factions.css','factions.mjs','faction-engine.mjs','faction-catalog.mjs','faction-store.mjs']){
 const content=read('factions/'+name).replaceAll('../sectors/','./');
 fs.writeFileSync(path.join(hub,name),content);
}

for(const name of ['worlds.html','worlds.css','worlds.mjs','world-data.mjs','world-engine.mjs','world-store.mjs','briefing-share.mjs','briefing.css','player-briefing.html','player-briefing.mjs']){
 const content=read('worlds/'+name).replaceAll('../sectors/','./').replaceAll('../navigation/','./');
 fs.writeFileSync(path.join(hub,name),content);
}

for(const name of ['sectors.html','sectors.css','sectors.mjs','sector-engine.mjs','sector-store.mjs','sector-world-bridge.mjs']){
 const content=read('sectors/'+name).replaceAll('../worlds/','./');
 fs.writeFileSync(path.join(hub,name),content);
}

for(const name of ['crew.html','crew.css','crew.mjs','crew-engine.mjs']){
 const content=read('crew/'+name).replaceAll("'../ships/store.mjs'","'./ships-store.mjs'").replaceAll("'../ships/engine.mjs'","'./ships-engine.mjs'");
 fs.writeFileSync(path.join(hub,name),content);
}
fs.writeFileSync(path.join(hub,'crew-character.js'),['data.js','engine.js','storage.js'].map(read).join('\n;\n'));

for(const name of ['navigation.html','navigation.css','navigation.mjs','nav-engine.mjs','itinerary-share.mjs']){
 const content=read('navigation/'+name).replaceAll("'../ships/store.mjs'","'./ships-store.mjs'").replaceAll("'../ships/engine.mjs'","'./ships-engine.mjs'").replaceAll('../sectors/','./').replaceAll('../worlds/','./');
 fs.writeFileSync(path.join(hub,name),content);
}

for(const name of ['starfield.html','starfield.css','starfield.mjs','starfield-preset.mjs','starfield-west.json','starfield-east.json']){
 const content=read('starfield/'+name).replaceAll('../sectors/','./').replaceAll('../navigation/','./');
 fs.writeFileSync(path.join(hub,name),content);
}
