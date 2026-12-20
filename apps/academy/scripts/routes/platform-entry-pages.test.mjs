import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {buildPlatformEntryPages} from './platform-entry-pages.mjs';
import {loadLegacyRouteManifest,loadRouteManifest,loadPlatformEntryPages,availableSearchIds} from './route-manifest.mjs';
import {loadPlatformCatalog} from '../../../../courses/load.mjs';
import platformEntryRoutes from '../../plugins/platform-entry-routes.cjs';

test('entry pages register only implemented destinations, preserving all legacy learning routes',()=>{
 const legacy=loadLegacyRouteManifest(),pages=loadPlatformEntryPages();
 assert.equal(legacy.length,78);
 assert.deepEqual(pages.map(p=>p.path),['/courses/','/courses/babylon/','/courses/engine/']);
 const [directory,overview]=pages;
 assert.deepEqual(directory.page.courses.map(c=>c.id),['babylon','engine']);
 assert.equal(overview.page.course.availableLessons,72);
 assert.equal(overview.page.course.readyLessons,72);
 assert.equal(overview.page.levels.length,6);
 assert.deepEqual(overview.page.levels.filter(l=>l.href).map(l=>l.href),['/courses/babylon/beginner/']);
 assert.ok(overview.page.levels.filter(l=>l.status==='planned').every(l=>l.href===null));
 assert.deepEqual([overview.page.learningHref,overview.page.roadmapHref,overview.page.versionsHref],['/courses/babylon/learn/','/courses/babylon/roadmap/','/courses/babylon/versions/']);
 const manifest=loadRouteManifest();
 assert.deepEqual(manifest.slice(0,legacy.length),legacy.map(r=>r.url?{...r,url:'courses/babylon/'+r.url}:r));
 assert.deepEqual(manifest.find(r=>r.id==='legacy:transform-lab'),{id:'legacy:transform-lab',url:'labs/transform/',redirectTo:'courses/babylon/labs/transform/'});
 for(const id of ['roadmap','versions'])assert.deepEqual(manifest.find(r=>r.id==='legacy:'+id),{id:'legacy:'+id,url:id+'/',redirectTo:'courses/babylon/'+id+'/'});
 assert.deepEqual(manifest.find(r=>r.id==='legacy:catalog-beginner'),{id:'legacy:catalog-beginner',url:'beginner/',redirectTo:'courses/babylon/beginner/'});
 assert.equal(manifest.length,186);
 assert.equal(manifest.filter(r=>r.redirectTo).length,77);
 for(const r of legacy.filter(r=>r.url))assert.deepEqual(manifest.find(a=>a.id==='legacy:'+r.id),{id:'legacy:'+r.id,url:r.url,redirectTo:'courses/babylon/'+r.url});
 assert.deepEqual(availableSearchIds(manifest).filter(id=>!id.startsWith('course:engine:')),availableSearchIds(legacy));
 const paths=new Set(manifest.filter(r=>!r.redirectTo&&!pages.some(p=>p.id===r.id)).map(r=>'/'+r.url));
 const platform=loadPlatformCatalog();
 assert.deepEqual(buildPlatformEntryPages(platform,paths),pages);
 paths.delete('/courses/babylon/beginner/');
 paths.add('/beginner/'); // A legacy alias is not an implemented canonical destination.
 assert.throws(()=>buildPlatformEntryPages(platform,paths),/Missing implemented route/);
 paths.add('/courses/babylon/beginner/');
 paths.add('/courses/');
 assert.throws(()=>buildPlatformEntryPages(platform,paths),/Platform entry route collision/);
});
test('Docusaurus plugin and route manifest register the same entry routes under a nondefault base',async()=>{
 const siteDir=fileURLToPath(new URL('../../',import.meta.url));
 const plugin=platformEntryRoutes({siteDir,baseUrl:'/fixture/'});
 const content=await plugin.loadContent();
 const routes=[],data=new Map();
 await plugin.contentLoaded({content,actions:{
  createData:async(name,value)=>{data.set(name,JSON.parse(value));return name;},
  addRoute:route=>routes.push(route),
 }});
 assert.deepEqual(routes.map(r=>r.path),['/fixture/courses/','/fixture/courses/babylon/','/fixture/courses/engine/']);
 assert.ok(routes.every(r=>r.exact));
 assert.deepEqual(routes.map(r=>r.component),['@site/src/components/platform/PlatformEntryPage.tsx','@site/src/components/courses/BabylonCourseHome.tsx','@site/src/components/platform/PlatformEntryPage.tsx']);
 assert.deepEqual(routes.map(r=>data.get(r.modules.page)),content.map(p=>p.page));
 assert.deepEqual(routes.map(r=>r.path.slice('/fixture/'.length)),loadRouteManifest().slice(-3).map(r=>r.url));
});
