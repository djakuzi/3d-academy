// Production UI interactions, separate from route reachability and WebGL.
// Use the actual served build, keyboard activation, and intercepted index
// failures. Never change app CSS or substitute simulated search results.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {measure}=require('./ui-lab-audit.cjs');
const modes=[
 {name:'desktop-dark',theme:'dark',width:1440,height:1000},
 {name:'desktop-light',theme:'light',width:1440,height:1000},
 {name:'mobile-dark',theme:'dark',width:390,height:844},
 {name:'mobile-light',theme:'light',width:390,height:844}
];
async function auditUiNavigation(browser,address,output){
 const identityContext=await browser.newContext();
 let identity;
 try{const response=await identityContext.request.get(address+'release-info.json');assert.equal(response.status(),200);identity=await response.json();}
 finally{await identityContext.close();}
 if(process.env.GITHUB_SHA)assert.equal(identity.sha,process.env.GITHUB_SHA);
 const report={sha:identity.sha,browser:browser.version(),rows:[]};
 await fs.mkdir(output,{recursive:true});
 for(const mode of modes){
  // Playwright routing cannot intercept requests handled by a Service Worker.
  // Network-fault injection is separate from the real PWA browser audit.
  const context=await browser.newContext({viewport:{width:mode.width,height:mode.height},colorScheme:mode.theme,serviceWorkers:'block'});
  await context.addInitScript(theme=>localStorage.setItem('theme',theme),mode.theme);
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const row={mode:mode.name,states:[],errors};report.rows.push(row);
  const go=async route=>{
   assert.equal((await page.goto(address+route,{waitUntil:'load',timeout:45000})).status(),200);
   await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,mode.theme);
   await page.evaluate(()=>document.fonts.ready);
   await page.getByRole('heading',{level:1}).first().waitFor();
  };
  const capture=async(name,region)=>{
   if(region)await region.scrollIntoViewIfNeeded();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,name+' page overflow');
   assert.equal(await page.locator('.lab-canvas').count(),0);
   const file=mode.name+'-ui-'+name+'.png';
   await page.screenshot({path:path.join(output,file),animations:'disabled'});
   row.states.push({name,file,viewport:page.viewportSize(),url:page.url()});
  };
  const keyLink=async locator=>{
   await locator.focus();assert.equal(await locator.evaluate(el=>el===document.activeElement),true);
   await locator.press('Enter');
  };
  let failedIndexRequests=0;
  const failIndex=route=>{failedIndexRequests++;return route.fulfill({status:503,contentType:'text/plain',body:'QA simulated unavailable index'});};
  try{
   await go('');
   await page.getByRole('heading',{name:'Понимайте, как работает 3D.',level:1,exact:true}).waitFor();
   assert.equal(await page.locator('.navbar .academy-course-section').count(),0,'Platform home must not expose course-specific navigation');
   assert.ok(await page.locator('.navbar .academy-course-directory-nav').count()>0);
   const courseLink=page.locator('.academy-course-directory').getByRole('link',{name:'Открыть курс Babylon.js →',exact:true});
   assert.equal(await page.locator('.academy-hero-art,.academy-outpost-preview,.lab-canvas').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   const card=page.locator('.academy-course-directory article[data-course-id="babylon"]');
   const personal=card.locator('.academy-course-progress[data-loaded=true]');
   const readyIds=require('../../../courses/babylon/curriculum/beginner/registry.json').modules.flatMap(m=>m.lessons).filter(l=>l.status==='ready').map(l=>l.id);
   await personal.waitFor();
   assert.equal(await personal.locator('progress').getAttribute('value'),'0');
   const startLink=personal.getByRole('link',{name:'Начать обучение',exact:true});
   row.platformContrast=[
    await measure(card.locator('h3'),'Course title'),
    await measure(card.locator('.academy-course-card-intro .academy-note'),'Course metadata'),
    await measure(personal.locator('.academy-course-count span'),'Progress count'),
    await measure(startLink,'Start learning'),
    await measure(courseLink,'Course overview'),
   ];
   for(const link of [startLink,courseLink]){
    await link.focus();
    const geometry=await link.evaluate(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {height:r.height,width:r.width,focused:el===document.activeElement,focusVisible:el.matches(':focus-visible'),outline:s.outlineStyle,outlineWidth:parseFloat(s.outlineWidth)};});
    assert.ok(geometry.height>=43.5&&geometry.width>=43.5&&geometry.focused&&geometry.focusVisible&&geometry.outline!=='none'&&geometry.outlineWidth>=2,JSON.stringify(geometry));
   }
   row.courseCardGeometry=await card.evaluate(el=>{
    const rect=selector=>{const r=el.querySelector(selector).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom};};
    return {intro:rect('.academy-course-card-intro'),progress:rect('.academy-course-progress'),overview:rect('.academy-course-overview-link'),start:rect('.academy-course-progress a.button')};
   });
   const {intro,progress:personalBox,overview:overviewBox,start:startBox}=row.courseCardGeometry;
   assert.ok(Math.abs(intro.width-personalBox.width)<=1,'Course panel widths differ');
   assert.ok(Math.abs(overviewBox.width-startBox.width)<=1,'Course action widths differ');
   const multipleCourses=await page.locator('.academy-course-directory article').count()>1;
   if(mode.width>760&&!multipleCourses){
    assert.ok(Math.abs(intro.y-personalBox.y)<=1&&Math.abs(intro.height-personalBox.height)<=1,'Course panels not aligned');
    assert.ok(Math.abs(overviewBox.y-startBox.y)<=1&&Math.abs(overviewBox.bottom-startBox.bottom)<=1,'Course actions not aligned');
   }else assert.ok(intro.bottom<=personalBox.y+1,'Course panels must stack when multiple course cards are available or on mobile');
   await capture('platform-home',card);
   assert.ok((await personal.getByRole('link',{name:'Начать обучение',exact:true}).getAttribute('href')).endsWith('/'+readyIds[0]+'/'));
   const other=await context.newPage();
   try{
    await other.goto(address);
    await other.evaluate(id=>localStorage.setItem('3d-academy:progress:v2:other',JSON.stringify({schemaVersion:2,courseId:'other',lessons:{[id]:'mastered'}})),readyIds[0]);
    await other.evaluate(id=>localStorage.setItem('3d-academy:progress:v2:babylon',JSON.stringify({schemaVersion:2,courseId:'babylon',lessons:{[id]:'applied'}})),readyIds[0]);
    await personal.getByRole('link',{name:'Продолжить обучение',exact:true}).waitFor();
    assert.equal(await personal.locator('progress').getAttribute('value'),'1');
    assert.ok((await personal.getByRole('link',{name:'Продолжить обучение',exact:true}).getAttribute('href')).endsWith('/'+readyIds[1]+'/'));
    await go('courses/');
    await personal.getByRole('link',{name:'Продолжить обучение',exact:true}).waitFor();
    assert.equal(await personal.locator('progress').getAttribute('value'),'1');
    await capture('platform-directory-resume',card);
    await other.evaluate(ids=>localStorage.setItem('3d-academy:progress:v2:babylon',JSON.stringify({schemaVersion:2,courseId:'babylon',lessons:Object.fromEntries(ids.map(id=>[id,'mastered']))})),readyIds);
    await personal.getByText('Все самостоятельные задачи отмечены. Можно повторить программу.',{exact:true}).waitFor();
    assert.equal(await personal.locator('progress').getAttribute('value'),String(readyIds.length));
    assert.equal(await personal.locator('a').count(),0);
    await capture('platform-directory-complete',card);
    await other.evaluate(()=>localStorage.setItem('3d-academy:progress:v2:babylon',JSON.stringify({schemaVersion:2,courseId:'babylon',lessons:{}})));
    await personal.getByRole('link',{name:'Начать обучение',exact:true}).waitFor();
    assert.equal(await personal.locator('progress').getAttribute('value'),'0');
   }finally{await other.close();}
   await go('');
   await personal.waitFor();
   await keyLink(courseLink);await page.waitForURL('**/courses/babylon/');
   await page.getByRole('link',{name:'Программа Beginner',exact:true}).waitFor();
   await page.locator('.academy-home-resume[data-loaded=true]').waitFor();
   assert.ok(await page.locator('.navbar .academy-course-section--learn[href$="/courses/babylon/learn/"]').count()>0);
   assert.ok(await page.locator('.navbar .academy-course-section--roadmap[href$="/courses/babylon/roadmap/"]').count()>0);
   assert.ok(await page.locator('.navbar .academy-course-section--version[href$="/courses/babylon/versions/"]').count()>0);
   assert.ok(await page.locator('.navbar .academy-course-switcher').count()>0);
   row.courseNavigation={platformUnscoped:true,courseScoped:true,switcher:true};
   row.platformHome={directory:true,keyboardCourseEntry:true,noCourseDiagrams:true,personalProgress:true,crossTab:true,foreignProgressIsolated:true,completionAndReset:true};
   await go('courses/babylon/');
   await page.locator('.academy-home-resume[data-loaded=true]').waitFor();
   const primary=page.getByRole('link',{name:'Программа Beginner',exact:true});
   const all=page.getByRole('link',{name:'Все уровни',exact:true});
   assert.ok((await primary.getAttribute('href')).endsWith('/beginner/'));
   assert.ok((await page.getByRole('link',{name:'Посмотреть итоговый проект',exact:true}).getAttribute('href')).endsWith('/beginner-final-project-brief/'));
   await page.getByRole('img',{name:'Куб и мировые оси Babylon.js в изометрической проекции'}).waitFor();
   await page.getByRole('img',{name:'Изометрическая схема лунной станции: жилой модуль, лаборатория, соединение, шлюз, солнечная панель, антенна и транспорт'}).waitFor();
   const resume=page.locator('.academy-home-resume');
   await resume.locator('a').filter({hasText:'Начать обучение'}).waitFor();
   const ready=require('../../../courses/babylon/curriculum/beginner/registry.json').modules.flatMap(m=>m.lessons).filter(l=>l.status==='ready');
   assert.ok((await resume.locator('a').getAttribute('href')).endsWith('/'+ready[0].id+'/'));
   assert.equal(await page.locator('.academy-home-lab-grid article').count(),3);
   assert.equal(await page.locator('.navbar').getByText('Документация проекта',{exact:true}).count(),0);
   assert.equal(await page.locator('.navbar a[href*="/docs/"]').count(),0);
   await capture('home');
   await page.evaluate(id=>localStorage.setItem('3d-academy:progress:v2:babylon',JSON.stringify({schemaVersion:2,courseId:'babylon',lessons:{[id]:'applied'}})),ready[0].id);
   await go('courses/babylon/');
   await resume.locator('a').filter({hasText:'Продолжить обучение'}).waitFor();
   assert.ok((await resume.locator('a').getAttribute('href')).endsWith('/'+ready[1].id+'/'));
   assert.equal(await resume.locator('progress').getAttribute('value'),'1');
   await keyLink(resume.locator('a'));await page.waitForURL('**/'+ready[1].id+'/');
   await page.evaluate(()=>localStorage.setItem('3d-academy:progress:v2:babylon',JSON.stringify({schemaVersion:2,courseId:'babylon',lessons:{}})));
   await go('courses/babylon/');
   await resume.locator('a').filter({hasText:'Начать обучение'}).waitFor();
   assert.equal(await page.locator('.lab-canvas').count(),0);
   row.homeResume={fresh:true,resume:true,reset:true};
   await keyLink(all);await page.waitForURL('**/roadmap/');
   await page.getByRole('heading',{name:'Дорожная карта Babylon.js',exact:true}).waitFor();
   const levels=page.locator('.academy-levels li');
   assert.deepEqual(await levels.locator('h2').allTextContents(),['Beginner','Junior','Middle','Senior','Expert','Boss']);
   assert.equal(await levels.locator('a').count(),1);
   assert.deepEqual(await levels.locator('.academy-roadmap-status').allTextContents(),['Доступен',...Array(5).fill('Запланирован')]);
   assert.deepEqual(await levels.locator('.academy-roadmap-project strong').allTextContents(),['Lunar Outpost','Vehicle Configurator','Industrial Simulation','Rendering Showcase','Massive World','Mini Graphics Engine']);
   assert.equal(await page.locator('[data-level-status=planned] progress,[data-level-status=planned] a').count(),0);
   const beginner=page.locator('[data-level-id=beginner]');
   await beginner.locator('[data-loaded=true]').waitFor();
   assert.equal(await beginner.locator('progress').getAttribute('value'),'0');
   await page.evaluate(id=>localStorage.setItem('3d-academy:progress:v2:babylon',JSON.stringify({schemaVersion:2,courseId:'babylon',lessons:{[id]:'applied'}})),ready[0].id);
   await go('courses/babylon/roadmap/');await beginner.locator('[data-loaded=true]').waitFor();
   assert.equal(await beginner.locator('progress').getAttribute('value'),'1');
   await page.evaluate(()=>localStorage.setItem('3d-academy:progress:v2:babylon',JSON.stringify({schemaVersion:2,courseId:'babylon',lessons:{}})));
   await go('courses/babylon/roadmap/');await beginner.locator('[data-loaded=true]').waitFor();
   assert.equal(await beginner.locator('progress').getAttribute('value'),'0');
   row.roadmap={canonicalOrder:true,plannedNotLinked:true,progress:true};
   await capture('roadmap');await keyLink(levels.locator('a'));await page.waitForURL('**/beginner/');
   await page.getByRole('heading',{name:'Beginner',exact:true}).waitFor();
   const lessons=page.locator('.academy-module>ol>li'),filter=page.locator('.academy-filter');
   const count=async n=>page.waitForFunction(n=>document.querySelectorAll('.academy-module>ol>li').length===n,n);
   await count(72);assert.equal(await page.locator('.academy-module').count(),12);
   await page.waitForFunction(()=>document.querySelectorAll('.academy-module-toggle[aria-expanded="true"]').length===1);
   const toggles=page.locator('.academy-module-toggle');
   const expand=page.getByRole('button',{name:'Раскрыть все модули',exact:true});
   const collapse=page.getByRole('button',{name:'Свернуть все модули',exact:true});
   const toggleAll=page.locator('.academy-catalog-toggle-all');
   assert.equal(await toggleAll.count(),1);
   assert.equal(await toggleAll.getAttribute('aria-controls'),'academy-module-list');
   assert.equal(await collapse.count(),0);
   await capture('catalog');
   await expand.focus();await expand.press('Enter');
   assert.equal(await expand.count(),0);
   assert.equal(await collapse.count(),1);
   assert.equal(await page.locator('.academy-module-toggle[aria-expanded="true"]').count(),12);
   assert.equal(await lessons.filter({visible:true}).count(),72);
   await collapse.focus();await collapse.press('Enter');
   assert.equal(await page.locator('.academy-module-toggle[aria-expanded="true"]').count(),0);
   assert.equal(await lessons.filter({visible:true}).count(),0);
   await toggles.first().focus();await toggles.first().press('Enter');
   assert.equal(await toggles.first().getAttribute('aria-expanded'),'true');
   const controlled=await toggles.first().getAttribute('aria-controls');
   assert.equal(await page.locator('#'+controlled).isVisible(),true);
   assert.equal(await expand.count(),1);
   await expand.click();
   assert.equal(await collapse.count(),1);
   await toggles.first().click();
   assert.equal(await expand.count(),1,'Mixed state must offer expansion');
   await expand.click();await collapse.click();
   // Restore the ordinary one-open state before testing the filtered scope.
   await toggles.first().click();
   assert.equal(await page.locator('.academy-module-toggle[aria-expanded="true"]').count(),1);
   row.catalogDisclosure={allExpanded:true,allCollapsed:true,keyboard:true,singleToggle:true,mixedState:true};
   const query=page.getByRole('searchbox',{name:'Поиск по программе'});
   const available=page.getByRole('checkbox',{name:'Только доступные уроки'});
   const full=page.getByRole('checkbox',{name:'Искать в содержимом уроков и примерах кода'});
   await query.focus();await page.keyboard.press('Tab');
   assert.equal(await available.evaluate(el=>el===document.activeElement),true,'Catalog search keyboard order');
   row.keyboardFocus=await available.evaluate(el=>{const c=getComputedStyle(el);return {visible:el.matches(':focus-visible'),outline:c.outlineStyle,width:c.outlineWidth};});
   assert.equal(row.keyboardFocus.visible,true);assert.notEqual(row.keyboardFocus.outline,'none');assert.ok(parseFloat(row.keyboardFocus.width)>0);
   await query.fill('Vector3');
   await page.getByRole('heading',{name:/Математика 3D/}).waitFor();
   assert.equal(await page.locator('.academy-module-toggle[aria-expanded="false"]').count(),0);await page.getByRole('heading',{name:/Освещение/}).waitFor({state:'detached'});
   assert.equal(await collapse.count(),1,'Filtered modules default to expanded');
   await collapse.click();
   assert.equal(await page.locator('.academy-module-toggle[aria-expanded="true"]').count(),0);
   await expand.click();
   assert.equal(await page.locator('.academy-module-toggle[aria-expanded="false"]').count(),0);
   await capture('catalog-vector',filter);
   await query.fill('xyzzy-unfindable-789');await page.getByText('Нет подходящих уроков. Измените запрос или фильтр.').waitFor();
   await count(0);assert.equal(await toggleAll.isDisabled(),true);await capture('catalog-empty',filter);
   await query.fill('');await available.check();await count(72);
   await page.route('**/search-index.json',failIndex);
   await full.check();await page.getByText('Индекс не загрузился.',{exact:false}).waitFor();
   assert.ok(failedIndexRequests>0,'Expected actual intercepted search-index request');
   row.failedIndexRequests=failedIndexRequests;
   await capture('catalog-index-failed',filter);
   await query.fill('Vector3');await page.getByRole('heading',{name:/Математика 3D/}).waitFor();assert.ok(await lessons.count()>0);
   await full.uncheck();await page.unroute('**/search-index.json',failIndex);
   await full.check();await page.getByText('Поиск по тексту активен.',{exact:true}).waitFor();
   await query.fill('getAbsolutePivotPoint');
   await page.locator('a[href$="/beginner-transformations-pivot/"]').first().waitFor();
   await capture('catalog-index-recovered',filter);
   await full.uncheck();await query.fill('');await count(72);
   await available.uncheck();
   assert.equal(await page.locator('.academy-module-toggle[aria-expanded="true"]').count(),1,'Clearing filters restores ordinary expansion');
   const firstId=require('../../../courses/babylon/curriculum/beginner/registry.json').modules[0].lessons[0].id;
   await page.evaluate(id=>localStorage.setItem('3d-academy:progress:v2:babylon',JSON.stringify({schemaVersion:2,courseId:'babylon',lessons:{[id]:'applied'}})),firstId);
   await go('courses/babylon/beginner/');
   await page.waitForFunction(()=>document.querySelector('.academy-module')?.dataset.applied==='1');
   const unfinished=page.getByRole('checkbox',{name:'Только незавершённые самостоятельные задачи'});
   await unfinished.check();await count(71);
   assert.equal(await page.locator('.academy-module .academy-lesson-heading a[href$="/'+firstId+'/"]').count(),0);
   assert.equal(await page.locator('.academy-module').first().getAttribute('data-applied'),'1','Filtered counts use full module');
   await page.getByRole('button',{name:'Сбросить фильтры',exact:true}).click();await count(72);
   assert.equal(await unfinished.isChecked(),false);row.catalogDisclosure.unfinishedFilter=true;
   await page.setViewportSize({width:320,height:844});await capture('catalog-320',filter);
   await page.setViewportSize({width:mode.width,height:mode.height});
   assert.deepEqual(errors,[]);row.success=true;
  }catch(error){
   row.failed=true;row.error=error.stack||String(error);console.error(mode.name+' navigation audit:',row.error);
   try{await page.screenshot({path:path.join(output,mode.name+'-ui-error.png')});}catch{}
  }finally{
   await context.close();
   await fs.writeFile(path.join(output,'ui-navigation.json'),JSON.stringify(report,null,2));
  }
 }
 const requiredStates=["platform-home","platform-directory-resume","platform-directory-complete","home","roadmap","catalog","catalog-vector","catalog-empty","catalog-index-failed","catalog-index-recovered","catalog-320"];
 assert.equal(report.rows.filter(r=>r.success&&r.states.length===requiredStates.length&&requiredStates.every(name=>r.states.some(state=>state.name===name))).length,4,'Four UI navigation scenarios with every required state');
}
module.exports={auditUiNavigation};
