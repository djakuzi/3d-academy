import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {runInNewContext} from 'node:vm';
import {loadPlatformCatalog} from '../../../../courses/load.mjs';
import {createLegacyAliases} from '../../../../courses/platform-catalog.mjs';
import {loadLegacyRouteManifest} from '../route-manifest.mjs';
import {planLegacyRedirects,renderLegacyRedirect,replaceRenderedLegacyStubs} from './legacy-redirects.mjs';

const options={basePath:'/3d-academy/',canonicalPaths:['/courses/babylon/learn/','/courses/babylon/labs/transform/'],aliases:[
 {from:'/learn/',to:'/courses/babylon/learn/'},
 {from:'/labs/transform/',to:'/courses/babylon/labs/transform/'},
]};
test('all non-root original routes have a unique canonical redirect plan',()=>{
 const platform=loadPlatformCatalog(),legacy=loadLegacyRouteManifest();
 const aliases=createLegacyAliases(platform,'babylon',legacy);
 const plan=planLegacyRedirects({basePath:options.basePath,canonicalPaths:platform.routes.map(r=>r.path),aliases});
 assert.equal(plan.length,77);
 assert.equal(new Set(plan.map(r=>r.file)).size,77);
 assert.ok(plan.every(r=>r.href.startsWith('/3d-academy/courses/babylon/')));
});
test('redirect preserves encoded query and fragment, with canonical and manual link',()=>{
 const entry=planLegacyRedirects(options)[0],html=renderLegacyRedirect(entry);
 assert.match(html,/name="robots" content="noindex,follow"/);
 assert.ok(html.includes('rel="canonical" href="'+entry.href+'"'));
 assert.ok(html.includes('id="destination" href="'+entry.href+'"'));
 let actual,manual;
 const location={search:'?q=a%26b&next=https%3A%2F%2Fexample.org',hash:'#section%202',replace:value=>{actual=value;}};
 const document={getElementById:id=>{assert.equal(id,'destination');return {setAttribute:(name,value)=>{assert.equal(name,'href');manual=value;}};}};
 runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],{location,document});
 assert.equal(actual,entry.href+location.search+location.hash);
 assert.equal(manual,actual);
});
test('unsafe destinations, chains, duplicates and canonical collisions fail closed',()=>{
 for(const alias of [
  {from:'/',to:options.canonicalPaths[0]},
  {from:'//example.org/',to:options.canonicalPaths[0]},
  {from:'/learn/',to:'//example.org/'},
  {from:'/learn/',to:'/unknown/'},
  {from:'/learn/',to:'/learn/'},
  {from:options.canonicalPaths[0],to:options.canonicalPaths[1]},
  {from:'/../escape/',to:options.canonicalPaths[0]},
 ])assert.throws(()=>planLegacyRedirects({...options,aliases:[alias]}));
 assert.throws(()=>planLegacyRedirects({...options,aliases:[options.aliases[0],options.aliases[0]]}));
 assert.throws(()=>planLegacyRedirects({...options,basePath:'//evil/'}));
});
test('only explicit SSR stubs may be replaced; all sources and targets are preflighted',t=>{
 const root=mkdtempSync(join(tmpdir(),'redirect-stubs-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const put=(route,content)=>{const file=join(root,route.slice(1),'index.html');mkdirSync(dirname(file),{recursive:true});writeFileSync(file,content);};
 const plan=planLegacyRedirects(options);
 const stub=entry=>'<main data-legacy-redirect="'+entry.to+'"><a href="'+entry.href+'">Open</a></main>';
 put(plan[0].from,stub(plan[0]));
 assert.throws(()=>replaceRenderedLegacyStubs(root,options),/Missing built redirect target/);
 assert.equal(readFileSync(join(root,plan[0].file),'utf8'),stub(plan[0]));
 for(const entry of plan)put(entry.to,'canonical');
 assert.throws(()=>replaceRenderedLegacyStubs(root,options),/Missing rendered redirect stub/);
 assert.equal(readFileSync(join(root,plan[0].file),'utf8'),stub(plan[0]));
 put(plan[1].from,'actual content');
 assert.throws(()=>replaceRenderedLegacyStubs(root,options),/non-redirect page/);
 assert.equal(readFileSync(join(root,plan[0].file),'utf8'),stub(plan[0]));
 put(plan[1].from,stub(plan[1]));
 assert.deepEqual(replaceRenderedLegacyStubs(root,options),plan);
 for(const entry of plan){
  assert.equal(readFileSync(join(root,entry.file),'utf8'),renderLegacyRedirect(entry));
  assert.equal(readFileSync(join(root,entry.to.slice(1),'index.html'),'utf8'),'canonical');
 }
 assert.throws(()=>replaceRenderedLegacyStubs(root,options),/non-redirect page/);
});
