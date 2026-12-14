import {readdirSync,existsSync,readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,relative,sep} from 'node:path';
import {loadRouteManifest,loadActiveRedirectOptions} from '../route-manifest.mjs';
import {planLegacyRedirects,renderLegacyRedirect} from './legacy-redirects.mjs';
import {deployment} from '../../../../scripts/platform/deployment.mjs';
import {assertSafeCourseIteration} from '../check-client-iteration.mjs';

export function inspectBuildRoutes(root,routes){
 const expected=new Set(routes.map(r=>r.url));
 const found=new Set();
 function visit(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const path=join(dir,entry.name);
   if(entry.isDirectory())visit(path);
   else if(entry.name==='index.html'){
    const parent=relative(root,dir).split(sep).join('/');
    if(parent!=='404')found.add(parent?parent+'/':'');
   }
  }
 }
 if(!existsSync(root))throw Error('Missing production build: '+root);
 visit(root);
 return {missing:[...expected].filter(r=>!found.has(r)),unexpected:[...found].filter(r=>!expected.has(r)),count:found.size};
}
export function assertNoProjectAssets(root){
 for(const name of ['docs','project-sources','project-search.json']){
  if(existsSync(join(root,name)))throw Error('Project documentation in learner build: '+name);
 }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const buildRoot=fileURLToPath(new URL('../../build/',import.meta.url));
 assertNoProjectAssets(buildRoot);
 console.log('Course iterator client audit: '+assertSafeCourseIteration(buildRoot)+' scripts checked.');
 const result=inspectBuildRoutes(fileURLToPath(new URL('../../build/',import.meta.url)),loadRouteManifest());
 if(result.missing.length||result.unexpected.length){console.error(JSON.stringify(result,null,2));process.exitCode=1;}
 else {
  const redirects=planLegacyRedirects(loadActiveRedirectOptions(deployment.previewBasePath));
  for(const entry of redirects){
   const file=new URL('../../build/'+entry.file,import.meta.url);
   if(readFileSync(file,'utf8')!==renderLegacyRedirect(entry))throw Error('Invalid built redirect: '+entry.from);
  }
  console.log('Build route manifest: '+result.count+' routes and '+redirects.length+' exact legacy redirects verified.');
  const {checkLearningNavigation}=await import('../check-learning-navigation.mjs');
  console.log('Learning navigation: '+checkLearningNavigation()+' rendered lesson sidebars and previous/next links verified.');
 }
}
