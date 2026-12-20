// Separate platform UI audit. Use the actual served application and real
// keyboard/touch controls, with explicit storage and no-JS fault scenarios.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const modes=[
 {width:320,height:720,theme:'light',mobile:true},
 {width:390,height:844,theme:'dark',mobile:true},
 {width:768,height:900,theme:'light',mobile:true},
 {width:997,height:900,theme:'dark',mobile:false},
 {width:1024,height:900,theme:'light',mobile:false},
 {width:1440,height:1000,theme:'dark',mobile:false},
];
async function auditPlatform(browser,address,output){
 const report={rows:[]};await fs.mkdir(output,{recursive:true});
 const overview='courses/babylon/';
 const directory='courses/';
 const go=async(page,route)=>{
  assert.equal((await page.goto(address+route,{waitUntil:'load',timeout:45000}))?.status(),200);
  await page.evaluate(()=>document.fonts.ready);
 };
 const layout=async(page)=>{
  const geometry=await page.evaluate(()=>{
   const navbar=document.querySelector('.navbar__inner');
   return {viewport:innerWidth,document:document.documentElement.scrollWidth,
    navbar:navbar?.scrollWidth??0,navbarClient:navbar?.clientWidth??0};
  });
  assert.ok(geometry.document<=geometry.viewport+1,JSON.stringify(geometry));
  assert.ok(geometry.navbar<=geometry.navbarClient+1,JSON.stringify(geometry));
  return geometry;
 };
 const screenshot=async(page,name)=>{const file='platform-'+name+'.png';await page.screenshot({path:path.join(output,file),animations:'disabled'});return file;};
 for(const mode of modes){
  const row={...mode};report.rows.push(row);
  const context=await browser.newContext({viewport:{width:mode.width,height:mode.height},colorScheme:mode.theme,hasTouch:mode.mobile,serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await context.addInitScript(theme=>localStorage.setItem('theme',theme),mode.theme);
   await go(page,overview);
   await page.locator('.academy-home-resume[data-loaded=true]').waitFor();
   row.geometry=await layout(page);
   assert.equal(await page.locator('.navbar .academy-course-section--learn').count()>0,true);
   const toggle=page.locator('.navbar__toggle');
   let menu;
   if(mode.mobile){
    await toggle.tap();
    menu=page.locator('.navbar-sidebar--show .navbar-sidebar');
    await menu.waitFor({state:'visible'});
   }else menu=page.locator('.navbar__inner');
   const directoryLink=menu.getByRole('link',{name:'Все курсы',exact:true}).filter({visible:true});
   if(!await directoryLink.count()){
    const trigger=menu.locator('a,button').filter({hasText:/^\s*Babylon\.js\s*$/}).filter({visible:true}).first();
    await trigger.waitFor({state:'visible'});
    if(mode.mobile)await trigger.tap();
    else {
     await trigger.focus();assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);
     await trigger.press('Enter');
    }
   }
   await directoryLink.waitFor({state:'visible'});
   const b=await directoryLink.boundingBox();assert.ok(b&&b.x>=-1&&b.x+b.width<=mode.width+1,'Switcher link outside viewport');
   if(mode.mobile)assert.ok(b.height>=43.5,'Switcher touch target too small');
   row.menu=await screenshot(page,mode.width+'-'+mode.theme+'-switcher');
   if(mode.mobile)await directoryLink.tap();else {await directoryLink.focus();await directoryLink.press('Enter');}
   await page.waitForURL(address+directory);
   const babylonCard=page.locator('.academy-course-directory article[data-course-id="babylon"]');
   await babylonCard.locator('.academy-course-progress[data-loaded=true]').waitFor();
   assert.equal(await page.locator('.navbar .academy-course-section').count(),0);
   if(mode.mobile)await page.locator('.navbar-sidebar--show').waitFor({state:'detached'});
   row.directory=await screenshot(page,mode.width+'-'+mode.theme+'-directory');
   row.directoryGeometry=await layout(page);
   assert.deepEqual(errors,[]);
   row.success=true;
  }catch(e){row.error=String(e.stack||e);console.error('Platform '+mode.width+': '+row.error);try{row.failure=await screenshot(page,mode.width+'-'+mode.theme+'-error');}catch{}}
  finally{await context.close();await fs.writeFile(path.join(output,'ui-platform.json'),JSON.stringify(report,null,2));}
 }
 // No JavaScript must still leave a real, directly navigable course link.
 const noJs=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844},serviceWorkers:'block'});
 try{
  const page=await noJs.newPage();
  assert.equal((await page.goto(address))?.status(),200);
  const link=page.locator('.academy-course-directory article[data-course-id="babylon"] .academy-course-overview-link');
  await link.waitFor({state:'visible'});
  assert.equal(await link.getAttribute('href'),new URL(overview,address).pathname);
  const instructions=page.locator('.academy-pwa-instructions');
  await instructions.locator('summary').click();
  assert.deepEqual(await instructions.locator('dt').allTextContents(),['Chrome / Edge','Safari на Mac','iPhone / iPad']);
  const methods=await instructions.locator('.academy-pwa-methods > div').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,viewport:innerWidth};}));
  assert.equal(methods.length,3);
  assert.ok(methods.every((r,i)=>r.left>=-1&&r.right<=r.viewport+1&&(i===0||r.top>=methods[i-1].bottom)),'Install instructions must stack within viewport');
  await instructions.screenshot({path:path.join(output,'platform-install-instructions-390.png')});
  report.installInstructions=true;
  await link.click();await page.waitForURL(address+overview);
  assert.equal(await page.locator('main[data-course-id="babylon"]').count(),1);
  report.noJavaScript=true;
 }finally{await noJs.close();}
 // Storage failure is scoped to progress; Docusaurus/theme/PWA may still use
 // localStorage. Keep the public directory visible and allow session updates.
 const blocked=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 try{
  await blocked.addInitScript(()=>{
   for(const method of ['getItem','setItem']){
    const original=Storage.prototype[method];
    Storage.prototype[method]=function(key,...args){
     if(key==='babylon-academy:progress:v1'||key.startsWith('3d-academy:progress:v2:'))throw new DOMException('QA blocked progress','SecurityError');
     return original.call(this,key,...args);
    };
   }
  });
  const page=await blocked.newPage();await go(page,directory);
  const progress=page.locator('.academy-course-directory article[data-course-id="babylon"] .academy-course-progress[data-loaded=true][data-storage-available=false]');
  await progress.waitFor();
  await progress.getByRole('status').filter({hasText:'Локальное хранилище недоступно'}).waitFor();
  const link=progress.getByRole('link',{name:'Начать обучение',exact:true});
  await link.click();
  const select=page.getByLabel('Ваш результат',{exact:true});
  await select.waitFor();await select.selectOption('applied');
  // Return with SPA navigation, preserving the in-memory progress store.
  await page.goBack();
  await page.waitForURL(address+directory);
  await progress.getByRole('link',{name:'Продолжить обучение',exact:true}).waitFor();
  assert.equal(await progress.locator('progress').getAttribute('value'),'1');
  report.storageFallback=await screenshot(page,'storage-unavailable');
 }finally{await blocked.close();await fs.writeFile(path.join(output,'ui-platform.json'),JSON.stringify(report,null,2));}
 assert.equal(report.rows.filter(row=>row.success).length,modes.length,'Platform breakpoint/switcher checks failed');
 assert.equal(report.noJavaScript,true);assert.ok(report.storageFallback);
}
module.exports={auditPlatform};
