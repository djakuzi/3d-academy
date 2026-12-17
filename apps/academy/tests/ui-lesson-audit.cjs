// Real lesson content, quiz interaction and local progress persistence.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {measure}=require('./ui-lab-audit.cjs');
const registry=require('../../../courses/babylon/curriculum/beginner/registry.json');
const lessons=registry.modules.flatMap(m=>m.lessons),available=lessons.filter(l=>l.status!=='planned');
const levelTitle=require('../../../courses/babylon/curriculum/levels.json').levels.find(l=>l.id===registry.level).title.toUpperCase();
const byId=new Map(lessons.map(l=>[l.id,l]));
const key='3d-academy:progress:v2:babylon';
const legacyKey='babylon-academy:progress:v1';
const route=id=>'courses/babylon/learn/beginner/'+id+'/';
const first=available[0],second=available[1],last=available.at(-1);
function lessonMarker(lesson){return levelTitle+' / '+(lessons.indexOf(lesson)+1)+' ИЗ '+lessons.length;}
async function waitForLessonContent(page,id){
 const lesson=byId.get(id);
 assert.ok(lesson,'Unknown lesson '+id);
 // The rendered ordinal identifies the lesson independently of display titles.
 // History changes before the async MDX commit; do not inspect the old nav.
 const nav=page.getByRole('navigation',{name:'Последовательность курса',exact:true});
 await nav.getByText(lessonMarker(lesson),{exact:true}).waitFor({state:'visible',timeout:15000});
 await page.getByRole('heading',{level:1}).waitFor({state:'visible',timeout:15000});
}
async function auditLessonLinks(page,id,address){
 const lesson=byId.get(id),i=available.findIndex(l=>l.id===id);
 assert.ok(lesson&&i>=0);
 await waitForLessonContent(page,id);
 const nav=page.getByRole('navigation',{name:'Последовательность курса',exact:true});
 const prereq=page.getByRole('region',{name:'Результаты и зависимости',exact:true});
 const hrefs=async locator=>locator.evaluateAll(nodes=>nodes.map(a=>a.href));
 const prev=i?route(available[i-1].id):'courses/babylon/beginner/';
 const next=i+1<available.length?route(available[i+1].id):'courses/babylon/roadmap/';
 assert.deepEqual(await hrefs(nav.getByRole('link')),[address+prev,address+next]);
 assert.equal(await nav.count(),1,'One canonical lesson navigation');
 assert.equal(await page.locator('.pagination-nav').count(),0,'Sidebar-ordered paginator must not compete with lesson navigation');
 const dependencies=lesson.prerequisites.filter(id=>byId.get(id)?.status!=='planned');
 assert.deepEqual(await hrefs(prereq.locator('ul').getByRole('link')),dependencies.map(id=>address+route(id)));
 const versions=require('../../../courses/babylon/learning-versions.json');
 const metadata=prereq.locator('.academy-learning-version');
 assert.equal(await metadata.getAttribute('data-babylon-version'),versions.babylon);
 assert.deepEqual(await hrefs(metadata.getByRole('link')),[address+'courses/babylon/versions/']);
 assert.deepEqual(await prereq.locator('ul').first().locator('li').allTextContents(),lesson.outcomes);
 assert.equal(await nav.locator('.academy-kicker').innerText(),lessonMarker(lesson));
 assert.equal(await page.getByRole('region',{name:'Прогресс урока',exact:true}).count(),lesson.status==='ready'?1:0);
 return {previous:prev,next,prerequisites:dependencies,outcomes:lesson.outcomes,nativePaginator:false};
}
const modes=[['desktop-dark','dark',1440,1000],['desktop-light','light',1440,1000],['mobile-dark','dark',390,844],['mobile-light','light',390,844]];
async function auditUiLessons(browser,address,output){
 const report={sha:null,browser:browser.version(),rows:[]};
 await fs.mkdir(output,{recursive:true});
 for(const [name,theme,width,height] of modes){
  const context=await browser.newContext({viewport:{width,height},colorScheme:theme});
  let blocked;
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const row={mode:name,states:[],contrast:[],routeFocus:{},errors};report.rows.push(row);
  const go=async(p,id)=>{
   assert.equal((await p.goto(address+route(id),{waitUntil:'load',timeout:45000})).status(),200);
   await p.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
   await p.evaluate(()=>document.fonts.ready);
   await waitForLessonContent(p,id);
  };
  const capture=async(p,label,locator)=>{
   if(locator)await locator.scrollIntoViewIfNeeded();
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,label+' overflow');
   assert.equal(await p.locator('.lab-canvas').count(),0);
   const file=name+'-lesson-'+label+'.png';await p.screenshot({path:path.join(output,file),animations:'disabled'});
   row.states.push({label,file,url:p.url(),viewport:p.viewportSize()});
  };
  const focus=async locator=>{await locator.focus();assert.equal(await locator.evaluate(el=>el===document.activeElement),true);};
  const activate=async locator=>{await focus(locator);await locator.press('Enter');};
  const focusSnapshot=p=>p.evaluate(()=>{
   const el=document.activeElement,skip=document.querySelector('a[href="#__docusaurus_skipToContent_fallback"]'),main=document.querySelector('main:first-of-type'),fallback=document.getElementById('__docusaurus_skipToContent_fallback');
   const kind=el===skip?'skip':el===skip?.parentElement?'skip-region':el===main?'main':el===fallback?'fallback':el===main?.querySelector('h1')?'heading':el===document.body?'body':main?.contains(el)?'main-descendant':'other';
   return {kind,tag:el?.tagName??null,id:el?.id??null,role:el?.getAttribute('role')??null,href:el?.getAttribute('href')??null,tabindex:el?.getAttribute('tabindex')??null,documentFocused:document.hasFocus()};
  });
  const checkRouteFocus=async(p,label)=>{
   const selector='a[href="#__docusaurus_skipToContent_fallback"]';
   const skip=p.locator(selector),main=p.locator('main').first();
   await skip.waitFor({state:'attached'});
   await main.waitFor({state:'visible'});
   const detail={before:await focusSnapshot(p)};row.routeFocus[label]=detail;
   // Docusaurus uses temporary tabindex=-1. Browser focus may be reset to
   // body when it removes the attribute, while sequential focus starts at
   // the skip region. Judge the actual next keyboard action, not the
   // implementation-specific activeElement of that transient container.
   const direct=label!=='initial'&&['main','heading','fallback'].includes(detail.before.kind);
   if(!direct){
    if(detail.before.kind!=='skip')await p.keyboard.press('Tab');
    detail.afterTab=await focusSnapshot(p);
    assert.equal(detail.afterTab.kind,'skip',label+' next Tab must reach skip link: '+JSON.stringify(detail));
    await p.waitForFunction(sel=>{const a=document.querySelector(sel);if(!a)return false;const r=a.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;},selector,{timeout:5000});
    assert.equal(await skip.evaluate(a=>a.matches(':focus-visible')),true,label+' skip link keyboard focus');
    detail.skip=true;detail.inViewport=true;
    detail.file=name+'-lesson-focus-'+label+'.png';await p.screenshot({path:path.join(output,detail.file),animations:'disabled'});
    await p.keyboard.press('Enter');
    detail.afterEnter=await focusSnapshot(p);
   }else{
    detail.direct=true;
    detail.file=name+'-lesson-focus-'+label+'.png';await p.screenshot({path:path.join(output,detail.file),animations:'disabled'});
   }
   // Test the reading position, including browsers that blur on removal of
   // the temporary tabindex. Never focus a target from the test.
   await p.keyboard.press('Tab');
   detail.contentTab=await focusSnapshot(p);
   assert.equal(await main.evaluate(el=>el.contains(document.activeElement)&&el!==document.activeElement),true,label+' next Tab must enter destination main: '+JSON.stringify(detail));
   detail.main=true;
  };
  const nav=p=>p.getByRole('navigation',{name:'Последовательность курса',exact:true});
  const select=p=>p.getByLabel('Ваш результат',{exact:true});
  const progress=p=>p.getByRole('progressbar',{name:'Практический прогресс Beginner'});
  const value=async(p,v)=>p.waitForFunction(v=>document.querySelector('.academy-progress-control select')?.value===v,v);
  const applied=async(p,n)=>p.waitForFunction(n=>document.querySelector('progress[aria-label="Практический прогресс Beginner"]')?.value===n,n);
  const read=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}').lessons??{},key);
  try{
   await context.addInitScript(t=>localStorage.setItem('theme',t),theme);
   const identity=await page.request.get(address+'release-info.json');assert.equal(identity.status(),200);
   const {sha}=await identity.json();if(process.env.GITHUB_SHA)assert.equal(sha,process.env.GITHUB_SHA);
   if(report.sha)assert.equal(sha,report.sha);else report.sha=sha;
   await go(page,first.id);await auditLessonLinks(page,first.id,address);
   await capture(page,'reading');
   await checkRouteFocus(page,'initial');
   await select(page).and(page.locator('select:enabled')).waitFor({state:'visible',timeout:15000});
   row.contrast.push(await measure(nav(page).locator('.academy-kicker'),'lesson ordinal'),await measure(nav(page).locator('a strong').first(),'lesson navigation title'),await measure(nav(page).locator('a small').first(),'lesson navigation label'),await measure(select(page),'progress select'));
   const article=page.locator('.theme-doc-markdown');
   const table=article.locator('table').first();await table.waitFor();
   assert.equal(await table.locator('thead th').count(),3);assert.equal(await table.locator('tbody tr').count(),3);
   await capture(page,'table',table);
   const details=article.locator('details').filter({hasText:'Подсказка и разбор'}).first();
   const summary=details.locator('summary');await activate(summary);
   assert.equal(await details.evaluate(el=>el.open),true);await capture(page,'hint',summary);
   // Docusaurus closes Details after its collapse animation, not synchronously on keypress.
   await activate(summary);
   await details.and(page.locator('details:not([open])')).waitFor({state:'attached',timeout:5000});
   assert.equal(await details.evaluate(el=>el.open),false);
   const quiz=page.getByRole('region',{name:'Самопроверка',exact:true}),submit=quiz.getByRole('button',{name:'Проверить ответы',exact:true}),retry=quiz.getByRole('button',{name:'Заново',exact:true});
   const groups=quiz.locator('fieldset');assert.equal(await groups.count(),2);
   assert.equal(await submit.isDisabled(),true);
   const choose=async(i,text)=>{const radio=groups.nth(i).getByRole('radio',{name:text,exact:true});await focus(radio);await radio.press('Space');assert.equal(await radio.isChecked(),true);};
   await choose(0,'Координаты всех вершин изменились');assert.equal(await submit.isDisabled(),true);
   await choose(1,'Исходные вершины и связи между ними, включая скрытые части');assert.equal(await submit.isEnabled(),true);
   row.contrast.push(await measure(quiz.locator('.academy-option').first(),'quiz option'),await measure(submit,'enabled quiz submit'));
   await activate(submit);
   const result=quiz.getByRole('status').filter({hasText:'Результат:'});
   await result.filter({hasText:'Результат: 1 из 2'}).waitFor();
   await page.waitForFunction(()=>document.activeElement?.textContent?.includes('Результат: 1 из 2'));
   assert.equal(await quiz.locator('input[type=radio]:disabled').count(),6);
   assert.equal(await quiz.locator('.academy-quiz-feedback[data-correct=true]').count(),1);
   assert.equal(await quiz.locator('.academy-quiz-feedback[data-correct=false]').count(),1);
   assert.equal(await groups.nth(0).getByRole('status').innerText().then(s=>s.startsWith('Неверно.')),true);
   assert.equal(await groups.nth(1).getByRole('status').innerText().then(s=>s.startsWith('Верно.')),true);
   row.contrast.push(await measure(result,'quiz result'));
   await capture(page,'quiz-mixed',result);
   await activate(retry);
   await page.waitForFunction(()=>document.activeElement===document.querySelector('[aria-label="Самопроверка"] input[type=radio]'));
   assert.equal(await quiz.locator('input:checked').count(),0);assert.equal(await result.count(),0);assert.equal(await submit.isDisabled(),true);
   await capture(page,'quiz-retry',groups.first());
   await choose(0,'Количество образцов изображения выросло, а модель сохранилась');await choose(1,'Исходные вершины и связи между ними, включая скрытые части');await activate(submit);
   await result.filter({hasText:'Результат: 2 из 2'}).waitFor();await capture(page,'quiz-correct',result);
   assert.deepEqual(await read(page),{},'Quiz must not grant progress');
   await page.reload();await quiz.waitFor();assert.equal(await quiz.locator('input:checked').count(),0);assert.equal(await result.count(),0);
   // Corrupt stored JSON and an invalid milestone are ignored, never awarded.
   await page.evaluate(k=>localStorage.setItem(k,'{bad-json'),legacyKey);await page.reload();await select(page).waitFor();await value(page,'');
   await page.evaluate(({k,id})=>localStorage.setItem(k,JSON.stringify({schemaVersion:2,courseId:'babylon',lessons:{[id]:'unknown','unknown-lesson':'applied'}})),{k:key,id:first.id});
   await page.reload();await value(page,'');
   await select(page).selectOption('studied');assert.deepEqual(await read(page),{[first.id]:'studied'});
   assert.match(await page.locator('.academy-milestone-track li[aria-current=step]').innerText(),/Изучена теория/);
   await capture(page,'progress-studied',select(page));
   const other=await context.newPage();other.on('pageerror',e=>errors.push(e.message));
   await other.goto(address+'courses/babylon/beginner/');await progress(other).waitFor();await applied(other,0);
   await select(page).selectOption('applied');await applied(other,1);
   await select(page).selectOption('mastered');await applied(other,1);
   await page.reload();await value(page,'mastered');await capture(page,'progress-restored',select(page));
   await select(page).selectOption('');await applied(other,0);assert.deepEqual(await read(page),{});
   await other.close();
   await page.bringToFront();
   await activate(nav(page).getByRole('link',{name:/Следующий урок/}));
   await page.waitForURL('**/'+second.id+'/');await auditLessonLinks(page,second.id,address);await checkRouteFocus(page,'next');
   await capture(page,'next',page.getByRole('region',{name:'Результаты и зависимости'}));
   await activate(nav(page).getByRole('link',{name:/Предыдущий урок/}));await page.waitForURL('**/'+first.id+'/');
   await auditLessonLinks(page,first.id,address);await checkRouteFocus(page,'previous');
   await go(page,last.id);await auditLessonLinks(page,last.id,address);await capture(page,'last-nav',nav(page));
   await activate(nav(page).getByRole('link',{name:/Дорожная карта/}));await page.waitForURL('**/roadmap/');
   // URL changes before the async route component commits. Wait for the
   // destination's own heading and removal of the previous lesson nav.
   await page.getByRole('main').getByRole('heading',{level:1,name:'Дорожная карта Babylon.js',exact:true}).waitFor({state:'visible',timeout:15000});
   await nav(page).waitFor({state:'detached',timeout:15000});
   await checkRouteFocus(page,'roadmap');
   // Verify code readability/reflow at the narrowest supported width.
   await page.setViewportSize({width:320,height:844});await go(page,'beginner-transformations-pivot');
   const pre=article.locator('pre').first();await pre.waitFor();
   const code=await pre.evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth,overflow:getComputedStyle(el).overflowX}));
   assert.ok(code.client>0);if(code.scroll>code.client+1)assert.ok(['auto','scroll'].includes(code.overflow));
   row.code=code;await capture(page,'code-320',pre);
   await page.setViewportSize({width,height});
   blocked=await browser.newContext({viewport:{width,height},colorScheme:theme});
   await blocked.addInitScript(({theme,key})=>{
    localStorage.setItem('theme',theme);
    for(const method of ['getItem','setItem']){
     const original=Storage.prototype[method];
     Object.defineProperty(Storage.prototype,method,{configurable:true,value(k,...args){if(k===key)throw Error('QA blocked progress storage');return original.call(this,k,...args);}});
    }
   },{theme,key});
   const offline=await blocked.newPage();offline.on('pageerror',e=>errors.push(e.message));await go(offline,first.id);
   await offline.getByText(/Хранилище недоступно; изменения остаются в памяти/).waitFor();
   await select(offline).selectOption('applied');await value(offline,'applied');
   await capture(offline,'progress-memory',select(offline));
   await activate(nav(offline).getByRole('link',{name:/Следующий урок/}));await offline.waitForURL('**/'+second.id+'/');await auditLessonLinks(offline,second.id,address);
   await activate(nav(offline).getByRole('link',{name:/Предыдущий урок/}));await offline.waitForURL('**/'+first.id+'/');await auditLessonLinks(offline,first.id,address);await value(offline,'applied');
   await offline.reload();await value(offline,'');
   await offline.getByText(/Хранилище недоступно; изменения остаются в памяти/).waitFor();
   await capture(offline,'progress-memory-reload',select(offline));
   assert.deepEqual(errors,[]);row.success=true;
  }catch(error){row.failed=true;row.error=error.stack||String(error);console.error(name+' lesson audit:',row.error);try{await page.screenshot({path:path.join(output,name+'-lesson-error.png')});}catch{}}
  finally{await blocked?.close();await context.close();await fs.writeFile(path.join(output,'ui-lessons.json'),JSON.stringify(report,null,2));}
 }
 assert.equal(report.rows.filter(r=>r.success&&r.states.length===13&&r.contrast.length===7&&Object.keys(r.routeFocus).length===4&&Object.values(r.routeFocus).every(f=>f.main===true)).length,4,'Four lesson UI scenarios with 13 states, seven contrast samples, initial skip link and three route focus transitions required');
}
module.exports={auditLessonLinks,auditUiLessons};
