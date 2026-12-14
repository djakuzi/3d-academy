import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { lessonSource } from '../../../../packages/learning-core/core.mjs';
import { courseLessonRoute } from '../../../../courses/course-core.mjs';
import { loadRegisteredCourse } from '../../../../courses/load.mjs';

export function inspectLinks(registries, sources) {
 const routes=new Set(registries.flatMap(r=>r.modules).flatMap(m=>m.lessons) .filter(l=>l.status!=='planned').map(l=>courseLessonRoute('babylon',l)));
 const errors=[], external=new Map();
 for(const [id,source] of Object.entries(sources)){
  for(const [,url] of source.matchAll(/\]\(([^)\s]+)\)/g)){
   if(/^\/(?:learn|beginner|junior|middle|senior|expert|boss|roadmap|versions|labs)(?:\/|[?#]|$)/.test(url)){
    errors.push(id+' -> legacy route: '+url);
   }else if(/^\/courses\/babylon\/learn\/[^/]+\//.test(url)){
    const target=url.split(/[?#]/)[0].replace(/\/?$/,'/');
    if(!routes.has(target))errors.push(id+' -> '+url);
   }else if(/^https:\/\/(?:github\.com\/djakuzi\/babylon-js-ai(?:[/.#?]|$)|djakuzi\.github\.io\/babylon-js-ai(?:[/?#]|$))/.test(url)){
    errors.push(id+' -> legacy repository: '+url);
   }else if(/^https:\/\/github\.com\/djakuzi\/3d-academy\/(?:tree|blob)\/main\/examples(?:\/|[?#]|$)/.test(url)){
    errors.push(id+' -> legacy example source: '+url);
   }else if(/^https?:\/\//.test(url)){
    const lessons=external.get(url)||new Set();lessons.add(id);external.set(url,lessons);
   }
  }
 }
 return {errors,external:[...external.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([url,ids])=>({url,lessons:[...ids]}))};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const { curriculumRoot, curriculum: { registries } } = loadRegisteredCourse('babylon');
 const sources={index:readFileSync(new URL('index.md',curriculumRoot),'utf8')};
 for(const registry of registries)for(const m of registry.modules)for(const l of m.lessons){
  if(l.status==='planned')continue;
  sources[l.id]=readFileSync(new URL(lessonSource(l),curriculumRoot),'utf8');
 }
 const report=inspectLinks(registries,sources);
 if(process.argv.includes('--json'))console.log(JSON.stringify(report,null,2));
 else console.log('Checked '+(Object.keys(sources).length-1)+' lessons and learning index; '+report.external.length+' distinct external URLs inventoried.');
 if(report.errors.length){console.error(report.errors.join('\n'));process.exitCode=1;}
}
