// Register only old lesson/index addresses, without a second MDX plugin.
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
module.exports=function lessonLegacyRoutes(context){
 return {
  name:'academy-lesson-legacy-routes',
  async loadContent(){
   const {loadRouteManifest,loadLegacyRouteManifest}=await import(pathToFileURL(resolve(context.siteDir,'scripts/routes/route-manifest.mjs')).href);
   const {selectPublishedLegacyRoutes}=await import(pathToFileURL(resolve(context.siteDir,'scripts/routes/published-legacy-routes.mjs')).href);
   const ids=new Set(selectPublishedLegacyRoutes(loadLegacyRouteManifest()).filter(r=>r.id==='learning'||r.source?.endsWith('.mdx')).map(r=>'legacy:'+r.id));
   const routes=loadRouteManifest().filter(r=>ids.has(r.id)&&r.redirectTo);
   if(routes.length!==ids.size)throw Error('Incomplete legacy lesson redirects');
   return routes;
  },
  async contentLoaded({content,actions}){
   for(const route of content){
    const to=await actions.createData(route.id.replaceAll(':','-')+'.json',JSON.stringify('/'+route.redirectTo));
    actions.addRoute({path:context.baseUrl+route.url,component:'@site/src/components/platform/LegacyRedirect.tsx',modules:{to},exact:true});
   }
  },
 };
};
