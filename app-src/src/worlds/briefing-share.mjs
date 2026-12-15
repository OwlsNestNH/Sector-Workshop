// Shared URLs contain one field only: the final, explicitly player-facing text.
// Do not accept a draft object here or serialize any part of one.
const marker='#briefing-v1.';
const maxToken=5500;
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export function briefingFragment(brief){
 if(typeof brief!=='string'||!brief.trim())throw new Error('Write or insert a player briefing first.');
 const text=brief.trim();
 if(text.length>6000)throw new Error('This briefing is too long for a link. Shorten it or use Download player briefing.');
 const token=encode(new TextEncoder().encode(text));
 if(token.length>maxToken)throw new Error('This briefing is too long for a link. Shorten it or use Download player briefing.');
 return marker+token;
}
export function readBriefing(fragment){
 if(typeof fragment!=='string'||!fragment.startsWith(marker)||fragment.length>marker.length+maxToken)return null;
 const token=fragment.slice(marker.length);
 if(!/^[A-Za-z0-9_-]+$/.test(token)||token.length%4===1)return null;
 try{
  const binary=atob(token.replace(/-/g,'+').replace(/_/g,'/'));
  const text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0)));
  return text&&briefingFragment(text)===fragment?text:null;
 }catch{return null;}
}
