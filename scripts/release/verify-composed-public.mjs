// Release tooling: verify both public contexts against the exact composed preview.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {loadRouteManifest,availableSearchIds} from '../../apps/academy/scripts/routes/route-manifest.mjs';
import {listProjectDocs} from '../../apps/documentation/scripts/project-doc-routes.mjs';

import {deployment} from '../platform/deployment.mjs';
import {renderLegacyRedirect} from '../../apps/academy/scripts/routes/legacy-redirects.mjs';

const canonical=deployment.publicUrl;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const validSha=sha=>assert.match(sha??'',/^[a-f0-9]{40}$/);
const parse=bytes=>JSON.parse(bytes.toString('utf8'));
const transientStatuses=new Set([429,502,503,504]);
const routeBatchSize=3;
const retryDelay=(response,attempt)=>{
 const hint=response.headers.get('retry-after');
 const requested=hint===null?0:/^\d+$/.test(hint)?Number(hint)*1000:Date.parse(hint)-Date.now();
 return Math.min(30000,Math.max(1000*2**attempt,Number.isFinite(requested)?requested:0));
};
export async function verifyPublic({base,sha,evidence,learnerRoutes,projectRoutes,request=fetch,attempts=1,pause=()=>new Promise(r=>setTimeout(r,15000)),requestAttempts=4,retryPause=ms=>new Promise(r=>setTimeout(r,ms))}){
 validSha(sha);
 assert.equal(evidence.schemaVersion,1);
 assert.equal(evidence.sha,sha,'Composed evidence SHA mismatch');
 assert.ok(Array.isArray(evidence.files)&&evidence.files.length);
 const files=new Map(evidence.files.map(entry=>[entry.file,entry.sha256]));
 assert.equal(files.size,evidence.files.length,'Duplicate evidence file');
 assert.ok(Number.isInteger(attempts)&&attempts>=1&&attempts<=8);
 assert.ok(Number.isInteger(requestAttempts)&&requestAttempts>=1&&requestAttempts<=4,'Invalid HTTP retry bound');
 base=new URL(base);
 assert.ok(base.pathname.endsWith('/')&&!base.search&&!base.hash);
 const locate=route=>{
  assert.ok(typeof route==='string'&&!route.startsWith('/')&&!route.includes('\\')&&!route.split('/').includes('..'));
  const url=new URL(route,base);
  assert.equal(url.origin,base.origin);
  assert.ok(url.pathname.startsWith(base.pathname),'Route escaped public base');
  url.searchParams.set('sha',sha);
  return url;
 };
 const get=async(route,status=200)=>{
  const url=locate(route);
  for(let attempt=0;attempt<requestAttempts;attempt++){
   const response=await request(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
   if(response.status===status)return response;
   if(transientStatuses.has(response.status)&&attempt+1<requestAttempts){
    const delay=retryDelay(response,attempt);
    console.warn(route+' HTTP '+response.status+'; retry '+(attempt+2)+'/'+requestAttempts+' in '+delay+'ms');
    await response.body?.cancel().catch(()=>{});
    await retryPause(delay);
    continue;
   }
   assert.equal(response.status,status,route+' unexpected HTTP status');
  }
  throw Error('HTTP retry bound exhausted: '+route);
 };
 const bytes=async(route,file=route)=>{
  assert.match(files.get(file)??'',/^[a-f0-9]{64}$/,file+' absent from composed evidence');
  const data=Buffer.from(await(await get(route)).arrayBuffer());
  assert.equal(hash(data),files.get(file),route+' bytes differ from verified artifact');
  return data;
 };
 const identity=async()=>{
  for(const marker of ['release-info.json','docs/release-info.json']){
   assert.equal(parse(await bytes(marker)).sha,sha,marker+' deployed SHA mismatch');
  }
 };
 let last;
 for(let i=0;i<attempts;i++){
  try{await identity();last=undefined;break;}
  catch(error){last=error;if(i+1<attempts)await pause();}
 }
 if(last)throw last;
 const learner=parse(await bytes('search/courses/babylon/search-index.json'));
 assert.equal(learner.version,2);assert.equal(learner.courseId,'babylon');
 assert.deepEqual(parse(await bytes('search-index.json')),{version:1,lessons:learner.lessons});
 const babylonRoutes=learnerRoutes.filter(route=>!route.id.startsWith('course:engine:'));
 assert.deepEqual(Object.keys(learner.lessons).sort(),availableSearchIds(babylonRoutes));
 assert.ok(Object.values(learner.lessons).every(x=>typeof x==='string'));
 const engineRoutes=learnerRoutes.filter(route=>route.id.startsWith('course:engine:'));
 if(engineRoutes.length){
  const engine=parse(await bytes('search/courses/engine/search-index.json'));
  assert.equal(engine.version,2);assert.equal(engine.courseId,'engine');
  const engineLessonIds=engineRoutes.filter(route=>route.source?.endsWith('.mdx')).map(route=>route.id.slice('course:engine:lesson:'.length)).sort();
  assert.deepEqual(Object.keys(engine.lessons).sort(),engineLessonIds);
  assert.ok(Object.values(engine.lessons).every(x=>typeof x==='string'));
 }
 const docs=parse(await bytes('docs/project-search.json'));
 assert.equal(docs.version,1);assert.equal(docs.mode,'build');
 assert.ok(Array.isArray(docs.entries)&&docs.entries.length);
 for(const entry of docs.entries){
  for(const key of ['url','title','heading','anchor','text'])assert.equal(typeof entry[key],'string','Invalid technical search entry: '+key);
  assert.ok(entry.title&&entry.url.startsWith('docs/'));
  assert.equal(Boolean(entry.heading),Boolean(entry.anchor));
 }
 assert.deepEqual([...new Set(docs.entries.map(x=>x.url))].sort(),projectRoutes.map(r=>r.url).sort());
 const routes=[...learnerRoutes.map(r=>r.url),...projectRoutes.map(r=>r.url),'docs/search/'];
 assert.equal(new Set(routes).size,routes.length,'Duplicate combined route');
 for(let i=0;i<routes.length;i+=routeBatchSize)await Promise.all(routes.slice(i,i+routeBatchSize).map(async route=>{
  const html=(await bytes(route,route+'index.html')).toString('utf8');
  assert.match(html,/<h1(?:\s|>)/i,route+' missing heading');
  assert.ok(html.includes(base.pathname),route+' missing project base path');
  const alias=learnerRoutes.find(r=>r.url===route&&r.redirectTo);
  if(alias)assert.equal(html,renderLegacyRedirect({href:base.pathname+alias.redirectTo}),route+' invalid legacy redirect');
 }));
 const retired=['project-search.json','project-sources/index.md','docs/search-index.json','docs/learn/','docs/docs/','docs/project/workflow/product-finalization/','project-sources/project/workflow/product-finalization.md','docs/project-sources/project/workflow/product-finalization.md',...projectRoutes.flatMap(r=>['project-sources/'+r.source,'docs/project-sources/'+r.source])];
 for(let i=0;i<retired.length;i+=routeBatchSize)await Promise.all(retired.slice(i,i+routeBatchSize).map(route=>get(route,404)));
 await identity();
 return {sha,learnerRoutes:learnerRoutes.length,technicalRoutes:projectRoutes.length+1,searchEntries:docs.entries.length,retired:retired.length};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const sha=process.env.EXPECTED_SHA,base=process.env.PUBLIC_URL||canonical;
 assert.equal(new URL(base).href,canonical,'Public check must target canonical Pages site');
 const evidence=JSON.parse(readFileSync(process.env.COMPOSED_EVIDENCE,'utf8'));
 const result=await verifyPublic({base,sha,evidence,learnerRoutes:loadRouteManifest(),projectRoutes:listProjectDocs(),attempts:8});
 console.log('Combined public release verified: '+JSON.stringify(result));
}
