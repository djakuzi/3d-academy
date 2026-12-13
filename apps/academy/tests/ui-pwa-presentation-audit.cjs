// Real Chromium layout and controls; Safari user agents select the manual
// installation instructions without simulating an actual native install.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const modes=[
 {name:'desktop-dark',theme:'dark',width:1440,height:1000,mobile:false},
 {name:'desktop-light',theme:'light',width:1440,height:1000,mobile:false},
 {name:'mobile-dark',theme:'dark',width:390,height:844,mobile:true},
 {name:'mobile-light',theme:'light',width:390,height:844,mobile:true},
];
const macUA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const iosUA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function auditPwaPresentation(browser,address,output){
 const report={rows:[]};await fs.mkdir(output,{recursive:true});
 for(const mode of modes){
  const row={...mode,files:[]};report.rows.push(row);
  const context=await browser.newContext({
   viewport:{width:mode.width,height:mode.height},colorScheme:mode.theme,
   hasTouch:mode.mobile,userAgent:mode.mobile?iosUA:macUA,
   serviceWorkers:'block',reducedMotion:'reduce',
  });
  const errors=[];
  await context.addInitScript(theme=>{
   localStorage.setItem('theme',theme);
   localStorage.setItem('academy:pwa:offer-dismissed',String(Date.now()));
  },mode.theme);
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  const capture=async(name,locator)=>{
   const file=mode.name+'-pwa-'+name+'.png';
   await (locator?locator.screenshot({path:path.join(output,file),animations:'disabled'}):page.screenshot({path:path.join(output,file),animations:'disabled'}));
   row.files.push(file);
  };
  const measure=locator=>locator.evaluate(el=>{
   const r=el.getBoundingClientRect(),s=getComputedStyle(el);
   return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right,display:s.display,position:s.position,animation:s.animationName,background:s.backgroundColor};
  });
  try{
   assert.equal((await page.goto(address,{waitUntil:'load',timeout:45000}))?.status(),200);
   await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,mode.theme);
   await page.evaluate(()=>document.fonts.ready);
   row.sha=await page.evaluate(async url=>(await (await fetch(url)).json()).sha,address+'release-info.json');
   assert.match(row.sha,/^[0-9a-f]{40}$/);
   if(process.env.GITHUB_SHA)assert.equal(row.sha,process.env.GITHUB_SHA);
   const panel=page.locator('.academy-pwa-panel');
   await panel.waitFor({state:'visible'});
   const summary=panel.locator('.academy-pwa-instructions summary');
   await summary.click();
   assert.deepEqual(await panel.locator('.academy-pwa-methods dt').allTextContents(),['Chrome / Edge','Safari на Mac','iPhone / iPad']);
   row.panel=await panel.evaluate(el=>{
    const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width};};
    const children=Array.from(el.children).map(rect);
    return {display:getComputedStyle(el).display,children,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth};
   });
   assert.equal(row.panel.display,'grid');
   assert.equal(row.panel.children.length,2);
   const [first,second]=row.panel.children;
   assert.ok(row.panel.scrollWidth<=row.panel.viewport+1,'PWA panel horizontal overflow');
   assert.ok(row.panel.children.every(r=>r.x>=-1&&r.right<=mode.width+1));
   if(mode.mobile)assert.ok(second.y>=first.bottom-1,'Download panel must stack');
   else assert.ok(second.x>=first.right-1&&Math.abs(second.y-first.y)<=1,'Download panel must use two columns');
   assert.ok((await measure(summary)).height>=43.5,'Instruction touch target');
   await capture('instructions',panel);
   const dialog=page.locator('.academy-install-dialog');
   assert.equal(await dialog.isVisible(),false,'Dismissed auto offer must stay closed');
   await page.evaluate(()=>window.scrollTo(0,0));
   const installButton=async()=>{
    if(mode.mobile){
     const drawer=page.locator('.navbar-sidebar--show .navbar-sidebar');
     if(!await drawer.isVisible())await page.locator('.navbar__toggle').tap();
     await drawer.waitFor({state:'visible'});
     return drawer.locator('.academy-install-nav');
    }
    return page.locator('.navbar__inner .academy-install-nav');
   };
   const open=async()=>{
    const button=await installButton();
    await button.waitFor({state:'visible'});
    assert.equal(await button.getAttribute('aria-haspopup'),'dialog');
    const box=await measure(button);
    if(mode.mobile)assert.ok(box.height>=43.5,'Mobile install action touch target');
    if(mode.mobile)await button.tap();else {await button.focus();await button.press('Enter');}
    await dialog.waitFor({state:'visible'});
   };
   await open();
   assert.equal(await dialog.evaluate(el=>el.matches(':modal')),true);
   assert.ok((await dialog.innerText()).includes(mode.mobile?'На экран Домой':'Добавить в Dock'));
   row.dialog=await measure(dialog);
   const d=row.dialog;
   assert.equal(d.position,'fixed');
   assert.equal(d.animation,'none','Reduced motion must disable entry animation');
   assert.ok(d.x>=-1&&d.right<=mode.width+1&&d.y>=-1&&d.bottom<=mode.height+1,'Dialog exceeds viewport');
   if(mode.mobile){
    assert.ok(Math.abs(d.x)<=1&&Math.abs(d.width-mode.width)<=1&&Math.abs(d.bottom-mode.height)<=1,'Mobile dialog must be bottom sheet');
   }else{
    assert.ok(Math.abs(d.x+d.width/2-mode.width/2)<=2&&Math.abs(d.y+d.height/2-mode.height/2)<=2,'Desktop dialog must be centered');
   }
   for(const button of await dialog.getByRole('button').all()){
    const b=await measure(button);assert.ok(b.height>=43.5,'Dialog action touch target');
   }
   await capture('dialog');
   await page.keyboard.press('Escape');
   await dialog.waitFor({state:'hidden'});
   await open();
   await dialog.locator('.academy-install-close').click();
   await dialog.waitFor({state:'hidden'});
   assert.ok(Number(await page.evaluate(()=>localStorage.getItem('academy:pwa:offer-dismissed')))>0);
   // The real online/offline browser event updates the notice; no worker protocol
   // or application state is replaced in this presentation-only fixture.
   await context.setOffline(true);
   const notice=page.locator('.academy-pwa-notice');
   await notice.getByRole('status').filter({hasText:'Нет соединения'}).waitFor({state:'visible'});
   row.notice=await measure(notice);
   assert.ok(row.notice.width>0&&row.notice.height>0&&row.notice.right<=mode.width+1);
   await context.setOffline(false);
   await notice.waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);
   row.success=true;
  }catch(error){row.error=String(error.stack||error);row.errors=errors;console.error(mode.name+' PWA audit: '+row.error);try{await capture('error');}catch{}}
  finally{await context.close();await fs.writeFile(path.join(output,'ui-pwa-presentation.json'),JSON.stringify(report,null,2));}
 }
 assert.equal(report.rows.filter(row=>row.success).length,modes.length,'Four-mode PWA presentation checks failed');
}
module.exports={auditPwaPresentation};
