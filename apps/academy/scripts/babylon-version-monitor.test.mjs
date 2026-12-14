import test from 'node:test';
import assert from 'node:assert/strict';
import {compareVersions,inspectSources,classify,buildImpact,sources} from '../../../scripts/platform/babylon-version-monitor.mjs';

const observed=(github,core=github,inspector=github)=>({github:{version:github},core:{version:core},inspector:{version:inspector}});
test('version comparison is numeric and rejects nonstable or malformed candidates',()=>{
 assert.equal(compareVersions('9.10.0','9.9.9'),1);
 assert.equal(compareVersions('10.0.0','9.99.99'),1);
 assert.equal(compareVersions('9.39.0','9.39.0'),0);
 assert.equal(compareVersions('9.38.1','9.39.0'),-1);
 for(const version of ['9.40.0-beta.1','v9.40.0','^9.40.0','09.40.0','9.40.0+build','99999999999999999.0.0'])assert.throws(()=>compareVersions(version,'9.39.0'));
});
test('candidate requires agreement between all stable sources',()=>{
 assert.deepEqual(classify('9.39.0',observed('9.40.0')),{status:'update-available',candidate:'9.40.0'});
 assert.deepEqual(classify('9.39.0',observed('9.39.0')),{status:'current',candidate:null});
 assert.deepEqual(classify('9.39.0',observed('9.38.1')),{status:'upstream-behind',candidate:null});
 assert.deepEqual(classify('9.39.0',observed('9.40.0','9.40.0','9.39.0')),{status:'sources-disagree',candidate:null});
 for(const input of [{},{...observed('9.40.0'),inspector:{error:'HTTP 503'}},observed('9.40.0-beta')])assert.deepEqual(classify('9.39.0',input),{status:'source-error',candidate:null});
});
test('source requests validate stable GitHub and npm dist-tags and retain failures',async()=>{
 const good={github:{tag_name:'v9.40.0',draft:false,prerelease:false,published_at:'2026-01-01'},core:{latest:'9.40.0'},inspector:{latest:'9.40.0'}};
 const mock=payload=>async url=>({ok:true,json:async()=>payload[Object.keys(sources).find(name=>sources[name]===url)]});
 const result=await inspectSources(mock(good));
 assert.equal(classify('9.39.0',result).candidate,'9.40.0');
 for(const github of [{...good.github,prerelease:true},{...good.github,draft:true},{...good.github,tag_name:'v9.40.0-rc.1'}]){
  assert.equal(classify('9.39.0',await inspectSources(mock({...good,github}))).status,'source-error');
 }
 const failure=await inspectSources(async url=>{if(url===sources.inspector)throw Error('offline');return {ok:false,status:503}});
 assert.equal(failure.github.error,'HTTP 503');assert.equal(failure.inspector.error,'offline');
});
test('potential impact includes available lessons and course-owned files but not planned content',()=>{
 const path='courses/babylon/curriculum/beginner/intro/first.mdx';
 const levels=[{id:'beginner',status:'available'},{id:'junior',status:'planned'}];
 const registries={beginner:{level:'beginner',modules:[{id:'intro',lessons:[{id:'first',status:'ready'},{id:'future',status:'planned'}]}]}};
 const tracked=[path,'courses/babylon/runtime/scene.ts','courses/babylon/runtime/AGENTS.md','courses/other/runtime/scene.ts'];
 const impact=buildImpact(levels,registries,tracked,['apps/academy']);
 assert.deepEqual(impact.modules[0].lessons,[{lessonId:'first',status:'ready',path}]);
 assert.deepEqual(impact.plannedLevels,['junior']);
 assert.deepEqual(impact.reviewFiles.runtime,['courses/babylon/runtime/scene.ts']);
 assert.equal(impact.lockedProjects[0].lock,'apps/academy/package-lock.json');
 assert.throws(()=>buildImpact(levels,registries,[]),/Missing tracked lesson/);
 assert.throws(()=>buildImpact(levels,{},tracked),/Missing available registry/);
});
