const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');

// The same registration path is used by production and isolated renderer
// fixtures. Only the production plugin supplies the production registrations.
async function registerPlatformEntryRoutes(context,content,actions,registrations){
 const {createCourseRendererRegistry}=await import(pathToFileURL(resolve(__dirname,'../course-registration.mjs')).href);
 const directory=content.filter(entry=>entry.page.kind==='directory');
 if(directory.length!==1||directory[0].id!=='platform:courses'||directory[0].path!=='/courses/')throw Error('Invalid course directory entry');
 const registry=createCourseRendererRegistry(registrations,directory[0].page.courses.map(course=>course.id));
 const remaining=new Set(registry.keys()),paths=new Set(),names=new Set();
 const plan=content.map(entry=>{
  const name=entry.id.replaceAll(':','-')+'.json';
  if(paths.has(entry.path)||names.has(name))throw Error('Duplicate platform entry route: '+entry.path);
  paths.add(entry.path);names.add(name);
  if(entry.page.kind==='directory')return {entry,name,component:'@site/src/components/platform/PlatformEntryPage.tsx'};
  if(entry.page.kind!=='course')throw Error('Unknown platform entry kind');
  const id=entry.page.course.id;
  if(!remaining.delete(id)||entry.id!=='course:'+id+':overview'||entry.path!=='/courses/'+id+'/')throw Error('Invalid course overview entry: '+id);
  return {entry,name,component:registry.get(id).overviewComponent};
 });
 if(remaining.size)throw Error('Missing course overview entry: '+Array.from(remaining).join(', '));
 // Validate the entire plan before the first Docusaurus side effect.
 for(const {entry,name,component} of plan){
  const data=await actions.createData(name,JSON.stringify(entry.page));
  actions.addRoute({path:context.baseUrl+entry.path.slice(1),component,modules:{page:data},exact:true});
 }
}

module.exports=function platformEntryRoutes(context){
 return {
  name:'academy-platform-entry-routes',
  async loadContent(){
   const {loadPlatformEntryPages}=await import(pathToFileURL(resolve(context.siteDir,'scripts/routes/route-manifest.mjs')).href);
   return loadPlatformEntryPages();
  },
  async contentLoaded({content,actions}){
   const {courseRegistrations}=await import(pathToFileURL(resolve(__dirname,'../course-registration.mjs')).href);
   return registerPlatformEntryRoutes(context,content,actions,courseRegistrations);
  },
 };
};
module.exports.registerPlatformEntryRoutes=registerPlatformEntryRoutes;
