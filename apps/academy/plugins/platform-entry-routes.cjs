const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
module.exports=function platformEntryRoutes(context){
 return {
  name:'academy-platform-entry-routes',
  async loadContent(){
   const {loadPlatformEntryPages}=await import(pathToFileURL(resolve(context.siteDir,'scripts/route-manifest.mjs')).href);
   return loadPlatformEntryPages();
  },
  async contentLoaded({content,actions}){
   const {courseRegistrations}=await import(pathToFileURL(resolve(__dirname,'../course-registration.mjs')).href);
   for(const entry of content){
    const data=await actions.createData(entry.id.replaceAll(':','-')+'.json',JSON.stringify(entry.page));
    const registration=entry.page.kind==='course'?courseRegistrations.find(r=>r.courseId===entry.page.course.id):null;
    if(entry.page.kind==='course'&&!registration)throw Error('Missing course overview registration: '+entry.page.course.id);
    const component=registration?.overviewComponent??'@site/src/components/platform/PlatformEntryPage.tsx';
    actions.addRoute({path:context.baseUrl+entry.path.slice(1),component,modules:{page:data},exact:true});
   }
  },
 };
};
