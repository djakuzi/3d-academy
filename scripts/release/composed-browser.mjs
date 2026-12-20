// Browser checks of the combined preview, not of either standalone build.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,stat,writeFile} from 'node:fs/promises';
import {resolve,join,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
import {deployment} from '../platform/deployment.mjs';
import {listProjectDocs} from '../../apps/documentation/scripts/project-doc-routes.mjs';
import {availableSearchIds,loadRouteManifest} from '../../apps/academy/scripts/routes/route-manifest.mjs';
import {verifyPublic} from './verify-composed-public.mjs';
import {auditInteractionStates} from './interaction-states.mjs';
import {auditControlAlignment} from './control-alignment.mjs';
import {auditPwa} from './pwa-browser.mjs';
import {auditPwaUpdate} from './pwa-update-browser.mjs';
import {auditComposedTypography} from './font-audit.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve(process.env.PREVIEW_DIR||'');
const output=resolve(process.env.QA_DIR||'');
const publicMode=Boolean(process.env.PUBLIC_URL);
const sha=publicMode?process.env.EXPECTED_SHA:process.env.GITHUB_SHA;
assert.ok(process.env.QA_DIR&&process.env.COMPOSED_EVIDENCE);
assert.ok(publicMode?!process.env.PREVIEW_DIR:process.env.PREVIEW_DIR,'Choose public or local preview');
assert.match(sha??'',/^[a-f0-9]{40}$/);
const basePath=deployment.previewBasePath;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.ttf':'font/ttf','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(!pathname.startsWith(basePath)){res.writeHead(404).end();return;}
  let file=resolve(root,pathname.slice(basePath.length));
  if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}
  if((await stat(file)).isDirectory())file=join(file,'index.html');
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(await readFile(file));
 }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
await mkdir(output,{recursive:true});
if(!publicMode)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=new URL(publicMode?process.env.PUBLIC_URL:'http://127.0.0.1:'+server.address().port+basePath);
if(publicMode)assert.equal(base.href,deployment.publicUrl);
const url=route=>new URL(route,base).href;
const report={schemaVersion:1,sha,base:base.href,public:publicMode,checks:[],errors:[],success:false};
let browser,page;
try{
 browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 page=await context.newPage();
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('response',r=>{if(r.url().startsWith(base.href)&&r.status()>=400)report.errors.push('HTTP '+r.status()+' '+r.url());});
 const check=async(id,fn)=>{
  const row={id,success:false};report.checks.push(row);
  try{await fn();row.success=true;console.log('PASS '+id);}catch(e){row.error=String(e);console.error('FAIL '+id+': '+row.error);throw e;}
 };
 const goto=async route=>{
  const response=await page.goto(url(route),{waitUntil:'load',timeout:60000});
  assert.equal(response?.status(),200,route);
  await page.locator('h1').first().waitFor({state:'visible'});
 };
 const get=async route=>{
  const r=await context.request.get(url(route));assert.equal(r.status(),200,route);return r;
 };
 let index;
 await check('exact-route-and-index-bytes',async()=>{
  const evidence=JSON.parse(await readFile(process.env.COMPOSED_EVIDENCE,'utf8'));
  report.publicContract=await verifyPublic({base,sha,evidence,learnerRoutes:loadRouteManifest(),projectRoutes:listProjectDocs()});
 });
 await check('same-sha-and-separated-indexes',async()=>{
  for(const path of ['release-info.json','docs/release-info.json'])assert.equal((await(await get(path)).json()).sha,sha);
  index=await(await get('docs/project-search.json')).json();
  assert.equal(index.mode,'build');
  const expected=listProjectDocs().map(r=>r.url).sort();
  assert.deepEqual([...new Set(index.entries.map(e=>e.url))].sort(),expected);
  const learner=await(await get('search/courses/babylon/search-index.json')).json();
  assert.equal(learner.version,2);assert.equal(learner.courseId,'babylon');
  assert.deepEqual(await(await get('search-index.json')).json(),{version:1,lessons:learner.lessons});
  assert.deepEqual(Object.keys(learner.lessons).sort(),availableSearchIds(loadRouteManifest().filter(route=>!route.id.startsWith('course:engine:'))));
  const engineRoutes=loadRouteManifest().filter(route=>route.id.startsWith('course:engine:'));
  if(engineRoutes.length){
   const engine=await(await get('search/courses/engine/search-index.json')).json();
   assert.equal(engine.version,2);assert.equal(engine.courseId,'engine');
   const engineLessonIds=engineRoutes.filter(route=>route.source?.endsWith('.mdx')).map(route=>route.id.slice('course:engine:lesson:'.length)).sort();
   assert.deepEqual(Object.keys(engine.lessons).sort(),engineLessonIds);
  }
  for(const path of ['project-search.json','project-sources/index.md','docs/search-index.json','docs/learn/','docs/docs/']){
   assert.equal((await context.request.get(url(path))).status(),404,path);
  }
 });
 await check('academy-navigation-remains-learner-only',async()=>{
  await goto('');
  assert.equal(await page.locator('.navbar a[href*="/docs/"]').count(),0);
  await page.setViewportSize({width:390,height:844});
  await page.locator('.navbar__toggle').click();
  const drawer=page.locator('.navbar-sidebar--show .navbar-sidebar');
  await drawer.waitFor({state:'visible'});
  assert.equal(await drawer.locator('a[href*="/docs/"]').count(),0);
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('home-isometric-diagrams',async()=>{
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});await goto('courses/babylon/');
   await page.evaluate(()=>document.fonts.ready);
   for(const name of ['world-space','lunar-outpost']){
    const svg=page.locator('svg[data-diagram="'+name+'"]');
    const info=await svg.evaluate(el=>{
     const r=el.getBoundingClientRect(),v=el.viewBox.baseVal;
     return {width:r.width,height:r.height,ratio:v.width/v.height,left:r.left,right:r.right,viewport:innerWidth};
    });
    assert.ok(info.width>0&&Math.abs(info.width/info.height-info.ratio)<.02,name+' aspect ratio');
    assert.ok(info.left>=-1&&info.right<=info.viewport+1,name+' clipped by viewport');
    await svg.screenshot({path:join(output,'home-'+name+'-'+width+'.png')});
   }
  }
  await page.setViewportSize({width:1440,height:1000});
 });
 await check('documentation-home-and-sidebar',async()=>{
  await goto('docs/');
  assert.ok((await page.locator('.navbar').innerText()).includes('Документация'));
  await page.locator('.theme-doc-sidebar-menu').first().waitFor({state:'visible'});
  await page.screenshot({path:join(output,'documentation-home.png')});
 });
 await check('all-documentation-routes-and-search-anchors',async()=>{
  for(const route of listProjectDocs()){
   const response=await get(route.url);
   const html=await response.text();
   // Parse real rendered markup in a browser, without loading every page bundle.
   const anchors=index.entries.filter(e=>e.url===route.url&&e.anchor).map(e=>e.anchor);
   const missing=await page.evaluate(({html,anchors})=>{
    const doc=new DOMParser().parseFromString(html,'text/html');
    return anchors.filter(id=>!doc.getElementById(id));
   },{html,anchors});
   assert.deepEqual(missing,[],route.url+' missing anchors');
  }
 });
 await check('technical-search-navigation',async()=>{
  await page.locator('.navbar').getByRole('link',{name:'Поиск',exact:true}).click();
  await page.waitForURL(url('docs/search/'));
  const box=page.getByRole('searchbox');
  await page.getByText('Введите запрос.',{exact:true}).waitFor();
  const results=page.getByRole('region',{name:'Результаты поиска'});
  // LocalStorage is covered by the introduction of the permanent progress
  // document. It need not occur in any anchored section of the public index.
  const progress=index.entries.find(entry=>entry.url==='docs/apps/documentation/progress/'&&entry.anchor===''&&entry.text.toLowerCase().includes('localstorage'));
  assert.ok(progress,'Permanent progress document must cover LocalStorage');
  await box.fill('LocalStorage');
  const documentLink=results.getByRole('link',{name:progress.title,exact:true});
  await documentLink.waitFor({state:'visible'});
  assert.equal(new URL(await documentLink.getAttribute('href'),base).href,url(progress.url));
  await documentLink.click();
  await page.waitForURL(url(progress.url));
  await page.locator('.theme-doc-markdown').getByRole('heading',{level:1,name:progress.title,exact:true}).waitFor();
  // Separately require an actual indexed heading in a permanent document,
  // rather than relying on a coincidental match in a temporary working plan.
  await goto('docs/search/');
  await page.getByText('Введите запрос.',{exact:true}).waitFor();
  const sections=index.entries.filter(entry=>entry.url==='docs/project/code/rules/css-and-interaction/'&&entry.heading==='Источники стилей'&&entry.anchor);
  assert.equal(sections.length,1,'Expected permanent CSS source section in production index');
  const section=sections[0];
  await box.fill('Источники стилей');
  const link=results.getByRole('link',{name:section.title+' — '+section.heading,exact:true});
  await link.waitFor({state:'visible'});
  const target=new URL(await link.getAttribute('href'),base);
  assert.equal(target.href,url(section.url)+'#'+encodeURIComponent(section.anchor),'Search must link to the intended permanent section');
  assert.equal(target.origin,base.origin);
  assert.ok(target.pathname.startsWith(basePath+'docs/')&&target.hash,'Expected indexed documentation section');
  const anchor=decodeURIComponent(target.hash.slice(1));
  assert.ok(index.entries.some(entry=>url(entry.url)===target.origin+target.pathname&&entry.anchor===anchor),'Search result does not match the production index');
  await link.click();
  // Docusaurus commits the history URL before the lazy destination chunk mounts.
  // Wait for the exact document and actual indexed heading, not just a changed URL.
  await page.waitForURL(target.href);
  await page.waitForFunction(id=>{
   const element=document.getElementById(id);
   return element!==null&&element.matches('h1,h2,h3,h4,h5,h6')&&!!element.closest('.theme-doc-markdown')&&element.getClientRects().length>0;
  },anchor,{timeout:20000});
  assert.equal(decodeURIComponent(new URL(page.url()).hash.slice(1)),anchor);
  await page.screenshot({path:join(output,'documentation-search-result.png')});
  await goto('docs/search/');
  await page.getByText('Введите запрос.',{exact:true}).waitFor();
  await box.fill('xyzzy-unfindable-789');
  await page.getByText('Ничего не найдено.',{exact:true}).waitFor();
 });
 await check('control-alignment-responsive-matrix',async()=>{
  try{report.alignment=await auditControlAlignment(browser,base,output);}
  catch(error){report.alignment=error.alignmentReport;throw error;}
 });
 await check('interaction-states-four-modes',async()=>{
  try{report.interactions=await auditInteractionStates(browser,base,output);}
  catch(error){report.interactions=error.interactionReport;throw error;}
 });
 await check('mobile-documentation',async()=>{
  await page.setViewportSize({width:320,height:844});
  await goto('docs/');
  await page.evaluate(()=>document.fonts.ready);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal page overflow');
  await page.locator('.navbar__toggle').click();
  const drawer=page.locator('.navbar-sidebar--show .navbar-sidebar');
  await drawer.waitFor({state:'visible'});
  const title=drawer.locator('.navbar-sidebar__brand .navbar__title');
  await title.waitFor({state:'visible'});
  const titleLayout=await title.evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,scrollHeight:el.scrollHeight,whiteSpace:getComputedStyle(el).whiteSpace}));
  assert.ok(titleLayout.width>0&&titleLayout.scrollWidth<=titleLayout.width+1&&titleLayout.scrollHeight<=titleLayout.height+1,'Drawer title clipped at 320px');
  assert.equal(titleLayout.whiteSpace,'normal');
  report.mobileDocumentationTitle=titleLayout;
  await page.screenshot({path:join(output,'documentation-mobile-drawer-320.png')});
  // A documentation page opens the secondary document sidebar by default.
  // Return to the primary navbar before trying its links; hidden off-canvas
  // primary links can still be present in the accessibility tree.
  const secondary=drawer.locator('.navbar-sidebar__items--show-secondary');
  const primarySearch=drawer.getByRole('link',{name:'Поиск',exact:true});
  await page.waitForFunction(()=>{
   const menu=document.querySelector('.navbar-sidebar--show .navbar-sidebar__items');
   if(!menu)return false;
   if(menu.classList.contains('navbar-sidebar__items--show-secondary'))return !!menu.querySelector('.navbar-sidebar__back');
   const link=Array.from(menu.querySelectorAll('a')).find(a=>a.textContent.trim()==='Поиск');
   const rect=link?.getBoundingClientRect();
   return rect&&rect.left>=0&&rect.right<=innerWidth+1&&rect.width>0;
  });
  if(await secondary.count()){
   await secondary.locator('.navbar-sidebar__back').click();
   await secondary.waitFor({state:'detached'});
  }
  await primarySearch.click();
  await page.waitForURL(url('docs/search/'));
  await page.getByText('Введите запрос.',{exact:true}).waitFor();
  await page.screenshot({path:join(output,'documentation-mobile-search.png')});
 });
 await check('typography-and-font-requests',async()=>{
  try{report.typography=await auditComposedTypography(browser,base,listProjectDocs());}
  catch(error){report.typography=error.fontReport;throw error;}
 });
 await check('academy-pwa-offline',async()=>{report.pwa=await auditPwa(browser,base,output);});
 // The two-version fixture owns its own temporary origin and never changes
 // public files or the verified preview artifact. Public smoke remains real.
 if(!publicMode)await check('academy-pwa-update-lifecycle',async()=>{
  try{report.pwaUpdate=await auditPwaUpdate(browser,{root,basePath,output,sha});}
  catch(error){report.pwaUpdate=error.pwaUpdateReport;throw error;}
 });
 await check('no-browser-errors',async()=>assert.deepEqual(report.errors,[]));
 report.success=true;
 console.log('Combined site: '+report.checks.length+' browser checks passed.');
}catch(error){
 report.error=String(error.stack||error);
 if(page)try{await page.screenshot({path:join(output,'combined-failure.png')});}catch{}
 throw error;
}finally{
 if(browser)await browser.close();
 if(server.listening)await new Promise(r=>server.close(r));
 await writeFile(join(output,'composed-browser.json'),JSON.stringify(report,null,2)+'\n');
}
