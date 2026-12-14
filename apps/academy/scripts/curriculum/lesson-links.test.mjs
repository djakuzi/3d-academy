import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectLinks} from './lesson-links.mjs';
const registries=[{modules:[{lessons:[{id:'a',level:'beginner',status:'ready'},{id:'b',level:'beginner',status:'review'},{id:'future',level:'beginner',status:'planned'}]}]},{modules:[{lessons:[{id:'c',level:'junior',status:'ready'}]}]}];
test('internal lesson links resolve only to available topics',()=>{const result=inspectLinks(registries,{a:'[B](/courses/babylon/learn/beginner/b/#section) [X](/courses/babylon/learn/beginner/future/) [Y](/courses/babylon/learn/beginner/missing/)'});assert.deepEqual(result.errors,['a -> /courses/babylon/learn/beginner/future/','a -> /courses/babylon/learn/beginner/missing/']);});
test('external URLs are deduplicated and retain referencing lessons',()=>{const result=inspectLinks(registries,{a:'[X](https://example.com/a) [Y](https://example.com/a)',b:'[Z](https://example.com/a)'});assert.deepEqual(result.external,[{url:'https://example.com/a',lessons:['a','b']}]);});

test('cross-level links resolve by both level and ID',()=>{const result=inspectLinks(registries,{a:'[C](/courses/babylon/learn/junior/c) [Wrong](/courses/babylon/learn/beginner/c/)'});assert.deepEqual(result.errors,['a -> /courses/babylon/learn/beginner/c/']);});

test('canonical course lesson links resolve only to available topics',()=>{const result=inspectLinks(registries,{a:'[B](/courses/babylon/learn/beginner/b/#section) [X](/courses/babylon/learn/beginner/future/) [Y](/courses/babylon/learn/junior/b/)'});assert.deepEqual(result.errors,['a -> /courses/babylon/learn/beginner/future/','a -> /courses/babylon/learn/junior/b/']);});

test('legacy learning destinations are forbidden in authored content',()=>{
 const urls=['/learn/','/learn/beginner/b/','/beginner/','/roadmap/','/versions/','/labs/transform/'];
 assert.deepEqual(inspectLinks(registries,{a:urls.map(url=>'[old]('+url+')').join(' ')}).errors,urls.map(url=>'a -> legacy route: '+url));
});
test('retired repository URLs in current learning content are rejected',()=>{
 const urls=['https://github.com/djakuzi/babylon-js-ai/tree/main/examples/first-scene','https://djakuzi.github.io/babylon-js-ai/'];
 assert.deepEqual(inspectLinks(registries,{a:urls.map(url=>'[old]('+url+')').join(' ')}).errors,urls.map(url=>'a -> legacy repository: '+url));
});

test('retired root example source paths are rejected',()=>{
 const old='https://github.com/djakuzi/3d-academy/tree/main/examples/first-scene';
 const next='https://github.com/djakuzi/3d-academy/tree/main/courses/babylon/examples/first-scene';
 const report=inspectLinks(registries,{a:'[old]('+old+') [current]('+next+')'});
 assert.deepEqual(report.errors,['a -> legacy example source: '+old]);
 assert.deepEqual(report.external,[{url:next,lessons:['a']}]);
});
