import './app-src/build.mjs';
import { cpSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
const source=new URL('./app-src/dist/hub/',import.meta.url);
const dist=new URL('./dist/',import.meta.url);
mkdirSync(dist,{recursive:true});
for (const name of ['index.html','creator.html','changelog.html','resources.html','usage.html','feedback.txt','hub.css','shipyard.html','shipyard.css','shipyard.mjs','ships-engine.mjs','ships-data.mjs','ships-store.mjs','ships-mods.mjs','mechyard.html','mechyard.mjs','mechs-data.mjs','mechs-engine.mjs','mechs-store.mjs','societies.html','societies.css','societies.mjs','societies-data.mjs','societies-engine.mjs','societies-store.mjs','factions.html','factions.css','factions.mjs','faction-engine.mjs','faction-catalog.mjs','faction-store.mjs','worlds.html','worlds.css','worlds.mjs','world-data.mjs','world-engine.mjs','world-store.mjs','briefing-share.mjs','briefing.css','player-briefing.html','player-briefing.mjs','sectors.html','sectors.css','sectors.mjs','sector-engine.mjs','sector-store.mjs','sector-world-bridge.mjs','crew.html','crew.css','crew.mjs','crew-engine.mjs','crew-character.js','navigation.html','navigation.css','navigation.mjs','nav-engine.mjs','itinerary-share.mjs','starfield.html','starfield.css','starfield.mjs','starfield-preset.mjs','starfield-west.json','starfield-east.json']) {
  cpSync(new URL(name,source),new URL(name,dist));
}
if (readdirSync(dist).length!==63 || !readFileSync(new URL('index.html',dist),'utf8').includes('Launch Character Creator Beta'))
  throw Error('Unexpected content in the published site.');
