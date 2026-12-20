import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync,statSync,realpathSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

const root=fileURLToPath(new URL('../../../../',import.meta.url));
const inside=(base,file)=>{const r=relative(base,file);return r!==''&&!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep);};
const sources=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
 const file=resolve(dir,e.name);
 if(e.isDirectory())return ['node_modules','dist','build','.git'].includes(e.name)?[]:sources(file);
 return e.isFile()&&/\.(?:[cm]?[jt]s|[jt]sx)$/.test(file)?[file]:[];
});
const hostNames=new Set(['window','document','navigator','localStorage','sessionStorage','requestAnimationFrame','cancelAnimationFrame','HTMLCanvasElement','WebGLRenderingContext','WebGL2RenderingContext','globalThis','fetch','XMLHttpRequest','process','Buffer','setTimeout','setInterval']);
function inspect(source,filename,pure=false){
 const ast=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true);
 assert.equal(ast.parseDiagnostics.length,0,filename+' parse error');
 const edges=[],typeOnly=[],host=[];
 const add=(node,isTypeOnly=false)=>{
  assert.ok(node&&ts.isStringLiteralLike(node),filename+' nonliteral module specifier');
  edges.push(node.text);typeOnly.push(isTypeOnly);
 };
 function visit(n){
  if(ts.isImportDeclaration(n))add(n.moduleSpecifier,!!n.importClause?.isTypeOnly);
  else if(ts.isExportDeclaration(n)&&n.moduleSpecifier)add(n.moduleSpecifier,n.isTypeOnly);
  else if(ts.isImportEqualsDeclaration(n)&&ts.isExternalModuleReference(n.moduleReference))add(n.moduleReference.expression,n.isTypeOnly);
  else if(ts.isImportTypeNode(n)){assert.ok(ts.isLiteralTypeNode(n.argument),filename+' nonliteral import type');add(n.argument.literal,true);}
  else if(ts.isCallExpression(n)&&(n.expression.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(n.expression)&&n.expression.text==='require')))add(n.arguments[0]);
  if(pure&&ts.isIdentifier(n)&&hostNames.has(n.text))host.push(n.text);
  ts.forEachChild(n,visit);
 }
 visit(ast);
 return {edges,typeOnly,host};
}
function localTarget(file,specifier,boundary){
 assert.ok(specifier.startsWith('./')||specifier.startsWith('../'),file+' nonlocal dependency '+specifier);
 const start=resolve(dirname(file),specifier);
 const target=[start,...['.ts','.tsx','.mts','.js','.mjs','.css','/index.ts','/index.mjs'].map(ext=>start+ext)]
  .find(p=>existsSync(p)&&statSync(p).isFile());
 assert.ok(target,file+' unresolved local import '+specifier);
 const real=realpathSync(target);
 assert.ok(inside(realpathSync(boundary),real),file+' dependency escapes boundary: '+specifier);
 return real;
}
const coreSharedTypes=['packages/learning-core/core.mjs','packages/learning-core/navigation.mjs'].map(path=>resolve(root,path));
function sharedTypeImport(file,name,isTypeOnly,allowed){
 const candidate=resolve(dirname(file),name);
 if(!allowed.includes(candidate))return false;
 assert.ok(isTypeOnly,file+' runtime import through shared type contract: '+name);
 assert.equal(localTarget(file,name,root),realpathSync(candidate));
 return true;
}
function graphCheck(files,boundary,{pure=false,external=[],sharedTypes=[]}={}){
 const edges=new Map();
 for(const file of files){
  const {edges:imports,typeOnly,host}=inspect(readFileSync(file,'utf8'),file,pure);
  assert.deepEqual(host,[],file+' host identifier in pure model');
  const links=[];
  for(const [index,name] of imports.entries()){
   if(sharedTypeImport(file,name,typeOnly[index],sharedTypes))continue;
   if(external.some(pkg=>name===pkg||name.startsWith(pkg+'/')))continue;
   const target=localTarget(file,name,boundary);
   if(/\.(?:[cm]?[jt]s|[jt]sx)$/.test(target)){
    assert.ok(files.includes(target),file+' module outside audited source set '+target);
    links.push(target);
   }
  }
  edges.set(file,links);
 }
 const active=new Set(),done=new Set();
 function visit(file){
  assert.ok(!active.has(file),'Cyclic dependency: '+file);
  if(done.has(file))return;
  active.add(file);for(const next of edges.get(file)||[])visit(next);
  active.delete(file);done.add(file);
 }
 for(const file of files)visit(file);
}
test('canonical lab model dependencies remain pure and acyclic',()=>{
 const dir=resolve(root,'courses/babylon/laboratories'),files=sources(dir);
 assert.ok(files.length>0);
 graphCheck(files,dir,{pure:true});
});
test('curriculum pure core and node loader remain separate',()=>{
 const dir=resolve(root,'packages/learning-core'),core=['core.mjs','core.d.mts','search.mjs','search.d.mts','assessment.mjs','assessment.d.mts','navigation.mjs','navigation.d.mts','snapshot.mjs','snapshot.d.mts'].map(n=>resolve(dir,n));
 graphCheck(core,dir,{pure:true});
 graphCheck([...core,resolve(dir,'load.mjs')],dir,{external:['node:fs']});
});
test('Academy core contains only pure, acyclic platform models',()=>{
 const dir=resolve(root,'apps/academy/src/core'),files=sources(dir);
 assert.ok(files.length>0);
 graphCheck(files,dir,{pure:true,sharedTypes:coreSharedTypes});
 for(const name of ['catalogPresentation.ts','courseRouteScope.ts','progress.ts','sidebarProgress.ts','catalogDisplay.ts','learningResume.ts','courseNavModel.ts','learningVersion.ts']){
  assert.ok(existsSync(resolve(dir,name)),name);
  assert.equal(existsSync(resolve(root,'apps/academy/src/curriculum',name)),false,name+' duplicate implementation');
 }
});
test('core shared type exceptions cannot introduce runtime or private imports',()=>{
 const file=resolve(root,'apps/academy/src/core/learningResume.ts');
 const name='../../../../packages/learning-core/core.mjs';
 const check=source=>{
  const {edges,typeOnly}=inspect(source,file);
  for(const [index,edge] of edges.entries()){
   assert.ok(sharedTypeImport(file,edge,typeOnly[index],coreSharedTypes),'unapproved shared type import');
  }
 };
 check(`import type { Lesson } from '${name}'; export type { Lesson } from '${name}'; type L=import('${name}').Lesson;`);
 for(const source of [
  `import { createCatalog } from '${name}'`,
  `import { type Lesson, createCatalog } from '${name}'`,
  `import '${name}'`,
  `export * from '${name}'`,
  `import('${name}')`,
  `require('${name}')`,
 ])assert.throws(()=>check(source),/runtime import/);
 for(const privatePath of ['../../../../packages/learning-core/load.mjs','../../../../packages/learning-core/internal.mjs','../integrations/courseContextModel.ts','react']){
  assert.throws(()=>check(`import type { X } from '${privatePath}'`),/unapproved shared type import/);
 }
});
test('progress hook delegates browser access to the platform adapter',()=>{
 const dir=resolve(root,'apps/academy/src/features/progress');
 const hook=resolve(dir,'useCourseProgress.ts');
 const {edges,host}=inspect(readFileSync(hook,'utf8'),hook,true);
 assert.deepEqual(host,[]);
 assert.deepEqual(edges,['react','../../core/progress','../../platform/progressStore','../../platform/progressBrowser']);
 const routeHook=resolve(dir,'useProgress.ts');
 const route=inspect(readFileSync(routeHook,'utf8'),routeHook,true);
 assert.deepEqual(route.host,[]);
 assert.deepEqual(route.edges,['../../integrations/useCourseContext','./useCourseProgress']);
 assert.equal(existsSync(resolve(root,'apps/academy/src/curriculum/useProgress.ts')),false);
 assert.equal(existsSync(resolve(root,'apps/academy/src/curriculum/progressStore.ts')),false);
 const browser=resolve(root,'apps/academy/src/platform/progressBrowser.ts');
 assert.deepEqual(inspect(readFileSync(browser,'utf8'),browser).edges,['./progressStore.ts']);
});
test('course directory progress is owned by the progress feature and stays lazy',()=>{
 const dir=resolve(root,'apps/academy/src');
 const feature=resolve(dir,'features/progress');
 const card=resolve(feature,'CourseCardProgress.tsx'),slot=resolve(feature,'CourseProgressSlot.tsx'),status=resolve(feature,'CourseProgressStatus.tsx');
 assert.deepEqual(inspect(readFileSync(card,'utf8'),card).edges,[
  '@docusaurus/Link','../../integrations/useCourseContext','./useCourseProgress','../../core/learningResume','../../integrations/courseContextModel','./CourseProgressStatus','./CourseCardProgress.module.css',
 ]);
 const lazy=inspect(readFileSync(slot,'utf8'),slot);
 assert.deepEqual(lazy.edges,['react','./CourseProgressStatus','./CourseCardProgress','./CourseCardProgress']);
 assert.deepEqual(lazy.typeOnly,[false,false,true,false]);
 const ast=ts.createSourceFile(slot,readFileSync(slot,'utf8'),ts.ScriptTarget.Latest,true);
 let lazyCalls=0;
 function visit(n){
  if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword&&n.arguments[0]?.text==='./CourseCardProgress')lazyCalls++;
  ts.forEachChild(n,visit);
 }
 visit(ast);
 assert.equal(lazyCalls,1);
 assert.deepEqual(inspect(readFileSync(status,'utf8'),status).edges,['./CourseCardProgress.module.css']);
 assert.equal(localTarget(card,'./CourseCardProgress.module.css',dir),resolve(feature,'CourseCardProgress.module.css'));
 assert.equal(localTarget(status,'./CourseCardProgress.module.css',dir),resolve(feature,'CourseCardProgress.module.css'));
 const directory=resolve(dir,'components/platform/CourseDirectoryCards.tsx');
 assert.deepEqual(inspect(readFileSync(directory,'utf8'),directory).edges,['@docusaurus/Link','../../features/progress/CourseProgressSlot','./CourseDirectoryCards.module.css']);
 assert.equal(localTarget(directory,'./CourseDirectoryCards.module.css',dir),resolve(dir,'components/platform/CourseDirectoryCards.module.css'));
 for(const file of [card,slot,status]){
  assert.equal(existsSync(resolve(dir,'components/platform',file.split(sep).at(-1))),false);
 }
});
test('catalog and version views do not import course data or single-course state',()=>{
 const dir=resolve(root,'apps/academy/src');
 for(const name of ['features/catalog/LevelCatalogView.tsx','shared/LearningVersionView.tsx']){
  const file=resolve(dir,name),source=readFileSync(file,'utf8'),{edges}=inspect(source,file);
  assert.ok(edges.every(edge=>!/(?:courses\/|curriculum\/catalog$|(?:features\/)?progress\/use(?:Course)?Progress|LearningVersion$|generated)/.test(edge)),name+' course-specific dependency');
  assert.doesNotMatch(source,/Babylon|Lunar Outpost|Vector3|data-babylon-version/);
 }
});
test('shared presentation is independent of route context and course composition',()=>{
 const dir=resolve(root,'apps/academy/src');
 const file=resolve(dir,'shared/LearningVersionView.tsx');
 const {edges,typeOnly}=inspect(readFileSync(file,'utf8'),file);
 assert.deepEqual(edges,['@docusaurus/Link','../core/learningVersion','./LearningVersionView.module.css']);
 assert.deepEqual(typeOnly,[false,true,false]);
 assert.equal(localTarget(file,edges[1],dir),resolve(dir,'core/learningVersion.ts'));
 assert.equal(localTarget(file,edges[2],dir),resolve(dir,'shared/LearningVersionView.module.css'));
 assert.equal(existsSync(resolve(dir,'components/education/LearningVersionView.tsx')),false);
 const entry=resolve(dir,'components/education/LearningVersion.tsx');
 assert.ok(inspect(readFileSync(entry,'utf8'),entry).edges.includes('../../shared/LearningVersionView'));
});
test('catalog route adapter and view have explicit feature ownership',()=>{
 const dir=resolve(root,'apps/academy/src');
 const page=resolve(dir,'features/catalog/LevelCatalogPage.tsx');
 const view=resolve(dir,'features/catalog/LevelCatalogView.tsx');
 assert.deepEqual(inspect(readFileSync(page,'utf8'),page).edges,[
  '../../integrations/useCourseContext','../progress/useProgress','../../components/education/LearningVersion','./LevelCatalogView',
 ]);
 const {edges}=inspect(readFileSync(view,'utf8'),view);
 for(const name of edges){
  if(name==='react'||name.startsWith('@theme/')||name.startsWith('@docusaurus/'))continue;
  const target=localTarget(view,name,root);
  assert.ok(inside(resolve(dir,'core'),target)||[
   'packages/learning-core/navigation.mjs','packages/learning-core/search.mjs','packages/learning-core/core.mjs',
  ].some(entry=>target===resolve(root,entry)),view+' unexpected dependency '+name);
 }
 for(const name of ['LevelCatalogPage.tsx','LevelCatalogView.tsx']){
  assert.equal(existsSync(resolve(dir,'components/education',name)),false);
 }
 const plugin=readFileSync(resolve(root,'apps/academy/plugins/curriculum-routes.cjs'),'utf8');
 assert.ok(plugin.includes('@site/src/features/catalog/LevelCatalogPage.tsx'));
 assert.ok(!plugin.includes('@site/src/components/education/LevelCatalogPage.tsx'));
});
test('generic lesson adapters resolve course context rather than importing a selected catalog',()=>{
 const dir=resolve(root,'apps/academy/src');
 for(const name of ['features/navigation/LessonNavigation.tsx','components/education/LessonPrerequisites.tsx','components/education/LessonProgress.tsx','components/education/LearningVersion.tsx','features/catalog/LevelCatalogPage.tsx']){
  const file=resolve(dir,name),{edges}=inspect(readFileSync(file,'utf8'),file);
  assert.ok(edges.some(edge=>edge.endsWith('/useCourseContext')),name);
  assert.ok(edges.every(edge=>!/(?:courses\/babylon|curriculum\/catalog$|generated)/.test(edge)),name);
 }
 const file=resolve(root,'apps/academy/src/integrations/courseContextModel.ts');
 assert.ok(inspect(readFileSync(file,'utf8'),file).edges.every(edge=>!/(?:generated|babylon|useProgress|react|docusaurus)/i.test(edge)));
});
test('course context registry and generic hooks do not import course-specific composition data directly',()=>{
 const dir=resolve(root,'apps/academy/src/integrations');
 const registry=resolve(dir,'courseContextRegistry.ts'),hook=resolve(dir,'useCourseContext.ts');
 const model=inspect(readFileSync(registry,'utf8'),registry,true);
 assert.deepEqual(model.host,[]);
 assert.ok(model.edges.every(edge=>!/(?:generated|babylon|useProgress|react|docusaurus)/i.test(edge)));
 const edges=inspect(readFileSync(hook,'utf8'),hook).edges;
 assert.ok(edges.includes('../app/courseComposition'));
 assert.ok(edges.every(edge=>!/(?:generated|babylon|courses\/)/i.test(edge)));
});
test('shared course integration contracts are pure and have explicit public dependencies',()=>{
 const dir=resolve(root,'apps/academy/src/integrations');
 const contracts={
  'courseRoutes.ts':['../../../../courses/course-core.mjs','../../../../packages/learning-core/navigation.mjs'],
  'courseContextModel.ts':['../../../../courses/course-core.mjs','../../../../packages/learning-core/snapshot.mjs','../../../../packages/learning-core/search.mjs','./courseRoutes.ts','../core/catalogPresentation.ts','../../../../packages/learning-core/core.mjs','../../../../packages/learning-core/navigation.mjs','../core/learningVersion.ts'],
  'courseContextRegistry.ts':['../../../../courses/course-core.mjs','../core/courseRouteScope.ts','./courseContextModel.ts'],
 };
 for(const [name,expected] of Object.entries(contracts)){
  const file=resolve(dir,name);
  const {edges,host}=inspect(readFileSync(file,'utf8'),file,true);
  assert.deepEqual(host,[],name);
  assert.deepEqual(edges,expected,name);
  for(const edge of edges)localTarget(file,edge,root);
  assert.equal(existsSync(resolve(dir,'../curriculum',name)),false,name+' duplicate implementation');
 }
 const hook=resolve(dir,'./useCourseContext.ts');
 assert.deepEqual(inspect(readFileSync(hook,'utf8'),hook).edges,['@docusaurus/router','@docusaurus/useDocusaurusContext','../app/courseComposition','./courseContextModel']);
 assert.equal(existsSync(resolve(dir,'../curriculum/useCourseContext.ts')),false);
});
test('application composition and Babylon integration are explicit',()=>{
 const dir=resolve(root,'apps/academy/src');
 const composition=resolve(dir,'app/courseComposition.ts');
 const adapter=resolve(dir,'integrations/babylonCourse.ts');
 assert.deepEqual(inspect(readFileSync(composition,'utf8'),composition).edges,[
  '../../course-registration.mjs','../integrations/babylonCourse','../integrations/engineCourse','../integrations/courseContextRegistry',
 ]);
 assert.deepEqual(inspect(readFileSync(adapter,'utf8'),adapter).edges,[
  '../../../../courses/babylon/course.json','../curriculum/generated/courses/babylon.json',
  '../../../../courses/babylon/presentation.json','../../../../courses/babylon/learning-versions.json','./courseContextModel','../core/learningVersion',
 ]);
 for(const name of ['courseComposition.ts','babylonCourse.ts','engineCourse.ts'])assert.equal(existsSync(resolve(dir,'curriculum',name)),false);
 const fixture=readFileSync(resolve(root,'apps/academy/scripts/multi-course-build.mjs'),'utf8');
 assert.ok(fixture.includes('apps/academy/src/app/courseComposition.ts'));
 assert.ok(fixture.includes('apps/academy/src/integrations/fixtureCourse.ts'));
});
test('lesson navigation has explicit feature ownership and keeps the MDX progress entry',()=>{
 const dir=resolve(root,'apps/academy/src');
 const feature=resolve(dir,'features/navigation/LessonNavigation.tsx');
 const {edges}=inspect(readFileSync(feature,'utf8'),feature);
 assert.deepEqual(edges,[
  '@docusaurus/Link','../../integrations/useCourseContext',
  '../../../../../packages/learning-core/navigation.mjs','../../../../../packages/learning-core/core.mjs','./LessonNavigation.module.css',
 ]);
 assert.equal(localTarget(feature,'./LessonNavigation.module.css',dir),resolve(dir,'features/navigation/LessonNavigation.module.css'));
 const entry=resolve(dir,'components/education/LessonProgress.tsx');
 assert.ok(inspect(readFileSync(entry,'utf8'),entry).edges.includes('../../features/navigation/LessonNavigation'));
 assert.equal(existsSync(resolve(dir,'components/education/LessonNavigation.tsx')),false);
 const navbar=resolve(dir,'theme/NavbarItem/CourseNavbarItems.tsx');
 assert.ok(inspect(readFileSync(navbar,'utf8'),navbar).edges.includes('../../core/courseNavModel'));
});
test('sidebar factory has no implicit generated catalog or selected course',()=>{
 const file=resolve(root,'apps/academy/src/platform/createCourseSidebar.ts');
 const source=readFileSync(file,'utf8'),{edges}=inspect(source,file);
 assert.ok(edges.every(edge=>!/(?:generated|babylon|useProgress)/i.test(edge)));
 assert.doesNotMatch(source,/['"]babylon['"]/);
 assert.deepEqual(edges,['@docusaurus/plugin-content-docs','../../../../packages/learning-core/core.mjs','../../../../courses/course-core.mjs']);
 assert.equal(existsSync(resolve(root,'apps/academy/src/curriculum/createCourseSidebar.ts')),false);
 for(const path of ['apps/academy/sidebars.ts','apps/academy/scripts/multi-course-build.mjs']){
  const adapter=readFileSync(resolve(root,path),'utf8');
  assert.ok(adapter.includes('src/platform/createCourseSidebar'),path);
  assert.ok(!adapter.includes('src/curriculum/createCourseSidebar'),path);
 }
});
test('shared laboratory lifecycle is pure and course runtime has explicit dependencies',()=>{
 const shared=resolve(root,'packages/laboratory-core');
 graphCheck(sources(shared),shared,{pure:true});
 const runtime=resolve(root,'courses/babylon/runtime');
 const canvas=resolve(runtime,'SceneCanvas.tsx'),contract=resolve(runtime,'sceneContract.ts');
 assert.deepEqual(inspect(readFileSync(canvas,'utf8'),canvas).edges,[
  'react','@babylonjs/core','./sceneContract',
  '../../../packages/laboratory-core/renderGate','../../../packages/laboratory-core/cleanupScope',
  '@babylonjs/core/Engines/engine',
 ]);
 assert.deepEqual(inspect(readFileSync(contract,'utf8'),contract).edges,['@babylonjs/core']);
 assert.equal(existsSync(resolve(root,'apps/academy/src/components/laboratory')),false);
});
test('canonical Babylon scene factories depend only on course models, reference and contract',()=>{
 const course=resolve(root,'courses/babylon'),dir=resolve(course,'runtime/scenes');
 const files=sources(dir);
 assert.equal(files.length,12);
 for(const file of files){
  const edges=inspect(readFileSync(file,'utf8'),file).edges;
  assert.ok(edges.includes('../../sceneContract'),file);
  for(const name of edges){
   if(name==='@babylonjs/core'||name.startsWith('@babylonjs/core/'))continue;
   assert.ok(name==='../../sceneContract'||name.startsWith('../../../laboratories/')||name==='../../../examples/first-scene/src/world',file+' unexpected dependency '+name);
   localTarget(file,name,course);
  }

 }
});
test('course demonstration components have no application-owned imports or eager Babylon imports',()=>{
 const course=resolve(root,'courses/babylon'),dir=resolve(course,'runtime/demonstrations'),runtime=resolve(course,'runtime');
 const files=sources(dir);
 assert.equal(files.length,24);
 for(const file of files){
  const source=readFileSync(file,'utf8'),edges=inspect(source,file).edges;
  assert.ok(edges.includes('../../LabIdentity'),file);
  for(const name of edges){
   if(name==='react')continue;
   assert.ok(name==='../../LabIdentity'||name==='../../SceneCanvas'||name.startsWith('../../scenes/')||name.startsWith('../../../laboratories/')||name.startsWith('../../../examples/lunar-outpost/src/'),file+' unexpected dependency '+name);
   localTarget(file,name,course);
  }
  for(const match of source.matchAll(/from ['"]\.\.\/\.\.\/scenes\/[^'"]+['"]/g)){
   const line=source.slice(source.lastIndexOf('\n',match.index)+1,match.index);
   assert.ok(line.startsWith('import type '),file+' eager scene dependency');
  }

 }
 const identity=resolve(runtime,'LabIdentity.tsx');
 assert.deepEqual(inspect(readFileSync(identity,'utf8'),identity).edges,['../learning-versions.json']);
 assert.equal(localTarget(identity,'../learning-versions.json',course),resolve(course,'learning-versions.json'));
 assert.equal(existsSync(resolve(root,'apps/academy/release/learning-versions.json')),false);
});
test('course-owned SVG illustrations are isolated from applications and WebGL',()=>{
 const dir=resolve(root,'courses/babylon/assets/illustrations'),files=sources(dir);
 assert.equal(files.length,4);
 graphCheck(files,dir);
 graphCheck([resolve(dir,'isometricModel.ts')],dir,{pure:true});

});
test('retired application and root compatibility modules are absent',()=>{
 const paths=['curriculum','apps/academy/scripts/babylon-compatibility.mjs','apps/academy/scripts/route-migration.mjs','apps/academy/src/demonstrations','apps/academy/src/runtime','apps/academy/src/components/laboratory',...['IsometricPrimitives.tsx','isometricModel.ts','OutpostPreview.tsx','WorldSpacePreview.tsx'].map(name=>'apps/academy/src/components/education/'+name)];
 for(const name of paths)assert.equal(existsSync(resolve(root,name)),false,name);
});
test('standalone examples do not depend on documentation or each other',()=>{
 for(const example of ['first-scene','lunar-outpost']){
  const dir=resolve(root,'courses/babylon/examples',example,'src');
  graphCheck(sources(dir),dir,{external:['@babylonjs/core']});
 }
});
test('known generated outputs are never tracked',()=>{
 const paths=['apps/academy/src/generated/','apps/academy/src/curriculum/generated/','apps/academy/static/project-sources/','apps/academy/static/search-index.json','apps/academy/static/search/courses/','apps/academy/static/project-search.json','apps/documentation/src/generated/','apps/documentation/static/project-sources/','apps/documentation/static/project-search.json'];
 assert.equal(execFileSync('git',['ls-files','-z','--',...paths],{cwd:root,encoding:'utf8'}),'');
});
test('module scanner detects multiline, type-only, re-export, dynamic and require edges',()=>{
 const r=inspect("import type {\n X } from 'bad'; export {x} from './b'; const d=import('./c'); const q=require('./d'); type Z=import('./e').Z; window.location;","fixture.ts",true);
 assert.deepEqual(r.edges,['bad','./b','./c','./d','./e']);
 assert.deepEqual(r.host,['window']);
 assert.throws(()=>inspect('import(variable)','fixture.ts'));
});
