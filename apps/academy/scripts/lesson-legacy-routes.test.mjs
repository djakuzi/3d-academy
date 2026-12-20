import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import lessonLegacyRoutes from '../plugins/lesson-legacy-routes.cjs';
import {loadRouteManifest,loadLegacyRouteManifest} from './routes/route-manifest.mjs';

test('legacy learning plugin registers one stub per existing index and lesson',async()=>{
 const plugin=lessonLegacyRoutes({siteDir:fileURLToPath(new URL('../',import.meta.url)),baseUrl:'/fixture/'});
 const content=await plugin.loadContent(),routes=[],data=new Map();
 await plugin.contentLoaded({content,actions:{
  createData:async(name,value)=>{data.set(name,JSON.parse(value));return name;},addRoute:route=>routes.push(route),
 }});
 assert.equal(routes.length,73);
 const legacy=loadLegacyRouteManifest().filter(r=>r.id==='learning'||r.source?.endsWith('.mdx'));
 assert.deepEqual(routes.map(r=>r.path),legacy.map(r=>'/fixture/'+r.url));
 assert.deepEqual(routes.map(r=>data.get(r.modules.to)),legacy.map(r=>'/courses/babylon/'+r.url));
 assert.ok(routes.every(r=>r.exact&&r.component==='@site/src/components/platform/LegacyRedirect.tsx'));
 const manifest=loadRouteManifest();
 assert.equal(manifest.filter(r=>r.source?.endsWith('.mdx')).length,96);
 assert.equal(manifest.filter(r=>r.source?.endsWith('.mdx')&&r.url.startsWith('courses/babylon/learn/')).length,72);
 assert.equal(manifest.filter(r=>r.source?.endsWith('.mdx')&&r.url.startsWith('courses/engine/learn/')).length,24);
});
