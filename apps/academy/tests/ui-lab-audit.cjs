// Production interaction and selected contrast checks; no full WCAG claim.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const modes=[['desktop-dark','dark',1440,1000],['desktop-light','light',1440,1000],['mobile-dark','dark',390,844],['mobile-light','light',390,844]];
const storage='babylon-academy:capstone:v1';
const contrast=(a,b)=>{
 const luminance=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
};
async function measure(locator,name){
 const c=await locator.evaluate(async el=>{
  // Sample the settled state, not the middle of a finite CSS transition.
  await Promise.all(el.getAnimations().filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>{})));
  const fg=getComputedStyle(el).color;
  let bg=null,backgroundSource='ancestor';
  for(let n=el;n;n=n.parentElement){
   const style=getComputedStyle(n),color=style.backgroundColor;
   if(style.backgroundImage!=='none')throw Error('Gradient/image background: '+style.backgroundImage);
   if(color!=='rgba(0, 0, 0, 0)'&&color!=='transparent'){bg=color;break;}
  }
  // A fully transparent ancestry exposes the document canvas in this
  // normal (non-transparent) browser context. Resolve the CSS system color
  // in the actual root color scheme instead of hard-coding white or black.
  if(bg===null){
   const probe=document.createElement('span');
   probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;color:Canvas';
   document.documentElement.appendChild(probe);
   try{bg=getComputedStyle(probe).color; backgroundSource='document-canvas';}
   finally{probe.remove();}
  }
  return {fg,bg,backgroundSource};
 });
 const rgb=value=>{const match=value?.match(/^rgb\((\d+), (\d+), (\d+)\)$/);assert.ok(match,'Expected opaque RGB: '+value);return match.slice(1).map(Number);};
 const ratio=contrast(rgb(c.fg),rgb(c.bg));assert.ok(ratio>=4.5,name+' contrast '+ratio);
 return {name,...c,ratio};
}
async function auditUiLabs(browser,address,output){
 const report={sha:null,browser:browser.version(),rows:[]};await fs.mkdir(output,{recursive:true});
 for(const [name,theme,width,height] of modes){
  const context=await browser.newContext({viewport:{width,height},colorScheme:theme});let blocked;
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const row={mode:name,states:[],contrast:[],errors};report.rows.push(row);
  const go=async(p,route)=>{
   assert.equal((await p.goto(address+route,{waitUntil:'load',timeout:45000})).status(),200);
   await p.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
   await p.evaluate(()=>document.fonts.ready);
  };
  const capture=async(p,label,element)=>{
   if(element)await element.scrollIntoViewIfNeeded();
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,label+' overflow');
   const file=name+'-ui-lab-'+label+'.png';await p.screenshot({path:path.join(output,file),animations:'disabled'});
   row.states.push({label,file,url:p.url(),viewport:p.viewportSize()});
  };
  const activate=async el=>{await el.focus();assert.equal(await el.evaluate(n=>n===document.activeElement),true);await el.press('Enter');};
  const rubricRoute='courses/babylon/learn/beginner/beginner-final-project-review/';
  const transformRoute='courses/babylon/labs/transform/';
  try{
   await context.addInitScript(theme=>localStorage.setItem('theme',theme),theme);
   await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(address).origin});
   const identity=await page.request.get(address+'release-info.json');assert.equal(identity.status(),200);
   const {sha}=await identity.json();if(process.env.GITHUB_SHA)assert.equal(sha,process.env.GITHUB_SHA);
   if(report.sha)assert.equal(sha,report.sha);else report.sha=sha;
   await go(page,transformRoute);
   const lab=page.getByRole('region',{name:'Transform Studio',exact:true});
   const start=lab.getByRole('button',{name:'Запустить 3D',exact:true});
   const stop=lab.getByRole('button',{name:'Остановить 3D',exact:true});
   const canvas=lab.locator('.lab-canvas');
   const code=lab.locator('.lab-code pre code');
   const copy=lab.getByRole('button',{name:'Копировать',exact:true});
   const copyStatus=lab.locator('.lab-code').getByRole('status');
   const assertCopyFeedbackNearby=async()=>{
    await copyStatus.scrollIntoViewIfNeeded();
    const b=await copy.boundingBox(),s=await copyStatus.boundingBox();
    assert.ok(b&&s,'Copy button and status must have layout boxes');
    assert.ok(s.y>=b.y+b.height-1&&s.y-(b.y+b.height)<=40,'Copy status must immediately follow the button');
    assert.ok(b.y>=0&&s.y+s.height<=page.viewportSize().height+1,'Button and feedback must be visible together');
   };
   assert.equal(await canvas.count(),0);
   assert.equal(await lab.locator('.lab-viewport[data-viewport-state=stopped]').count(),1);
   assert.equal(await lab.locator('.lab-identity').getAttribute('data-kind'),'webgl');
   const slider=lab.getByRole('slider',{name:'position X',exact:true});
   await slider.focus();await slider.press('ArrowRight');assert.notEqual(Number(await slider.inputValue()),0);
   const changedCode=await code.innerText();
   row.contrast.push(await measure(lab.locator('.academy-kicker').first(),'lab kicker'),await measure(lab.locator('.academy-note').first(),'lab note'),await measure(lab.locator('.lab-tabs button[aria-pressed=true]'),'active transform tab'));
   await activate(copy);await copyStatus.filter({hasText:'Код скопирован.'}).waitFor();await assertCopyFeedbackNearby();
   assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),changedCode);
   await capture(page,'code-copy',copyStatus);
   await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('QA denied');}}});});
   await activate(copy);await copyStatus.filter({hasText:'Копирование недоступно.'}).waitFor();await assertCopyFeedbackNearby();
   assert.equal(await code.innerText(),changedCode);await capture(page,'code-copy-denied',copyStatus);
   await slider.press('ArrowRight');await copyStatus.filter({hasText:'Копирование недоступно.'}).waitFor({state:'detached'});
   await slider.press('ArrowLeft');assert.equal(await code.innerText(),changedCode);
   await page.evaluate(()=>{delete navigator.clipboard;});
   await activate(start);
   await canvas.waitFor({state:'visible'});await canvas.scrollIntoViewIfNeeded();
   await lab.locator('.lab-canvas[data-rendered=true]').waitFor({state:'visible',timeout:60000});
   assert.equal(await lab.locator('.lab-viewport').getAttribute('data-viewport-state'),'ready');
   assert.equal(await canvas.getAttribute('tabindex'),'0');
   await capture(page,'gpu-started',canvas);
   const enter=lab.getByRole('button',{name:'Полный экран',exact:true});
   await activate(enter);
   await page.waitForFunction(()=>document.fullscreenElement?.getAttribute('aria-label')==='Transform Studio');
   const exit=lab.getByRole('button',{name:'Выйти из полноэкранного режима',exact:true});
   await exit.waitFor();assert.equal(await exit.getAttribute('aria-pressed'),'true');
   await capture(page,'fullscreen',exit);
   // Exit externally, not by the React button, to verify the event listener.
   await page.evaluate(()=>document.exitFullscreen());
   await enter.waitFor();assert.equal(await enter.getAttribute('aria-pressed'),'false');
   await capture(page,'fullscreen-exit',enter);
   await activate(stop);assert.equal(await canvas.count(),0);assert.equal(await code.innerText(),changedCode);
   assert.equal(await lab.locator('.lab-viewport').getAttribute('data-viewport-state'),'stopped');
   await capture(page,'gpu-stopped',start);
   await go(page,rubricRoute);
   const rubric=page.getByRole('region',{name:'Рубрика Lunar Outpost',exact:true});
   const ratings=rubric.getByRole('combobox'),evidence=rubric.getByRole('textbox',{name:'Ссылки на код, скриншоты, журнал проверки'});
   const button=rubric.getByRole('button',{name:'Копировать отчёт',exact:true});
   const details=rubric.locator('details'),reportCode=details.locator('code');
   await button.waitFor();assert.equal(await ratings.count(),7);
   assert.equal(await rubric.getAttribute('data-assessment-layout'),'compact');
   const summary=rubric.locator('.rubric-summary');
   // Each accessible control retains its name and exposes its weight and evidence.
   const rubricA11y=await ratings.evaluateAll(nodes=>nodes.map(select=>{
    const ids=(select.getAttribute('aria-describedby')||'').trim().split(/\s+/).filter(Boolean);
    const row=select.closest('.lab-challenge');
    const weight=row.querySelector('.rubric-criterion-weight'),evidence=row.querySelector('p');
    return {name:select.getAttribute('aria-label'),ids,linked:ids.length===2&&document.getElementById(ids[0])===weight&&document.getElementById(ids[1])===evidence,weight:weight.textContent.trim(),evidence:evidence.textContent.trim()};
   }));
   assert.deepEqual(rubricA11y.map(c=>c.name),['Геометрия и размеры','Трансформации и pivot','Камера и управление','Освещение','Материалы','Жизненный цикл и сборка','Диагностика и объяснение']);
   assert.deepEqual(rubricA11y.map(c=>c.weight),['— 20 баллов (критический)','— 15 баллов (критический)','— 15 баллов (критический)','— 10 баллов','— 10 баллов','— 20 баллов (критический)','— 10 баллов (критический)']);
   assert.ok(rubricA11y.every(c=>c.linked&&c.evidence));
   assert.equal(new Set(rubricA11y.flatMap(c=>c.ids)).size,14);
   row.rubricA11y=rubricA11y;
   const checkRubricLayout=async()=>{
    const layout=await rubric.evaluate(el=>{
     const bounds=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
     const summary=el.querySelector('.rubric-summary'),list=el.querySelector('.rubric-criteria');
     return {summary:bounds(summary),list:bounds(list),position:getComputedStyle(summary).position,overflow:el.scrollWidth>el.clientWidth+1,rows:[...list.children].map(row=>({row:bounds(row),select:bounds(row.querySelector('select')),evidence:bounds(row.querySelector('p')),description:row.querySelector('p').textContent.trim()}))};
    });
    assert.equal(layout.overflow,false);assert.equal(layout.rows.length,7);assert.ok(layout.summary.bottom<=layout.list.top+1,'Summary must precede the criteria before scrolling');
    for(const {row,select,evidence,description} of layout.rows){
     assert.ok(select.height>=43.5&&select.left>=row.left-1&&select.right<=row.right+1);
     assert.ok(description&&evidence.height>0&&evidence.top>=select.bottom-1&&evidence.bottom<=row.bottom+1);
    }
    return layout;
   };
   await rubric.scrollIntoViewIfNeeded();
   await page.evaluate(el=>{const nav=document.querySelector('.navbar');window.scrollTo(0,window.scrollY+el.getBoundingClientRect().top-(nav?.getBoundingClientRect().height||0)-16);},await rubric.elementHandle());
   row.rubricLayout=await checkRubricLayout();
   // A historic draft survives the platform migration, including original bytes.
   const oldDraft='{"ratings":{"geometry":2,"camera":1},"evidence":"Legacy build log","extra":"preserve until edit"}';
   await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:storage,raw:oldDraft});
   await page.reload();
   await page.waitForFunction(()=>{const el=document.querySelector('[aria-label="Рубрика Lunar Outpost"] select');return el&&!el.disabled&&el.value==='2';});
   assert.equal(await evidence.inputValue(),'Legacy build log');
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),storage),oldDraft);
   await page.evaluate(k=>localStorage.setItem(k,'{broken'),storage);await page.reload();
   await ratings.first().waitFor();await page.waitForFunction(()=>!document.querySelector('[aria-label="Рубрика Lunar Outpost"] select')?.disabled);
   assert.deepEqual(await ratings.evaluateAll(nodes=>nodes.map(n=>n.value)),Array(7).fill('0'));assert.equal(await evidence.inputValue(),'');
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),storage),'{broken','Reading corrupted draft must not overwrite it');
   await capture(page,'rubric-corrupt',ratings.first());
   // Critical-only 80 points is a self-assessment pass, not project acceptance.
   for(const [i,select] of (await ratings.all()).entries())await select.selectOption([3,4].includes(i)?'0':'2');
   await summary.getByRole('status').filter({hasText:'80/100. Порог самооценки достигнут.'}).waitFor();
   assert.ok((await rubric.innerText()).includes('Техническая приёмка и доказательства проверяются отдельно.'));
   assert.ok((await reportCode.textContent()).includes('числовой порог не подтверждает завершение проекта.'));
   await ratings.nth(1).selectOption('1');
   await summary.getByRole('status').filter({hasText:'72.5/100. Требуется доработка.'}).waitFor();
   if(width<=760){
    const sticky=await rubric.evaluate(async el=>{
     const select=el.querySelectorAll('.rubric-criteria select')[3],summary=el.querySelector('.rubric-summary');
     const nav=document.querySelector('.navbar'),navbarBottom=Math.max(0,nav?.getBoundingClientRect().bottom||0);
     const target=window.scrollY+select.getBoundingClientRect().top-navbarBottom-summary.getBoundingClientRect().height-24;
     window.scrollTo({top:target,behavior:'instant'});
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const s=summary.getBoundingClientRect(),c=select.getBoundingClientRect();
     return {position:getComputedStyle(summary).position,summaryTop:s.top,summaryBottom:s.bottom,controlTop:c.top,controlBottom:c.bottom,navbarBottom,viewport:innerHeight};
    });
    assert.equal(sticky.position,'sticky');assert.ok(sticky.summaryTop>=sticky.navbarBottom-1&&sticky.summaryBottom<=sticky.controlTop+1&&sticky.controlBottom<=sticky.viewport,'Live score and middle criterion must be visible together');
    row.rubricSticky=sticky;
   }
   for(const select of await ratings.all())await select.selectOption('2');
   await evidence.fill('QA: README, кадры и журнал');
   await activate(button);await rubric.getByRole('status').filter({hasText:'Отчёт скопирован.'}).waitFor();
   const copied=await page.evaluate(()=>navigator.clipboard.readText());
   assert.equal(copied,await reportCode.textContent());assert.ok(copied.includes('Баллы: 100/100'));assert.ok(copied.includes('QA: README, кадры и журнал'));
   await capture(page,'rubric-copy',button);
   await ratings.first().selectOption('0');
   await rubric.getByRole('status').filter({hasText:'80/100. Требуется доработка.'}).waitFor();
   await rubric.getByRole('status').filter({hasText:'Отчёт скопирован.'}).waitFor({state:'detached'});
   await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('QA denied');}}}));
   await activate(button);await rubric.getByRole('status').filter({hasText:'Копирование недоступно.'}).waitFor();
   assert.equal(await details.evaluate(el=>el.open),true);
   assert.equal(await details.locator('pre').evaluate(el=>document.activeElement===el),true);
   assert.ok((await reportCode.innerText()).includes('Баллы: 80/100'));
   await capture(page,'rubric-copy-denied',details.locator('pre'));
   await page.reload();await rubric.getByRole('status').filter({hasText:'80/100.'}).waitFor();assert.equal(await evidence.inputValue(),'QA: README, кадры и журнал');
   await capture(page,'rubric-reloaded',evidence);
   row.contrast.push(await measure(rubric.locator('.academy-kicker'),'rubric kicker'),await measure(rubric.locator('.lab-challenge p').first(),'rubric criterion'));
   await page.setViewportSize({width:320,height:844});
   await rubric.evaluate(el=>{const nav=document.querySelector('.navbar');window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-(nav?.getBoundingClientRect().height||0)-16,behavior:'instant'});});
   row.rubric320=await checkRubricLayout();await capture(page,'rubric-320',evidence);
   // Separate session: selected storage failures and actual WebGL API failure.
   blocked=await browser.newContext({viewport:{width,height},colorScheme:theme});
   await blocked.addInitScript(({theme,storage})=>{
    localStorage.setItem('theme',theme);
    for(const method of ['getItem','setItem']){
     const original=Storage.prototype[method];
     Object.defineProperty(Storage.prototype,method,{configurable:true,value(key,...args){if(key===storage)throw Error('QA storage denied');return original.call(this,key,...args);}});
    }
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
     if(!sessionStorage.getItem('qa-enable-webgl')&&['webgl','webgl2','experimental-webgl'].includes(type))return null;
     return original.call(this,type,...args);
    };
   },{theme,storage});
   const p=await blocked.newPage();p.on('pageerror',e=>errors.push(e.message));
   await go(p,rubricRoute);
   const offline=p.getByRole('region',{name:'Рубрика Lunar Outpost',exact:true});
   await offline.getByText(/Локальное хранилище недоступно/).waitFor();
   await offline.getByRole('combobox').first().selectOption('2');
   await offline.getByRole('status').filter({hasText:'20/100.'}).waitFor();
   await capture(p,'rubric-memory',offline.getByRole('combobox').first());
   await p.reload();await offline.getByRole('status').filter({hasText:'0/100.'}).waitFor();
   await go(p,'courses/babylon/learn/beginner/beginner-getting-started-first-scene/');
   const scene=p.getByRole('region',{name:'Scene Builder',exact:true});
   const sceneStart=scene.getByRole('button',{name:'Запустить 3D',exact:true});
   await activate(sceneStart);
   const alert=scene.getByRole('alert');await alert.waitFor({timeout:60000});
   assert.equal(await scene.locator('.lab-viewport').getAttribute('data-viewport-state'),'error');
   assert.ok((await alert.innerText()).includes('Не удалось запустить сцену'));
   assert.equal(await scene.locator('canvas').getAttribute('tabindex'),'-1');
   const size=scene.getByRole('slider',{name:'Размер куба',exact:true});
   await size.press('End');assert.ok((await scene.locator('.lab-code pre').innerText()).includes('3'));
   await capture(p,'webgl-unavailable',alert);
   await activate(scene.getByRole('button',{name:'Остановить 3D',exact:true}));assert.equal(await scene.locator('canvas').count(),0);
   // Full reload intentionally: browser/engine support detection may cache.
   await p.evaluate(()=>sessionStorage.setItem('qa-enable-webgl','1'));await p.reload();
   await activate(sceneStart);await scene.locator('canvas').scrollIntoViewIfNeeded();
   await scene.locator('canvas[data-rendered=true]').waitFor({state:'visible',timeout:60000});
   assert.equal(await alert.count(),0);await capture(p,'webgl-recovered',scene.locator('canvas'));
   await activate(scene.getByRole('button',{name:'Остановить 3D',exact:true}));
   assert.deepEqual(errors,[]);row.success=true;
  }catch(error){row.failed=true;row.error=error.stack||String(error);try{await page.screenshot({path:path.join(output,name+'-ui-lab-error.png')});}catch{}}
  finally{await blocked?.close();await context.close();await fs.writeFile(path.join(output,'ui-labs.json'),JSON.stringify(report,null,2));}
 }
 assert.equal(report.rows.filter(r=>r.success&&r.states.length===14).length,4,'Four lab UI scenarios with all 14 states required');
}
module.exports={auditUiLabs,contrast,measure};
