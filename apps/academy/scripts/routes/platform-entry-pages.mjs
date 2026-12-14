// Pure entry page model. The caller supplies implemented canonical destinations;
// legacy aliases and renderer selection belong to the composition layer.
import {courseDirectoryCards,courseLevelRoute,courseSectionRoute} from '../../../../courses/platform-catalog.mjs';

export function buildPlatformEntryPages(platform,implementedPaths){
 if(!(implementedPaths instanceof Set))throw Error('Missing implemented route inventory');
 const targets=new Set(platform.routes.map(route=>route.path));
 function existingLink(target){
  if(!targets.has(target)||!implementedPaths.has(target))throw Error('Missing implemented route: '+target);
  return target;
 }
 const cards=courseDirectoryCards(platform);
 const pages=[{id:'platform:courses',path:'/courses/',page:{kind:'directory',courses:cards}}];
 for(const course of platform.courses){
  const card=cards.find(item=>item.id===course.id);
  const levels=course.levels.map(level=>({...level,href:level.status==='available'?existingLink(courseLevelRoute(course.id,level.id)):null}));
  pages.push({id:'course:'+course.id+':overview',path:card.href,page:{kind:'course',course:card,levels,
   learningHref:existingLink(courseSectionRoute(course.id,'learn')),
   roadmapHref:existingLink(courseSectionRoute(course.id,'roadmap')),
   versionsHref:existingLink(courseSectionRoute(course.id,'versions'))}});
 }
 if(new Set(pages.map(p=>p.path)).size!==pages.length||pages.some(p=>implementedPaths.has(p.path)||!targets.has(p.path)))throw Error('Platform entry route collision');
 return pages;
}
