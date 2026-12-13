import assert from 'node:assert/strict';
import {join} from 'node:path';
// The service worker may already control a reloaded page before React effects run.
// A real status reply proves that Root registered its event listeners and hydrated.
async function fireInstallPrompt(page){
 await page.getByRole('button',{name:'Скачать',exact:true}).waitFor();
 await page.evaluate(()=>window.dispatchEvent(new Event('academy-test-install')));
 // The navbar action is rendered only after Root processes the install event.
 await page.locator('.academy-install-nav').first().waitFor({state:'attached'});
}
async function auditInstallOffer(browser,base,output){
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:844}});
  try{
   await context.addInitScript(()=>{
    // Isolate simulated native prompts from browser-generated ones in this test only.
    window.addEventListener('beforeinstallprompt',event=>{if(event.isTrusted){event.preventDefault();event.stopImmediatePropagation();}},true);
    const fire=()=>{const event=new Event('beforeinstallprompt',{cancelable:true});Object.defineProperties(event,{prompt:{value:async()=>{}},userChoice:{value:Promise.resolve({outcome:'dismissed'})}});window.dispatchEvent(event);};
    window.addEventListener('academy-test-install',fire);
   });
   const page=await context.newPage();
   await page.goto(base.href,{waitUntil:'load'});
   await page.waitForFunction(()=>navigator.serviceWorker.controller);
   await fireInstallPrompt(page);
   const dialog=page.getByRole('dialog',{name:'Установить 3D Academy'});
   await dialog.waitFor({state:'visible'});
   const bounds=await dialog.boundingBox();
   assert.ok(bounds&&bounds.x>=0&&bounds.x+bounds.width<=width+1);
   if(width===390)assert.ok(Math.abs(bounds.y+bounds.height-844)<2,'Mobile sheet must align with bottom');
   await page.screenshot({path:join(output,'academy-install-'+width+'.png')});
   await page.keyboard.press('Escape');
   await dialog.waitFor({state:'hidden'});
   assert.ok(await page.evaluate(()=>Number(localStorage.getItem('academy:pwa:offer-dismissed'))>0));
   await page.reload({waitUntil:'load'});
   await fireInstallPrompt(page);
   await page.waitForTimeout(3300);
   assert.equal(await dialog.isVisible(),false,'Cooldown must suppress automatic offer');
   if(width===390)await page.locator('.navbar__toggle').click();
   await page.getByRole('button',{name:'Установить',exact:true}).click();
   await dialog.waitFor({state:'visible'});
   await dialog.getByRole('button',{name:'Установить приложение'}).click();
   await dialog.waitFor({state:'hidden'});
   const manual=page.getByRole('button',{name:'Установить',exact:true});
   await manual.click();
   await dialog.getByText('Откройте меню браузера',{exact:false}).waitFor();
   await page.keyboard.press('Escape');
   await page.evaluate(()=>localStorage.setItem('academy:pwa:offer-dismissed',String(Date.now()-31*86400000)));
   await page.reload({waitUntil:'load'});
   await fireInstallPrompt(page);
   await dialog.waitFor({state:'visible'});
   await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
   await dialog.waitFor({state:'hidden'});
   assert.equal(await manual.count(),0,'Installed app must hide install action');
  }finally{await context.close();}
 }
}

async function auditPlatformInstall(browser,base){
 const cases=[
  {ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',instruction:'На экран Домой'},
  {ua:'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',instruction:'Добавить в Dock'},
  {ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',standalone:true}
 ];
 for(const scenario of cases){
  const context=await browser.newContext({userAgent:scenario.ua,viewport:{width:390,height:844}});
  try{
   await context.addInitScript(standalone=>{
    Object.defineProperty(navigator,'standalone',{get:()=>standalone});
    window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();event.stopImmediatePropagation();},true);
   },Boolean(scenario.standalone));
   const page=await context.newPage();
   await page.goto(base.href,{waitUntil:'load'});
   await page.waitForFunction(()=>navigator.serviceWorker.controller);
   const dialog=page.getByRole('dialog',{name:'Установить 3D Academy'});
   if(scenario.standalone){
    await page.waitForTimeout(3300);
    assert.equal(await dialog.isVisible(),false);
    await page.locator('.navbar__toggle').click();
    assert.equal(await page.getByRole('button',{name:'Установить',exact:true}).count(),0);
   }else{
    await dialog.getByText(scenario.instruction,{exact:false}).waitFor({timeout:15000});
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
   }
  }finally{await context.close();}
 }
}

export async function auditPwa(browser,base,output){
 await auditInstallOffer(browser,base,output);
 await auditPlatformInstall(browser,base);
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'allow'});
 const page=await context.newPage();page.setDefaultTimeout(60000);
 const url=route=>new URL(route,base).href;
 try{
  await page.goto(url(''),{waitUntil:'load'});
  const manifestUrl=await page.locator('link[rel=manifest]').getAttribute('href');
  assert.equal(new URL(manifestUrl,base).href,url('pwa/manifest.webmanifest'));
  const manifest=await(await context.request.get(url('pwa/manifest.webmanifest'))).json();
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.name,'3D Academy');assert.equal(manifest.short_name,'3D Academy');
  assert.equal(new URL(manifest.start_url,url('pwa/manifest.webmanifest')).href,base.href);
  assert.equal(new URL(manifest.scope,url('pwa/manifest.webmanifest')).href,base.href);
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/academy-sw.js'));
  const download=page.getByRole('button',{name:'Скачать'});
  await download.waitFor();
  const metadata=await(await context.request.get(url('pwa/inventory.json'))).json();
  assert.ok(metadata.files>0&&metadata.bytes>0&&metadata.bytes<=150*1024*1024,'Offline package exceeds build budget');
  assert.deepEqual(await page.evaluate(async()=> (await caches.keys()).filter(key=>key.startsWith('babylon-academy-offline-v1:'))),[],'No unsolicited offline download');
  assert.equal(await page.locator('.lab-canvas').count(),0,'Home must not start WebGL');
  // Seed independent cache namespaces after activation. Download and removal
  // must not modify either a historical deployment or another application.
  const protectedCaches=['babylon-academy-offline-v1:/babylon-js-ai/:legacy-fixture','unrelated-app:fixture'];
  const protectedUrl=new URL('/cache-isolation-fixture',base).href;
  await page.evaluate(async({names,entry})=>{
   for(const name of names){const cache=await caches.open(name);await cache.put(entry,new Response(name));}
  },{names:protectedCaches,entry:protectedUrl});
  const assertProtected=async()=>assert.deepEqual(await page.evaluate(async({names,entry})=>{
   const values=[];for(const name of names){if(!await caches.has(name)){values.push(null);continue;}values.push(await (await (await caches.open(name)).match(entry))?.text()??null);}return values;
  },{names:protectedCaches,entry:protectedUrl}),protectedCaches);
  await download.click();
  await page.getByRole('button',{name:'Удалить офлайн-копию'}).waitFor({timeout:240000});
  await assertProtected();
  await page.screenshot({path:join(output,'academy-pwa-ready.png'),fullPage:true});
  // Scope is a shared origin; the worker must explicitly bypass technical routes.
  const docs=await page.goto(url('docs/'),{waitUntil:'load'});
  assert.equal(docs.status(),200);assert.equal(docs.fromServiceWorker(),false);
  await page.goto(url(''),{waitUntil:'load'});
  // Page offline emulation alone can leave a worker-owned network request
  // reachable. Abort actual outgoing requests at the context boundary as
  // well; cached responses still come from the real Service Worker.
  const denyNetwork=route=>route.abort('internetdisconnected');
  await context.route('**/*',denyNetwork);
  await context.setOffline(true);
  const worker=context.serviceWorkers().find(candidate=>candidate.url()===url('academy-sw.js'));
  assert.ok(worker,'Expected running Academy Service Worker');
  const networkUnavailable=await worker.evaluate(async probe=>{
   try{await fetch(probe,{cache:'no-store'});return false;}
   catch{return true;}
  },url('release-info.json'));
  assert.equal(networkUnavailable,true,'Worker network must actually be unavailable');

  const lesson=await page.goto(url('courses/babylon/learn/beginner/beginner-introduction-graphics/'),{waitUntil:'load'});
  assert.equal(lesson.status(),200);assert.equal(lesson.fromServiceWorker(),true);
  await page.locator('h1').first().waitFor();
  // A previously bookmarked lesson also resolves from the verified offline cache.
  const legacy=url('learn/beginner/beginner-introduction-graphics/');
  const canonical=url('courses/babylon/learn/beginner/beginner-introduction-graphics/');
  try{await page.goto(legacy+'#offline-bookmark',{waitUntil:'commit'});}
  catch(error){if(!String(error).includes('ERR_ABORTED'))throw error;}
  try{await page.waitForURL(canonical+'#offline-bookmark',{waitUntil:'load'});}
  catch(error){
   const state=await page.evaluate(()=>({url:location.href,heading:document.querySelector('h1')?.textContent,controller:navigator.serviceWorker?.controller?.scriptURL})).catch(()=>null);
   console.error('Offline legacy navigation state: '+JSON.stringify(state));
   throw error;
  }
  await page.locator('h1').first().waitFor();
  const result=page.getByLabel('Ваш результат',{exact:true});
  await result.selectOption('applied');
  await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>document.querySelector('[id^="progress-beginner-"]')?.value==='applied');
  await page.getByText('Нет соединения.',{exact:false}).first().waitFor();
  // The platform directory and lazy progress component are also in the snapshot.
  const directory=await page.goto(url('courses/'),{waitUntil:'load'});
  assert.equal(directory.status(),200);assert.equal(directory.fromServiceWorker(),true);
  const card=page.locator('.academy-course-directory article[data-course-id="babylon"] .academy-course-progress[data-loaded=true]');
  await card.getByRole('link',{name:'Продолжить обучение',exact:true}).waitFor();
  assert.equal(await card.locator('progress').getAttribute('value'),'1');
  await page.screenshot({path:join(output,'academy-pwa-offline-directory.png')});
  // The actual cached search index must remain available, with the worker enabled.
  await page.goto(url('courses/babylon/beginner/'),{waitUntil:'load'});
  const query=page.getByRole('searchbox',{name:'Поиск по программе'});
  await query.fill('getAbsolutePivotPoint');
  const indexResponse=page.waitForResponse(response=>response.url()===url('search/courses/babylon/search-index.json'));
  await page.getByRole('checkbox',{name:'Искать в содержимом уроков и примерах кода'}).check();
  const cachedIndex=await indexResponse;
  assert.equal(cachedIndex.status(),200);assert.equal(cachedIndex.fromServiceWorker(),true);
  await page.getByText('Поиск по тексту активен.',{exact:true}).waitFor();
  await page.locator('a[href$="/beginner-transformations-pivot/"]').first().waitFor({state:'visible'});
  await page.goto(url('courses/babylon/labs/transform/'),{waitUntil:'load'});
  await page.getByRole('button',{name:'Запустить 3D',exact:true}).click();
  await page.locator('.lab-viewport[data-viewport-state=ready] canvas').waitFor({timeout:60000});
  await page.screenshot({path:join(output,'academy-pwa-offline-lab.png')});
  await page.goto(url(''),{waitUntil:'load'});
  await page.getByRole('button',{name:'Удалить офлайн-копию'}).click();
  await page.getByRole('button',{name:'Скачать'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Скачать'}).isDisabled(),true,'Offline download must be disabled');
  assert.deepEqual(await page.evaluate(async prefix=> (await caches.keys()).filter(key=>key.startsWith(prefix)),'babylon-academy-offline-v1:'+base.pathname+':'),[],'Current deployment snapshot must actually be removed');
  await assertProtected();
  const fallback=await page.goto(url('courses/babylon/learn/beginner/beginner-introduction-graphics/'),{waitUntil:'load'});
  assert.equal(fallback.fromServiceWorker(),true,'Fallback must come from the actual worker');
  assert.equal(fallback.status(),503);
  await page.getByRole('heading',{name:'Нет подключения к интернету'}).waitFor();
  await context.unroute('**/*',denyNetwork);
  await context.setOffline(false);
  await page.goto(url('courses/babylon/learn/beginner/beginner-introduction-graphics/'),{waitUntil:'load'});
  await page.waitForFunction(()=>document.querySelector('[id^="progress-beginner-"]')?.value==='applied');
  return {installOffer:true,platformInstallSimulation:true,standaloneManifest:true,technicalBypass:true,offlineLesson:true,offlineDirectory:true,cacheIsolation:true,offlineSearch:true,offlineWebGL:true,removeOffline:true,offlineFallback:true,workerNetworkUnavailable:true,progressPreserved:true,noAutomaticDownload:true,packageBytes:metadata.bytes,packageFiles:metadata.files};
 }finally{await context.close();}
}
