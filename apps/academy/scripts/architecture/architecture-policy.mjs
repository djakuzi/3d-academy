// Repository import direction policy. The observational inventory is the input,
// not a substitute for compiler/bundler checks or the existing pure-model tests.
const packageEntries={
 'learning-core':new Set(['core.mjs','core.d.mts','load.mjs','search.mjs','search.d.mts','assessment.mjs','assessment.d.mts','navigation.mjs','navigation.d.mts','snapshot.mjs','snapshot.d.mts']),
 'laboratory-core':new Set(['cleanupScope.ts','renderGate.ts']),
};
// Current explicit client adapters. Build tooling has a separate role: it
// reads canonical course inputs to generate or validate projections.
const courseClientEntries=new Map([
 ['apps/academy/src/integrations/babylonCourse.ts',new Set(['courses/babylon/course.json','courses/babylon/presentation.json','courses/babylon/learning-versions.json'])],
 ['apps/academy/src/pages/courses/babylon/versions.tsx',new Set(['courses/babylon/learning-versions.json'])],
 ['apps/academy/src/pages/courses/babylon/roadmap.tsx',new Set(['courses/babylon/roadmap-profile.json'])],
 ['apps/academy/src/integrations/engineCourse.ts',new Set(['courses/engine/course.json','courses/engine/learning-versions.json'])],
 ['apps/academy/src/pages/courses/engine/versions.tsx',new Set(['courses/engine/learning-versions.json'])],
]);
const courseDirectoryEntries=new Set(['courses/course-core.mjs','courses/course-core.d.mts']);
const lessonEntries=new Set(['LessonPrerequisites.tsx','LessonProgress.tsx','KnowledgeCheck.tsx'].map(name=>'apps/academy/src/components/education/'+name));
const owner=(path,root)=>path.startsWith(root+'/')?path.split('/')[1]:null;
const isCourse=(path)=>/^courses\/[^/]+\//.test(path);
const isLesson=(path)=>/^courses\/[^/]+\/curriculum\/.+\.mdx$/.test(path);

const academySrc='apps/academy/src/';
const routeContext=academySrc+'integrations/useCourseContext.ts';
const contextModel=academySrc+'integrations/courseContextModel.ts';
const versionEntry=academySrc+'components/education/LearningVersion.tsx';
const layer=path=>path.startsWith(academySrc)?path.slice(academySrc.length).split('/')[0]:null;

// Internal direction rules apply to resolved client source edges. Build-time
// tooling and generated projections retain their existing repository rules.
export function academyLayerViolation(edge){
 const {source,target,typeOnly}=edge;
 const from=layer(source),to=layer(target);
 if(!from||!to)return null;
 if(to==='app'&&from!=='app'&&!(source===routeContext&&target===academySrc+'app/courseComposition.ts'))return 'academy-composition-import';
 if(from==='shared'&&!['shared','core'].includes(to))return 'academy-shared-import';
 if(from==='platform'&&!['platform','core'].includes(to))return 'academy-platform-import';
 if(from==='features'){
  if(['features','core','shared','platform'].includes(to))return null;
  if(target===routeContext||(target===contextModel&&typeOnly===true)||target===versionEntry)return null;
  return 'academy-feature-import';
 }
 return null;
}

export function boundaryViolation(edge){
 const {source,target,resolution}=edge;
 const sourcePackage=owner(source,'packages');
 if(sourcePackage){
  if(resolution==='node')return source==='packages/learning-core/load.mjs'&&edge.specifier==='node:fs'?null:'shared-node-import';
  if(resolution==='external'||resolution==='framework'||resolution==='computed')return 'shared-nonlocal-import';
  if(resolution!=='tracked'||!target||owner(target,'packages')!==sourcePackage)return 'shared-package-escape';
 }
 // The tracked-path resolver is deliberately approximate, but previously
 // resolved literal local imports must not silently disappear after a move.
 if(['unresolved-local','unresolved-alias','ambiguous-local','outside-repository'].includes(resolution))return 'invalid-local-import';
 if(!target||!['tracked','generated'].includes(resolution))return null;
 const app=owner(source,'apps'),targetApp=owner(target,'apps');
 if(app&&targetApp&&app!==targetApp)return 'cross-app-import';
 const course=isCourse(source)?owner(source,'courses'):null;
 const targetCourse=isCourse(target)?owner(target,'courses'):null;
 if(course&&targetCourse&&course!==targetCourse)return 'cross-course-import';
 if(course&&targetApp){
  const ownRuntime=resolution==='generated'&&target.startsWith('apps/academy/src/generated/'+course+'-runtime/demonstrations/');
  if(!isLesson(source)||(!lessonEntries.has(target)&&!ownRuntime))return 'course-app-import';
 }
 if(source.startsWith('apps/academy/src/')&&target.startsWith('courses/')){
  if(!courseDirectoryEntries.has(target)&&!courseClientEntries.get(source)?.has(target))return 'private-course-import';
 }
 const internal=academyLayerViolation(edge);
 if(internal)return internal;
 const targetPackage=owner(target,'packages');
 if(targetPackage&&sourcePackage!==targetPackage){
  const relative=target.slice(('packages/'+targetPackage+'/').length);
  if(!packageEntries[targetPackage]?.has(relative))return 'private-package-import';
 }
 return null;
}
export function boundaryViolations(edges){
 return edges.flatMap(edge=>{
  const rule=boundaryViolation(edge);
  return rule?[{rule,source:edge.source,line:edge.line,specifier:edge.specifier,target:edge.target}]:[];
 });
}
