// Repository-level source contract, runnable with Documentation dependencies only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,lstatSync,existsSync,realpathSync} from 'node:fs';
import {resolve,dirname,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const appRoot=kind=>resolve(root,'apps',kind);
const within=(base,path)=>{const r=relative(base,path);return !isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep);};
const ignored=new Set(['node_modules','build','dist','.docusaurus','.cache','coverage','generated','test-results','playwright-report']);
function sources(dir){
 const result=[];
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  if(ignored.has(entry.name)||entry.name.startsWith('.'))continue;
  const file=resolve(dir,entry.name);
  assert.ok(!entry.isSymbolicLink(),'Unexpected symlink in application: '+file);
  if(entry.isDirectory())result.push(...sources(file));
  else if(entry.isFile()&&/\.(?:[cm]?[jt]s|[jt]sx|css)$/.test(file))result.push(file);
 }
 return result;
}
function edges(source,file,{strict=false}={}){
 if(file.endsWith('.css'))return [...source.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/g)].map(m=>m[1]);
 const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
 assert.equal(ast.parseDiagnostics.length,0,file+' parse error');
 const result=[];
 function add(node){
  if(node&&ts.isStringLiteralLike(node))result.push(node.text);
  else if(strict)assert.fail(file+' nonliteral runtime module specifier');
 }
 function walk(node){
  if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node)){
   if(node.moduleSpecifier)add(node.moduleSpecifier);
  }else if(ts.isImportEqualsDeclaration(node)&&ts.isExternalModuleReference(node.moduleReference))add(node.moduleReference.expression);
  else if(ts.isImportTypeNode(node)&&ts.isLiteralTypeNode(node.argument))add(node.argument.literal);
  else if(ts.isCallExpression(node)){
   const fn=node.expression;
   if(fn.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(fn)&&fn.text==='require')||
    (ts.isPropertyAccessExpression(fn)&&ts.isIdentifier(fn.expression)&&fn.expression.text==='require'&&fn.name.text==='resolve'))add(node.arguments[0]);
  }
  ts.forEachChild(node,walk);
 }
 walk(ast);
 return result;
}
// Include current manifest identities and the historical names as forbidden app imports.
const applicationNames=new Set(['babylon-js-ai-academy','babylon-js-ai-documentation',...['academy','documentation'].map(kind=>json(resolve(appRoot(kind),'package.json')).name)]);
const isApplicationPackage=spec=>[...applicationNames].some(name=>spec===name||spec.startsWith(name+'/'));
function checkEdge(kind,file,spec){
 const own=appRoot(kind),other=appRoot(kind==='academy'?'documentation':'academy');
 assert.ok(!isApplicationPackage(spec),file+' application package import: '+spec);
 assert.ok(!/^apps\/(?:academy|documentation)(?:\/|$)/.test(spec),file+' repository application alias: '+spec);
 if(kind==='documentation')assert.ok(!/^@babylonjs\//.test(spec),file+' Babylon runtime import: '+spec);
 const local=spec.startsWith('.')?resolve(dirname(file),spec):spec.startsWith('@site/')?resolve(own,spec.slice(6)):isAbsolute(spec)?resolve(spec):null;
 if(!local)return;
 assert.ok(!within(other,local),file+' cross-application import: '+spec);
 const deploymentConfig=resolve(root,'scripts/platform/deployment.cjs');
 const buildConfigEdge=local===deploymentConfig&&(
  (file===resolve(own,'docusaurus.config.ts')&&spec==='../../scripts/platform/deployment.cjs')||
  (file===resolve(own,'scripts/check-build.mjs')&&spec==='../../../scripts/platform/deployment.cjs')
 );
 if(kind==='documentation')assert.ok(within(own,local)||buildConfigEdge,file+' Documentation module escapes application: '+spec);
 if(existsSync(local))assert.ok(!within(other,realpathSync(local)),file+' resolved cross-application import: '+spec);
}
function json(file){return JSON.parse(readFileSync(file,'utf8'));}
test('applications own their manifests, lockfiles, configs and static module graphs',()=>{
 for(const kind of ['academy','documentation']){
  const dir=appRoot(kind);
  for(const name of ['package.json','package-lock.json','docusaurus.config.ts','tsconfig.json'])assert.ok(lstatSync(resolve(dir,name)).isFile(),kind+' missing '+name);
  const pkg=json(resolve(dir,'package.json')),lock=json(resolve(dir,'package-lock.json'));
  assert.equal(pkg.private,true);assert.equal(lock.lockfileVersion,3);
  assert.equal(lock.name,pkg.name);
  assert.equal(lock.packages[''].name,pkg.name);
  assert.equal(pkg.name,kind==='academy'?'3d-academy-learning':'3d-academy-documentation');
  for(const group of ['dependencies','devDependencies']){
   assert.deepEqual(lock.packages[''][group]??{},pkg[group]??{},kind+' manifest/lock mismatch');
   for(const [name,version] of Object.entries(pkg[group]??{})){
    assert.match(version,/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/,kind+' unpinned or local dependency: '+name);
    assert.ok(!isApplicationPackage(name),'Application package dependency');
   }
  }
  for(const [name,entry] of Object.entries(lock.packages)){
   if(!name)continue;
   assert.ok(!entry.link&&typeof entry.integrity==='string'&&entry.integrity.length,kind+' non-registry lock entry '+name);
   if(kind==='documentation')assert.ok(!/(?:^|\/)node_modules\/@babylonjs\//.test(name),'Babylon package in Documentation lock: '+name);
  }
  const config=readFileSync(resolve(dir,'docusaurus.config.ts'),'utf8');
  assert.match(config,kind==='academy'?/baseUrl:\s*deployment\.previewBasePath\s*,/:/baseUrl:\s*deployment\.previewDocumentationBasePath\s*,/);
  assert.match(config,/import \{ deployment \} from '\.\.\/\.\.\/scripts\/platform\/deployment\.cjs';/);
  if(kind==='academy'){
   // Academy derives docs options from the canonical course directory.
   // Assert wiring without importing Academy or its dependencies at runtime.
   const descriptor=json(resolve(root,'courses/babylon/course.json'));
   assert.equal(descriptor.id,'babylon');
   assert.equal(descriptor.curriculumRoot,'courses/babylon/curriculum');
   assert.doesNotMatch(config,/courses\/[^/'"]+\/course\.json/);
   assert.match(config,/import \{ courseRegistrations \} from '\.\/course-registration\.mjs';/);
   assert.match(config,/import \{ loadCourseDocsConfiguration \} from '\.\/course-docs-config\.mjs';/);
   assert.match(config,/loadCourseDocsConfiguration\(courseRegistrations,deployment\.repositoryUrl\)/);
   const loaderFile=resolve(dir,'course-docs-config.mjs');
   const loader=readFileSync(loaderFile,'utf8');
   assert.deepEqual(edges(loader,loaderFile),['../../courses/load.mjs','./course-registration.mjs']);
   assert.match(loader,/import \{loadCourseDirectory\} from '\.\.\/\.\.\/courses\/load\.mjs';/);
   assert.match(loader,/buildCourseDocsConfiguration\(\[\.\.\.loadCourseDirectory\(root\)\.values\(\)\],registrations,repositoryUrl\)/);
   assert.match(config,/plugins:\s*\[\s*\.\.\.additionalDocsPlugins,/);
   assert.match(config,/docs:\s*defaultDocs\s*,/);
   const registration=readFileSync(resolve(dir,'course-registration.mjs'),'utf8');
   assert.match(registration,/buildCourseDocsOptions\(byId\.get\('babylon'\),classic,repositoryUrl\)/);
   assert.match(registration,/buildCourseDocsOptions\(course,registry\.get\(course\.id\),repositoryUrl\)/);
   assert.match(registration,/path:\s*'\.\.\/\.\.\/'\s*\+\s*course\.curriculumRoot/);
   assert.match(registration,/course\.curriculumRoot\.startsWith\('courses\/'\+course\.id\+'\/'\)/);
  }else assert.match(config,/path:\s*['"]\.\.\/\.\.\/docs['"]/);
  assert.doesNotMatch(config,kind==='academy'?/path:\s*['"]\.\.\/\.\.\/docs['"]/:/path:\s*['"]\.\.\/\.\.\/(?:curriculum|courses\/[^/'"]+\/curriculum)['"]/);
  const files=sources(dir);
  assert.ok(files.some(f=>within(resolve(dir,'src'),f)),kind+' has no source files');
  for(const file of files)for(const edge of edges(readFileSync(file,'utf8'),file,{strict:within(resolve(dir,'src'),file)}))checkEdge(kind,file,edge);
 }
});
test('module scanner detects multiline, type-only, re-export, dynamic import and require.resolve',()=>{
 const source="import type {\n X } from './a'; export {x} from './b'; type Z=import('./c').Z; const d=import('./d'); require('./e'); require.resolve('./f');";
 assert.deepEqual(edges(source,'fixture.ts',{strict:true}),['./a','./b','./c','./d','./e','./f']);
 assert.throws(()=>edges('import(variable)','fixture.ts',{strict:true}),/nonliteral/);
 assert.deepEqual(edges('@import url("../shared.css");','fixture.css'),['../shared.css']);
});
test('cross-app paths, aliases and technical runtime dependencies are rejected',()=>{
 const a=resolve(appRoot('academy'),'src','fixture.ts'),d=resolve(appRoot('documentation'),'src','fixture.ts');
 assert.throws(()=>checkEdge('academy',a,'../../documentation/src/x'),/cross-application/);
 assert.throws(()=>checkEdge('documentation',d,'@site/../academy/src/x'),/cross-application/);
 assert.throws(()=>checkEdge('documentation',d,'../../../courses/babylon/laboratories/x'),/escapes application/);
 assert.throws(()=>checkEdge('documentation',d,'../../../courses/babylon/examples/first-scene/src/world'),/escapes application/);
 assert.throws(()=>checkEdge('documentation',d,'../../../packages/learning-core/core.mjs'),/escapes application/);
 assert.throws(()=>checkEdge('documentation',d,'@babylonjs/core/Meshes/mesh'),/Babylon runtime/);
 for(const name of applicationNames)for(const spec of [name,name+'/src/index']){
  assert.throws(()=>checkEdge('academy',a,spec),/application package import/);
  assert.throws(()=>checkEdge('documentation',d,spec),/application package import/);
 }
 assert.doesNotThrow(()=>checkEdge('academy',a,'3d-academy-learning-tools'));
 assert.doesNotThrow(()=>checkEdge('academy',a,'../../../packages/learning-core/core.mjs'));
 assert.doesNotThrow(()=>checkEdge('documentation',d,'./local'));
 assert.doesNotThrow(()=>checkEdge('documentation',resolve(appRoot('documentation'),'docusaurus.config.ts'),'../../scripts/platform/deployment.cjs'));
 assert.throws(()=>checkEdge('documentation',d,'../../../scripts/platform/deployment.cjs'),/escapes application/);
 assert.doesNotThrow(()=>checkEdge('documentation',resolve(appRoot('documentation'),'scripts/check-build.mjs'),'../../../scripts/platform/deployment.cjs'));
 assert.throws(()=>checkEdge('documentation',resolve(appRoot('documentation'),'scripts/fixture.mjs'),'../../../scripts/platform/deployment.cjs'),/escapes application/);
 assert.throws(()=>checkEdge('documentation',resolve(appRoot('documentation'),'docusaurus.config.ts'),'../../scripts/platform/migration-inventory.mjs'),/escapes application/);
});
