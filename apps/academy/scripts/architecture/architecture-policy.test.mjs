import test from 'node:test';
import assert from 'node:assert/strict';
import {inventory} from './architecture-inventory.mjs';
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {boundaryViolation,boundaryViolations} from './architecture-policy.mjs';

const edge=(source,target,resolution='tracked',specifier=target)=>({source,target,resolution,specifier,line:1});
test('core packages have explicit public entry points and do not depend on consumers',()=>{
 assert.equal(boundaryViolation(edge('apps/academy/src/model.ts','packages/learning-core/core.mjs')),null);
 assert.equal(boundaryViolation(edge('apps/academy/src/model.ts','packages/learning-core/internal.ts')),'private-package-import');
 assert.equal(boundaryViolation(edge('packages/learning-core/core.mjs','apps/academy/src/model.ts')),'shared-package-escape');
 assert.equal(boundaryViolation(edge('packages/learning-core/core.mjs','packages/laboratory-core/renderGate.ts')),'shared-package-escape');
 assert.equal(boundaryViolation(edge('packages/learning-core/load.mjs',null,'node','node:fs')),null);
 assert.equal(boundaryViolation(edge('packages/learning-core/core.mjs',null,'node','node:fs')),'shared-node-import');
 assert.equal(boundaryViolation(edge('packages/laboratory-core/renderGate.ts',null,'external','react')),'shared-nonlocal-import');
});
test('apps and courses are independent except explicit lesson presentation entry points',()=>{
 const lesson='courses/babylon/curriculum/beginner/lesson.mdx';
 assert.equal(boundaryViolation(edge(lesson,'apps/academy/src/components/education/KnowledgeCheck.tsx')),null);
 assert.equal(boundaryViolation(edge(lesson,'apps/academy/src/generated/babylon-runtime/demonstrations/Demo','generated')),null);
 assert.equal(boundaryViolation(edge(lesson,'apps/academy/src/generated/engine-runtime/demonstrations/Demo','generated')),'course-app-import');
 assert.equal(boundaryViolation(edge(lesson,'apps/academy/src/generated/babylon-runtime/SceneCanvas','generated')),'course-app-import');
 assert.equal(boundaryViolation(edge(lesson,'apps/academy/src/components/Private.tsx')),'course-app-import');
 assert.equal(boundaryViolation(edge('courses/babylon/runtime/Demo.tsx','apps/academy/src/components/education/KnowledgeCheck.tsx')),'course-app-import');
 assert.equal(boundaryViolation(edge('courses/babylon/runtime/Demo.tsx','courses/engine/runtime/Demo.tsx')),'cross-course-import');
 assert.equal(boundaryViolation(edge('apps/documentation/src/Doc.tsx','apps/academy/src/model.ts')),'cross-app-import');
 assert.equal(boundaryViolation(edge('apps/academy/src/model.ts','apps/documentation/src/generated/model','generated')),'cross-app-import');
});
test('Academy client uses course directory contracts and explicit course metadata adapters',()=>{
 const adapter='apps/academy/src/integrations/babylonCourse.ts';
 const versionPage='apps/academy/src/pages/courses/babylon/versions.tsx';
 const generic='apps/academy/src/integrations/courseContextModel.ts';
 assert.equal(boundaryViolation(edge(generic,'courses/course-core.mjs')),null);
 assert.equal(boundaryViolation(edge(adapter,'courses/babylon/course.json')),null);
 assert.equal(boundaryViolation(edge(adapter,'courses/babylon/presentation.json')),null);
 assert.equal(boundaryViolation(edge(adapter,'courses/babylon/learning-versions.json')),null);
 assert.equal(boundaryViolation(edge(versionPage,'courses/babylon/learning-versions.json')),null);
 const roadmapPage='apps/academy/src/pages/courses/babylon/roadmap.tsx';
 assert.equal(boundaryViolation(edge(roadmapPage,'courses/babylon/roadmap-profile.json')),null);
 assert.equal(boundaryViolation(edge(generic,'courses/babylon/roadmap-profile.json')),'private-course-import');
 assert.equal(boundaryViolation(edge(roadmapPage,'courses/engine/roadmap-profile.json')),'private-course-import');
 assert.equal(boundaryViolation(edge(generic,'courses/babylon/course.json')),'private-course-import');
 assert.equal(boundaryViolation(edge(adapter,'courses/engine/course.json')),'private-course-import');
 assert.equal(boundaryViolation(edge(versionPage,'courses/babylon/presentation.json')),'private-course-import');
 assert.equal(boundaryViolation(edge(adapter,'courses/babylon/runtime/SceneCanvas.tsx')),'private-course-import');
 assert.equal(boundaryViolation(edge(generic,'courses/internal.mjs')),'private-course-import');
 assert.equal(boundaryViolation(edge('apps/academy/src/pages/courses/babylon/labs/transform.tsx','apps/academy/src/generated/babylon-runtime/demonstrations/TransformStudio','generated')),null);
 assert.equal(boundaryViolation(edge('apps/academy/scripts/generate.mjs','courses/babylon/course.json')),null);
});
test('broken literal local dependencies cannot bypass the ownership guard',()=>{
 const source='apps/academy/src/theme/DocItem/Paginator/index.js';
 const missing=edge(source,'apps/academy/src/curriculum/courseRouteScope','unresolved-local','../../../curriculum/courseRouteScope');
 assert.equal(boundaryViolation(missing),'invalid-local-import');
 assert.deepEqual(boundaryViolations([missing]),[{rule:'invalid-local-import',source,line:1,specifier:missing.specifier,target:missing.target}]);
 for(const resolution of ['unresolved-alias','ambiguous-local','outside-repository']){
  assert.equal(boundaryViolation(edge(source,null,resolution)),'invalid-local-import');
 }
 assert.equal(boundaryViolation(edge(source,'apps/academy/src/core/courseRouteScope.ts')),null);
 assert.equal(boundaryViolation(edge(source,null,'framework','@theme/Layout')),null);
 assert.equal(boundaryViolation(edge(source,null,'computed',null)),null);
});
test('Academy layers permit explicit contracts but reject reverse dependencies',()=>{
 const src='apps/academy/src/';
 const feature=src+'features/catalog/LevelCatalogPage.tsx';
 const facade=src+'integrations/useCourseContext.ts';
 const context=src+'integrations/courseContextModel.ts';
 const composition=src+'app/courseComposition.ts';
 const shared=src+'shared/LearningVersionView.tsx';
 const platform=src+'platform/progressBrowser.ts';
 const core=src+'core/learningVersion.ts';
 const version=src+'components/education/LearningVersion.tsx';
 const adapter=src+'integrations/babylonCourse.ts';
 for(const target of [core,shared,platform,facade,version,src+'features/progress/useProgress.ts'])assert.equal(boundaryViolation(edge(feature,target)),null,target);
 assert.equal(boundaryViolation({...edge(feature,context),typeOnly:true}),null);
 assert.equal(boundaryViolation(edge(feature,context)),'academy-feature-import');
 for(const target of [adapter,src+'curriculum/catalog.ts',src+'components/platform/PlatformEntryPage.tsx',src+'theme/Root/index.tsx'])assert.equal(boundaryViolation(edge(feature,target)),'academy-feature-import',target);
 assert.equal(boundaryViolation(edge(feature,src+'generated/babylon-runtime/SceneCanvas','generated')),'academy-feature-import');
 assert.equal(boundaryViolation(edge(facade,composition)),null);
 for(const source of [feature,shared,platform,adapter,src+'pages/index.tsx'])assert.equal(boundaryViolation(edge(source,composition)),'academy-composition-import',source);
 assert.equal(boundaryViolation(edge(facade,src+'app/private.ts')),'academy-composition-import');
 assert.equal(boundaryViolation(edge(composition,adapter)),null);
 assert.equal(boundaryViolation(edge(shared,core)),null);
 for(const target of [feature,platform,facade,adapter,version])assert.equal(boundaryViolation(edge(shared,target)),'academy-shared-import',target);
 assert.equal(boundaryViolation(edge(platform,core)),null);
 for(const target of [feature,shared,facade,adapter,version])assert.equal(boundaryViolation(edge(platform,target)),'academy-platform-import',target);
});
test('tracked repository respects import ownership policy',()=>{
 const report=inventory();
 assert.deepEqual(report.diagnostics,[]);
 assert.deepEqual(report.skipped,[]);
 assert.deepEqual(boundaryViolations(report.edges),[]);
 // The retired single-course compatibility module must not regain consumers.
 assert.deepEqual(report.edges.filter(edge=>edge.target==='apps/academy/src/curriculum/catalog.ts'),[],'legacy catalog still has tracked module consumers');
 assert.ok(!report.edges.some(edge=>edge.target==='apps/academy/src/curriculum/roadmap-profile.json'),'retired roadmap path still has a consumer');
});

test('curriculum directory contains no tracked implementation or retired catalog file references',()=>{
 const root=new URL('../../../../',import.meta.url);
 const tracked=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(path=>path&&existsSync(new URL(path,root)));
 assert.deepEqual(tracked.filter(path=>path.startsWith('apps/academy/src/curriculum/')),[],'curriculum is generated-only');
 assert.equal(existsSync(new URL('apps/academy/src/curriculum/catalog.ts',root)),false);
 const retired=/(?:^|[^\w-])curriculum\/catalog(?:\.ts)?(?=$|[^\w./-])/;
 const own='apps/academy/scripts/architecture/architecture-policy.test.mjs';
 const stale=tracked.filter(path=>path!==own&&/\.(?:[cm]?[jt]s|[jt]sx|mdx|json|ya?ml|sh|toml)$/.test(path)&&retired.test(readFileSync(new URL(path,root),'utf8')));
 assert.deepEqual(stale,[],'retired catalog path remains in executable source or configuration');
});
