// PF14 browser evidence from the exact isolated two-course build.
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {deployment}=require('../../../scripts/platform/deployment.cjs');
const base=deployment.previewBasePath;
const root=path.resolve(process.env.PF14_ISOLATED_ROOT,'apps/academy/build');
const reportDir=process.env.PF14_REPORT_DIR;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(!pathname.startsWith(base))return res.writeHead(404).end();
  let file=path.resolve(root,decodeURIComponent(pathname.slice(base.length)));
  if(file!==root&&!file.startsWith(root+path.sep))return res.writeHead(403).end();
  if((await fs.stat(file)).isDirectory())file=path.join(file,'index.html');
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(await fs.readFile(file));
 }catch{res.writeHead(404).end();}
});
const report={schemaVersion:1,sha:process.env.GITHUB_SHA,success:false,cold:[],search:[],progress:null,errors:[]};
async function main(){
 const build=JSON.parse(await fs.readFile(path.join(reportDir,'build.json'),'utf8'));
 assert.equal(build.sha,report.sha);
 assert.equal(build.success,true);
 assert.equal(build.publicationBlocked,true);
 assert.deepEqual(build.lessons,{babylon:72,'engine-fixture':2});
 const fixture='engine-fixture',babylon='babylon';
 const [first,second]=build.fixtureLessonPaths;
 assert.ok(first.startsWith('/courses/'+fixture+'/learn/'));
 const id=first.split('/').filter(Boolean).at(-1);
 const firstBabylon=first.replace('/courses/'+fixture+'/','/courses/'+babylon+'/');
 const secondBabylon=second.replace('/courses/'+fixture+'/','/courses/'+babylon+'/');
 const key=course=>'3d-academy:progress:v2:'+course;
 const marker='pf14syntheticcoursemarker';
 let browser;
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const url=route=>origin+base+route.replace(/^\//,'');
 const runtime=url(build.runtimeChunk);
 assert.ok(Array.isArray(build.babylonRuntimeChunks)&&build.babylonRuntimeChunks.length>0);
 const engineUrls=new Set(build.babylonRuntimeChunks.map(url));
 const engineRequests=requests=>Array.from(new Set(requests.filter(request=>engineUrls.has(request))));
 const index=course=>url('/search/courses/'+course+'/search-index.json');
 const contextOptions={serviceWorkers:'block'}; // Measure page network, not an installed PWA cache.
 const watch=(page,requests)=>{
  page.on('request',req=>requests.push(req.url()));
  page.on('pageerror',error=>report.errors.push({url:page.url(),message:error.message}));
  page.on('console',message=>{if(message.type()==='error')console.error('PF14 browser console '+page.url()+': '+message.text().slice(0,2000));});
 };
 const ready=async(page,route)=>{
  assert.equal((await page.goto(url(route),{waitUntil:'load',timeout:60000}))?.status(),200);
  await page.locator('h1').first().waitFor({state:'visible'});
 };
 const lessonReady=async(page,course,expected)=>{
  await page.waitForFunction(({id,expected})=>{
   const select=document.getElementById('progress-'+id);
   return select&&!select.disabled&&(expected===null||select.value===expected);
  },{id,expected});
  await page.locator('.academy-learning-version a[href="'+base+'courses/'+course+'/versions/"]').waitFor();
 };
 const cardsReady=async page=>{
  for(const course of [babylon,fixture])await page.locator('article[data-course-id="'+course+'"] .academy-course-progress[data-loaded=true]').waitFor();
 };
 const noRuntime=requests=>assert.ok(!requests.includes(runtime),'Fixture runtime loaded before explicit action');
 const settled=page=>page.waitForLoadState('networkidle',{timeout:30000});
 const progress=async(page,course)=>page.evaluate(k=>localStorage.getItem(k),key(course));
 const waitSaved=(page,course,value)=>page.waitForFunction(({key,id,value})=>{
  const data=JSON.parse(localStorage.getItem(key)||'{}');
  return data.schemaVersion===2&&(data.lessons?.[id]??null)===value;
 },{key:key(course),id,value});
 const select=page=>page.locator('#progress-'+id);
 const switchCourse=async(page,course)=>{
  const trigger=page.locator('.navbar .academy-course-switcher:visible');
  await trigger.waitFor();
  // Docusaurus can apply className to the trigger instead of the wrapper.
  // Resolve the owning dropdown, then select its real visible menu link.
  const dropdown=trigger.locator('xpath=ancestor-or-self::*[contains(concat(" ",normalize-space(@class)," ")," dropdown ")][1]');
  await dropdown.waitFor();
  const link=dropdown.locator('.dropdown__menu a[href="'+base+'courses/'+course+'/"]');
  assert.equal(await link.count(),1,'Expected one course menu link: '+course);
  await trigger.hover();
  await link.waitFor({state:'visible'});
  await link.click();
  await page.waitForURL(url('/courses/'+course+'/'));
 };
 const captureFailure=async(page,stage,requests)=>{
  report.failure={stage,url:page.url(),requests:requests.slice(-100)};
  try{
   report.failure.navbar=await page.locator('.navbar').first().evaluate(node=>node.outerHTML);
   await page.screenshot({path:path.join(reportDir,'failure-'+stage+'.png'),fullPage:true,timeout:10000});
  }catch(error){report.failure.diagnosticError=String(error);}
 };
 try{
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  report.chromium=browser.version();
  report.runtimeChunk=build.runtimeChunk;
  for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
   for(const route of ['/','/courses/',firstBabylon,first]){
    const context=await browser.newContext({...contextOptions,viewport});
    try{
     const page=await context.newPage(),requests=[];watch(page,requests);
     await ready(page,route);
     if(route===firstBabylon)await lessonReady(page,babylon,'');
     else if(route===first)await lessonReady(page,fixture,'');
     else await cardsReady(page);
     await settled(page);
     noRuntime(requests);
     const engine=engineRequests(requests);
     if(route!==firstBabylon)assert.deepEqual(engine,[],'Babylon engine requested on platform or fixture page: '+route);
     report.cold.push({viewport,route,runtimeRequested:false,babylonRuntimeRequests:engine,scriptRequests:requests.filter(u=>u.endsWith('.js')).length});
    }finally{await context.close();}
   }
  }
  const context=await browser.newContext({...contextOptions,viewport:{width:1440,height:1000}});
  const page=await context.newPage(),requests=[];watch(page,requests);
  try{
   await ready(page,'/courses/');await cardsReady(page);
   const card=course=>page.locator('article[data-course-id="'+course+'"]');
   await card(babylon).locator('.academy-course-progress a').click();
   await page.waitForURL(url(firstBabylon));await lessonReady(page,babylon,'');
   await select(page).selectOption('applied');await waitSaved(page,babylon,'applied');
   const babylonBytes=await progress(page,babylon);
   assert.equal(JSON.parse(babylonBytes).courseId,babylon);
   // Native course switcher must change the active navbar and overview.
   await switchCourse(page,fixture);
   await page.locator('main[data-course-id="'+fixture+'"]').waitFor();
   await page.locator('.navbar .academy-course-section--learn[href="'+base+'courses/'+fixture+'/learn/"]').waitFor();
   await page.locator('main a[href="'+base+'courses/'+fixture+'/beginner/"]').first().click();
   await page.waitForURL(url('/courses/'+fixture+'/beginner/'));
   await page.getByText('Загрузка прогресса…',{exact:true}).waitFor({state:'hidden'});
   const search=page.getByRole('searchbox',{name:'Поиск по программе'});
   await search.fill(marker);
   await page.getByRole('checkbox',{name:'Искать в содержимом уроков и примерах кода'}).check();
   await page.getByText('Поиск по тексту активен.',{exact:true}).waitFor();
   assert.equal(await page.locator('.academy-lesson-heading').count(),2);
   assert.ok(requests.includes(index(fixture)));
   assert.ok(!requests.includes(index(babylon)));
   report.search.push({course:fixture,results:2,index:index(fixture)});
   await page.locator('.academy-lesson-heading a[href="'+base+first.slice(1)+'"]').click();
   await page.waitForURL(url(first));await lessonReady(page,fixture,'');
   await settled(page);noRuntime(requests);
   const runtimeResponse=page.waitForResponse(response=>response.url()===runtime&&response.status()===200);
   await page.getByRole('button',{name:'Run fixture runtime',exact:true}).click();
   await runtimeResponse;
   await page.waitForFunction(()=>document.querySelector('[data-fixture-runtime]')?.textContent==='pf14runtimeuniquemarker');
   assert.equal(requests.filter(u=>u===runtime).length,1);
   await select(page).selectOption('mastered');await waitSaved(page,fixture,'mastered');
   const fixtureBytes=await progress(page,fixture);
   assert.equal(JSON.parse(fixtureBytes).courseId,fixture);
   assert.equal(await progress(page,babylon),babylonBytes);
   await page.reload();await lessonReady(page,fixture,'mastered');
   await switchCourse(page,babylon);
   await page.locator('.navbar .academy-course-section--program[href="'+base+'courses/'+babylon+'/beginner/"]').click();
   await page.waitForURL(url('/courses/'+babylon+'/beginner/'));
   await page.getByText('Загрузка прогресса…',{exact:true}).waitFor({state:'hidden'});
   await search.fill(marker);
   await page.getByRole('checkbox',{name:'Искать в содержимом уроков и примерах кода'}).check();
   await page.getByText('Поиск по тексту активен.',{exact:true}).waitFor();
   await page.getByText('Нет подходящих уроков. Измените запрос или фильтр.').waitFor();
   assert.ok(requests.includes(index(babylon)));
   report.search.push({course:babylon,results:0,index:index(babylon)});
   await ready(page,'/courses/');await cardsReady(page);
   for(const [course,next,count] of [[babylon,secondBabylon,'1 из 72'],[fixture,second,'1 из 2']]){
    assert.equal(await card(course).locator('.academy-course-count strong').innerText(),count);
    assert.equal(await card(course).locator('.academy-course-progress a').getAttribute('href'),base+next.slice(1));
   }
   await page.screenshot({path:path.join(reportDir,'directory-progress.png'),fullPage:true});
   await ready(page,firstBabylon);await lessonReady(page,babylon,'applied');
   await select(page).selectOption('');await waitSaved(page,babylon,null);
   assert.equal(await progress(page,fixture),fixtureBytes);
   await ready(page,first);await lessonReady(page,fixture,'mastered');
   await page.screenshot({path:path.join(reportDir,'fixture-lesson.png'),fullPage:true});
   report.progress={sameLocalId:id,separateEnvelopes:true,reloadPreserved:true,independentReset:true,directoryResume:true};
   report.runtime={coldExcluded:true,explicitRequest:true,markerRendered:true};
   report.switcher={bothDirections:true,scopedNavbar:true};
  }catch(error){
   await captureFailure(page,'course-navigation',requests);
   throw error;
  }finally{await context.close();}
  // Positive control: the classified Babylon files must actually be observed
  // on a real WebGL laboratory. This is a separate cold context.
  const engineContext=await browser.newContext({...contextOptions,viewport:{width:1440,height:1000}});
  try{
   const page=await engineContext.newPage(),requests=[];watch(page,requests);
   await ready(page,'/courses/babylon/labs/transform/');
   const start=page.getByRole('button',{name:'Запустить 3D',exact:true});
   const stop=page.getByRole('button',{name:'Остановить 3D',exact:true});
   // The lab starts inactive, but tolerate an already-active real scene.
   await page.locator('.academy-lab').waitFor();
   if(await start.isVisible())await start.click();
   else await stop.waitFor();
   await page.locator('canvas[data-rendered="true"]').waitFor({timeout:60000});
   await settled(page);
   const observed=engineRequests(requests);
   assert.ok(observed.length>0,'Positive control did not request any classified Babylon module chunk');
   noRuntime(requests);
   report.reverseRuntime={engineChunkCount:engineUrls.size,positiveControl:observed,platformAndFixtureExcluded:true};
  }finally{await engineContext.close();}
  assert.deepEqual(report.errors,[]);
  report.success=true;
 }catch(error){report.error=String(error.stack??error);throw error;}
 finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
  await fs.writeFile(path.join(reportDir,'browser.json'),JSON.stringify(report,null,2)+'\n');
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
