import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planRelease,validateRequest,assertHead,inspectVersion,awaitVersionState} from './release-publication.mjs';
const main='refs/heads/main',sha='a'.repeat(40),other='b'.repeat(40);
const request={schemaVersion:1,version:'v2.0.0',title:'Foundation 2.0',notes:'Fixture'};
const read=()=>request,forbidden=()=>{throw Error('Request must not be read');};
const push=message=>({head_commit:{message}});
test('automatic publication requires exact marker on main push',()=>{
 assert.deepEqual(planRelease('push',main,push('release\n\n[publish-release]'),read),{automatic:true,publish:true,visuals:true,scalability:true,version:'v2.0.0'});
 for(const [event,ref,message] of [['push',main,'ordinary commit'],['push',main,'mentions [publish-release] here'],['push',main,'[PUBLISH-RELEASE]'],['push','refs/heads/development','[publish-release]'],['pull_request',main,'[publish-release]']]){
  assert.equal(planRelease(event,ref,push(message),forbidden).publish,false);
 }
 assert.equal(planRelease('push',main,push('test [visual-audit]'),forbidden).visuals,true);
});
test('manual publication and visual-only requests retain independent gates',()=>{
 for(const value of [true,'true'])assert.deepEqual(planRelease('workflow_dispatch',main,{inputs:{publish:value}},forbidden),{automatic:false,publish:true,visuals:true,scalability:true,version:''});
 assert.equal(planRelease('workflow_dispatch',main,{inputs:{publish:'false',visual_audit:'true'}},forbidden).publish,false);
 assert.equal(planRelease('workflow_dispatch',main,{inputs:{visual_audit:true}},forbidden).visuals,true);
 assert.throws(()=>planRelease('workflow_dispatch','refs/heads/development',{inputs:{publish:true}},forbidden),/requires main/);
});
test('explicit site-only main push deploys without reading or changing the release request',()=>{
 const expected={automatic:false,publish:true,visuals:true,scalability:true,version:''};
 assert.deepEqual(planRelease('push',main,push('UI polish\n\n[publish-site]'),forbidden),expected);
 assert.deepEqual(planRelease('push',main,push('UI polish\r\n[publish-site]'),forbidden),expected);
 for(const [event,ref,message] of [['push',main,'mentions [publish-site] here'],['push',main,'[PUBLISH-SITE]'],['push','refs/heads/development','[publish-site]'],['pull_request',main,'[publish-site]']]){
  assert.equal(planRelease(event,ref,push(message),forbidden).publish,false);
 }
 assert.throws(()=>planRelease('push',main,push('[publish-site]\n[publish-release]'),read),/Choose either/);
});
test('scalability-only audit never authorizes publication or reads release request',()=>{
 const expected={automatic:false,publish:false,visuals:false,scalability:true,version:''};
 assert.deepEqual(planRelease('push',main,push('test\n\n[scalability-audit]'),forbidden),expected);
 assert.deepEqual(planRelease('push',main,push('test\r\n[scalability-audit]'),forbidden),expected);
 assert.deepEqual(planRelease('push',main,push('test\n[scalability-audit]\n[visual-audit]'),forbidden),{...expected,visuals:true});
 for(const value of [true,'true'])assert.deepEqual(planRelease('workflow_dispatch',main,{inputs:{publish:'false',scalability_audit:value}},forbidden),expected);
 for(const [event,ref,message] of [['push',main,'ordinary commit'],['push',main,'mentions [scalability-audit] here'],['push',main,'[SCALABILITY-AUDIT]'],['push','refs/heads/development','[scalability-audit]'],['pull_request',main,'[scalability-audit]']]){
  assert.deepEqual(planRelease(event,ref,push(message),forbidden),{...expected,scalability:false});
 }
 assert.deepEqual(planRelease('workflow_dispatch',main,{inputs:{publish:'false',scalability_audit:'false'}},forbidden),{...expected,scalability:false});
});
test('invalid request fails closed',()=>{
 for(const version of ['2.0.0','v02.0.0','v2.0.0-rc.1','v2.0.0\n','v2.0.0/extra',null])assert.throws(()=>validateRequest({...request,version}));
 assert.throws(()=>validateRequest({...request,notes:''}));
 assert.throws(()=>planRelease('push',main,push('[publish-release]'),()=>null));
});
test('current main identity and immutable tag state',()=>{
 const head={ref:main,object:{type:'commit',sha}};
 assertHead(head,sha);assert.throws(()=>assertHead(head,other));assert.throws(()=>assertHead({...head,ref:'refs/heads/development'},sha));
 const tag={ref:'refs/tags/v2.0.0',object:{type:'commit',sha}};
 const release={tag_name:'v2.0.0',draft:false,prerelease:false,html_url:'https://example.test/release'};
 assert.deepEqual(inspectVersion([],[],'v2.0.0',sha),{tagged:false,released:false,url:null});
 assert.equal(inspectVersion([tag],[],'v2.0.0',sha).tagged,true);
 assert.equal(inspectVersion([tag],[release],'v2.0.0',sha).released,true);
 assert.throws(()=>inspectVersion([tag],[],'v2.0.0',other),/refusing/);
 assert.throws(()=>inspectVersion([{...tag,object:{type:'tag',sha}}],[],'v2.0.0',sha));
 assert.throws(()=>inspectVersion([],[release],'v2.0.0',sha));
 assert.throws(()=>inspectVersion([tag],[{...release,draft:true}],'v2.0.0',sha));
 assert.throws(()=>inspectVersion([tag],[{...release,prerelease:true}],'v2.0.0',sha));
});

test('release visibility retry accepts a delayed immutable state without repeating writes',async()=>{
 const absent={tagged:true,released:false,url:null},present={tagged:true,released:true,url:'https://example.test/release'};
 let reads=0,pauses=0;
 const actual=await awaitVersionState(()=>++reads===3?present:absent,s=>s.released,{attempts:4,pause:async()=>{pauses++;}});
 assert.deepEqual(actual,present);assert.equal(reads,3);assert.equal(pauses,2);
});
test('release visibility retry is bounded and fails immediately on a conflict',async()=>{
 let reads=0,pauses=0;
 await assert.rejects(awaitVersionState(()=>{reads++;return {tagged:false,released:false};},s=>s.tagged,{attempts:3,pause:async()=>{pauses++;}}),/retry bound/);
 assert.equal(reads,3);assert.equal(pauses,2);
 reads=0;pauses=0;
 await assert.rejects(awaitVersionState(()=>{reads++;throw Error('Existing tag differs from release SHA');},s=>s.released,{attempts:8,pause:async()=>{pauses++;}}),/Existing tag differs/);
 assert.equal(reads,1);assert.equal(pauses,0);
});

test('publication requires same-workflow multi-course acceptance and dry-run can request it without publication',()=>{
 const workflow=readFileSync(new URL('../../../.github/workflows/documentation-verify.yml',import.meta.url),'utf8');
 const isolation=readFileSync(new URL('../../../.github/workflows/platform-multi-course.yml',import.meta.url),'utf8');
 assert.match(isolation,/^  workflow_call:$/m);
 const job=workflow.match(/^  multi-course:\n([\s\S]*?)(?=^  [a-z][a-z-]+:\n)/m)?.[1];
 assert.ok(job,'Missing reusable multi-course job');
 assert.match(job,/needs: intent/);
 assert.match(job,/if: needs\.intent\.outputs\.scalability == 'true'/);
 assert.match(job,/uses: \.\/\.github\/workflows\/platform-multi-course\.yml/);
 const combined=planRelease('push',main,push('PF15 acceptance\n[visual-audit]\n[scalability-audit]'),forbidden);
 assert.deepEqual(combined,{automatic:false,publish:false,visuals:true,scalability:true,version:''});
 const deploy=workflow.match(/^  deploy:\n([\s\S]*?)(?=^  [a-z][a-z-]+:\n)/m)?.[1];
 assert.ok(deploy,'Missing deploy job');
 assert.match(deploy,/needs: \[[^\]\n]*\bmulti-course\b[^\]\n]*\]/);
 assert.match(deploy,/needs\.intent\.outputs\.publish == 'true'/);
 assert.match(deploy,/needs\.multi-course\.result == 'success'/);
 assert.match(isolation,/assert\.equal\(build\.sha,process\.env\.GITHUB_SHA\)/);
 assert.match(isolation,/assert\.equal\(browser\.sha,build\.sha\)/);
 assert.doesNotMatch(isolation,/actions\/(?:upload-pages-artifact|deploy-pages)@/);
});
