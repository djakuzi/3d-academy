const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {deployment}=require('../../../scripts/platform/deployment.cjs');
const formativeChecks=require('./beginner-formative-checks.json');
const {auditUiNavigation}=require('./ui-navigation-audit.cjs');
const {auditUiLessons,auditLessonLinks}=require('./ui-lesson-audit.cjs');
const {auditUiLabs}=require('./ui-lab-audit.cjs');
const {auditUiSidebar}=require('./ui-sidebar-audit.cjs');
const {auditUiMobile}=require('./ui-mobile-audit.cjs');
const {auditPlatform}=require('./ui-platform-audit.cjs');
const {auditPwaPresentation}=require('./ui-pwa-presentation-audit.cjs');
async function auditRoutes(browser,address,output){
 const {loadRouteManifest}=await import('../scripts/routes/route-manifest.mjs');
 const {createFontAudit}=await import('../../../scripts/release/font-audit.mjs');
 const routes=loadRouteManifest();
 const report=[];
 const screenshots=new Set([
  'beginner-introduction-graphics','beginner-getting-started-first-scene',
  'beginner-engine-scene-render-loop','beginner-mathematics-vector-add',
  'beginner-geometry-meshbuilder','beginner-transformations-pivot',
  'beginner-cameras-perspective','beginner-lighting-light-combination',
  'beginner-materials-alpha','beginner-debugging-invisible-scene',
  'beginner-practice-reproduce','beginner-final-project-brief'
 ]);
 await fs.mkdir(output,{recursive:true});
 for(const mode of [{name:'desktop-dark',theme:'dark',width:1440,height:1000},{name:'mobile-light',theme:'light',width:390,height:844}]){
  const context=await browser.newContext({viewport:{width:mode.width,height:mode.height},colorScheme:mode.theme,serviceWorkers:'block'});
  await context.addInitScript(theme=>localStorage.setItem('theme',theme),mode.theme);
  const page=await context.newPage();
  const fonts=await createFontAudit(page,address);
  let errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
   for(const route of routes){
    errors=[];
    const row={mode:mode.name,id:route.id};
    try{
     if(route.redirectTo){
      const suffix='?legacy=course%26route#preserve-anchor';
      const source=address+route.url+suffix,target=address+route.redirectTo+suffix;
      const response=await context.request.get(source);
      row.http=response.status();
      assert.equal(row.http,200);
      const html=await response.text();
      assert.match(html,/name="robots" content="noindex,follow"/);
      assert.ok(html.includes('href="'+new URL(target).pathname+'"'),'Legacy target mismatch: '+route.id);
      // All redirect documents are checked byte-for-byte by the build verifier.
      // Exercise browser navigation for every section and first/last lesson per level,
      // while every canonical lesson still receives the full UI audit below.
      const legacyLesson=route.id.startsWith('legacy:')&&routes.find(r=>r.id===route.id.slice(7)&&r.source?.endsWith('.mdx'));
      if(legacyLesson){
       const peers=routes.filter(r=>r.source?.startsWith(legacyLesson.source.split('/')[0]+'/')&&r.source.endsWith('.mdx'));
       if(legacyLesson!==peers[0]&&legacyLesson!==peers.at(-1)){row.redirectDocument=true;report.push(row);continue;}
      }
      // A synchronous script may replace the initial navigation before load.
      try{await page.goto(source,{waitUntil:'commit',timeout:45000});}
      catch(error){if(!String(error).includes('ERR_ABORTED'))throw error;}
      await page.waitForURL(target,{waitUntil:'load',timeout:45000});
      const headings={'legacy:transform-lab':'Transform Studio','legacy:roadmap':'Дорожная карта Babylon.js','legacy:versions':'Версии обучения'};
      const levelId=route.id.startsWith('legacy:catalog-')?route.id.slice('legacy:catalog-'.length):null;
      const level=levelId?require('../../../courses/babylon/curriculum/levels.json').levels.find(l=>l.id===levelId):null;
      const heading=level?.title??headings[route.id];
      if(legacyLesson||route.id==='legacy:learning'){
       await page.locator('h1').first().waitFor({state:'visible'});
       assert.equal(await page.locator('meta[name=robots][content="noindex,follow"]').count(),0,'Redirect did not reach lesson');
      }else{
       assert.ok(heading,'Missing redirect test expectation: '+route.id);
       await page.getByRole('heading',{name:heading,level:1,exact:true}).waitFor();
      }
      row.redirectTo=page.url();row.errors=[...errors];
      assert.deepEqual(errors,[]);
      report.push(row);continue;
     }
     fonts.start();
     const response=await page.goto(address+route.url,{waitUntil:'load',timeout:45000});
     row.http=response?.status();
     await page.locator('h1').first().waitFor({state:'visible',timeout:15000});
     await page.evaluate(()=>document.fonts.ready);
     await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,mode.theme);
     row.theme=await page.locator('html').getAttribute('data-theme');
     row.typography=await fonts.check({cold:route.id==='home'});
     row.overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
     if(row.overflow)row.overflowElements=await page.evaluate(()=>Array.from(document.querySelectorAll('main *')).filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.right>window.innerWidth+1;}).slice(0,12).map(el=>({tag:el.tagName,className:typeof el.className==='string'?el.className:'',right:Math.round(el.getBoundingClientRect().right)})));
     assert.equal(await page.locator('.navbar a[href*="/docs/"]').count(),0,'Project docs in learner navigation');
     row.canvasCount=await page.locator('.lab-canvas').count();
     if(route.id==='home'||route.id==='versions'||route.id==='beginner-introduction-graphics'||route.id==='transform-lab'){
      const tokenState=await page.evaluate(()=>{
       const root=getComputedStyle(document.documentElement);
       const probe=document.createElement('span');probe.style.display='none';document.body.append(probe);
       const resolve=(name)=>{probe.style.color='var('+name+')';return getComputedStyle(probe).color;};
       const result={accent:resolve('--academy-accent'),subtle:resolve('--academy-accent-subtle'),viewport:resolve('--academy-viewport'),touch:root.getPropertyValue('--academy-touch-target').trim(),radius:root.getPropertyValue('--academy-radius-panel').trim()};
       probe.remove();return result;
      });
      assert.equal(tokenState.accent,mode.theme==='dark'?'rgb(108, 217, 180)':'rgb(33, 109, 89)');
      assert.equal(tokenState.subtle,mode.theme==='dark'?'rgb(32, 58, 55)':'rgb(230, 243, 239)');
      assert.equal(tokenState.viewport,'rgb(14, 23, 33)');
      assert.equal(tokenState.touch,'44px');
      assert.equal(tokenState.radius,'.75rem');
      row.designTokens=tokenState;
     }
     if(route.source){
      const edit=page.locator('a.theme-edit-this-page');
      row.editHref=await edit.getAttribute('href',{timeout:10000});
      const courseId=route.id.startsWith('course:engine:')?'engine':'babylon';
      row.editValid=row.editHref===deployment.repositoryUrl+'/edit/main/courses/'+courseId+'/curriculum/'+route.source;
     }
     if(route.id.startsWith('beginner-')&&route.source?.endsWith('.mdx')){
      row.lessonNavigation=await auditLessonLinks(page,route.id,address);
      const expected=formativeChecks[route.id]??0;
      const quiz=page.getByRole('region',{name:'Самопроверка',exact:true});
      assert.equal(await quiz.count(),expected?1:0,route.id+' formative form count');
      row.formativeQuestions=expected;
      if(expected){
       await quiz.waitFor({state:'visible'});
       const groups=quiz.locator('fieldset');
       assert.equal(await groups.count(),expected,route.id+' question count');
       for(let i=0;i<expected;i++){
        const group=groups.nth(i);
        assert.ok((await group.locator('legend').innerText()).trim(),route.id+' missing question label');
        assert.ok(await group.getByRole('radio').count()>=2,route.id+' missing choices');
       }
       const submit=quiz.getByRole('button',{name:'Проверить ответы',exact:true});
       assert.equal(await submit.isDisabled(),true);
       // Exercise the longest concluding form at both viewport sizes.
       if(route.id==='beginner-materials-wireframe'){
        const snapshot=()=>page.evaluate(()=>localStorage.getItem('3d-academy:progress:v2:babylon'));
        const before=await snapshot();
        for(let i=0;i<expected;i++){
         const radio=groups.nth(i).getByRole('radio').first();
         await radio.focus();await radio.press('Space');assert.equal(await radio.isChecked(),true);
        }
        assert.equal(await submit.isEnabled(),true);
        await submit.focus();await submit.press('Enter');
        const result=quiz.getByRole('status').filter({hasText:'Результат:'});
        await result.waitFor();
        await page.waitForFunction(()=>document.activeElement?.textContent?.includes('Результат:'));
        assert.equal(await quiz.locator('.academy-quiz-feedback').count(),expected);
        assert.equal(await snapshot(),before,'Form must not grant progress');
        await result.scrollIntoViewIfNeeded();
        await page.screenshot({path:path.join(output,mode.name+'-formative-long-result.png'),animations:'disabled'});
        const retry=quiz.getByRole('button',{name:'Заново',exact:true});
        await retry.focus();await retry.press('Enter');
        await page.waitForFunction(()=>document.activeElement===document.querySelector('[aria-label="Самопроверка"] input[type=radio]'));
        assert.equal(await quiz.locator('input:checked').count(),0);
        assert.equal(await result.count(),0);
        assert.equal(await submit.isDisabled(),true);
        row.formativeInteraction='submit-feedback-focus-retry-no-progress';
       }
      }
     }
     row.errors=[...errors];
     if(screenshots.has(route.id)||row.overflow||row.errors.length||row.http!==200){
      if(screenshots.has(route.id)){const experiment=page.locator('.academy-lab,.academy-experiment').first();if(await experiment.count())await experiment.scrollIntoViewIfNeeded();}
      await page.screenshot({path:path.join(output,mode.name+'-'+route.id.replace(/[^a-zA-Z0-9_-]/g,'-')+'.png'),animations:'disabled'});
     }
     if(row.http!==200||row.overflow||row.canvasCount!==0||row.errors.length||row.editValid===false)row.failed=true;
    }catch(error){row.failed=true;row.error=String(error);if(error.typography)row.typography=error.typography;try{await page.screenshot({path:path.join(output,mode.name+'-'+route.id.replace(/[^a-zA-Z0-9_-]/g,'-')+'-error.png')});}catch{}}
    report.push(row);
   }
  }finally{await context.close();await fs.writeFile(path.join(output,'routes.json'),JSON.stringify(report,null,2));}
 }
 const failed=report.filter(r=>r.failed);
 console.log('Route audit: '+report.length+' checks, '+failed.length+' failures');
 // Preserve independent UI evidence even when a direct route fails.
 // The aggregate still fails CI for any direct-route or interaction failure.
 const uiFailures=[];
 try{assert.deepEqual(failed,[],'Route, theme, lazy WebGL or layout checks failed');}catch(error){uiFailures.push(error);}
 for(const audit of [auditPlatform,auditPwaPresentation,auditUiNavigation,auditUiLessons,auditUiLabs,auditUiSidebar,auditUiMobile]){
  try{await audit(browser,address,output);}catch(error){uiFailures.push(error);}
 }
 if(uiFailures.length)throw new AggregateError(uiFailures,'Route or UI interaction audits failed');
}
module.exports={auditRoutes};
