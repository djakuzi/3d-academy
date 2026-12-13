import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {assertPublicationTarget,deployment} from '../../../scripts/platform/deployment.mjs';

const yes=value=>value===true||value==='true';
const shaPattern=/^[a-f0-9]{40}$/;
const versionPattern=/^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
export function validateRequest(request){
 assert.ok(request?.schemaVersion===1&&typeof request.version==='string'&&versionPattern.test(request.version),'Invalid release version');
 assert.ok(typeof request.title==='string'&&request.title.trim()&&request.title.length<=100,'Invalid release title');
 assert.ok(typeof request.notes==='string'&&request.notes.trim()&&request.notes.length<=20000,'Invalid release notes');
 return request;
}
export function planRelease(eventName,ref,event,readRequest){
 const main=ref==='refs/heads/main';
 const message=event?.head_commit?.message??'';
 const automatic=eventName==='push'&&main&&message.split(/\r?\n/).includes('[publish-release]');
 const manual=eventName==='workflow_dispatch'&&yes(event?.inputs?.publish);
 assert.ok(!manual||main,'Publication requires main');
 // An explicit main-push site refresh uses the same publication gates as a
 // manual deployment, but does not create or move an immutable version tag.
 const siteOnly=eventName==='push'&&main&&message.split(/\r?\n/).includes('[publish-site]');
 assert.ok(!automatic||!siteOnly,'Choose either release or site-only publication');
 const publish=automatic||manual||siteOnly;
 const visuals=publish||(eventName==='workflow_dispatch'&&yes(event?.inputs?.visual_audit))||(eventName==='push'&&main&&message.includes('[visual-audit]'));
 const scalability=publish||(eventName==='workflow_dispatch'&&yes(event?.inputs?.scalability_audit))||(eventName==='push'&&main&&message.split(/\r?\n/).includes('[scalability-audit]'));
 return {automatic,publish,visuals,scalability,version:automatic?validateRequest(readRequest()).version:''};
}
export function assertHead(ref,sha){
 assert.ok(shaPattern.test(sha)&&ref?.ref==='refs/heads/main'&&ref.object?.type==='commit'&&ref.object.sha===sha,'Release SHA is not current main');
}
export function inspectVersion(refs,releases,version,sha){
 assert.ok(Array.isArray(refs)&&Array.isArray(releases)&&versionPattern.test(version)&&shaPattern.test(sha),'Invalid release state');
 const tags=refs.filter(r=>r.ref==='refs/tags/'+version);
 const matches=releases.filter(r=>r.tag_name===version);
 assert.ok(tags.length<=1&&matches.length<=1,'Duplicate release state');
 const tag=tags[0],release=matches[0];
 if(tag)assert.ok(tag.object?.type==='commit'&&tag.object.sha===sha,'Existing tag differs from release SHA; refusing to move it');
 if(release)assert.ok(tag&&release.draft===false&&release.prerelease===false,'Existing release is not an immutable stable release of this SHA');
 return {tagged:!!tag,released:!!release,url:release?.html_url??null};
}
// Retry visibility only, never creation or a conflicting immutable state.
export async function awaitVersionState(read,accept,{attempts=8,pause=()=>new Promise(resolve=>setTimeout(resolve,2000))}={}){
 assert.ok(Number.isSafeInteger(attempts)&&attempts>0&&attempts<=30,'Invalid visibility retry bound');
 for(let i=0;i<attempts;i++){
  const state=read();
  if(accept(state))return state;
  if(i+1<attempts)await pause();
 }
 throw Error('Expected immutable release state not visible within retry bound');
}
function mainContext(){
 const {GITHUB_EVENT_NAME:eventName,GITHUB_REF:ref,GITHUB_EVENT_PATH:eventPath,GITHUB_SHA:sha,GITHUB_REPOSITORY:repo}=process.env;
 const event=JSON.parse(readFileSync(eventPath,'utf8'));
 const readRequest=()=>JSON.parse(readFileSync(new URL('../release/request.json',import.meta.url),'utf8'));
 const plan=planRelease(eventName,ref,event,readRequest);
 return {plan,sha,repo,readRequest};
}
function api(endpoint,...args){
 return JSON.parse(execFileSync('gh',['api',endpoint,...args],{encoding:'utf8',maxBuffer:32*1024*1024}));
}
function versionState(repo,version,sha){
 const refs=api('repos/'+repo+'/git/matching-refs/tags/'+version);
 const pages=api('repos/'+repo+'/releases?per_page=100','--paginate','--slurp');
 assert.ok(Array.isArray(pages)&&pages.every(Array.isArray),'Invalid release list');
 return inspectVersion(refs,pages.flat(),version,sha);
}
function currentHead(repo,sha){assertHead(api('repos/'+repo+'/git/ref/heads/main'),sha);}
async function publicHead(sha){
 for(const marker of ['release-info.json','docs/release-info.json']){
  const url=new URL(marker,deployment.publicUrl);
  url.searchParams.set('release',sha+'-'+Date.now());
  const response=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
  assert.ok(response.ok,'Public release marker unavailable: '+marker);
  assert.equal((await response.json()).sha,sha,'Public release SHA mismatch: '+marker);
 }
}
async function main(){
 const {plan,sha,repo,readRequest}=mainContext(),mode=process.argv[2];
 if(mode==='plan'){
  appendFileSync(process.env.GITHUB_OUTPUT,Object.entries(plan).map(([k,v])=>k+'='+v+'\n').join(''));
  console.log(JSON.stringify(plan));return;
 }
 assert.ok(plan.publish&&shaPattern.test(sha),'Publication not authorized by event');
 assertPublicationTarget(repo);
 currentHead(repo,sha);
 if(mode==='preflight'){
  if(plan.automatic)console.log(JSON.stringify(versionState(repo,plan.version,sha)));
  return;
 }
 assert.ok(mode==='publish'&&plan.automatic,'Stable release requires explicit automatic release request');
 const request=validateRequest(readRequest());
 await publicHead(sha);
 let state=versionState(repo,request.version,sha);
 if(state.released){console.log('Stable release already exists: '+state.url);return;}
 currentHead(repo,sha);
 if(!state.tagged)api('repos/'+repo+'/git/refs','--method','POST','-f','ref=refs/tags/'+request.version,'-f','sha='+sha);
 state=await awaitVersionState(()=>versionState(repo,request.version,sha),s=>s.tagged);
 currentHead(repo,sha);
 await publicHead(sha);
 if(!state.released)execFileSync('gh',['release','create',request.version,'--repo',repo,'--verify-tag','--title',request.title,'--notes',request.notes+'\n\nVerified commit: '+sha+'\nCI: https://github.com/'+repo+'/actions/runs/'+process.env.GITHUB_RUN_ID+'\nSite: '+deployment.publicUrl,'--latest'],{stdio:'inherit'});
 state=await awaitVersionState(()=>versionState(repo,request.version,sha),s=>s.released);
 console.log('Stable release: '+state.url);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main();
