import test from 'node:test';
import assert from 'node:assert/strict';
import {template} from '../src/ships/engine.mjs';
import {openStore,legacyKey} from '../src/ships/store.mjs';
function disk(){
 const data=new Map();
 return {get length(){return data.size},key:i=>Array.from(data.keys())[i]??null,getItem:k=>data.get(k)??null,
  setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
}
function pair(){
 const d=disk();
 d.setItem(legacyKey,JSON.stringify({active:'a',drafts:{a:template('free-merchant'),b:template('shuttle')}}));
 return [d,openStore(d,'tab-a'),openStore(d,'tab-b')];
}
test('original whole-collection writer reproduces loss across two tabs',()=>{
 const [d]=pair();
 const x=JSON.parse(d.getItem(legacyKey)), y=JSON.parse(d.getItem(legacyKey));
 x.drafts.a.name='A rename';d.setItem(legacyKey,JSON.stringify(x));
 y.drafts.b.name='B rename';d.setItem(legacyKey,JSON.stringify(y));
 assert.equal(JSON.parse(d.getItem(legacyKey)).drafts.a.name,'Free Merchant');
});
test('separate stale tabs cannot overwrite edits to different ships',()=>{
 const [d,a,b]=pair();const x=a.load(),y=b.load(),snapshot=d.getItem(legacyKey);
 a.save('a',{...x.drafts.a,name:'A rename'},x.versions.a);
 b.save('b',{...y.drafts.b,name:'B rename'},y.versions.b);
 a.select('b');
 const z=b.load();assert.equal(z.drafts.a.name,'A rename');assert.equal(z.drafts.b.name,'B rename');
 assert.equal(z.active,'b');assert.equal(d.getItem(legacyKey),snapshot);
});
test('if both tabs edit one ship the two independently edited versions survive',()=>{
 const [,a,b]=pair(),x=a.load(),y=b.load();
 const va=a.save('a',{...x.drafts.a,name:'A edit'},x.versions.a);
 const vb=b.save('a',{...y.drafts.a,name:'B edit'},y.versions.a);
 const z=a.load();
 assert.equal(z.alternates.size,1);
 assert.equal(z.drafts[a.viewKey(z,va)].name,'A edit');
 assert.equal(z.drafts[b.viewKey(z,vb)].name,'B edit');
 const next=a.save('a',{...z.drafts[a.viewKey(z,va)],name:'A second edit'},va);
 const zz=b.load();assert.equal(zz.alternates.size,1);
 assert.equal(zz.drafts[b.viewKey(zz,vb)].name,'B edit');
 assert.equal(zz.drafts[a.viewKey(zz,next)].name,'A second edit');
});
test('a fresh tab extending an observed revision does not produce a conflict',()=>{
 const [,a,b]=pair();let v=a.load();
 a.save('a',{...v.drafts.a,name:'A edit'},v.versions.a);
 v=b.load();b.save('a',{...v.drafts.a,name:'B extends A'},v.versions.a);
 assert.equal(a.load().alternates.size,0);assert.equal(a.load().drafts.a.name,'B extends A');
});
test('a tab that was already open cannot drop a newly created draft',()=>{
 const [,a,b]=pair();const x=a.load();b.save('new',template('corvette'));
 a.save('b',{...x.drafts.b,name:'A edit'},x.versions.b);
 assert.equal(a.load().drafts.new.name,'Corvette');
});
