import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLegacyRouteManifest,loadRouteManifest} from '../route-manifest.mjs';
import {publishedLegacyPaths,hasPublishedLegacyRoute,selectPublishedLegacyRoutes} from './published-legacy-routes.mjs';

test('published aliases are exactly the 77 former non-root routes',()=>{
 const original=loadLegacyRouteManifest();
 assert.deepEqual(selectPublishedLegacyRoutes(original),original.filter(r=>r.url));
 assert.deepEqual(loadRouteManifest().filter(r=>r.redirectTo).map(r=>r.url).sort(),[...publishedLegacyPaths].sort());
 assert.equal(publishedLegacyPaths.length,77);
});
test('new course routes never invent historical redirects',()=>{
 const original=loadLegacyRouteManifest();
 const additions=[{id:'catalog-junior',url:'junior/'},{id:'junior-fixture',url:'learn/junior/junior-fixture/',source:'junior/fixture/junior-fixture.mdx'},{id:'beginner-new-lesson',url:'learn/beginner/beginner-new-lesson/',source:'beginner/new/beginner-new-lesson.mdx'}];
 assert.deepEqual(selectPublishedLegacyRoutes([...original,...additions]),selectPublishedLegacyRoutes(original));
 assert.ok(additions.every(r=>!hasPublishedLegacyRoute(r.url)));
 assert.throws(()=>selectPublishedLegacyRoutes(original.filter(r=>r.id!=='learning')),/missing or duplicated/);
 assert.throws(()=>selectPublishedLegacyRoutes([...original,original.find(r=>r.id==='learning')]),/missing or duplicated/);
});
