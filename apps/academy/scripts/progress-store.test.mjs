import test from 'node:test';
import assert from 'node:assert/strict';
import {createProgressStore} from '../src/platform/progressStore.ts';
import {createCatalog} from '../../../packages/learning-core/core.mjs';
import {loadRegisteredCourse} from '../../../courses/load.mjs';
import {LEGACY_STORAGE_KEY,progressStorageKey,encodeCourseProgress} from '../src/curriculum/progress.ts';

const ids=new Set(['a','b']);
const key=progressStorageKey('babylon');
function memory(entries=[]){
 const saved=new Map(entries);
 return {saved,getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
}
const legacy=()=>memory([[LEGACY_STORAGE_KEY,'{"a":"studied"}']]);
const store=s=>createProgressStore('babylon',ids,()=>s);

test('migration imports legacy only once and preserves its bytes',()=>{
 const s=legacy(),p=store(s);
 assert.deepEqual(p.read(),{progress:{a:'studied'},storageAvailable:true});
 assert.equal(s.getItem(key),encodeCourseProgress('babylon',{a:'studied'}));
 assert.deepEqual(p.update('a',null).progress,{});
 assert.deepEqual(store(s).read().progress,{});
 assert.equal(s.getItem(LEGACY_STORAGE_KEY),'{"a":"studied"}');
});
test('merge latest persisted progress before writing',()=>{
 const s=legacy(),p=store(s);p.read();
 s.setItem(key,encodeCourseProgress('babylon',{a:'applied'}));
 assert.deepEqual(p.update('b','practiced').progress,{a:'applied',b:'practiced'});
});
test('failed migration preserves recovered legacy values in memory',()=>{
 const s=legacy();s.setItem=()=>{throw Error('quota');};
 const p=store(s);
 assert.deepEqual(p.read(),{progress:{a:'studied'},storageAvailable:false});
 assert.deepEqual(p.update('a','applied').progress,{a:'applied'});
 assert.deepEqual(p.read().progress,{a:'applied'});
 assert.deepEqual(p.update('b','practiced').progress,{a:'applied',b:'practiced'});
 assert.equal(s.getItem(LEGACY_STORAGE_KEY),'{"a":"studied"}');
});
test('failed v2 write retains new state across read and later edits',()=>{
 const s=legacy(),p=store(s);p.read();
 s.setItem=()=>{throw Error('quota');};
 assert.equal(p.update('a','applied').storageAvailable,false);
 assert.deepEqual(p.read().progress,{a:'applied'});
 assert.deepEqual(p.update('b','practiced').progress,{a:'applied',b:'practiced'});
});
test('blocked storage retains in-memory deletions',()=>{
 const p=createProgressStore('babylon',ids,()=>{throw Error('blocked');});
 p.update('a','studied');p.update('a',null);
 assert.deepEqual(p.read(),{progress:{},storageAvailable:false});
});
test('unknown lesson or invalid milestone cannot be written',()=>{
 const s=memory(),p=store(s);
 assert.deepEqual(p.update('x','mastered').progress,{});
 assert.deepEqual(p.update('a','invalid').progress,{});
});
test('same local IDs across courses and existing v2 override legacy without sharing state',()=>{
 const s=legacy(),a=store(s),b=createProgressStore('other',ids,()=>s);
 assert.deepEqual(b.read().progress,{});
 assert.deepEqual(a.read().progress,{a:'studied'});
 b.update('a','mastered');a.update('a','applied');
 assert.deepEqual(b.read().progress,{a:'mastered'});
 assert.deepEqual(a.read().progress,{a:'applied'});
 assert.equal(s.getItem(progressStorageKey('other')),encodeCourseProgress('other',{a:'mastered'}));
 assert.equal(s.getItem(LEGACY_STORAGE_KEY),'{"a":"studied"}');
});
test('invalid, foreign or future envelopes are not overwritten or replaced from legacy',()=>{
 for(const raw of ['{',JSON.stringify({schemaVersion:3,courseId:'babylon',lessons:{a:'mastered'}}),encodeCourseProgress('other',{a:'mastered'})]){
  const s=legacy();s.setItem(key,raw);
  const p=store(s);
  assert.deepEqual(p.read(),{progress:{},storageAvailable:false});
  assert.deepEqual(p.update('b','applied').progress,{b:'applied'});
  assert.equal(s.getItem(key),raw);
 }
});
test('legacy Beginner progress survives edits and resets in another level',()=>{
 const {manifest,registries}=loadRegisteredCourse('babylon').curriculum;manifest.levels[1].status='available';
 const old=registries[0].modules[0].lessons[0].id;
 const junior='junior-fixture-a';
 registries.push({schemaVersion:1,level:'junior',modules:[{id:'fixture',title:'Fixture',lessons:[{id:junior,level:'junior',module:'fixture',title:'Fixture',status:'ready',outcomes:['Test'],prerequisites:[old]}]}]});
 const catalog=createCatalog(manifest,registries);
 const s=memory([[LEGACY_STORAGE_KEY,JSON.stringify({[old]:'mastered'})],['babylon-academy:capstone:v1','unchanged']]);
 const p=createProgressStore('babylon',catalog.readyIds,()=>s);
 assert.deepEqual(p.read().progress,{[old]:'mastered'});
 assert.deepEqual(p.update(junior,'practiced').progress,{[old]:'mastered',[junior]:'practiced'});
 const reloaded=createProgressStore('babylon',catalog.readyIds,()=>s);
 assert.deepEqual(reloaded.update(old,'applied').progress,{[old]:'applied',[junior]:'practiced'});
 assert.deepEqual(reloaded.update(junior,null).progress,{[old]:'applied'});
 assert.equal(s.getItem('babylon-academy:capstone:v1'),'unchanged');
 assert.equal(s.getItem(LEGACY_STORAGE_KEY),JSON.stringify({[old]:'mastered'}));
});
