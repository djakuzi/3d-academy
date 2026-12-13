// Actual Chromium service worker lifecycle against an isolated preview origin.
// Only the served worker version is changed; production files are read-only.
// Do not run this fixture against the public deployment.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFile,stat,writeFile} from 'node:fs/promises';
import {resolve,join,extname,sep} from 'node:path';

const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.wasm':'application/wasm'};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

export async function auditPwaUpdate(browser,{root,basePath,output,sha}){
 const report={schemaVersion:1,sha,fixture:'same-production-assets-two-worker-versions',success:false};
 const original=await readFile(join(root,'academy-sw.js'),'utf8');
 const first=original.indexOf('\n');
 const line=original.slice(0,first);
 assert.ok(line.startsWith('const RELEASE = ')&&line.endsWith(';'),'Unexpected generated worker header');
 const metadata=JSON.parse(line.slice('const RELEASE = '.length,-1));
 assert.match(metadata.version,/^[a-f0-9]{24}$/);
 assert.ok(metadata.entries.some(entry=>entry.route===''),'Offline inventory must include platform home');
 const versionA=metadata.version;
 const versionB=digest(versionA+':qa-update-fixture').slice(0,24);
 assert.notEqual(versionA,versionB);
 const next='const RELEASE = '+JSON.stringify({...metadata,version:versionB})+';'+original.slice(first);
 report.versions={old:versionA,new:versionB,files:metadata.files,bytes:metadata.bytes};
 let served=original,hold=null;
 // Controlled network delay on the real worker's first offline download
 // request, not a mocked message or a synthetic worker.
 const server=createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   if(!pathname.startsWith(basePath)){res.writeHead(404).end();return;}
   if(pathname===basePath+'academy-sw.js'){
    res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(served);return;
   }
   if(pathname===basePath&&hold){
    const gate=hold;gate.arrived=true;await gate.promise;
   }
   let file=resolve(root,pathname.slice(basePath.length));
   if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}
   if((await stat(file)).isDirectory())file=join(file,'index.html');
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(await readFile(file));
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 const base=new URL('http://127.0.0.1:'+server.address().port+basePath);
 const prefix='babylon-academy-offline-v1:'+base.pathname+':';
 const oldCache=prefix+versionA,newCache=prefix+versionB;
 const protectedCaches=['babylon-academy-offline-v1:/babylon-js-ai/:old-installation','unrelated-app:qa'];
 const progressKey='3d-academy:progress:v2:babylon';
 let context,page,other;
 const status=p=>p.evaluate(()=>new Promise((resolve,reject)=>{
  const controller=navigator.serviceWorker.controller;
  if(!controller){reject(Error('No controlling service worker'));return;}
  const channel=new MessageChannel();
  const timer=setTimeout(()=>{channel.port1.close();reject(Error('Worker STATUS timeout'));},10000);
  channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();resolve(event.data);};
  controller.postMessage({type:'STATUS'},[channel.port2]);
 }));
 const openHome=async p=>{
  assert.equal((await p.goto(base.href,{waitUntil:'load',timeout:60000}))?.status(),200);
  await p.waitForFunction(()=>navigator.serviceWorker.controller);
  await p.getByRole('button',{name:'Скачать',exact:true}).waitFor();
 };
 const resume=p=>p.locator('.academy-course-directory article[data-course-id="babylon"] .academy-course-progress[data-loaded=true]');
 const update=p=>p.getByRole('button',{name:'Обновить приложение',exact:true});
 const releaseHold=()=>{const gate=hold;hold=null;gate?.release();};
 const snapshots=()=>page.evaluate(async({prefix,oldCache,newCache,protectedCaches})=>{
  const names=await caches.keys();
  const contents=[];
  for(const name of protectedCaches)contents.push(names.includes(name)?await (await (await caches.open(name)).match(location.origin+'/pwa-qa-sentinel'))?.text()??null:null);
  return {current:names.filter(name=>name.startsWith(prefix)),old:names.includes(oldCache),next:names.includes(newCache),protected:contents};
 },{prefix,oldCache,newCache,protectedCaches});
 try{
  context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'allow',reducedMotion:'reduce'});
  await context.addInitScript(()=>{if(!localStorage.getItem('academy:pwa:offer-dismissed'))localStorage.setItem('academy:pwa:offer-dismissed',String(Date.now()));});
  page=await context.newPage();other=await context.newPage();
  page.setDefaultTimeout(60000);other.setDefaultTimeout(60000);
  await openHome(page);
  assert.equal((await status(page)).version,versionA);
  assert.equal((await status(page)).updateProtocol,2);
  assert.deepEqual((await snapshots()).current,[]);
  // Record actual lesson progress through the production control.
  await resume(page).getByRole('link',{name:'Начать обучение',exact:true}).click();
  const result=page.getByLabel('Ваш результат',{exact:true});
  await result.waitFor();await page.waitForFunction(()=>{const el=document.querySelector('[id^="progress-beginner-"]');return el&&!el.disabled;});
  await result.selectOption('applied');
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)||'{}').schemaVersion===2,progressKey);
  const saved=await page.evaluate(key=>localStorage.getItem(key),progressKey);
  assert.ok(saved&&Object.values(JSON.parse(saved).lessons).includes('applied'));
  const protectedStorage={
   'babylon-academy:capstone:v1':'{"qaDraft":"preserved"}',
   '3d-academy:progress:v2:other':'{"schemaVersion":2,"courseId":"other","lessons":{"fixture":"mastered"}}',
  };
  await page.evaluate(async({values,names})=>{
   for(const [key,value] of Object.entries(values))localStorage.setItem(key,value);
   for(const name of names){const cache=await caches.open(name);await cache.put(location.origin+'/pwa-qa-sentinel',new Response(name));}
  },{values:protectedStorage,names:protectedCaches});
  await openHome(page);await openHome(other);
  await resume(page).getByRole('link',{name:'Продолжить обучение',exact:true}).waitFor();
  await resume(other).getByRole('link',{name:'Продолжить обучение',exact:true}).waitFor();
  // Advance only the worker response on this temporary server. Existing
  // clients must continue to be controlled by version A until approval.
  served=next;
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
  await page.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration())?.waiting?.state==='installed');
  await update(page).waitFor();await update(other).waitFor();
  assert.equal((await status(page)).version,versionA);
  assert.equal((await status(other)).version,versionA);
  report.waitingBeforeApproval=true;
  await page.screenshot({path:join(output,'academy-pwa-update-waiting.png')});
  await context.setOffline(true);
  await page.waitForFunction(()=>!navigator.onLine);
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('button')).some(button=>button.textContent==='Обновить приложение'&&button.disabled));
  assert.equal(await update(page).isDisabled(),true);
  await context.setOffline(false);
  await page.waitForFunction(()=>navigator.onLine);
  report.offlineUpdateBlocked=true;
  // Pause one actual inventory request; active worker must refuse an
  // update requested from the second tab until this download terminates.
  const gate={arrived:false};
  gate.promise=new Promise(resolve=>{gate.release=resolve;});
  hold=gate;
  const download=page.getByRole('button',{name:'Скачать',exact:true});
  await download.click();
  const deadline=Date.now()+15000;
  while(!gate.arrived&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,30));
  assert.ok(gate.arrived,'Expected a real worker download request');
  assert.equal(await update(page).isDisabled(),true);
  await update(other).click();
  await other.locator('.academy-pwa-notice').getByRole('alert').filter({hasText:'Дождитесь окончания операции'}).waitFor();
  assert.equal((await status(other)).version,versionA);
  report.crossTabUpdateBlocked=true;
  releaseHold();
  await page.getByRole('button',{name:'Удалить офлайн-копию',exact:true}).waitFor({timeout:240000});
  assert.equal((await status(page)).ready,true);
  assert.deepEqual((await snapshots()).current,[oldCache]);
  assert.deepEqual((await snapshots()).protected,protectedCaches);
  report.oldSnapshotVerified=true;
  // Approval from the second tab must reload both controlled pages.
  const reloadA=page.waitForEvent('framenavigated',{predicate:frame=>frame===page.mainFrame(),timeout:60000});
  const reloadB=other.waitForEvent('framenavigated',{predicate:frame=>frame===other.mainFrame(),timeout:60000});
  await Promise.all([reloadA,reloadB,update(other).click()]);
  for(const p of [page,other]){
   await p.waitForLoadState('load');
   await p.getByRole('button',{name:'Скачать',exact:true}).waitFor();
   const current=await status(p);assert.equal(current.version,versionB);assert.equal(current.ready,false);
   await resume(p).getByRole('link',{name:'Продолжить обучение',exact:true}).waitFor();
   assert.equal(await resume(p).locator('progress').getAttribute('value'),'1');
   assert.equal(await p.evaluate(key=>localStorage.getItem(key),progressKey),saved);
   assert.deepEqual(await p.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),Object.keys(protectedStorage)),protectedStorage);
  }
  report.reloadBothTabs=true;report.progressAndDraftPreserved=true;
  const after=await snapshots();
  assert.deepEqual(after.current,[],'Update must remove old snapshot without automatically downloading new version');
  assert.deepEqual(after.protected,protectedCaches);
  report.cacheIsolation=true;report.noAutomaticDownload=true;
  await page.screenshot({path:join(output,'academy-pwa-update-complete.png')});
  // Confirm the replacement worker can build a new, verified offline package.
  await page.getByRole('button',{name:'Скачать',exact:true}).click();
  await page.getByRole('button',{name:'Удалить офлайн-копию',exact:true}).waitFor({timeout:240000});
  assert.equal((await status(page)).ready,true);
  const final=await snapshots();assert.deepEqual(final.current,[newCache]);assert.deepEqual(final.protected,protectedCaches);
  report.newSnapshotVerified=true;report.success=true;return report;
 }catch(error){
  report.error=String(error.stack||error);
  if(page)try{await page.screenshot({path:join(output,'academy-pwa-update-error.png')});}catch{}
  error.pwaUpdateReport=report;throw error;
 }finally{
  releaseHold();
  if(context)await context.close();
  await new Promise(resolve=>server.close(resolve));
  await writeFile(join(output,'pwa-update.json'),JSON.stringify(report,null,2)+'\n');
 }
}
