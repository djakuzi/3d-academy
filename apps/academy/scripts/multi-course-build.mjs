// PF14 integrated multi-course build. Only run inside a disposable Git archive.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {classifyRuntimeChunks} from './multi-course-runtime-graph.mjs';
import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {join,dirname,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createMultiCourseFixture,fixtureCourseId,fixtureMarker} from './multi-course-fixture.mjs';

const repo=realpathSync(fileURLToPath(new URL('../../../',import.meta.url)));
const app=join(repo,'apps/academy');
assert.ok(process.env.RUNNER_TEMP&&process.env.PF14_ISOLATED_ROOT&&process.env.PF14_REPORT_DIR,'Requires isolated CI export');
const temp=realpathSync(process.env.RUNNER_TEMP);
const rel=relative(temp,repo);
assert.ok(rel&&!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep));
assert.equal(realpathSync(process.env.PF14_ISOLATED_ROOT),repo);
assert.ok(!existsSync(join(repo,'.git')),'Do not mutate a Git checkout');
assert.match(process.env.GITHUB_SHA??'',/^[a-f0-9]{40}$/);
const reportDir=process.env.PF14_REPORT_DIR;
assert.ok(!existsSync(reportDir),'Use fresh report directory');
mkdirSync(reportDir,{recursive:true});
const report={schemaVersion:1,sha:process.env.GITHUB_SHA,success:false,publicationBlocked:false};
const save=()=>writeFileSync(join(reportDir,'build.json'),JSON.stringify(report,null,2)+'\n');
// Shared infrastructure must be exercised verbatim. Only canonical registry,
// explicit adapters, fixture pages/content and publication policy may change.
const sharedInfrastructure=[
 'apps/academy/docusaurus.config.ts',
 'apps/academy/course-docs-config.mjs',
 'apps/academy/scripts/routes/route-manifest.mjs',
 'apps/academy/scripts/implemented-course-scope.mjs',
 'apps/academy/scripts/generators/generate-curriculum.mjs',
 'apps/academy/scripts/search-index.mjs',
 'apps/academy/plugins/curriculum-routes.cjs',
 'apps/academy/plugins/platform-entry-routes.cjs',
 'apps/academy/src/core/learningVersion.ts',
 'apps/academy/src/integrations/courseContextModel.ts',
 'apps/academy/src/integrations/courseContextRegistry.ts',
 'apps/academy/src/integrations/useCourseContext.ts',
 'apps/academy/src/platform/createCourseSidebar.ts',
 'apps/academy/src/features/progress/useCourseProgress.ts',
];
const hashSource=path=>createHash('sha256').update(readFileSync(join(repo,path))).digest('hex');
const sharedHashes=Object.fromEntries(sharedInfrastructure.map(path=>[path,hashSource(path)]));
function assertSharedInfrastructure(){
 for(const [path,hash] of Object.entries(sharedHashes))assert.equal(hashSource(path),hash,'Fixture changed shared infrastructure: '+path);
}
const read=path=>readFileSync(join(repo,path),'utf8');
const write=(path,content)=>{const file=join(repo,path);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,content,{flag:'wx'});};
const patch=(path,before,after)=>{
 const text=read(path);
 assert.equal(text.split(before).length,2,'Expected exactly one patch anchor: '+path);
 writeFileSync(join(repo,path),text.replace(before,after));
};
function run(command,args,env=process.env){
 const result=spawnSync(command,args,{cwd:app,stdio:'inherit',timeout:20*60*1000,env});
 if(result.error)throw result.error;
 assert.equal(result.status,0,command+' '+args.join(' ')+' failed');
}
function walk(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(join(dir,entry.name)):[join(dir,entry.name)]);
}
let fixture;
try{
 const productionIds=JSON.parse(read('courses/registry.json')).courses;
 const availableIds=productionIds.filter(id=>JSON.parse(read('courses/'+id+'/course.json')).status==='available');
 assert.deepEqual(availableIds,['babylon','engine']);
 fixture=createMultiCourseFixture();
 const id=fixtureCourseId;
 for(const courseId of [id,'future-fixture']){
  const target=join(repo,'courses',courseId);
  assert.ok(!existsSync(target));
  cpSync(join(fixture.repository,'courses',courseId),target,{recursive:true,force:false,errorOnExist:true});
 }
 const fixtureRegistry=JSON.parse(readFileSync(join(fixture.repository,'courses/registry.json'),'utf8'));
 patch('courses/registry.json',read('courses/registry.json'),JSON.stringify({
  ...fixtureRegistry,courses:[...productionIds,...fixtureRegistry.courses.filter(id=>id!=='babylon')],
 },null,2)+'\n');
 const policyPath='apps/academy/release/manifest.json';
 const policy=JSON.parse(read(policyPath));
 patch(policyPath,read(policyPath),JSON.stringify({...policy,publicationApproved:false},null,2)+'\n');
 // Only explicit composition adapters are added to the isolated export.
 patch('apps/academy/course-registration.mjs',
  "overviewComponent:'@site/src/components/courses/BabylonCourseHome.tsx'}),",
  "overviewComponent:'@site/src/components/courses/BabylonCourseHome.tsx'}),\n Object.freeze({courseId:'engine-fixture',docsPluginId:'engine-fixture',sidebarPath:'./sidebars/fixture.ts',overviewComponent:'@site/src/components/platform/PlatformEntryPage.tsx'}),");
 write('apps/academy/sidebars/fixture.ts',[
  "import snapshot from '../src/curriculum/generated/courses/engine-fixture.json';",
  "import {readCourseSnapshot} from '../../../packages/learning-core/snapshot.mjs';",
  "import {createCourseSidebar} from '../src/platform/createCourseSidebar';",
  "export default createCourseSidebar('engine-fixture',readCourseSnapshot(snapshot,'engine-fixture'));",
 ].join('\n')+'\n');
 write('apps/academy/src/integrations/fixtureCourse.ts',[
  "import descriptor from '../../../../courses/engine-fixture/course.json';",
  "import snapshot from '../curriculum/generated/courses/engine-fixture.json';",
  "import versions from '../../../../courses/engine-fixture/versions.json';",
  "import {createCourseContext} from './courseContextModel';",
  "import {selectLearningVersionEvidence} from '../core/learningVersion';",
  "const evidence=selectLearningVersionEvidence<{renderer:string;levels:string[]}>(versions.renderer,versions.history,entry=>entry.renderer);",
  "export const fixtureCourse=createCourseContext(descriptor,snapshot,{searchPlaceholder:'Search fixture',levels:{}},{version:versions.renderer,languageVersion:versions.typescript,verifiedLevels:evidence.verifiedLevels,hasEvidence:evidence.hasEvidence});",
 ].join('\n')+'\n');
 patch('apps/academy/src/app/courseComposition.ts',
  "import { babylonCourse } from '../integrations/babylonCourse';",
  "import { babylonCourse } from '../integrations/babylonCourse';\nimport {fixtureCourse} from '../integrations/fixtureCourse';");
 patch('apps/academy/src/app/courseComposition.ts',
  "[{courseId:'babylon',context:babylonCourse}, {courseId:'engine',context:engineCourse}],",
  "[{courseId:'babylon',context:babylonCourse}, {courseId:'engine',context:engineCourse},{courseId:'engine-fixture',context:fixtureCourse}],");
 for(const section of ['roadmap','versions']){
  write('apps/academy/src/pages/courses/'+id+'/'+section+'.tsx',[
   "import Layout from '@theme/Layout';",
   "import Link from '@docusaurus/Link';",
   "import {useCourseContext} from '../../../integrations/useCourseContext';",
   "import LearningVersion from '../../../components/education/LearningVersion';",
   "export default function FixtureSection(){const course=useCourseContext('engine-fixture');return <Layout title={'Fixture "+section+"'}><main className=\"academy-shell\"><h1>Fixture "+section+"</h1><LearningVersion/><Link to={course.routes.level('beginner')}>Beginner</Link></main></Layout>;}",
  ].join('\n')+'\n');
 }
 // A test-only lazy module gives the browser acceptance a concrete unique
 // marker to track; neither Babylon nor shared components import it.
 write('apps/academy/src/components/courses/FixtureRuntime.ts',"export function runFixture(){return 'pf14runtimeuniquemarker';}\n");
 write('apps/academy/src/components/courses/FixtureRuntimeProbe.tsx',[
  "import {useState} from 'react';",
  "export default function FixtureRuntimeProbe(){const [result,setResult]=useState('');return <div><button type=\"button\" onClick={async()=>setResult((await import('./FixtureRuntime')).runFixture())}>Run fixture runtime</button><output data-fixture-runtime>{result}</output></div>;}",
 ].join('\n')+'\n');
 const {loadRegisteredCourse}=await import('../../../courses/load.mjs');
 const {lessonSource}=await import('../../../packages/learning-core/core.mjs');
 const {releaseErrors,publicationErrors,releasePolicy}=await import('./release-gate.mjs');
 const courses=['babylon',id].map(courseId=>loadRegisteredCourse(courseId));
 const second=courses[1];
 const lesson=second.curriculum.registries[0].modules[0].lessons[0];
 const lessonPath=second.descriptor.curriculumRoot+'/'+lessonSource(lesson);
 patch(lessonPath,"import LessonProgress from '@site/src/components/education/LessonProgress';","import LessonProgress from '@site/src/components/education/LessonProgress';\nimport FixtureRuntimeProbe from '@site/src/components/courses/FixtureRuntimeProbe';");
 patch(lessonPath,'<LessonProgress id="'+lesson.id+'" />','<FixtureRuntimeProbe />\n\n<LessonProgress id="'+lesson.id+'" />');
 assert.ok(releaseErrors(courses).some(error=>error.includes('Available course outside release scope')));
 assert.ok(publicationErrors(courses,releasePolicy).some(error=>error.includes('Publication not approved')));
 report.publicationBlocked=true;
 assertSharedInfrastructure();
 run('npm',['ci']);
 run('npm',['run','typecheck']);
 const graphDir=join(reportDir,'client-graph');
 run('npm',['run','build'],{...process.env,RELEASE_GRAPH_DIR:graphDir});
 const {loadRouteManifest}=await import('./routes/route-manifest.mjs');
 const {inspectBuildRoutes}=await import('./routes/check-build-routes.mjs');
 const {courseLessonRoute}=await import('../../../courses/course-core.mjs');
 const {courseSearchPath}=await import('../../../packages/learning-core/search.mjs');
 const routes=loadRouteManifest(),build=join(app,'build');
 assert.equal(routes.length,193);
 assert.equal(routes.filter(route=>route.redirectTo).length,77);
 assert.deepEqual(inspectBuildRoutes(build,routes),{missing:[],unexpected:[],count:193});
 const paths=fixture.lessonIds.map(lessonId=>courseLessonRoute(id,second.curriculum.registries[0].modules[0].lessons.find(item=>item.id===lessonId)));
 const html=path=>readFileSync(join(build,path.slice(1),'index.html'),'utf8');
 const directory=html('/courses/');
 assert.ok(directory.includes('/courses/babylon/')&&directory.includes('/courses/engine-fixture/'));
 assert.ok(html('/courses/'+id+'/').includes('Synthetic renderer'));
 for(const path of paths){
  const page=html(path);
  assert.ok(page.includes(fixtureMarker)&&page.includes('Fixture module'));
  assert.ok(page.includes('0.1.0'));
  assert.ok(!page.includes('data-babylon-version'));
 }
 const a=courses[0].curriculum.registries[0].modules[0].lessons[0];
 assert.ok(!html(courseLessonRoute('babylon',a)).includes(fixtureMarker));
 assert.ok(!existsSync(join(build,'courses/future-fixture')));
 const index=courseId=>JSON.parse(readFileSync(join(build,courseSearchPath(courseId).slice(1)),'utf8'));
 assert.equal(Object.keys(index('babylon').lessons).length,72);
 assert.deepEqual(Object.keys(index(id).lessons),fixture.lessonIds);
 assert.ok(Object.values(index(id).lessons).every(text=>text.includes(fixtureMarker)));
 assert.ok(Object.values(index('babylon').lessons).every(text=>!text.includes(fixtureMarker)));
 const chunks=walk(build).filter(path=>path.endsWith('.js')&&readFileSync(path,'utf8').includes('pf14runtimeuniquemarker'));
 assert.equal(chunks.length,1,'Expected a unique emitted fixture runtime chunk');
 report.runtimeChunk=relative(build,chunks[0]).split(sep).join('/');
 const graph=JSON.parse(readFileSync(join(graphDir,'client-modules.json'),'utf8'));
 assert.equal(graph.sha,report.sha);
 const clientAssets=walk(build).filter(file=>file.endsWith('.js')&&file!==join(build,'academy-sw.js')).map(file=>({
  file:relative(build,file).split(sep).join('/'),
  sha256:createHash('sha256').update(readFileSync(file)).digest('hex'),
 })).sort((a,b)=>a.file.localeCompare(b.file,'en'));
 assert.deepEqual(graph.assetHashes,clientAssets,'Client graph must describe the exact emitted JS');
 const classified=classifyRuntimeChunks(graph);
 assert.deepEqual(classified.fixture,[report.runtimeChunk],'Fixture marker and module graph disagree');
 report.babylonRuntimeChunks=classified.babylon;
 report.clientGraphChunks=graph.chunkCount;
 report.routes=routes.length;
 report.legacyRedirects=77;
 report.lessons={babylon:72,[id]:2};
 report.fixtureLessonPaths=paths;
 assertSharedInfrastructure();
 report.unchangedSharedInfrastructure=sharedHashes;
 report.success=true;
}catch(error){
 report.error=String(error.stack??error);
 throw error;
}finally{
 if(fixture)rmSync(fixture.workspace,{recursive:true,force:true});
 save();
}
