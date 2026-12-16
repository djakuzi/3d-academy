const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const modes=[
 {name:'desktop-dark',theme:'dark',width:1440,height:1000},
 {name:'desktop-light',theme:'light',width:1440,height:1000},
 {name:'mobile-dark',theme:'dark',width:390,height:844},
 {name:'mobile-light',theme:'light',width:390,height:844},
];
const inventoryPath=path.resolve(__dirname,'fixtures/beginner-visual-placements.md');
const componentSelector='.theme-doc-markdown :is(.academy-lab,.academy-experiment):not([aria-label="Самопроверка"])';
const selectors={component:componentSelector,mermaid:'.theme-doc-markdown .docusaurus-mermaid-container',inline:'.theme-doc-markdown svg[role="img"]:not(.academy-lab svg):not(.academy-experiment svg):not(.docusaurus-mermaid-container svg)'};
function parseInventory(source){
 const items=source.split(/\r?\n/).flatMap(line=>{
  const match=line.match(/^\| (BEG-V\d{3}) \| ([\w-]+)\/([\w-]+) \| \d+ \| ([^|]+) \|/);
  if(!match){
   assert.ok(!/^\| BEG-V\d+\b/.test(line),'Unrecognized inventory row: '+line);
   return [];
  }
  const [,id,module,suffix,implementation]=match;
  const name=implementation.trim();
  return [{id,route:'courses/babylon/learn/beginner/beginner-'+module+'-'+suffix+'/',implementation:name,kind:name==='Mermaid'?'mermaid':name==='Inline SVG'?'inline':'component'}];
 });
 assert.ok(items.length>=74,'Missing inventory placements');
 assert.equal(new Set(items.map(item=>item.id)).size,items.length,'Duplicate placement IDs');
 assert.deepEqual(items.map(item=>item.id),Array.from({length:items.length},(_,i)=>'BEG-V'+String(i+1).padStart(3,'0')),'Missing or reordered placement ID');
 return items;
}
// Native keyboard access to the named code/formula regions, independent of
// the browser's implicit focusability of scroll containers.
async function auditModelKeyboardAccess(lab,item,mode){
 const page=lab.page();
 const reset=lab.getByRole('button',{name:'Сброс',exact:true});
 const regions=item.id==='BEG-V026'
  ?[[reset,'Код вершин и индексов']]
  :[[lab.getByRole('slider',{name:'Alpha blend',exact:true}),'Формула смешивания двух цветов'],[reset,'Формула смешивания двух прозрачных слоёв']];
 const evidence={regions:[],checkboxes:[]};
 for(const [previous,name] of regions){
  const region=lab.getByRole('region',{name,exact:true});
  await previous.focus();await page.keyboard.press('Tab');
  const layout=await region.evaluate(el=>({focused:document.activeElement===el,focusVisible:el.matches(':focus-visible'),outline:getComputedStyle(el).outlineStyle,outlineWidth:parseFloat(getComputedStyle(el).outlineWidth),tabIndex:el.tabIndex,width:el.clientWidth,scrollWidth:el.scrollWidth,overflowX:getComputedStyle(el).overflowX}));
  assert.equal(layout.focused,true,'Code region must be reachable by Tab: '+name);
  assert.equal(layout.focusVisible,true);assert.notEqual(layout.outline,'none');assert.ok(layout.outlineWidth>0);
  assert.equal(layout.tabIndex,0);assert.equal(layout.overflowX,'auto');
  let keyboardScroll=0,remaining=0;
  if(layout.scrollWidth>layout.width+1){
   await region.evaluate(el=>{el.scrollLeft=0;});
   await page.keyboard.press('ArrowRight');
   await region.evaluate(el=>new Promise((resolve,reject)=>{
    const deadline=performance.now()+2000;
    const poll=()=>{if(el.scrollLeft>0)resolve();else if(performance.now()>deadline)reject(new Error('ArrowRight did not scroll the code region'));else requestAnimationFrame(poll);};poll();
   }));
   keyboardScroll=await region.evaluate(el=>el.scrollLeft);
   await region.evaluate(el=>{el.scrollLeft=el.scrollWidth;});
   remaining=await region.evaluate(el=>el.scrollWidth-el.clientWidth-el.scrollLeft);
   assert.ok(remaining<=1,'Last part of code must be reachable');
   await region.evaluate(el=>{el.scrollLeft=0;});
  }
  evidence.regions.push({name,...layout,keyboardScroll,remaining});
 }
 if(mode.name.startsWith('mobile')){
  const controls=lab.getByRole('checkbox');
  for(const control of await controls.all()){
   const size=await control.evaluate(el=>{const label=el.closest('label');const r=label.getBoundingClientRect();return {text:label.textContent.trim(),height:r.height,width:r.width};});
   assert.ok(size.height>=43.5&&size.width>=43.5,'Model checkbox label touch target: '+size.text);
   evidence.checkboxes.push(size);
  }
  assert.ok(evidence.regions.some(region=>region.scrollWidth>region.width+1),'Expected a long code/formula line at mobile width');
 }
 return evidence;
}
// Exercise the real sequential keyboard path, not implicit Chromium focusability.
async function auditScrollableRegion(region){
 const page=region.page();
 await region.waitFor({state:'visible'});
 await region.focus();
 await page.keyboard.press('Shift+Tab');
 assert.equal(await region.evaluate(el=>document.activeElement===el),false,'Shift+Tab must leave the region');
 await page.keyboard.press('Tab');
 const layout=await region.evaluate(el=>({name:el.getAttribute('aria-label'),role:el.getAttribute('role'),focused:document.activeElement===el,focusVisible:el.matches(':focus-visible'),outline:getComputedStyle(el).outlineStyle,outlineWidth:parseFloat(getComputedStyle(el).outlineWidth),tabIndex:el.tabIndex,width:el.clientWidth,scrollWidth:el.scrollWidth,overflowX:getComputedStyle(el).overflowX}));
 assert.ok(layout.name&&layout.name.trim(),'Scroll region needs an accessible name');
 assert.equal(layout.role,'region');assert.equal(layout.tabIndex,0);
 assert.equal(layout.focused,true,'Tab must reach '+layout.name);
 assert.equal(layout.focusVisible,true);assert.notEqual(layout.outline,'none');assert.ok(layout.outlineWidth>0);
 assert.equal(layout.overflowX,'auto');
 const evidence={...layout,rightScroll:0,leftScroll:0,remaining:0};
 if(layout.scrollWidth>layout.width+1){
  const scrollTo=left=>region.evaluate((el,left)=>el.scrollTo({left,behavior:'instant'}),left);
  const position=()=>region.evaluate(el=>el.scrollLeft);
  const waitForMove=(start,direction)=>region.evaluate((el,{start,direction})=>new Promise((resolve,reject)=>{
   const deadline=performance.now()+2000;
   const poll=()=>{if(direction*(el.scrollLeft-start)>0)resolve(el.scrollLeft);else if(performance.now()>deadline)reject(new Error('Native arrow key did not scroll '+el.getAttribute('aria-label')));else requestAnimationFrame(poll);};poll();
  }),{start,direction});
  await scrollTo(0);await page.keyboard.press('ArrowRight');
  evidence.rightScroll=await waitForMove(0,1);
  // Stop any outstanding smooth keyboard animation before measuring the far end.
  await scrollTo(layout.scrollWidth);const end=await position();
  evidence.remaining=await region.evaluate(el=>el.scrollWidth-el.clientWidth-el.scrollLeft);
  assert.ok(evidence.remaining<=1,'Last part of region must be reachable');
  await page.keyboard.press('ArrowLeft');
  evidence.leftScroll=end-await waitForMove(end,-1);
  await scrollTo(0);
 }
 await page.keyboard.press('Tab');
 assert.equal(await region.evaluate(el=>document.activeElement===el),false,'Tab must leave the region');
 evidence.exit=true;
 return evidence;
}
async function auditCodeRegions(lab){
 const regions=await lab.locator('pre:visible').all();
 const evidence=[];
 for(const region of regions)evidence.push(await auditScrollableRegion(region));
 return evidence;
}
async function captureVariants(lab,item,capture){
 if(item.id==='BEG-V001'){
  const resolution=lab.getByRole('slider',{name:'Разрешение сетки'});
  await resolution.press('Home');await capture('resolution-min');
  await resolution.press('End');await capture('resolution-max');
  // Exercise an independently calculated subpixel transition, not just endpoint screenshots.
  await resolution.press('Home');
  const offset=lab.getByRole('slider',{name:'Смещение треугольника'});
  await offset.press('Home');for(let i=0;i<15;i++)await offset.press('ArrowRight');
  const grid=lab.getByRole('img',{name:'Дискретная сетка пикселей',exact:true});
  const covered=()=>grid.locator('rect[stroke]').evaluateAll(nodes=>nodes.flatMap((n,i)=>n.getAttribute('fill')==='#63cdb6'?[i]:[]));
  for(const [step,expected] of [[0,[7,8,14,15,20,26]],[1,[7,8,14,15,20,26]],[2,[7,8,14,15,20,21,26]],[3,[7,8,14,15,20,21,26]]]){
   if(step)await offset.press('ArrowRight');
   assert.ok(Math.abs(Number(await offset.inputValue())-step/100)<1e-8);
   assert.deepEqual(await covered(),expected);
   await lab.getByRole('status').filter({hasText:'Закрашено '+expected.length+' из 36 ячеек.'}).waitFor();
  }
  await capture('offset-transition');
  await lab.getByRole('checkbox',{name:'Контур исходной формы'}).uncheck();assert.equal(await grid.locator('polygon').count(),0);
  await lab.getByRole('button',{name:'Сброс',exact:true}).click();
  assert.equal(await resolution.inputValue(),'12');assert.equal(Number(await offset.inputValue()),0);
  assert.equal(await grid.locator('polygon').count(),1);
  await lab.getByRole('status').filter({hasText:'Закрашено 28 из 144 ячеек.'}).waitFor();
 }else if(item.id==='BEG-V004'){
  for(let i=1;i<4;i++){
   await lab.getByRole('button',{name:'Следующий этап',exact:true}).click();
   await lab.getByRole('heading',{name:['Сцена','Проекция','Растеризация','Изображение'][i],exact:true}).waitFor();
   if(i>=2)await lab.getByRole('status').filter({hasText:'Покрыто 23 из 144 центров ячеек.'}).waitFor();
   await capture('stage-'+(i+1));
  }
  assert.ok(await lab.getByRole('button',{name:'Следующий этап',exact:true}).isDisabled());
  await lab.getByRole('button',{name:'Назад',exact:true}).click();
  await lab.getByRole('heading',{name:'Растеризация',exact:true}).waitFor();
  await lab.getByRole('button',{name:'Сброс',exact:true}).click();
  await lab.getByRole('heading',{name:'Сцена',exact:true}).waitFor();
  assert.ok(await lab.getByRole('button',{name:'Назад',exact:true}).isDisabled());
 }else if(item.id==='BEG-V011'){
  const z=lab.getByRole('slider',{name:'Z в LH'});
  await z.press('End');await capture('lh-positive-z');
  const readout=lab.locator('.academy-model-readout');
  await readout.getByText('P = (1, 1, 3)',{exact:true}).waitFor();
  await lab.getByRole('button',{name:'Right-handed',exact:true}).click();await capture('rh-positive-lh-z');
  await readout.getByText('P = (1, 1, -3)',{exact:true}).waitFor();
  await z.press('Home');await capture('rh-negative-lh-z');
  // At fixed physical Z the marker is invariant, while its coordinate and +Z arrow change.
  const diagram=lab.getByRole('img');
  const marker=()=>diagram.locator('circle[r="6"]').evaluate(n=>[n.getAttribute('cx'),n.getAttribute('cy')]);
  const axis=()=>diagram.getByText('+Z',{exact:true}).evaluate(n=>[n.getAttribute('x'),n.getAttribute('y')]);
  for(const value of [-2,0,2]){
   await lab.getByRole('button',{name:'Left-handed',exact:true}).click();
   await z.press('Home');for(let i=0;i<value+3;i++)await z.press('ArrowRight');
   const before=await marker(),axisBefore=await axis();
   await lab.getByRole('status').filter({hasText:'P = (1, 1, '+value+')'}).waitFor();
   await lab.getByRole('button',{name:'Right-handed',exact:true}).click();
   assert.deepEqual(await marker(),before);assert.notDeepEqual(await axis(),axisBefore);
   await lab.getByRole('status').filter({hasText:'P = (1, 1, '+(-value)+')'}).waitFor();
   if(value===0)await capture('rh-zero');
  }
  await lab.getByRole('button',{name:'Сброс',exact:true}).click();
  assert.equal(await z.inputValue(),'2');assert.equal(await lab.getByRole('button',{name:'Left-handed',exact:true}).getAttribute('aria-pressed'),'true');
 }else if(item.id==='BEG-V016'){
  const angle=lab.getByRole('slider',{name:'Угол в градусах'});
  for(const [value,name,end] of [[-360,'negative-full-turn',[196,100]],[-180,'negative-half-turn',[44,100]],[-90,'negative-quarter-turn',[120,176]],[0,'zero',[196,100]],[45,'eighth-turn',[120+76/Math.sqrt(2),100-76/Math.sqrt(2)]],[180,'positive-half-turn',[44,100]],[360,'positive-full-turn',[196,100]]]){
   if(value===45){await lab.getByRole('button',{name:'0°',exact:true}).click();for(let i=0;i<3;i++)await angle.press('ArrowRight');}
   else await lab.getByRole('button',{name:value+'°',exact:true}).click();
   assert.equal(Number(await angle.inputValue()),value);
   const selectedPreset=lab.locator('.academy-angle-preset[aria-pressed=true]');
   if(value===45)assert.equal(await selectedPreset.count(),0);
   else assert.equal(await selectedPreset.innerText(),value+'°');
   const diagram=lab.getByRole('img'),tip=diagram.locator('circle[r="4"]');
   const [x,y]=await tip.evaluate(n=>[Number(n.getAttribute('cx')),Number(n.getAttribute('cy'))]);
   assert.ok(Math.abs(x-end[0])<1e-8&&Math.abs(y-end[1])<1e-8);
   assert.equal(await diagram.locator('polygon').count(),value===0?0:1);
   await lab.getByRole('status').filter({hasText:value+'° = '+(value*Math.PI/180).toFixed(5)+' рад'}).waitFor();
   await capture(name);
  }
  await lab.getByRole('button',{name:'Сброс',exact:true}).click();assert.equal(Number(await angle.inputValue()),90);
 }else if(item.id==='BEG-V019'){
  const stats=lab.locator('.academy-stat-grid strong');
  const step=async(label,expected)=>{
   await lab.getByRole('button',{name:label,exact:true}).click();
   assert.deepEqual((await stats.allTextContents()).map(Number),expected);
  };
  for(let cycle=0;cycle<2;cycle++){
   await step('Создать Engine',[1,0,0,0]);
   await step('Создать Scene и подписку',[1,1,0,1]);
   await step('Запустить цикл',[1,1,1,1]);
   await step('Удалить подписку и Scene',[1,1,1,1]);
   await lab.getByRole('status').filter({hasText:'Нарушен учебный контракт владения'}).waitFor();
   if(cycle===0)await capture('rejected-dispose');
   await step('Остановить цикл',[1,1,0,1]);
   if(cycle===0)await capture('stopped');
   await step('Удалить подписку и Scene',[1,0,0,0]);
   await step('Освободить Engine',[0,0,0,0]);
   await lab.getByRole('status').filter({hasText:'Полный цикл завершён'}).waitFor();
   await capture('complete-'+(cycle+1));
  }
 }else if(item.id==='BEG-V021'){
  const width=lab.getByRole('slider',{name:'Ширина CSS',exact:true});
  const dpr=lab.getByRole('slider',{name:'DPR',exact:true});
  await width.press('Home');await capture('narrow');
  await width.press('End');await dpr.press('End');await capture('wide-dpr3');
 }else if(item.id==='BEG-V028'){
  const scale=lab.getByRole('slider',{name:'Масштаб X',exact:true});
  const angle=lab.getByRole('slider',{name:'Угол композиции',exact:true});
  const diagram=lab.getByRole('img');
  const original=[[-1,-.5],[1,-.5],[1,.5],[-1,.5]];
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
  const readPoints=async kind=>(await diagram.locator('polygon[data-composition='+kind+']').getAttribute('points')).trim().split(/\s+/).map(pair=>pair.split(',').map(Number));
  const choose=async order=>{const b=lab.getByRole('button',{name:order,exact:true});await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');};
  const check=async(sx,degrees,order)=>{
   assert.equal(Number(await scale.inputValue()),sx);assert.equal(Number(await angle.inputValue()),degrees);
   const radians=degrees*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians);
   const expected=original.map(([x,y])=>order==='Scale → Rotate'?[sx*x*c-y*s,sx*x*s+y*c]:[sx*(x*c-y*s),x*s+y*c]);
   const actual=await readPoints('result'),source=await readPoints('source');
   const point=await diagram.locator('[data-composition=result-point]').evaluate(el=>[Number(el.getAttribute('cx')),Number(el.getAttribute('cy'))]);
   near(point[0],actual[2][0]);near(point[1],actual[2][1]);
   assert.deepEqual(await diagram.locator('polygon').evaluateAll(nodes=>nodes.map(el=>el.dataset.composition)),['result','source'],'Source outline must render above the result');
   assert.equal(actual.length,4);assert.equal(source.length,4);
   for(let i=0;i<4;i++){near(actual[i][0],140+37*expected[i][0]);near(actual[i][1],105-37*expected[i][1]);near(source[i][0],140+37*original[i][0]);near(source[i][1],105-37*original[i][1]);}
   const status=expected[2].map(n=>Math.abs(n)<1e-8?'0':n.toFixed(2)).join('; ');
   await lab.getByRole('status').filter({hasText:'Вершина (1, 0,5) → ('+status+')'}).waitFor();
   return actual;
  };
  await check(2,90,'Scale → Rotate');
  await choose('Rotate → Scale');await check(2,90,'Rotate → Scale');await capture('rotate-scale');
  await scale.press('Home');await check(.5,90,'Rotate → Scale');await capture('scale-half');
  await scale.press('ArrowRight');const identity=await check(1,90,'Rotate → Scale');
  await choose('Scale → Rotate');const identityOther=await check(1,90,'Scale → Rotate');
  assert.deepEqual(identityOther,identity);await capture('identity-scale');
  await scale.press('End');await angle.press('Home');
  const zero=await check(2,0,'Scale → Rotate');await choose('Rotate → Scale');assert.deepEqual(await check(2,0,'Rotate → Scale'),zero);await capture('zero-angle');
  for(let i=0;i<3;i++)await angle.press('ArrowRight');
  await check(2,45,'Rotate → Scale');await capture('rotate-scale-45');
  await choose('Scale → Rotate');await check(2,45,'Scale → Rotate');await capture('scale-rotate-45');
  await lab.getByRole('button',{name:'Сброс',exact:true}).click();
  await check(2,90,'Scale → Rotate');await capture('reset');
 }else if(item.id==='BEG-V052'){
  const alpha=lab.getByRole('slider',{name:'Alpha blend',exact:true});
  const status=async(text)=>lab.getByRole('status').filter({hasText:text}).waitFor();
  const order=lab.getByRole('checkbox',{name:'Синий слой спереди'});
  await alpha.press('Home');
  await status('RGB результата: 40, 110, 210');await status('RGB двух слоёв: 30, 30, 30');await capture('alpha-zero');
  await alpha.press('End');
  await status('RGB результата: 240, 110, 60');await status('RGB двух слоёв: 240, 110, 60');await capture('alpha-one');
  for(let i=0;i<10;i++)await alpha.press('ArrowLeft');
  await status('RGB двух слоёв: 138, 90, 90');await capture('orange-front');
  await order.check();await status('RGB двух слоёв: 88, 90, 128');await capture('blue-front');
  await lab.getByRole('button',{name:'Сброс',exact:true}).click();
  assert.equal(Number(await alpha.inputValue()),.5);assert.equal(await order.isChecked(),false);
  await status('RGB двух слоёв: 138, 90, 90');
 }else if(item.id==='BEG-V074'){
  const ratings=lab.getByRole('combobox');assert.equal(await ratings.count(),7);
  const page=lab.page(),key='babylon-academy:capstone:v1';
  const status=lab.getByRole('status');
  for(const select of await ratings.all())await select.selectOption('2');
  await status.filter({hasText:'100/100. Порог самооценки достигнут.'}).waitFor();await capture('full-self-rating');
  await ratings.first().selectOption('0');
  await status.filter({hasText:'80/100. Требуется доработка.'}).waitFor();await capture('critical-gap');
  await ratings.first().selectOption('2');
  await lab.getByRole('combobox',{name:'Освещение',exact:true}).selectOption('0');
  await lab.getByRole('combobox',{name:'Материалы',exact:true}).selectOption('0');
  await status.filter({hasText:'80/100. Порог самооценки достигнут.'}).waitFor();await capture('numeric-gate-only');
  const evidence=lab.getByRole('textbox',{name:'Ссылки на код, скриншоты, журнал проверки',exact:true});
  await evidence.fill('QA: проверка сохранения черновика, не доказательство самостоятельного проекта.');
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)||'{}').evidence?.startsWith('QA:'),key);
  await page.reload({waitUntil:'load'});
  await status.filter({hasText:'80/100. Порог самооценки достигнут.'}).waitFor();
  assert.ok((await evidence.inputValue()).startsWith('QA:'));
  assert.equal(await lab.getByRole('combobox',{name:'Освещение',exact:true}).inputValue(),'0');
  assert.equal(await lab.getByRole('combobox',{name:'Материалы',exact:true}).inputValue(),'0');
  await lab.getByText('Отчёт для сохранения',{exact:true}).click();
  assert.ok((await lab.locator('pre code').innerText()).includes('числовой порог не подтверждает завершение проекта'));
  await capture('draft-restored');
  await page.evaluate(key=>localStorage.removeItem(key),key);
  await page.reload({waitUntil:'load'});
  await status.filter({hasText:'0/100. Требуется доработка.'}).waitFor();
 }else if(item.id==='BEG-V026'){
  const second=lab.getByRole('checkbox',{name:'Добавить второй треугольник',exact:true});
  const reverse=lab.getByRole('checkbox',{name:'Обратить порядок индексов',exact:true});
  const diagram=lab.getByRole('img'),code=lab.locator('pre code');
  const points=[[80,145],[200,145],[200,25],[80,25]];
  async function check(indices,reversed){
   const count=indices.length/3;
   assert.equal(await diagram.locator('circle').count(),4);
   assert.equal(await diagram.locator('polygon[stroke]').count(),count);
   const lines=await diagram.locator('line').evaluateAll(nodes=>nodes.map(n=>['x1','y1','x2','y2'].map(key=>Number(n.getAttribute(key)))));
   assert.equal(lines.length,indices.length);
   for(let i=0;i<lines.length;i++){
    const start=points[indices[i]],end=points[indices[i-i%3+(i+1)%3]];
    const [x,y,tx,ty]=lines[i],dx=end[0]-start[0],dy=end[1]-start[1],ax=tx-x,ay=ty-y;
    assert.ok(ax*dx+ay*dy>0,'Arrow points against index order');
    assert.ok(Math.abs(ax*dy-ay*dx)<1e-6,'Arrow must be parallel to its indexed edge');
   }
   assert.ok((await code.innerText()).includes('const indices = ['+indices.join(', ')+'];'));
   await lab.getByRole('status').filter({hasText:'4 позиции · '+indices.length+' индексов · '+count+' треугольника. Порядок обхода: '+(reversed?'обратный':'исходный')+'.'}).waitFor();
  }
  await check([0,1,2,0,2,3],false);
  await reverse.check();await check([0,2,1,0,3,2],true);await capture('reverse-winding');
  await second.uncheck();await check([0,2,1],true);await capture('single-reverse');
  await reverse.uncheck();await check([0,1,2],false);await capture('single-triangle');
  await lab.getByRole('button',{name:'Сброс',exact:true}).click();
  assert.equal(await second.isChecked(),true);assert.equal(await reverse.isChecked(),false);
  await check([0,1,2,0,2,3],false);await capture('reset');
 }
}
async function auditVisuals(browser,address,output){
 const items=parseInventory(await fs.readFile(inventoryPath,'utf8'));
 const selected=process.env.VISUAL_MODE;
 const activeModes=selected?modes.filter(mode=>mode.name===selected):modes;
 assert.ok(activeModes.length,'Unknown VISUAL_MODE');
 await fs.mkdir(output,{recursive:true});
 const identity=await fs.readFile(path.join(process.env.PREVIEW_DIR||path.join(__dirname,'../build'),'release-info.json'),'utf8').then(JSON.parse);
 assert.match(identity.sha,/^[0-9a-f]{40}$/);
 const report=[];
 for(const mode of activeModes){
  const context=await browser.newContext({viewport:{width:mode.width,height:mode.height},colorScheme:mode.theme});
  await context.addInitScript(theme=>localStorage.setItem('theme',theme),mode.theme);
  const page=await context.newPage();let errors=[];
  page.on('pageerror',error=>errors.push(error.stack||error.message));
  try{
   for(const item of items){
    errors=[];
    const row={...item,mode:mode.name,sha:identity.sha,files:[]};
    try{
     const response=await page.goto(address+item.route,{waitUntil:'load',timeout:45000});
     assert.equal(response?.status(),200);
     await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,mode.theme);
     await page.evaluate(()=>document.fonts.ready);
     const siblings=items.filter(x=>x.route===item.route&&x.kind===item.kind);
     const index=siblings.findIndex(x=>x.id===item.id);
     const candidates=page.locator(selectors[item.kind]);
     const lab=candidates.nth(index);
     await lab.waitFor({state:'visible',timeout:30000});
     assert.equal(await candidates.count(),siblings.length,'Rendered count differs from inventory for '+item.route);
     if(item.kind==='mermaid'){
      const diagram=lab.locator('svg').first();
      await diagram.waitFor({state:'visible'});
      // Record the effective CSS size of visible diagram labels after responsive scaling.
      row.diagramMetrics=await diagram.evaluate(svg=>{
       const bounds=svg.getBoundingClientRect(),matrix=svg.getScreenCTM();
       const scale=matrix?Math.min(Math.hypot(matrix.a,matrix.b),Math.hypot(matrix.c,matrix.d)):null;
       const labels=Array.from(svg.querySelectorAll('foreignObject .nodeLabel, foreignObject .edgeLabel, text')).filter(node=>node.textContent?.trim()&&node.getBoundingClientRect().width>0);
       const sizes=labels.map(node=>Number.parseFloat(getComputedStyle(node).fontSize)).filter(Number.isFinite);
       return {width:bounds.width,height:bounds.height,scale,labelCount:sizes.length,minEffectiveFontPx:scale!==null&&sizes.length?Math.min(...sizes)*scale:null};
      });
      // Evidence is retained for review; a browser metric alone cannot establish readability.
      if(row.diagramMetrics.minEffectiveFontPx!==null&&row.diagramMetrics.minEffectiveFontPx<12)row.diagramReadabilityWarning=true;
     }
     // Static replacements retain real mouse movement, rather than suppressing the former Mermaid error.
     // Exercise remaining Mermaid nodes too: a successful screenshot alone cannot detect mouseout failures.
     const fixedDiagram=['BEG-V002','BEG-V003','BEG-V005','BEG-V007','BEG-V008','BEG-V017','BEG-V018','BEG-V064','BEG-V065','BEG-V068'].includes(item.id);
     if(fixedDiagram){
      assert.equal(item.kind,'inline');
      const metrics=await lab.evaluate(svg=>{
       const matrix=svg.getScreenCTM();
       const scale=matrix?Math.min(Math.hypot(matrix.a,matrix.b),Math.hypot(matrix.c,matrix.d)):0;
       const labels=Array.from(svg.querySelectorAll('text')).filter(node=>node.textContent?.trim());
       return {count:labels.length,minEffectiveFontPx:Math.min(...labels.map(node=>Number.parseFloat(getComputedStyle(node).fontSize)))*scale};
      });
      row.diagramMetrics=metrics;
      assert.ok(metrics.count>=5&&metrics.minEffectiveFontPx>=12,'Static diagram labels must remain at least 12 CSS pixels');
      if(item.id==='BEG-V065'){
       const overflow=await lab.evaluate(svg=>Array.from(svg.querySelectorAll('g[data-diagram-node]')).flatMap(group=>{
        const text=group.querySelector('text'),rect=group.querySelector('rect');
        if(!text||!rect)return ['Missing node label or rectangle'];
        const t=text.getBBox(),r=rect.getBBox();
        return t.x<r.x+2||t.x+t.width>r.x+r.width-2||t.y<r.y+2||t.y+t.height>r.y+r.height-2?[text.textContent]:[];
       }));
       row.overflowingNodeLabels=overflow;
       assert.deepEqual(overflow,[],'Decision tree labels must fit within their nodes');
      }
     }
     if(mode.name.startsWith('desktop')&&(fixedDiagram||item.kind==='mermaid')){
      const nodes=lab.locator(fixedDiagram?'g[data-diagram-node]':'g.node');
      const count=await nodes.count();
      assert.ok(count>0,'Expected diagram nodes to test pointer events');
      for(const node of await nodes.all()){
       await node.hover({timeout:10000});
       await page.mouse.move(0,0);
       await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
       assert.deepEqual(errors,[],'Diagram pointer interaction caused a pageerror');
      }
      row.pointerNodesChecked=count;
     }
     if(item.id==='BEG-V005'){
      row.webgl2Available=await page.evaluate(()=>{
       const canvas=document.createElement('canvas');
       const webgl2=canvas.getContext('webgl2');
       return webgl2!==null;
      });
      assert.equal(typeof row.webgl2Available,'boolean');
     }
     // GPU evidence must show the live canvas itself, not the sticky navbar.
     // Explicitly position the canvas below navigation before the browser takes an element screenshot.
     const captureCanvas=async(canvas,name,manualFrame=false)=>{
      await canvas.evaluate(el=>{
       const nav=document.querySelector('.navbar');
       const navBottom=Math.max(0,nav?.getBoundingClientRect().bottom||0);
       window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-navBottom-12,behavior:'instant'});
      });
      // A manual frame deliberately stops the render loop after one render.
      await lab.locator('.lab-paused').waitFor({state:manualFrame?'visible':'hidden',timeout:30000});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.equal(await lab.locator('.lab-overlay[role=alert]').count(),0);
      const geometry=await canvas.evaluate((el,manualFrame)=>{
       const r=el.getBoundingClientRect(),nav=document.querySelector('.navbar');
       const navBottom=Math.max(0,nav?.getBoundingClientRect().bottom||0);
       const samples=[[r.left+12,r.top+12],[r.right-12,r.top+12],[r.left+r.width/2,r.top+r.height/2],[r.left+12,r.bottom-12],[r.right-12,r.bottom-12]];
       return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,navBottom,viewportWidth:innerWidth,viewportHeight:innerHeight,manualFrame,hits:samples.map(([x,y],i)=>{const hit=document.elementFromPoint(x,y);return hit===el||(manualFrame&&i!==2&&hit===el.parentElement.querySelector('.lab-paused'));})};
      },manualFrame);
      (row.canvasViewportEvidence??=[]).push({file:name,...geometry});
      assert.ok(geometry.top>=geometry.navBottom&&geometry.bottom<=geometry.viewportHeight+1&&geometry.left>=-1&&geometry.right<=geometry.viewportWidth+1&&geometry.hits.every(Boolean),'Live canvas is obscured or outside the real viewport');
      const png=await canvas.screenshot({path:path.join(output,name),animations:'disabled',timeout:30000});
      if(item.id==='BEG-V030'){
       // Inspect the screenshot itself, not a visibility flag or a mesh property.
       const goldPixels=await page.evaluate(async data=>{
        const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
        const surface=document.createElement('canvas');surface.width=image.width;surface.height=image.height;
        const ctx=surface.getContext('2d');ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,surface.width,surface.height).data;
        let count=0;for(let i=0;i<pixels.length;i+=4){const r=pixels[i],g=pixels[i+1],b=pixels[i+2];if(r>180&&g>145&&g>r*.68&&b<g*.6)count++;}
        return count;
       },png.toString('base64'));
       (row.pivotMarkerEvidence??=[]).push({file:name,goldPixels});
       assert.ok(goldPixels>=5,'Expected visible gold pivot marker in rendered PNG');
      }
      if(item.id==='BEG-V060'&&name.endsWith('-shared-wireframe-canvas.png')){
       // Fixed-view right-cube region. Do not count dark grid pixels as readable lines.
       const contrast=await page.evaluate(async data=>{
        const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
        const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
        const bytes=ctx.getImageData(0,0,c.width,c.height).data;
        let bright=0,peak=0;
        for(let y=Math.floor(c.height*.30);y<c.height*.70;y++)for(let x=Math.floor(c.width*.52);x<c.width*.80;x++){
         const i=4*(y*c.width+x),r=bytes[i],g=bytes[i+1],b=bytes[i+2];peak=Math.max(peak,r,g,b);
         if(b>135&&g>r+10&&b>r+10)bright++;
        }
        return {width:c.width,height:c.height,bright,peak};
       },png.toString('base64'));
       (row.wireframeContrastEvidence??=[]).push({file:name,...contrast});
       assert.ok(contrast.bright>=30,'Shared cube wireframe lacks bright readable lines');
      }
      if(item.id==='BEG-V051'){
       // Diagnostic gold guide, not illuminated floor pixels.
       const measured=await page.evaluate(async data=>{
        const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
        const surface=document.createElement('canvas');surface.width=image.width;surface.height=image.height;
        const ctx=surface.getContext('2d');ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,image.width,image.height).data;
        let count=0,minX=image.width,maxX=-1,minY=image.height,maxY=-1;
        for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
         const i=(y*image.width+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
         if(r>180&&g>145&&g>r*.68&&b<g*.6){count++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
        }
        return {width:image.width,height:image.height,count,bounds:[minX,maxX,minY,maxY]};
       },png.toString('base64'));
       (row.spotGuidePixels??=[]).push({file:name,...measured});
       assert.ok(measured.count>50,'Expected visible gold spot diagnostic guide');
       const [minX,maxX,minY,maxY]=measured.bounds;
       assert.ok(minX>5&&minY>5&&maxX<measured.width-6&&maxY<measured.height-6,'Spot diagnostic guide reaches a canvas edge');
      }
      if(['BEG-V039','BEG-V040'].includes(item.id)){
       // Separate the two diffuse cube colors from the blue-gray grid.
       // Count the original PNG pixels, never the projected model or DOM rectangle.
       const measured=await page.evaluate(async data=>{
        const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
        const surface=document.createElement('canvas');surface.width=image.width;surface.height=image.height;
        const ctx=surface.getContext('2d');ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,image.width,image.height).data;
        const bounds=Array.from({length:2},()=>({minX:image.width,maxX:-1,minY:image.height,maxY:-1,count:0}));
        for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
         const i=(y*image.width+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
         const k=g>1.4*r&&b>1.3*r&&g>b*1.03&&g>65?0:r>1.35*g&&r>1.5*b&&r>80?1:-1;
         if(k<0)continue;const box=bounds[k];box.count++;box.minX=Math.min(box.minX,x);box.maxX=Math.max(box.maxX,x);box.minY=Math.min(box.minY,y);box.maxY=Math.max(box.maxY,y);
        }
        return {width:image.width,height:image.height,objects:bounds.map(b=>({...b,width:b.count?b.maxX-b.minX+1:0,height:b.count?b.maxY-b.minY+1:0}))};
       },png.toString('base64'));
       const evidence=item.id==='BEG-V040'?'orthographicPixels':'fovPixels';
       (row[evidence]??=[]).push({file:name,...measured});
      }
      row.files.push(name);
     };
     let liveCanvas;
     const capture=async state=>{
      if(liveCanvas){
       // Controls can scroll a long lab away from its canvas, pausing the GPU.
       // Return it to the viewport before recording each interactive state.
       const canvasName=mode.name+'-'+item.id+'-'+state+'-canvas.png';
       await captureCanvas(liveCanvas,canvasName);
      }
      const name=mode.name+'-'+item.id+'-'+state+'.png';
      // Long static sections can contain the sticky navbar in an element screenshot.
      // Keep a genuine viewport image with the navbar, then capture the full section
      // at document scroll origin. No CSS override and no hidden navigation.
      {
       await lab.evaluate(el=>{
        const nav=document.querySelector('.navbar');
        const bottom=Math.max(0,nav?.getBoundingClientRect().bottom||0);
        window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-bottom-12,behavior:'instant'});
       });
       await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
       const geometry=await lab.evaluate(el=>{
        const heading=el.querySelector('h2')||el.querySelector('g[data-diagram-node]')||(el.matches('svg[role="img"]')?el:null),nav=document.querySelector('.navbar');
        if(!heading)throw Error('Missing heading or first diagram node');
        const r=heading.getBoundingClientRect(),navBottom=Math.max(0,nav?.getBoundingClientRect().bottom||0);
        const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        return {headingTop:r.top,headingBottom:r.bottom,navBottom,viewportHeight:innerHeight,headingHit:heading.contains(hit),sectionHeight:el.getBoundingClientRect().height};
       });
       (row.viewportEvidence??=[]).push({state,...geometry});
       const viewportName=mode.name+'-'+item.id+'-'+state+'-viewport.png';
       await page.screenshot({path:path.join(output,viewportName),animations:'disabled'});
       row.files.push(viewportName);
       assert.ok(geometry.headingTop>=geometry.navBottom&&geometry.headingBottom<=geometry.viewportHeight&&geometry.headingHit,'Heading is obscured in the real viewport');
       await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
       await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
       const box=await lab.boundingBox();
       assert.ok(box&&box.x>=0&&box.y>=geometry.navBottom,'Expected section below navbar at document origin');
       await page.screenshot({fullPage:true,clip:box,path:path.join(output,name),animations:'disabled',timeout:30000});
      }
      row.files.push(name);
     };
     const manual=lab.getByRole('button',{name:'Создать сцену',exact:true});
     const start=lab.getByRole('button',{name:'Запустить 3D',exact:true});
     if(await start.count()||await manual.count()){
      const isManual=await manual.count()>0;
      await (isManual?manual:start).click();
      const canvas=lab.locator('.lab-canvas');
      await canvas.waitFor({state:'visible'});
      await lab.locator('.lab-overlay[role=status]').waitFor({state:'hidden',timeout:60000});
      assert.equal(await lab.locator('.lab-overlay[role=alert]').count(),0);
      if(isManual)await lab.getByRole('button',{name:'Следующий кадр',exact:true}).click();
      await canvas.scrollIntoViewIfNeeded();
      await lab.locator('.lab-canvas[data-rendered=true]').waitFor({state:'visible',timeout:30000});
      const name=mode.name+'-'+item.id+'-canvas.png';
      if(isManual)await lab.getByText('Выполнено вызовов scene.render(): 1',{exact:true}).waitFor();
      await captureCanvas(canvas,name,isManual);
      await capture('active');
      if(isManual){
       assert.equal(await lab.getByText('Выполнено вызовов scene.render(): 1',{exact:true}).count(),1,'Capturing a retained manual frame must not advance the counter');
       assert.ok(await lab.locator('.lab-paused').isVisible());
       row.manualFrameCount=1;
      }
      if(!isManual)liveCanvas=canvas;
      const setSlider=async(label,desired)=>{
       const slider=lab.getByRole('slider',{name:label,exact:true});
       const {min,max,step}=await slider.evaluate(node=>({min:Number(node.min),max:Number(node.max),step:Number(node.step)}));
       const steps=Math.round((desired-min)/step);
       assert.ok(desired>=min&&desired<=max&&Math.abs(min+steps*step-desired)<1e-8,'Invalid slider target');
       await slider.press('Home');
       for(let i=0;i<steps;i++)await slider.press('ArrowRight');
       assert.ok(Math.abs(Number(await slider.inputValue())-desired)<1e-8);
      };
      const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      if(item.id==='BEG-V020'){
       for(let count=2;count<=4;count++){
        await canvas.evaluate(el=>{
         const bottom=Math.max(0,document.querySelector('.navbar')?.getBoundingClientRect().bottom||0);
         window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-bottom-12,behavior:'instant'});
        });
        await lab.getByRole('button',{name:'Следующий кадр',exact:true}).click();
        await lab.getByText('Выполнено вызовов scene.render(): '+count,{exact:true}).waitFor();
        await captureCanvas(canvas,mode.name+'-'+item.id+'-step-'+count+'-canvas.png',true);
        await capture('step-'+count);
        assert.equal(await lab.getByText('Выполнено вызовов scene.render(): '+count,{exact:true}).count(),1);
       }
       row.manualFinalCount=4;
      }else if(item.id==='BEG-V006'){
       const mesh=lab.getByRole('checkbox',{name:'Mesh включён',exact:true});
       const light=lab.getByRole('checkbox',{name:'Light включён',exact:true});
       const background=lab.getByLabel('Фон',{exact:true});
       const code=lab.locator('.lab-code pre code');
       const checkCode=async fragment=>assert.ok((await code.innerText()).includes(fragment),fragment);
       await setSlider('Размер куба',3);await checkCode('mesh.scaling.setAll(2);');await settle();await capture('size-3');
       await setSlider('Размер куба',1.5);await checkCode('mesh.scaling.setAll(1);');await settle();await capture('size-restored');
       await mesh.uncheck();await checkCode('mesh.setEnabled(false);');await settle();await capture('mesh-off');
       await background.selectOption('day');await checkCode('new Color4(0.72, 0.78, 0.85, 1)');await settle();await capture('mesh-off-day');
       await mesh.check();await light.uncheck();await checkCode('light.setEnabled(false);');await settle();await capture('light-off');
       await light.check();await setSlider('Размер куба',2);
       await lab.getByRole('status').filter({hasText:'Настройки совпали.'}).waitFor();await settle();await capture('challenge');
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       assert.equal(await mesh.isChecked(),true);assert.equal(await light.isChecked(),true);
       assert.equal(await background.inputValue(),'night');assert.equal(Number(await lab.getByRole('slider',{name:'Размер куба',exact:true}).inputValue()),1.5);
       await settle();await capture('reset');
      }else if(['BEG-V009','BEG-V010','BEG-V012','BEG-V013','BEG-V014','BEG-V015'].includes(item.id)){
       const code=lab.locator('.lab-code pre code'),stats=lab.locator('.academy-stat-grid strong');
       const format=v=>'('+v.join(', ')+')';
       const setPoint=async(key,v)=>{for(const [i,axis] of ['X','Y','Z'].entries())await setSlider(key+' '+axis,v[i]);};
       const check=async(a,b,extra,name)=>{
        await setPoint('A',a);if(b)await setPoint('B',b);
        const expected=[format(a),...(b?[format(item.id==='BEG-V014'?a.map((v,i)=>v+b[i]):b)]:[]),...(extra===undefined?[]:[extra])];
        assert.deepEqual(await stats.allTextContents(),expected);
        const generated=await code.innerText();assert.ok(generated.includes('new Vector3'+format(a)));
        if(b)assert.ok(generated.includes('new Vector3'+format(b)));
        await settle();await capture(name);
       };
       if(item.id==='BEG-V009'){
        await check([2,1,-3],null,undefined,'point-negative-z');
        await check([2,1,3],null,undefined,'point-positive-z');
       }else if(item.id==='BEG-V010'){
        await check([-3,0,2],null,undefined,'north-west');
        await check([3,0,-2],null,undefined,'south-east');
       }else if(item.id==='BEG-V012'){
        await check([-2,3,1],null,undefined,'vector-components');
        assert.ok((await code.innerText()).includes('mesh.position.copyFrom(a);'));
       }else if(item.id==='BEG-V013'){
        await check([-2,1,3],[1,1,-1],'(3, 0, -4)','displacement');
        await check([0,1,3],[3,1,-1],'(3, 0, -4)','translated');
        await check([3,1,-1],[0,1,3],'(-3, 0, 4)','reversed');
        await check([1,1,1],[1,1,1],'(0, 0, 0)','coincident');
        await lab.getByRole('status').filter({hasText:'Отображается один маркер A.'}).waitFor();
       }else if(item.id==='BEG-V014'){
        await check([-1,1,0],[2,0,1],undefined,'translated-sum');
        await check([-1,1,0],[0,0,0],undefined,'zero-offset');
        await lab.getByRole('status').filter({hasText:'Отображается один маркер A.'}).waitFor();
       }else{
        await check([0,0,0],[2,1,2],'3.000','length-three');
        await check([0,0,0],[0,3,0],'3.000','one-axis');
        await check([1,-1,1],[3,0,3],'3.000','translated-distance');
        await check([1,-1,1],[1,-1,1],'0.000','coincident');
        await lab.getByRole('status').filter({hasText:'Отображается один маркер A.'}).waitFor();
       }
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       assert.equal(await stats.first().innerText(),'(1, 2, -1)');
       if(['BEG-V013','BEG-V015'].includes(item.id))assert.equal(await stats.nth(1).innerText(),'(2, 0, 1)');
       if(item.id==='BEG-V014')assert.equal(await stats.nth(1).innerText(),'(3, 2, 0)');
       await settle();await capture('reset');
      }else if(item.id==='BEG-V030'||item.id==='BEG-V034'){
       const code=lab.locator('.lab-code pre code');
       const choose=async name=>{const b=lab.getByRole('button',{name,exact:true});await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');};
       row.spaceEvidence=[];
       const check=async({name,angle,center,pivot,edge,distance,local})=>{
        await canvas.scrollIntoViewIfNeeded();
        await lab.getByTestId('space-center').filter({hasText:center}).waitFor();
        if(pivot!==undefined)await lab.getByTestId('space-pivot').filter({hasText:pivot}).waitFor();
        assert.equal(Number(await lab.getByRole('slider',{name:'Вращение Y',exact:true}).inputValue()),angle);
        const fragment=await code.innerText();
        assert.ok(fragment.includes('mesh.rotation.y = '+angle+' * Math.PI / 180;'));
        if(edge!==undefined)assert.ok(fragment.includes('mesh.setPivotPoint(new Vector3('+(edge?-1:0)+', 0, 0), Space.LOCAL);'));
        else{
         assert.equal(Number(await lab.getByRole('slider',{name:'Смещение вдоль X',exact:true}).inputValue()),distance);
         assert.ok(fragment.includes('mesh.position.set(0, 0, 0);'));
         assert.ok(fragment.includes('mesh.computeWorldMatrix(true);'));
         assert.ok(fragment.includes('mesh.translate(Axis.X, '+distance+', Space.'+(local?'LOCAL':'WORLD')+');'));
        }
        await settle();await capture(name);
        assert.equal(await lab.getByTestId('space-center').innerText(),center);
        if(pivot!==undefined)assert.equal(await lab.getByTestId('space-pivot').innerText(),pivot);
        row.spaceEvidence.push({name,angle,center,pivot,edge,distance,local,code:fragment});
       };
       if(item.id==='BEG-V030'){
        await setSlider('Вращение Y',90);await check({name:'center-90',angle:90,center:'(0; 0; 0)',pivot:'(0; 0; 0)',edge:false});
        await choose('Левый край');await check({name:'edge-90',angle:90,center:'(-1; 0; -1)',pivot:'(-1; 0; 0)',edge:true});
        await setSlider('Вращение Y',45);await check({name:'edge-45',angle:45,center:'(-0.293; 0; -0.707)',pivot:'(-1; 0; 0)',edge:true});
        await setSlider('Вращение Y',0);await check({name:'edge-0',angle:0,center:'(0; 0; 0)',pivot:'(-1; 0; 0)',edge:true});
        await lab.getByRole('button',{name:'Сброс',exact:true}).click();
        assert.equal(await lab.getByRole('button',{name:'Центр',exact:true}).getAttribute('aria-pressed'),'true');
        await check({name:'reset',angle:0,center:'(0; 0; 0)',pivot:'(0; 0; 0)',edge:false});
       }else{
        await setSlider('Вращение Y',90);await setSlider('Смещение вдоль X',2);
        await check({name:'world-90',angle:90,distance:2,local:false,center:'(2; 0; 0)'});
        await choose('Local');await check({name:'local-90',angle:90,distance:2,local:true,center:'(0; 0; -2)'});
        await setSlider('Смещение вдоль X',-2);await check({name:'local-negative-distance',angle:90,distance:-2,local:true,center:'(0; 0; 2)'});
        await setSlider('Смещение вдоль X',2);await setSlider('Вращение Y',-90);await check({name:'local-minus90',angle:-90,distance:2,local:true,center:'(0; 0; 2)'});
        await setSlider('Вращение Y',0);await check({name:'local-zero-angle',angle:0,distance:2,local:true,center:'(2; 0; 0)'});
        await choose('World');await check({name:'world-zero-angle',angle:0,distance:2,local:false,center:'(2; 0; 0)'});
        await lab.getByRole('button',{name:'Сброс',exact:true}).click();
        assert.equal(await lab.getByRole('button',{name:'World',exact:true}).getAttribute('aria-pressed'),'true');
        await check({name:'reset',angle:0,distance:0,local:false,center:'(0; 0; 0)'});
       }
      }else if(['BEG-V029','BEG-V031','BEG-V032','BEG-V033'].includes(item.id)){
       const code=lab.locator('.lab-code pre code'),stats=lab.locator('.academy-stat-grid strong');
       const choose=async name=>{const b=lab.getByRole('button',{name,exact:true});await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');};
       const set=async(field,values)=>{for(const [i,axis] of ['X','Y','Z'].entries())await setSlider(field+' '+axis,values[i]);};
       const readTriple=(fragment,property)=>{
        const match=fragment.match(new RegExp('mesh\\.'+property+'\\.set\\(([^)]+)\\);'));
        assert.ok(match,property);return match[1].split(',').map(Number);
       };
       const compare=(actual,expected)=>{assert.equal(actual.length,expected.length);actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-8,v+' != '+expected[i]));};
       row.transformEvidence=[];
       const check=async(name,position,rotation,scale,target=false)=>{
        const fragment=await code.innerText();
        compare(readTriple(fragment,'position'),position);
        compare(readTriple(fragment,'rotation'),rotation.map(deg=>deg*Math.PI/180));
        compare(readTriple(fragment,'scaling'),scale);
        const sizes=[1.6*scale[0],1.2*scale[1],.9*scale[2]];
        compare((await stats.allTextContents()).map(Number),sizes);
        if(target)await lab.getByRole('status').filter({hasText:'Параметры совпали.'}).waitFor();
        await settle();await capture(name);
        assert.equal(await code.innerText(),fragment);
        row.transformEvidence.push({name,position,rotation,scale,localSize:sizes,code:fragment});
       };
       const zero=[0,0,0],one=[1,1,1];
       if(item.id==='BEG-V031'){
        await set('position',[2,1,-1]);await check('target',[2,1,-1],zero,one,true);
        await setSlider('position Y',0);await check('center-on-grid',[2,0,-1],zero,one);
        await set('position',[-2,1,2]);await check('opposite-position',[-2,1,2],zero,one);
       }else if(item.id==='BEG-V032'){
        await setSlider('rotation Y',90);await check('target',zero,[0,90,0],one,true);
        await setSlider('rotation Y',180);await check('yaw-180',zero,[0,180,0],one);
        await set('rotation',[45,90,0]);await check('pitch45-yaw90',zero,[45,90,0],one);
        await set('rotation',[90,45,0]);await check('pitch90-yaw45',zero,[90,45,0],one);
       }else if(item.id==='BEG-V033'){
        await set('scale',[2,2,2]);await check('target',zero,zero,[2,2,2],true);
        await set('scale',[.5,.5,.5]);await check('half',zero,zero,[.5,.5,.5]);
       }else{
        await set('scale',[2,.5,1]);await check('long-x',zero,zero,[2,.5,1]);
        await choose('Rotation');await setSlider('rotation Y',90);await check('target',zero,[0,90,0],[2,.5,1],true);
        await setSlider('rotation Y',0);await choose('Scaling');await set('scale',[1,.5,2]);
        await check('long-z',zero,zero,[1,.5,2]);
       }
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       const initialTab=item.id==='BEG-V031'?'Position':item.id==='BEG-V032'?'Rotation':'Scaling';
       assert.equal(await lab.getByRole('button',{name:initialTab,exact:true}).getAttribute('aria-pressed'),'true');
       await check('reset',zero,zero,one);
      }
      if(['BEG-V022','BEG-V023','BEG-V024','BEG-V025','BEG-V027'].includes(item.id)){
       const wire=lab.getByRole('checkbox',{name:'Wireframe',exact:true});
       const normals=lab.getByRole('checkbox',{name:'Вершинные нормали',exact:true});
       const detail=lab.getByRole('slider',{name:'Детализация',exact:true});
       const size=lab.getByRole('slider',{name:'Размер примитива',exact:true});
       const stats=lab.locator('.academy-stat-grid strong'),code=lab.locator('.lab-code pre code');
       const select=async name=>{const button=lab.getByRole('button',{name,exact:true});await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');};
       const readStats=async()=>{const v=(await stats.allTextContents()).map(Number);assert.equal(v.length,3);assert.ok(v.every(n=>Number.isInteger(n)&&n>0));assert.equal(v[1],v[2]*3);return v;};
       const waitStats=async({expected=null,changed=null}={})=>{
        await canvas.scrollIntoViewIfNeeded();
        const shape=(await lab.getByRole('group',{name:'Примитив',exact:true}).locator('button[aria-pressed="true"]').innerText()).toLowerCase();
        const key=[shape,Number(await size.inputValue()),shape==='sphere'||shape==='cylinder'?Number(await detail.inputValue()):0].join(':');
        await page.waitForFunction(({expected,changed,key})=>{
         const grid=document.querySelector('.academy-lab[aria-label="Geometry Explorer"] .academy-stat-grid');
         const values=Array.from(grid?.querySelectorAll('strong')||[],el=>Number(el.textContent));
         return grid?.getAttribute('data-geometry-key')===key&&values.length===3&&values.every(n=>Number.isInteger(n)&&n>0)&&(!expected||values.every((n,i)=>n===expected[i]))&&(!changed||values.some((n,i)=>n!==changed[i]));
        },{expected,changed,key});
        return readStats();
       };
       row.geometryEvidence=[];
       const record=async(name,options={})=>{
        const values=await waitStats(options);
        const shape=await lab.getByRole('group',{name:'Примитив',exact:true}).locator('button[aria-pressed="true"]').innerText();
        const d=Number(await detail.inputValue()),s=Number(await size.inputValue()),w=await wire.isChecked(),n=await normals.isChecked();
        const calls={Box:'CreateBox("object", { size: '+s+' }, scene)',Sphere:'CreateSphere("object", { diameter: '+s+', segments: '+d+' }, scene)',Cylinder:'CreateCylinder("object", { height: '+s+', diameter: '+s+', tessellation: '+d+' }, scene)',Plane:'CreatePlane("object", { size: '+s+' }, scene)'};
        const fragment=await code.innerText();
        assert.ok(fragment.includes(calls[shape]));assert.ok(fragment.includes('material.wireframe = '+w+';'));
        assert.equal(await detail.isDisabled(),shape==='Box'||shape==='Plane');
        await settle();await capture(name);
        assert.deepEqual(await readStats(),values);
        row.geometryEvidence.push({name,shape,size:s,detail:d,wireframe:w,normals:n,vertices:values[0],indices:values[1],triangles:values[2],code:fragment});
        return values;
       };
       const initial=await waitStats();
       if(item.id==='BEG-V022'||item.id==='BEG-V027'){
        assert.deepEqual(initial,[24,36,12]);
        await wire.uncheck();await record('solid-box',{expected:initial});
        await wire.check();await record('wireframe-box',{expected:initial});
        await select('Sphere');const sphere=await record('wireframe-sphere',{changed:initial});
        await setSlider('Детализация',4);const low=await record('low-detail-sphere',{changed:sphere});
        assert.ok(low[0]<sphere[0]&&low[1]<sphere[1]);
       }else if(item.id==='BEG-V024'){
        assert.deepEqual(initial,[24,36,12]);assert.equal(await normals.isChecked(),true);
        await normals.uncheck();await record('box-normals-off',{expected:initial});
        await normals.check();await record('box-normals-on',{expected:initial});
        await select('Sphere');const sphere=await record('sphere-normals',{changed:initial});
        await setSlider('Детализация',4);const low=await record('sphere-low-normals',{changed:sphere});
        assert.ok(low[0]<sphere[0]&&low[1]<sphere[1]);
        await wire.check();await record('sphere-low-wireframe',{expected:low});
       }else if(item.id==='BEG-V025'){
        await select('Box');const box=await record('box',{expected:[24,36,12]});
        await select('Sphere');const sphere=await record('sphere',{changed:box});
        await select('Cylinder');await record('cylinder',{changed:sphere});
        await select('Plane');const plane=await record('plane',{expected:[4,6,2]});
        await wire.check();await record('plane-wireframe',{expected:plane});
       }else{
        let previous=initial;
        for(const shape of ['Sphere','Cylinder']){
         await select(shape);
         await setSlider('Размер примитива',2);
         let low,mid,high;
         for(const d of [4,16,32]){
          await setSlider('Детализация',d);
          const values=await record(shape.toLowerCase()+'-detail-'+d,{changed:previous});previous=values;
          if(d===4)low=values;if(d===16)mid=values;if(d===32)high=values;
         }
         assert.ok(mid[0]>low[0]&&mid[1]>low[1]&&high[0]>mid[0]&&high[1]>mid[1]);
         await setSlider('Детализация',16);await waitStats({expected:mid});
         for(const s of [1,3]){
          await setSlider('Размер примитива',s);await record(shape.toLowerCase()+'-size-'+s,{expected:mid});
         }
         previous=mid;
        }
       }
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       assert.equal(Number(await size.inputValue()),2);assert.equal(Number(await detail.inputValue()),8);
       assert.equal(await wire.isChecked(),item.id==='BEG-V027');assert.equal(await normals.isChecked(),item.id==='BEG-V024');
       const defaultShape=['BEG-V022','BEG-V024','BEG-V027'].includes(item.id)?'Box':'Sphere';
       assert.equal(await lab.getByRole('button',{name:defaultShape,exact:true}).getAttribute('aria-pressed'),'true');
       await record('reset',{expected:initial});
      }
      if(item.id==='BEG-V038'){
       const orange=lab.locator('.academy-stat-grid > div').filter({hasText:'Оранжевый куб:'});
       const mint=lab.locator('.academy-stat-grid > div').filter({hasText:'Мятный куб:'});
       await setSlider('Far',10);await orange.filter({hasText:'За Far'}).waitFor();await settle();await capture('far-10');
       await setSlider('Far',11);await orange.filter({hasText:'Пересекает границу'}).waitFor();await settle();await capture('far-11');
       await setSlider('Far',30);await setSlider('Near',8.1);await mint.filter({hasText:'Перед Near'}).waitFor();await settle();await capture('near-8-1');
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       await mint.filter({hasText:'В диапазоне глубин'}).waitFor();await orange.filter({hasText:'В диапазоне глубин'}).waitFor();
      }else if(item.id==='BEG-V040'){
       const fractions=lab.locator('.academy-stat-grid > div').filter({hasText:'доля высоты плоского отрезка'});
       assert.equal(await fractions.count(),2);
       const check=async(span,name)=>{
        for(const entry of await fractions.all())assert.equal(await entry.locator('strong').innerText(),(150/span).toFixed(1)+'%');
        await settle();await capture(name);
        const shot=row.orthographicPixels.at(-1);
        assert.ok(shot.file.endsWith('-'+name+'-canvas.png'));
        const aspect=shot.width/shot.height,expected=1.5*shot.height/span;
        assert.ok(aspect>=1.2&&aspect<=1.5,'Expected documented wide canvas in these four modes');
        for(const object of shot.objects){
         assert.ok(object.count>100);
         assert.ok(Math.abs(object.height-expected)<=3,'Orthographic pixel height disagrees with projection');
         assert.ok(object.minY>0&&object.maxY<shot.height-1);
         if(span>=4){
          assert.ok(Math.abs(object.width-expected)<=3,'Both cubes must be fully visible and square');
          assert.ok(object.minX>2&&object.maxX<shot.width-3,'Unexpected side clipping');
         }else{
          assert.ok(object.width<expected-3,'Expected side clipping at span 3 in these modes');
         }
        }
        if(span===3){
         assert.ok(shot.objects[0].minX<=2&&shot.objects[1].maxX>=shot.width-3);
        }
        return shot;
       };
       await setSlider('Высота ортографической области',6);
       const initial=await check(6,'span-6');
       await setSlider('Расстояние камеры',12);
       const distant=await check(6,'span-6-distance-12');
       for(let i=0;i<2;i++)assert.equal(distant.objects[i].height,initial.objects[i].height);
       await setSlider('Высота ортографической области',4);
       const enlarged=await check(4,'span-4');
       for(let i=0;i<2;i++)assert.ok(Math.abs(enlarged.objects[i].height-1.5*initial.objects[i].height)<=3);
       await setSlider('Высота ортографической области',3);
       await check(3,'span-3');
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       const restored=await check(6,'reset');
       assert.deepEqual(restored.objects,initial.objects);
      }else if(item.id==='BEG-V039'){
       const fractions=lab.locator('.academy-stat-grid > div').filter({hasText:'доля высоты плоского отрезка'});
       const heights=[];
       for(const fov of [35,55,90,30]){
        await setSlider('FOV (°)',fov);
        for(const [index,depth] of [7,11].entries()){
         const expected=(150/(2*depth*Math.tan(fov*Math.PI/360))).toFixed(1)+'%';
         assert.equal(await fractions.nth(index).locator('strong').innerText(),expected);
        }
        await settle();await capture('fov-'+fov);
        const shot=row.fovPixels.at(-1);assert.ok(shot.file.endsWith('-fov-'+fov+'-canvas.png'));
        assert.ok(shot.width/shot.height>1.3&&shot.width/shot.height<1.4);
        for(const [i,b] of shot.objects.entries()){
         assert.ok(b.count>100);assert.ok(b.minY>0&&b.maxY<shot.height-1);
         if(fov===30&&i===0)assert.ok(b.minX<=2,'Expected visible side clipping of near cube');
         else assert.ok(b.minX>2&&b.maxX<shot.width-3,'Unexpected side clipping');
        }
        if(fov!==30)heights.push(shot.objects.map(b=>b.height));
       }
       for(let i=0;i<2;i++)assert.ok(heights[0][i]>heights[1][i]&&heights[1][i]>heights[2][i]);
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       await settle();await capture('reset');
       assert.deepEqual(row.fovPixels.at(-1).objects,row.fovPixels.find(s=>s.file.endsWith('-fov-55-canvas.png')).objects);
      }else if(item.id==='BEG-V043'){
       const distance=lab.locator('.academy-stat-grid > div').filter({hasText:'Расстояние до target'}).locator('strong');
       const angle=lab.locator('.academy-stat-grid > div').filter({hasText:'Отклонение взгляда от +Z'}).locator('strong');
       for(const target of [-2,0,2]){
        await setSlider('Target X',target);
        assert.equal(await distance.innerText(),Math.hypot(7,target).toFixed(2));
        assert.equal(await angle.innerText(),(Math.atan2(target,7)*180/Math.PI).toFixed(1)+'°');
        await settle();await capture('target-'+target);
       }
      }
      if(['BEG-V045','BEG-V046','BEG-V047','BEG-V048','BEG-V049','BEG-V050','BEG-V051'].includes(item.id)){
       const key=lab.getByRole('checkbox',{name:'Основной свет',exact:true});
       const fill=lab.getByRole('checkbox',{name:'Холодный заполняющий свет',exact:true});
       const count=async n=>lab.getByRole('status').filter({hasText:'Включённых источников: '+n+'.'}).waitFor();
       const code=lab.locator('.lab-code pre code');
       const assertCode=async fragment=>assert.ok((await code.innerText()).includes(fragment),fragment);
       if(item.id==='BEG-V046'){
        // Color inputs have no consistently exposed textbox role. Use their accessible labels.
        const skyColor=lab.getByLabel('Цвет света',{exact:true});
        const ground=lab.getByLabel('Цвет земли',{exact:true});
        const originalGround=await ground.inputValue();
        const value=await skyColor.inputValue();
        await ground.fill(value);
        await assertCode('key.groundColor = Color3.FromHexString("'+value+'");');
        await settle();await capture('matching-hemisphere-colors');
        await ground.fill(originalGround);
        await assertCode('key.groundColor = Color3.FromHexString("'+originalGround+'");');
        await settle();await capture('different-hemisphere-colors');
       }else if(item.id==='BEG-V047'){
        const color=lab.getByLabel('Цвет света',{exact:true});
        for(const [hex,name] of [['#ff0000','red'],['#0000ff','blue'],['#ffffff','white']]){
         await color.fill(hex);
         await assertCode('key.diffuse = Color3.FromHexString("'+hex+'");');
         await settle();await capture('color-'+name);
        }
        await setSlider('Интенсивность',0);
        await count(1);await assertCode('key.intensity = 0;');await assertCode('key.setEnabled(true);');
        await settle();await capture('enabled-intensity-zero');
        await key.uncheck();await count(0);await assertCode('key.setEnabled(false);');
        await settle();await capture('disabled-intensity-zero');
        await key.check();await count(1);
        for(const intensity of [.5,1,2]){
         await setSlider('Интенсивность',intensity);
         await assertCode('key.intensity = '+intensity+';');
         await settle();await capture('intensity-'+intensity);
        }
        await setSlider('Интенсивность',1);
        await color.fill('#000000');await count(1);
        await assertCode('key.diffuse = Color3.FromHexString("#000000");');
        await settle();await capture('color-black');
       }else if(item.id==='BEG-V048'){
        for(const [a,b] of [[false,false],[true,false],[false,true],[true,true]]){
         await key.setChecked(a);await fill.setChecked(b);await count(Number(a)+Number(b));
         await assertCode('key.setEnabled('+a+');');await assertCode('fill.setEnabled('+b+');');
         await settle();await capture('key-'+Number(a)+'-fill-'+Number(b));
        }
       }else if(item.id==='BEG-V049'){
        await fill.uncheck();await count(1);
        for(const angle of [0,180]){
         await setSlider('Азимут направления',angle);await settle();await capture('surface-azimuth-'+angle);
        }
       }else if(item.id==='BEG-V051'){
        const guideStates=[];
        for(const angle of [20,55,100]){
         await setSlider('Полный угол конуса',angle);
         const radius=(3*Math.tan(angle*Math.PI/360)).toFixed(2);
         await lab.getByRole('status').filter({hasText:'Радиус идеального конуса на глубине 3: '+radius+' ед.'}).waitFor();
         await assertCode(angle+' * Math.PI / 180');
         await settle();await capture('cone-'+angle);
         const shot=row.spotGuidePixels.at(-1);
         assert.ok(shot.file.endsWith('-cone-'+angle+'-canvas.png'));
         guideStates.push(shot);
        }
        for(let i=1;i<guideStates.length;i++){
         const prior=guideStates[i-1],next=guideStates[i];
         assert.ok(next.bounds[1]-next.bounds[0]>prior.bounds[1]-prior.bounds[0],'Larger angle should widen the fixed-view guide');
         assert.ok(next.count>prior.count,'Larger angle should have more guide pixels');
        }
        await setSlider('Полный угол конуса',55);
        const exponentStates=[];
        for(const exponent of [1,8]){
         await setSlider('Показатель углового затухания',exponent);
         const edgeFactor=exponent===1?'0.89':'0.38';
         await lab.getByRole('status').filter({hasText:'Угловой множитель у края (без учёта дальности): '+edgeFactor}).waitFor();
         await assertCode('55 * Math.PI / 180, '+exponent+', scene');
         await settle();await capture('exponent-'+exponent);
         const shot=row.spotGuidePixels.at(-1);
         assert.ok(shot.file.endsWith('-exponent-'+exponent+'-canvas.png'));
         exponentStates.push(shot);
        }
        const [low,high]=exponentStates;
        // Antialiased guide pixels blend with the changing background; exact
        // geometry is independently checked in the runtime vertex-buffer audit.
        assert.ok(low.bounds.every((value,i)=>Math.abs(value-high.bounds[i])<=1),'Changing exponent must preserve projected cone bounds');
        assert.ok(Math.abs(low.count-high.count)<=Math.max(4,low.count*.1),'Cone guide must remain visible with comparable coverage');
        const pngs=await Promise.all([low,high].map(shot=>fs.readFile(path.join(output,shot.file))));
        const lighting=await page.evaluate(async encoded=>{
         async function decode(data){
          const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
          const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
          const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
          return {width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data};
         }
         const [a,b]=await Promise.all(encoded.map(decode));
         if(a.width!==b.width||a.height!==b.height)throw new Error('SpotLight comparison requires an unchanged viewport');
         const gold=(r,g,b)=>r>180&&g>145&&g>r*.68&&b<g*.6;
         let darkened=0,brightened=0;
         for(let i=0;i<a.pixels.length;i+=4){
          if(gold(a.pixels[i],a.pixels[i+1],a.pixels[i+2])||gold(b.pixels[i],b.pixels[i+1],b.pixels[i+2]))continue;
          const delta=(a.pixels[i]+a.pixels[i+1]+a.pixels[i+2]-b.pixels[i]-b.pixels[i+1]-b.pixels[i+2])/3;
          if(delta>5)darkened++;else if(delta< -5)brightened++;
         }
         return {width:a.width,height:a.height,darkened,brightened};
        },pngs.map(png=>png.toString('base64')));
        row.spotExponentLighting=lighting;
        assert.ok(lighting.darkened>=Math.max(50,lighting.width*lighting.height*.003),'Increasing exponent must visibly reduce off-axis lighting');
        assert.ok(lighting.brightened<=Math.max(10,lighting.darkened*.1),'Increasing exponent must not substantially brighten the scene');
       }
       if(['BEG-V046','BEG-V047','BEG-V048','BEG-V049','BEG-V051'].includes(item.id)){
        await lab.getByRole('button',{name:'Сброс',exact:true}).click();
        await count(item.id==='BEG-V048'?2:1);
        assert.equal(await key.isChecked(),true);
        assert.equal(await lab.getByRole('slider',{name:'Интенсивность',exact:true}).inputValue(),'1');
        assert.equal(await lab.getByLabel('Цвет света',{exact:true}).inputValue(),'#ffffff');
        if(item.id==='BEG-V046')assert.equal(await lab.getByLabel('Цвет земли',{exact:true}).inputValue(),'#303a50');
        if(item.id==='BEG-V051'){
         assert.equal(await lab.getByRole('slider',{name:'Полный угол конуса',exact:true}).inputValue(),'55');
         assert.equal(await lab.getByRole('slider',{name:'Показатель углового затухания',exact:true}).inputValue(),'2');
        }
        await settle();await capture('reset');
        if(item.id==='BEG-V051'){
         const reset=row.spotGuidePixels.at(-1),initial=row.spotGuidePixels[0];
         assert.deepEqual(reset.bounds,initial.bounds);assert.equal(reset.count,initial.count);
        }
       }
      }
      if(item.id==='BEG-V045'){
       for(const angle of [-90,90,180]){
        await setSlider('Азимут направления',angle);await settle();await capture('azimuth-'+angle);
       }
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       assert.equal(await lab.getByRole('slider',{name:'Азимут направления',exact:true}).inputValue(),'0');
       await settle();await capture('reset');
      }else if(item.id==='BEG-V050'){
       await lab.getByRole('slider',{name:'Положение X',exact:true}).press('Home');await settle();await capture('position-left');
       await lab.getByRole('slider',{name:'Положение X',exact:true}).press('End');await settle();await capture('position-right');
       await setSlider('Дальность range',3);
       assert.ok((await lab.locator('.lab-code pre code').innerText()).includes('key.range = 3;'));
       await settle();await capture('position-right-range-3');
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       assert.equal(await lab.getByRole('slider',{name:'Положение X',exact:true}).inputValue(),'0');
       assert.equal(await lab.getByRole('slider',{name:'Дальность range',exact:true}).inputValue(),'10');
       await settle();await capture('reset');
      }
      if(/^BEG-V05[3-9]$/.test(item.id)||item.id==='BEG-V060'){
       const code=lab.locator('.lab-code pre code');
       const checkCode=async fragment=>assert.ok((await code.innerText()).includes(fragment),fragment);
       const color=label=>lab.getByLabel(label,{exact:true});
       const share=lab.getByRole('checkbox',{name:'Общий материал сферы и куба',exact:true});
       const light=lab.getByRole('checkbox',{name:'Основной свет',exact:true});
       const wire=lab.getByRole('checkbox',{name:'Wireframe',exact:true});
       const materialCount=lab.locator('.academy-stat-grid > div').filter({hasText:'Материалов у пары объектов'}).locator('strong');
       if(item.id==='BEG-V053'){
        const alpha=lab.getByRole('slider',{name:'Alpha',exact:true});
        await alpha.press('Home');await checkCode('material.alpha = 0;');await settle();await capture('alpha-zero');
        await alpha.press('End');await checkCode('material.alpha = 1;');await settle();await capture('alpha-one');
        await light.uncheck();await checkCode('material.alpha = 1;');await settle();await capture('opaque-light-off');
       }else if(item.id==='BEG-V054'){
        const diffuse=color('Diffuse Color'),background=color('Цвет фона');
        const original=await background.inputValue();
        await setSlider('Alpha',.6);
        await diffuse.fill('#4080ff');
        assert.equal(await background.inputValue(),original);
        await checkCode('material.diffuseColor = Color3.FromHexString("#4080ff");');
        await checkCode('material.alpha = 0.6;');await settle();await capture('diffuse-4080ff');
        await background.fill('#102030');
        assert.equal(await diffuse.inputValue(),'#4080ff');
        await checkCode('scene.clearColor = new Color4(0.06275, 0.12549, 0.18824, 1);');
        await checkCode('material.alpha = 0.6;');await settle();await capture('background-102030');
       }else if(item.id==='BEG-V055'){
        await color('Diffuse Color').fill('#ff0000');
        const values=lab.locator('.academy-experiment-detail .academy-stat-grid strong');
        for(const [hex,expected] of [['#ff0000',['1.000','0.000','0.000']],['#00ff00',['0.000','0.000','0.000']],['#0000ff',['0.000','0.000','0.000']],['#ffffff',['1.000','0.000','0.000']]]){
         await color('Цвет источника').fill(hex);
         assert.deepEqual(await values.allTextContents(),expected);
         await settle();await capture('diffuse-light-'+hex.slice(1));
        }
        await light.uncheck();assert.deepEqual(await values.allTextContents(),['0.000','0.000','0.000']);await settle();await capture('diffuse-light-off');
       }else if(item.id==='BEG-V056'){
        assert.equal(await light.isChecked(),false);
        await color('Emissive Color').fill('#ff0000');
        assert.equal(await materialCount.innerText(),'2');await checkCode('box.material = referenceMaterial;');
        await settle();await capture('emissive-red-independent');
        await share.check();assert.equal(await materialCount.innerText(),'1');await checkCode('box.material = material;');
        await settle();await capture('shared-emissive');
       }else if(item.id==='BEG-V057'){
        await color('Diffuse Color').fill('#0000ff');
        assert.equal(await materialCount.innerText(),'2');await settle();await capture('independent-blue');
        await share.check();assert.equal(await materialCount.innerText(),'1');
        await color('Diffuse Color').fill('#00ff00');await checkCode('box.material = material;');
        await settle();await capture('shared-green');
        await share.uncheck();assert.equal(await materialCount.innerText(),'2');await checkCode('box.material = referenceMaterial;');
        await settle();await capture('independent-green');
       }else if(item.id==='BEG-V058'){
        for(const power of [4,32,128]){
         await setSlider('Specular Power',power);await checkCode('material.specularPower = '+power+';');
         await settle();await capture('power-'+power);
        }
        await color('Specular Color').fill('#000000');await checkCode('material.specularColor = Color3.FromHexString("#000000");');
        await settle();await capture('specular-off');
       }else if(item.id==='BEG-V059'){
        await color('Diffuse Color').fill('#4080ff');await checkCode('material.specularPower = 32;');
        await settle();await capture('standard-diffuse');
        await setSlider('Specular Power',64);await checkCode('material.diffuseColor = Color3.FromHexString("#4080ff");');
        await settle();await capture('standard-power');
        await lab.getByRole('button',{name:'Сброс',exact:true}).click();
        for(const power of [4,32,128]){
         await setSlider('Specular Power',power);await checkCode('material.specularPower = '+power+';');await settle();await capture('standard-power-'+power);
        }
       }else if(item.id==='BEG-V060'){
        await checkCode('material.emissiveColor = Color3.FromHexString("#608090");');
        await wire.uncheck();await checkCode('material.wireframe = false;');await checkCode('material.emissiveColor = Color3.FromHexString("#608090");');await settle();await capture('solid');
        await wire.check();await checkCode('material.wireframe = true;');await settle();await capture('independent-wireframe');
        await share.check();assert.equal(await materialCount.innerText(),'1');
        await settle();await capture('shared-wireframe');
        await share.uncheck();assert.equal(await materialCount.innerText(),'2');
        await settle();await capture('restored-reference');
       }
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();
       assert.equal(await materialCount.innerText(),'2');
       assert.equal(await share.isChecked(),false);
       assert.equal(await color('Diffuse Color').inputValue(),'#369f91');
       assert.equal(await color('Цвет фона').inputValue(),'#142333');
       assert.equal(await lab.getByRole('slider',{name:'Specular Power',exact:true}).inputValue(),'32');
       assert.equal(Number(await lab.getByRole('slider',{name:'Alpha',exact:true}).inputValue()),item.id==='BEG-V053'?.5:1);
       assert.equal(await light.isChecked(),item.id!=='BEG-V056');
       assert.equal(await wire.isChecked(),item.id==='BEG-V060');
       if(item.id==='BEG-V060')assert.equal(await color('Emissive Color').inputValue(),'#608090');
       await settle();await capture('reset');
      }
      if(['BEG-V062','BEG-V063','BEG-V066'].includes(item.id)){
       // Read Babylon.js' reported state, not just the requested control values.
       const baseline={enabled:true,alpha:1,near:.1,y:1,scale:1,angle:Math.PI/2};
       const snapshot=async expected=>{
        await page.waitForFunction(expected=>{
         const code=document.querySelector('[aria-label="Broken Scene"] .lab-code pre code');
         try{
          const data=JSON.parse(code?.textContent||'');
          return Object.entries(expected).every(([k,v])=>typeof v==='number'?Math.abs(data[k]-v)<1e-5:data[k]===v);
         }catch{return false;}
        },expected,{timeout:15000});
        const data=JSON.parse(await lab.locator('.lab-code pre code').innerText());
        assert.equal(data.meshes,3);assert.equal(data.vertices,24);assert.equal(data.indices,36);
        assert.equal(data.visible,true);assert.equal(data.visibility,1);
        assert.equal(data.camera,'observer');assert.equal(data.material,'container-material');
        assert.equal(data.far,40);
        const layout=await lab.getByTestId('depth-state').evaluate(el=>{
         const style=getComputedStyle(el),words=[],text=el.firstChild;
         if(text?.nodeType===Node.TEXT_NODE)for(const m of text.textContent.matchAll(/\S+/g)){const range=document.createRange();range.setStart(text,m.index);range.setEnd(text,m.index+m[0].length);words.push({word:m[0],rects:range.getClientRects().length});}
         return {text:el.textContent,width:el.clientWidth,scrollWidth:el.scrollWidth,fontSize:style.fontSize,overflowWrap:style.overflowWrap,wordBreak:style.wordBreak,words};
        });
        assert.equal(layout.overflowWrap,'normal');assert.equal(layout.wordBreak,'normal');assert.ok(layout.scrollWidth<=layout.width+1);assert.ok(layout.words.length>0&&layout.words.every(w=>w.rects===1),'Depth-state words must not split');
        (row.depthLayoutEvidence??=[]).push(layout);
        return data;
       };
       const fieldNames={alpha:'material.alpha',near:'camera.minZ',y:'mesh.position.y',scale:'mesh.scaling',angle:'mesh.rotation.y (рад)'};
       const setField=async(k,value)=>{
        if(k==='enabled')await lab.getByRole('checkbox',{name:'mesh.isEnabled()',exact:true}).setChecked(value);
        else await lab.getByRole('combobox',{name:fieldNames[k],exact:true}).selectOption(String(value));
       };
       if(item.id==='BEG-V063'){
        const before=await snapshot(baseline);
        await setField('enabled',false);
        const disabled=await snapshot({...baseline,enabled:false});
        assert.deepEqual(disabled.worldPosition,before.worldPosition);
        await settle();await capture('registered-but-disabled');
        await lab.getByRole('button',{name:'Сброс сценария',exact:true}).click();
        const restored=await snapshot(baseline);
        assert.deepEqual(restored,before);await settle();await capture('inspection-restored');
        row.inspectionEvidence={before,disabled,restored};
       }else{
        const cases=item.id==='BEG-V066'?
         [['disabled','enabled',false],['transparent','alpha',0],['clipped','near',10]]:
         [['position','y',12],['scale','scale',0],['radians','angle',90]];
        const scenario=lab.getByRole('combobox',{name:'Сценарий',exact:true});
        const verify=lab.getByRole('button',{name:'Проверить исправление',exact:true});
        const result=lab.getByRole('status').filter({hasText:'Исправление принято: параметры совпадают с эталоном.'});
        row.faultEvidence=[];
        for(const [id,key,value] of cases){
         await scenario.selectOption(id);
         const broken=await snapshot({...baseline,[key]:value});
         await verify.click();
         await lab.getByRole('status').filter({hasText:'Проверка не пройдена:'}).waitFor();
         if(id==='clipped')assert.equal(broken.depthState,'outside-near');
         await settle();await capture(id+'-broken');
         await setField(key,baseline[key]);
         const repaired=await snapshot(baseline);
         assert.equal(repaired.depthState,'inside-depth');
         assert.ok(Math.abs(repaired.depthMin-6.4498062)<1e-4);
         assert.ok(Math.abs(repaired.depthMax-9.6747093)<1e-4);
         await verify.click();await result.waitFor();
         await settle();await capture(id+'-repaired');
         await lab.getByRole('button',{name:'Сброс сценария',exact:true}).click();
         const reset=await snapshot({...baseline,[key]:value});
         assert.deepEqual(reset,broken);
         assert.equal(await result.count(),0);
         row.faultEvidence.push({id,key,broken,repaired,reset});
        }
       }
      }else if(item.id==='BEG-V061'){
       // Record actual Engine samples. No expected FPS or GPU time threshold.
       const record=lab.getByRole('button',{name:'Зафиксировать замер',exact:true});
       const clear=lab.getByRole('button',{name:'Очистить замеры',exact:true});
       const table=lab.getByRole('table',{name:'Сравнение замеров'});
       const stats=lab.locator('.academy-stat-grid strong');
       const readStats=async()=>await stats.allTextContents();
       const resume=async()=>{
        await canvas.evaluate(el=>{
         const bottom=Math.max(0,document.querySelector('.navbar')?.getBoundingClientRect().bottom||0);
         window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-bottom-12,behavior:'instant'});
        });
        await lab.locator('.lab-paused').waitFor({state:'hidden',timeout:30000});
        await settle();
       };
       const sample=async count=>{
        await setSlider('Дополнительные кубы',count);
        await resume();
        await page.waitForFunction(count=>{
         const nodes=document.querySelectorAll('[aria-label="Metrics Lab"] .academy-stat-grid strong');
         return nodes.length===6&&Number(nodes[2].textContent)===3+count&&Number(nodes[0].textContent)>0&&Number(nodes[1].textContent)>0;
        },count,{timeout:20000});
        const actual=(await readStats()).map(Number);
        assert.ok(actual.every(Number.isFinite));
        await record.click();
        await table.waitFor();
        const rows=await table.locator('tbody tr').evaluateAll(nodes=>nodes.map(tr=>Array.from(tr.querySelectorAll('td'),td=>Number(td.textContent))));
        const recorded=rows.find(values=>values[0]===count);
        assert.ok(recorded&&recorded.length===7&&recorded.every(Number.isFinite));
        assert.equal(recorded[1],3+count);assert.ok(recorded[5]>0&&recorded[6]>0);
        return recorded;
       };
       row.metricSeries=[];
       row.metricEnvironment={browser:await page.evaluate(()=>navigator.userAgent),viewport:mode.name,buffer:await canvas.evaluate(c=>[c.width,c.height]),css:await canvas.evaluate(c=>[c.clientWidth,c.clientHeight])};
       for(let series=0;series<3;series++){
        if(await clear.isEnabled())await clear.click();
        const samples=[];
        for(const count of [0,100,200])samples.push(await sample(count));
        for(const [index,count] of [0,100,200].entries()){
         const current=samples[index],base=samples[0];
         assert.deepEqual([current[1]-base[1],current[3]-base[3],current[4]-base[4]],[count,count*24,count*36]);
        }
        // Capture the final loaded scene, then confirm that geometry returns to baseline.
        if(series===2){
         const region=lab.getByRole('region',{name:'Журнал замеров',exact:true});
         const layout=await region.evaluate(el=>{
          const cells=[...el.querySelectorAll('th,td')].map(cell=>{const style=getComputedStyle(cell);return {text:cell.textContent,whiteSpace:style.whiteSpace,wordBreak:style.wordBreak,overflowWrap:style.overflowWrap,width:cell.clientWidth,scrollWidth:cell.scrollWidth};});
          return {width:el.clientWidth,scrollWidth:el.scrollWidth,overflowX:getComputedStyle(el).overflowX,tabIndex:el.tabIndex,cells};
         });
         assert.equal(layout.overflowX,'auto');assert.equal(layout.tabIndex,0);assert.equal(layout.cells.length,28);
         assert.ok(layout.cells.every(cell=>cell.whiteSpace==='nowrap'&&cell.wordBreak==='normal'&&cell.overflowWrap==='normal'&&cell.scrollWidth<=cell.width+1),'Metric cells must not wrap');
         if(mode.name.startsWith('mobile'))assert.ok(layout.scrollWidth>layout.width,'Narrow journal must scroll inside its own region');
         row.metricsLayoutEvidence=layout;
         row.metricsKeyboardAccess=await auditScrollableRegion(region);
         if(layout.scrollWidth>layout.width){
          await region.focus();await region.evaluate(el=>{el.scrollLeft=el.scrollWidth;});
          const scroll=await region.evaluate(el=>({left:el.scrollLeft,remaining:el.scrollWidth-el.clientWidth-el.scrollLeft,lastCellRight:el.querySelector('tbody tr:last-child td:last-child').getBoundingClientRect().right,regionRight:el.getBoundingClientRect().right}));
          assert.ok(scroll.left>0&&Math.abs(scroll.remaining)<=2&&scroll.lastCellRight<=scroll.regionRight+2);row.metricsLayoutEvidence.scrolled=scroll;
          const file=mode.name+'-'+item.id+'-journal-scrolled.png';await region.screenshot({path:path.join(output,file),animations:'disabled'});row.files.push(file);
          await region.evaluate(el=>{el.scrollLeft=0;});
         }
         await capture('metrics-200');
        }
        await lab.getByRole('button',{name:'Сброс',exact:true}).click();
        await resume();
        await page.waitForFunction(()=>{
         const nodes=document.querySelectorAll('[aria-label="Metrics Lab"] .academy-stat-grid strong');
         return Number(nodes[2]?.textContent)===3;
        },{},{timeout:20000});
        const restored=(await readStats()).map(Number);
        assert.deepEqual([restored[2],restored[4],restored[5]],[samples[0][1],samples[0][3],samples[0][4]]);
        assert.equal(await table.locator('tbody tr').count(),3,'Reset must preserve the measurement journal');
        row.metricSeries.push({samples,restored});
       }
       if(await clear.isEnabled())await clear.click();
       assert.equal(await table.count(),0);
       await capture('metrics-restored');
      }
      if(['BEG-V067','BEG-V069','BEG-V070','BEG-V071'].includes(item.id)){
       const code=lab.locator('.lab-code pre code');
       const check=lab.getByRole('button',{name:'Проверить композицию',exact:true});
       const result=lab.getByRole('status').filter({hasText:'Выполнено '});
       const reset=lab.getByRole('button',{name:'Сброс',exact:true});
       const initial=await code.innerText();
       await canvas.evaluate(node=>{window.__qaRelayCanvas=node;});
       row.practiceEvidence=[];
       const score=async(passed,total,name)=>{
        await check.click();
        await result.filter({hasText:'Выполнено '+passed+' из '+total+' требований.'}).waitFor();
        row.practiceEvidence.push({name,passed,total});
       };
       const values=async pairs=>{for(const [label,value] of pairs)await setSlider(label,value);};
       const stat=async(label,expected)=>{
        const value=lab.locator('.academy-stat-grid > div').filter({hasText:label}).locator('strong');
        assert.equal(await value.innerText(),expected);
       };
       const plan=lab.getByRole('img',{name:'Масштабный план станции сверху',exact:true});
       const marker=()=>plan.locator('circle').getAttribute('cx');
       const composition=[['Ширина платформы',6],['Высота мачты',2.5],['Мачта X',2.25]];
       const architecture=[['Сторона крыши',2.8],['Крыша Y',2.55]];
       const view=[['Alpha камеры',-60],['Beta камеры',55],['Радиус камеры',12]];
       const lighting=[['Основной свет',1],['Заполняющий свет',.35],['Азимут света',-45]];
       if(item.id==='BEG-V070'){
        await score(1,4,'initial');
        await values(composition);
        await stat('Запас до края платформы','0.45');await stat('Зазор между корпусом и мачтой','0.75');
        assert.equal(Number(await marker()),227.5);
        await score(4,4,'independent-placement');await settle();await capture('composition-solved');
        await setSlider('Высота мачты',3);
        assert.ok((await code.innerText()).includes('beacon.position.set(2.25, 3.6, 0);'));
        await score(3,4,'mast-height-three');await settle();await capture('mast-height-three');
       }else if(item.id==='BEG-V067'){
        await score(5,7,'initial');await values(architecture);await setSlider('Мачта X',2.25);
        await score(7,7,'architecture-solved');await stat('Горизонтальный зазор мачты до крыши','0.55');
        await settle();await capture('architecture-solved');
        await setSlider('Крыша Y',2.8);await score(6,7,'roof-disconnected');
        await stat('Зазор крыши по Y','0.25');await settle();await capture('roof-disconnected');
       }else if(item.id==='BEG-V069'){
        await score(1,4,'initial');await values(view);
        await score(3,4,'camera-only');await settle();await capture('lights-off');
        await setSlider('Основной свет',1);await settle();await capture('key-only');
        await values([['Основной свет',0],['Заполняющий свет',.35]]);await settle();await capture('fill-only');
        await values(lighting);await score(4,4,'key-and-fill');await settle();await capture('overview');
        await values([['Alpha камеры',-90],['Beta камеры',85]]);await settle();await capture('facade');
        await values([['Alpha камеры',-60],['Beta камеры',25],['Радиус камеры',14]]);await settle();await capture('elevated');
       }else{
        await score(2,14,'initial');
        const referenceButton=lab.getByRole('button',{name:'Эталон',exact:true});
        const workingButton=lab.getByRole('button',{name:'Моя сцена',exact:true});
        const workingMarker=await marker();
        await referenceButton.click();assert.equal(await code.innerText(),initial);
        assert.equal(Number(await marker()),212.5);
        for(const slider of await lab.getByRole('slider').all())assert.equal(await slider.isDisabled(),true);
        assert.equal(await check.isDisabled(),true);
        await settle();await capture('reference');
        await workingButton.click();assert.equal(await code.innerText(),initial);
        assert.equal(await marker(),workingMarker);
        for(const slider of await lab.getByRole('slider').all())assert.equal(await slider.isEnabled(),true);
        await settle();await capture('working');
        await values([...composition.slice(0,2),['Мачта X',1.75],...architecture]);
        await score(8,14,'geometry');await settle();await capture('geometry');
        await values(view);await score(10,14,'camera');await settle();await capture('camera');
        await values(lighting);
        await lab.getByRole('combobox',{name:'Цвет корпуса',exact:true}).selectOption('#527f96');
        await lab.getByRole('checkbox',{name:'Маяк',exact:true}).check();
        await score(14,14,'appearance');const solved=await code.innerText();
        await settle();await capture('solved');
        await referenceButton.click();assert.equal(await code.innerText(),solved);
        await workingButton.click();assert.equal(await code.innerText(),solved);
        await score(14,14,'reference-roundtrip');
       }
       assert.equal(await canvas.evaluate(node=>node===window.__qaRelayCanvas),true,'Parameter changes must preserve Canvas identity');
       await reset.click();assert.equal(await code.innerText(),initial);assert.equal(await result.count(),0);
       await score(item.id==='BEG-V067'?5:item.id==='BEG-V071'?2:1,item.id==='BEG-V067'?7:item.id==='BEG-V071'?14:4,'reset');
       assert.equal(await canvas.evaluate(node=>node===window.__qaRelayCanvas),true);
      }else if(item.id==='BEG-V072'||item.id==='BEG-V073'){
       const code=lab.locator('.lab-code pre code');
       const initial=await code.innerText();
       const choose=async(name)=>{const button=lab.getByRole('button',{name,exact:true});await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');};
       const door=lab.getByRole('checkbox',{name:'Открыть шлюз',exact:true});
       const beacon=lab.getByRole('checkbox',{name:'Маяк',exact:true});
       const wire=lab.getByRole('checkbox',{name:'Wireframe',exact:true});
       const includes=async(...lines)=>{const fragment=await code.innerText();for(const line of lines)assert.ok(fragment.includes(line),line);};
       await canvas.evaluate(node=>{window.__qaOutpostCanvas=node;});
       await choose('Фасад');await includes('camera.alpha = -90','door.rotation.y = 0;');await settle();await capture('front-closed');
       await door.check();await includes('camera.alpha = -90','door.rotation.y = Math.PI / 2;');await settle();await capture('front-open');
       await door.uncheck();await choose('Сверху');await settle();await capture('top-closed');
       await door.check();await settle();await capture('top-open');
       await door.uncheck();await choose('Обзор');
       await choose('Ночь');await includes('entrance.intensity = 2;');await settle();await capture('night-overview');
       await beacon.uncheck();await includes('beacon.setEnabled(false);');await settle();await capture('night-beacon-off');
       await beacon.check();await choose('День');
       await wire.check();await includes('material.wireframe = true;');await settle();await capture('wireframe');
       await wire.uncheck();
       for(let cycle=0;cycle<5;cycle++){
        await choose('Ночь');await door.check();await beacon.uncheck();await wire.check();
        await includes('entrance.intensity = 2;','door.rotation.y = Math.PI / 2;','beacon.setEnabled(false);','material.wireframe = true;');
        await choose('День');await door.uncheck();await beacon.check();await wire.uncheck();
        assert.equal(await code.innerText(),initial);
        assert.equal(await canvas.evaluate(node=>node===window.__qaOutpostCanvas),true);
       }
       await choose('Фасад');await lab.getByRole('button',{name:'Вернуть ракурс',exact:true}).click();
       await lab.getByRole('button',{name:'Сброс',exact:true}).click();assert.equal(await code.innerText(),initial);
       assert.equal(await canvas.evaluate(node=>node===window.__qaOutpostCanvas),true);
       row.outpostToggleCycles=5;
       await settle();await capture('restored');
      }
      row.codeKeyboardAccess=await auditCodeRegions(lab);
      if(item.id!=='BEG-V061')assert.ok(row.codeKeyboardAccess.length>0,'Expected a generated code region');
      await lab.getByRole('button',{name:isManual?'Освободить сцену':'Остановить 3D',exact:true}).click();
      assert.equal(await canvas.count(),0);
     }else{
      if(await lab.getAttribute('data-lab-kind')==='assessment'){
       const controls=await lab.locator('.lab-challenge > label > select').evaluateAll(nodes=>nodes.map(node=>{
        const box=node.getBoundingClientRect(),label=node.parentElement.getBoundingClientRect();
        return {left:box.left,right:box.right,height:box.height,offsetLeft:box.left-label.left,offsetRight:label.right-box.right};
       }));
       assert.ok(controls.length>1,'Expected multiple rubric controls');
       for(const control of controls){
        assert.ok(control.height>=43.5,'Rubric control touch height');
        assert.ok(Math.abs(control.offsetLeft)<=1&&Math.abs(control.offsetRight)<=1,'Rubric control must fill label width');
        assert.ok(Math.abs(control.left-controls[0].left)<=1&&Math.abs(control.right-controls[0].right)<=1,'Rubric controls must align');
       }
       row.rubricAlignment=controls;
      }
      await capture('initial');
      await captureVariants(lab,item,capture);
      if(item.id==='BEG-V026'||item.id==='BEG-V052')row.modelKeyboardAccess=await auditModelKeyboardAccess(lab,item,mode);
      else if(item.id==='BEG-V074'){
       const summary=lab.locator('details > summary');
       await summary.focus();await page.keyboard.press('Enter');
       const region=lab.getByRole('region',{name:'Текст отчёта',exact:true});
       row.reportKeyboardAccess=await auditScrollableRegion(region);
       await summary.focus();await page.keyboard.press('Enter');
       assert.equal(await region.isVisible(),false);
      }else if(item.id==='BEG-V016'){
       row.codeKeyboardAccess=await auditCodeRegions(lab);
       assert.equal(row.codeKeyboardAccess.length,1);
      }
     }
     assert.ok(row.viewportEvidence?.length,'Missing viewport evidence for '+item.id);
     for(const state of row.viewportEvidence){
      const prefix=mode.name+'-'+item.id+'-'+state.state;
      assert.ok(state.headingHit&&row.files.includes(prefix+'.png')&&row.files.includes(prefix+'-viewport.png'),'Incomplete viewport/section evidence: '+prefix);
     }
     row.overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
     assert.equal(row.overflow,false);
     assert.deepEqual(errors,[]);
    }catch(error){row.failed=true;row.error=error.stack||String(error);row.errors=[...errors];try{const name=mode.name+'-'+item.id+'-error.png';await page.screenshot({path:path.join(output,name)});row.files.push(name);}catch{}}
    report.push(row);
    console.log(mode.name+' / '+item.id+': '+(row.failed?'FAIL':'OK'));
   }
  }finally{await context.close();await fs.writeFile(path.join(output,'visuals.json'),JSON.stringify({sha:identity.sha,placements:items.length,report},null,2));}
 }
 assert.equal(report.length,items.length*activeModes.length);
 const failed=report.filter(row=>row.failed);
 assert.equal(failed.length,0,'Visual capture failures: '+failed.map(row=>row.mode+'/'+row.id).join(', '));
 console.log('Visual capture complete: '+report.length+' placements; human scoring is still required.');
}
module.exports={auditVisuals,parseInventory};
