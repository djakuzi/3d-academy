// Implemented Academy adapters, not the available course directory.
export const courseRegistrations=Object.freeze([
 Object.freeze({courseId:'babylon',docsPluginId:'default',sidebarPath:'./sidebars.ts',overviewComponent:'@site/src/components/courses/BabylonCourseHome.tsx'}),
 Object.freeze({courseId:'engine',docsPluginId:'engine',sidebarPath:'./sidebars/engine.ts',overviewComponent:'@site/src/components/platform/PlatformEntryPage.tsx'}),
]);

export function buildCourseDocsOptions(course,registration,repositoryUrl){
 if(!course||course.id!==registration.courseId||course.status!=='available')throw Error('Course docs registration identity mismatch');
 if(typeof course.id!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(course.id)||/[\r\n]/.test(course.id))throw Error('Invalid docs course ID');
 if(registration.docsPluginId!=='default'&&registration.docsPluginId!==course.id)throw Error('Invalid docs plugin identity');
 if(typeof course.curriculumRoot!=='string'||!course.curriculumRoot.startsWith('courses/'+course.id+'/')||!course.curriculumRoot.split('/').every(part=>/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(part)&&!/[\r\n]/.test(part)))throw Error('Invalid course docs root');
 if(typeof registration.sidebarPath!=='string'||!/^\.\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.ts$/.test(registration.sidebarPath)||/[\r\n]/.test(registration.sidebarPath))throw Error('Invalid course sidebar path');
 return {
  id:registration.docsPluginId,path:'../../'+course.curriculumRoot,routeBasePath:'courses/'+course.id+'/learn',
  exclude:['**/AGENTS.md'],sidebarPath:registration.sidebarPath,sidebarCollapsible:true,sidebarCollapsed:true,
  editUrl:({docPath})=>repositoryUrl+'/edit/main/'+course.curriculumRoot+'/'+docPath,
 };
}

// Explicit renderer registrations are supplied by the composition root.
// An isolated fixture can build its own registry, never mutate production.
export function createCourseRendererRegistry(registrations,availableCourseIds){
 const registry=new Map(),plugins=new Set(),sidebars=new Set();
 const ids=new Set(availableCourseIds);
 if(ids.size!==availableCourseIds.length)throw Error('Duplicate available course ID');
 for(const registration of registrations){
  const {courseId,docsPluginId,sidebarPath,overviewComponent}=registration;
  if(typeof courseId!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(courseId)||/[\r\n]/.test(courseId))throw Error('Invalid renderer course ID');
  if(registry.has(courseId))throw Error('Duplicate renderer course: '+courseId);
  if(!ids.has(courseId))throw Error('Renderer outside available course scope: '+courseId);
  if(docsPluginId!==(courseId==='babylon'?'default':courseId)||plugins.has(docsPluginId))throw Error('Invalid renderer docs plugin identity: '+courseId);
  if(typeof sidebarPath!=='string'||!/^\.\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.ts$/.test(sidebarPath)||/[\r\n]/.test(sidebarPath)||sidebars.has(sidebarPath))throw Error('Invalid or duplicate renderer sidebar: '+courseId);
  if(typeof overviewComponent!=='string'||!/^@site\/src\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.tsx$/.test(overviewComponent)||/[\r\n]/.test(overviewComponent))throw Error('Missing or invalid course overview registration: '+courseId);
  registry.set(courseId,Object.freeze({...registration}));
  plugins.add(docsPluginId);sidebars.add(sidebarPath);
 }
 for(const id of ids)if(!registry.has(id))throw Error('Missing course renderer registration: '+id);
 return registry;
}

// Build classic/default docs and independent named plugins from the same
// validated registry. Only available descriptors receive a docs plugin.
export function buildCourseDocsConfiguration(descriptors,registrations,repositoryUrl){
 const byId=new Map();
 for(const course of descriptors){
  if(byId.has(course.id))throw Error('Duplicate docs course descriptor: '+course.id);
  if(course.status!=='available'&&course.status!=='planned')throw Error('Invalid docs course status: '+course.id);
  byId.set(course.id,course);
 }
 const available=descriptors.filter(course=>course.status==='available');
 const registry=createCourseRendererRegistry(registrations,available.map(course=>course.id));
 const classic=registry.get('babylon');
 if(!classic||classic.docsPluginId!=='default')throw Error('Missing classic docs registration');
 const {id:defaultDocsId,...defaultDocs}=buildCourseDocsOptions(byId.get('babylon'),classic,repositoryUrl);
 if(defaultDocsId!=='default')throw Error('Unexpected classic docs plugin identity');
 const additionalDocsPlugins=available.filter(course=>course.id!=='babylon').map(course=>[
  '@docusaurus/plugin-content-docs',
  buildCourseDocsOptions(course,registry.get(course.id),repositoryUrl),
 ]);
 return {defaultDocs,additionalDocsPlugins};
}
