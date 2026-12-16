import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifyPublic} from './verify-composed-public.mjs';
const sha='a'.repeat(40),base='https://example.test/babylon-js-ai/';
function fixture(){
 const learnerRoutes=[{id:'home',url:''},{id:'lesson',url:'learn/lesson/',source:'lesson.mdx'}];
 const projectRoutes=[{url:'docs/',source:'index.md'},{url:'docs/architecture/',source:'architecture.md'}];
 const html='<h1>Test</h1><a href="/babylon-js-ai/">Home</a>';
 const data=new Map([['index.html',html],['learn/lesson/index.html',html],['docs/index.html',html],['docs/architecture/index.html',html],['docs/search/index.html',html],['release-info.json',JSON.stringify({sha})],['docs/release-info.json',JSON.stringify({sha})],['search-index.json',JSON.stringify({version:1,lessons:{lesson:'text'}})],['search/courses/babylon/search-index.json',JSON.stringify({version:2,courseId:'babylon',lessons:{lesson:'text'}})],['docs/project-search.json',JSON.stringify({version:1,mode:'build',entries:projectRoutes.map(r=>({url:r.url,title:'Doc',heading:'',anchor:'',text:'text'}))})]]);
 const evidence={schemaVersion:1,sha,files:[...data].map(([file,text])=>({file,sha256:createHash('sha256').update(text).digest('hex')}))};
 const request=async url=>{
  assert.equal(url.origin,'https://example.test');assert.equal(url.searchParams.get('sha'),sha);
  let name=url.pathname.slice(new URL(base).pathname.length);
  if(!name||name.endsWith('/'))name+='index.html';
  return data.has(name)?new Response(data.get(name)):new Response('',{status:404});
 };
 return {data,options:{base,sha,evidence,learnerRoutes,projectRoutes,request}};
}
test('both applications, exact HTML and indexes pass with retired resources absent',async()=>{
 const {options}=fixture();
 assert.deepEqual(await verifyPublic(options),{sha,learnerRoutes:2,technicalRoutes:3,searchEntries:2,retired:12});
});
test('stale documentation marker or changed HTML fails closed',async()=>{
 const {data,options}=fixture();
 data.set('docs/release-info.json',JSON.stringify({sha:'b'.repeat(40)}));
 await assert.rejects(verifyPublic(options),/bytes differ/);
 data.set('docs/release-info.json',JSON.stringify({sha}));data.set('docs/architecture/index.html','<h1>Changed</h1>');
 await assert.rejects(verifyPublic(options),/bytes differ/);
});
test('published learner/technical index isolation and route coverage are mandatory',async()=>{
 const {data,options}=fixture();
 data.set('project-search.json','{}');
 await assert.rejects(verifyPublic(options),/unexpected HTTP status/);
 data.delete('project-search.json');
 data.delete('docs/search/index.html');
 await assert.rejects(verifyPublic(options),/unexpected HTTP status/);
});

test('temporary working plan must not be a public route',async()=>{
 const {data,options}=fixture();
 data.set('docs/project/workflow/product-finalization/index.html','<h1>Working plan</h1>');
 await assert.rejects(verifyPublic(options),/unexpected HTTP status/);
});

test('transient HTTP errors retry live routes, search indexes and retired resources without weakening expected status',async()=>{
 const {options}=fixture();
 const original=options.request,counts=new Map(),delays=[];
 const sequences=new Map([
  ['learn/lesson/',[503,502]],
  ['search/courses/babylon/search-index.json',[504]],
  ['docs/learn/',[429]],
 ]);
 options.retryPause=async ms=>{delays.push(ms);};
 options.request=async(url,init)=>{
  const route=url.pathname.slice(new URL(base).pathname.length);
  const count=counts.get(route)||0;
  counts.set(route,count+1);
  const status=sequences.get(route)?.[count];
  if(status)return new Response('temporary',{status,headers:status===429?{'Retry-After':'3'}:{}});
  return original(url,init);
 };
 assert.deepEqual(await verifyPublic(options),{sha,learnerRoutes:2,technicalRoutes:3,searchEntries:2,retired:12});
 assert.equal(counts.get('learn/lesson/'),3);
 assert.equal(counts.get('search/courses/babylon/search-index.json'),2);
 assert.equal(counts.get('docs/learn/'),2);
 assert.deepEqual(delays.sort((a,b)=>a-b),[1000,1000,2000,3000]);
});
test('persistent transient status fails after four attempts and never bypasses the gate',async()=>{
 const {options}=fixture();
 const original=options.request,delays=[];
 let calls=0;
 options.retryPause=async ms=>{delays.push(ms);};
 options.request=async(url,init)=>{
  if(url.pathname.endsWith('/learn/lesson/')){calls++;return new Response('unavailable',{status:503});}
  return original(url,init);
 };
 await assert.rejects(verifyPublic(options),error=>error.actual===503&&error.expected===200);
 assert.equal(calls,4);
 assert.deepEqual(delays,[1000,2000,4000]);
});
test('a recovered response must still match exact artifact bytes',async()=>{
 const {options}=fixture();
 const original=options.request;
 let calls=0;
 options.retryPause=async()=>{};
 options.request=async(url,init)=>{
  if(url.pathname.endsWith('/learn/lesson/'))return ++calls===1?new Response('temporary',{status:503}):new Response('<h1>Wrong artifact</h1>');
  return original(url,init);
 };
 await assert.rejects(verifyPublic(options),/bytes differ/);
 assert.equal(calls,2);
});
test('permanent HTTP errors and unexpected live retired resources are not retried',async()=>{
 for(const [route,status,expected] of [['learn/lesson/',404,200],['learn/lesson/',403,200],['docs/learn/',200,404]]){
  const {options}=fixture();
  const original=options.request;
  let calls=0;
  options.retryPause=async()=>{throw Error('Unexpected retry');};
  options.request=async(url,init)=>{
   if(url.pathname.slice(new URL(base).pathname.length)===route){calls++;return new Response('wrong status',{status});}
   return original(url,init);
  };
  await assert.rejects(verifyPublic(options),error=>error.actual===status&&error.expected===expected);
  assert.equal(calls,1);
 }
});
test('HTTP retry configuration is bounded, including disabled retries',async()=>{
 const {options}=fixture();
 for(const requestAttempts of [0,5,1.5])await assert.rejects(verifyPublic({...options,requestAttempts}),/Invalid HTTP retry bound/);
 const original=options.request;
 let calls=0;
 options.request=async(url,init)=>{
  if(url.pathname.endsWith('/learn/lesson/')){calls++;return new Response('temporary',{status:503});}
  return original(url,init);
 };
 await assert.rejects(verifyPublic({...options,requestAttempts:1,retryPause:async()=>{throw Error('Unexpected retry');}}),error=>error.actual===503);
 assert.equal(calls,1);
});
