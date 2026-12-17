const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {auditReset}=require('./lab-reset-audit.cjs');
const resourceAudit=require('./lab-resource-audit.cjs');
const {auditVectorModes}=require('./vector-lab-audit.cjs');
const {auditGeometryRuntime,auditTransformRuntime,auditSpacePivotResize}=require('./geometry-transform-lab-audit.cjs');
const {auditProjection,auditNavigation}=require('./camera-lab-audit.cjs');
const {auditLightRuntime,auditMaterialRuntime}=require('./light-material-lab-audit.cjs');
const {auditBrokenScene,auditMetrics}=require('./debugging-lab-audit.cjs');
const {auditRelayRuntime,auditOutpostRuntime}=require('./capstone-lab-audit.cjs');
// One representative route for every demonstration component; SpacePivotLab has two modes.
const versions=require('../../../courses/babylon/learning-versions.json');
const demos=[
 ['raster','beginner-introduction-graphics','Лаборатория растеризации',false],
 ['frame-explorer','beginner-introduction-frame',null,false],
 ['first-scene','beginner-getting-started-first-scene',null,true],
 ['frame-controller','beginner-engine-scene-render-loop','Frame Controller',true],
 ['resize','beginner-engine-scene-resize','Canvas Resolution Lab',false],
 ['lifecycle','beginner-engine-scene-lifecycle','Lifecycle Simulator',false],
 ['vector','beginner-mathematics-vector-add','Vector Laboratory',true],
 ['handedness','beginner-mathematics-handedness','Handedness Explorer',false],
 ['angles','beginner-mathematics-angles','Angle Lab',false],
 ['geometry','beginner-geometry-meshbuilder','Geometry Explorer',true],
 ['indices','beginner-geometry-triangles','Index Lab',false],
 ['transform','/courses/babylon/labs/transform/','Transform Studio',true],
 ['space','beginner-transformations-spaces','Space Explorer',true],
 ['pivot','beginner-transformations-pivot','Pivot Lab',true],
 ['composition','beginner-transformations-composition','Composition Lab',false],
 ['camera-projection','beginner-cameras-perspective','Camera Simulator',true],
 ['camera-navigation','beginner-cameras-camera-controls','Camera Navigation Lab',true],
 ['light','beginner-lighting-light-combination','Light Studio',true],
 ['material','beginner-materials-alpha','Material Studio',true],
 ['alpha','beginner-materials-alpha','Alpha Blend Lab',false],
 ['broken-scene','beginner-debugging-invisible-scene','Broken Scene',true],
 ['metrics','beginner-debugging-basic-metrics','Metrics Lab',true],
 ['relay','beginner-practice-reproduce','Relay Workshop',true],
 ['outpost','beginner-final-project-brief','Lunar Outpost Reference',true],
 ['rubric','beginner-final-project-review','Рубрика Lunar Outpost',false]
];

// Read the composited browser screenshot rather than the WebGL drawing buffer:
// continuous laboratories do not request preserveDrawingBuffer.
async function firstScenePixels(canvas){
 const screenshot=await canvas.screenshot({animations:'disabled'});
 return canvas.evaluate(async(_node,encoded)=>{
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
  const copy=document.createElement('canvas');copy.width=64;copy.height=64;
  const ctx=copy.getContext('2d');
  if(!ctx){bitmap.close();throw new Error('2D screenshot analysis unavailable');}
  ctx.drawImage(bitmap,0,0,64,64);bitmap.close();
  const data=ctx.getImageData(0,0,64,64).data;
  const rgb=(x,y)=>Array.from(data.slice((y*64+x)*4,(y*64+x)*4+3));
  const background=rgb(8,8);
  let foreground=0;
  // Ignore rounded borders. The only foreground object is the central cube.
  for(let y=16;y<48;y++)for(let x=16;x<48;x++){
   const pixel=rgb(x,y);
   if(pixel.some((v,i)=>Math.abs(v-background[i])>20))foreground++;
  }
  return {background,foreground};
 },screenshot.toString('base64'));
}
// Ensure Reset is followed by a real visible viewport, not a clipped intersection.
async function positionCanvas(canvas){
 await canvas.evaluate(el=>{
  const navBottom=Math.max(0,document.querySelector('.navbar')?.getBoundingClientRect().bottom||0);
  window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-navBottom-12,behavior:'instant'});
 });
 await canvas.page().evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const state=await canvas.evaluate(el=>{
  const r=el.getBoundingClientRect(),navBottom=Math.max(0,document.querySelector('.navbar')?.getBoundingClientRect().bottom||0);
  return {top:r.top,bottom:r.bottom,navBottom,height:innerHeight,documentVisible:document.visibilityState==='visible',hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===el};
 });
 assert.ok(state.documentVisible&&state.hit&&state.top>=state.navBottom&&state.bottom<=state.height+1,'Canvas not fully visible: '+JSON.stringify(state));
 return state;
}

async function expectFirstScenePixels(canvas,predicate,description){
 await positionCanvas(canvas);
 const deadline=Date.now()+15000;
 let sample;
 do{
  sample=await firstScenePixels(canvas);
  if(predicate(sample))return sample;
 }while(Date.now()<deadline);
 assert.fail(description+': '+JSON.stringify(sample));
}
async function auditFirstScene(lab,canvas){
 const mesh=lab.getByRole('checkbox',{name:'Mesh включён',exact:true});
 const background=lab.getByRole('combobox',{name:'Фон',exact:true});
 const near=(rgb,expected)=>rgb.every((v,i)=>Math.abs(v-expected[i])<=8);
 const night=[14,23,33],day=[184,199,217];
 const initial=await expectFirstScenePixels(canvas,p=>near(p.background,night)&&p.foreground>40,'Initial cube visible');
 await mesh.uncheck();
 const hidden=await expectFirstScenePixels(canvas,p=>near(p.background,night)&&p.foreground===0,'Disabled cube absent');
 await background.selectOption('day');
 const changedBackground=await expectFirstScenePixels(canvas,p=>near(p.background,day)&&p.foreground===0,'Background changes without enabling cube');
 await lab.getByRole('button',{name:'Сброс',exact:true}).click();
 const restored=await expectFirstScenePixels(canvas,p=>near(p.background,night)&&p.foreground>40,'Reset restores cube and background');
 // Change the actual CSS box to exercise ResizeObserver independently of
 // responsive breakpoints, then restore it without remounting the canvas.
 const before=await canvas.evaluate(node=>({width:node.width,height:node.height,cssWidth:node.clientWidth,style:node.getAttribute('style')}));
 assert.ok(before.cssWidth>0);
 let resized;
 try{
  await canvas.evaluate((node,width)=>{node.style.width=Math.floor(width*.75)+'px';},before.cssWidth);
  await canvas.page().waitForFunction(({width,height})=>{
   const node=document.querySelector('[aria-label="Scene Builder"] .lab-canvas');
   return node&&node.width>0&&node.height>0&&(node.width!==width||node.height!==height)&&node.dataset.rendered==='true';
  },{width:before.width,height:before.height},{timeout:20000});
  resized=await canvas.evaluate(node=>[node.width,node.height]);
  await expectFirstScenePixels(canvas,p=>near(p.background,night)&&p.foreground>40,'Cube visible after resize');
 }finally{
  await canvas.evaluate((node,style)=>{if(style===null)node.removeAttribute('style');else node.setAttribute('style',style);},before.style);
 }
 await canvas.page().waitForFunction(({width,height})=>{
  const node=document.querySelector('[aria-label="Scene Builder"] .lab-canvas');
  return node&&node.width===width&&node.height===height&&node.dataset.rendered==='true';
 },{width:before.width,height:before.height},{timeout:20000});
 return {initial,hidden,changedBackground,restored,bufferBefore:[before.width,before.height],bufferResized:resized};
}

// Real semantic UI and rendered SVG checks; this laboratory is a model,
// not a measurement of a physical WebGL drawing buffer.
async function auditResolution(lab,output,mode){
 const width=lab.getByRole('slider',{name:'Ширина CSS',exact:true});
 const dpr=lab.getByRole('slider',{name:'DPR',exact:true});
 const scale=lab.getByRole('slider',{name:'Масштаб разрешения',exact:true});
 const svg=lab.getByRole('img',{name:'Схема размера canvas и внутренней сетки',exact:true});
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
 const evidence=[];
 const check=async(name,css,density,multiplier)=>{
  assert.deepEqual(await Promise.all([width,dpr,scale].map(async c=>Number(await c.inputValue()))),[css,density,multiplier]);
  const w=Math.round(css*density*multiplier),h=Math.round(360*density*multiplier),pixels=w*h;
  const status=lab.getByRole('status');assert.equal(await status.locator('strong').innerText(),w+' × '+h);
  const text=(await status.innerText()).split('·').map(t=>t.trim());
  assert.equal(text[1].replace(/\s/g,''),String(pixels)+'пикселей');
  assert.equal(text[2],(pixels*4/1048576).toFixed(2)+' MiB (один RGBA8 буфер)');
  const geometry=await svg.evaluate(el=>{
   const rect=el.querySelector('rect'),circle=el.querySelector('circle');
   const lines=[...el.querySelectorAll('path')].map(n=>n.getAttribute('d'));
   return {width:Number(rect.getAttribute('width')),height:Number(rect.getAttribute('height')),
    circle:[Number(circle.getAttribute('cx')),Number(circle.getAttribute('cy')),Number(circle.getAttribute('r'))],
    vertical:lines.filter(d=>d.includes('v')).map(d=>Number(d.slice(1).split(' ')[0])-20),
    horizontal:lines.filter(d=>d.includes('h')).map(d=>Number(d.split(' ')[1].split('h')[0])-12)};
  });
  const fit=Math.min(280/css,160/360),step=360*fit/Math.max(2,Math.round(8*density*multiplier));
  near(geometry.width,css*fit);near(geometry.height,360*fit);near(geometry.width/geometry.height,css/360);
  near(geometry.circle[0],20+geometry.width/2);near(geometry.circle[1],12+geometry.height/2);
  near(geometry.circle[2],Math.min(geometry.width,geometry.height)*.28);
  for(const [values,length] of [[geometry.vertical,geometry.width],[geometry.horizontal,geometry.height]]){
   const expected=[];for(let i=1;i*step<length-1e-8;i++)expected.push(i*step);
   assert.equal(values.length,expected.length);values.forEach((v,i)=>near(v,expected[i]));
  }
  assert.equal(await lab.locator('canvas').count(),0);
  assert.equal(await lab.page().evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  const file=mode+'-resize-'+name+'.png';await lab.screenshot({path:path.join(output,file),animations:'disabled'});
  evidence.push({name,css:[css,360],dpr:density,scale:multiplier,buffer:[w,h],pixels,rgbaBytes:pixels*4,geometry,file});
 };
 const reset=()=>lab.getByRole('button',{name:'Сброс',exact:true}).click();
 await reset();await check('initial',640,1,1);
 await dpr.press('ArrowRight');await dpr.press('ArrowRight');await check('dpr2',640,2,1);
 await scale.press('Home');await check('dpr2-scale-quarter',640,2,.25);
 await scale.press('ArrowRight');await check('dpr2-scale-half',640,2,.5);
 await width.press('End');await dpr.press('End');await scale.press('End');await check('maximum',1280,3,1);
 await reset();await check('reset',640,1,1);
 assert.deepEqual(evidence[0].geometry,evidence.at(-1).geometry);
 assert.equal(evidence[1].pixels,4*evidence[0].pixels);assert.equal(evidence[3].pixels,evidence[0].pixels);
 return evidence;
}

async function auditLabs(browser,address,output){
 const report=[];
 await fs.mkdir(output,{recursive:true});
 const modes=[{name:'desktop-dark',theme:'dark',width:1440,height:1000},{name:'mobile-light',theme:'light',width:390,height:844}];
 const activeModes=process.env.LAB_MODE?modes.filter(mode=>mode.name===process.env.LAB_MODE):modes;
 assert.ok(activeModes.length,'Unknown LAB_MODE: '+process.env.LAB_MODE);
 const modeCount=activeModes.length;
 for(const mode of activeModes){
  const context=await browser.newContext({viewport:{width:mode.width,height:mode.height},colorScheme:mode.theme});
  await context.addInitScript(theme=>localStorage.setItem('theme',theme),mode.theme);
  const page=await context.newPage();
  let errors=[], errorStacks=[];
  page.on('pageerror',error=>{errors.push(error.message);errorStacks.push(error.stack||error.message);});
  try{
   for(const [id,route,label,webgl] of demos){
    errors=[];errorStacks=[];
    const row={mode:mode.name,id,webgl};
    try{
     const response=await page.goto(address+(route.startsWith('/')?route.slice(1):'courses/babylon/learn/beginner/'+route+'/'),{waitUntil:'load',timeout:45000});
     assert.equal(response?.status(),200);
     const lab=label?page.getByRole('region',{name:label,exact:true}):page.locator(webgl?'.academy-lab':'.academy-experiment').first();
     await lab.waitFor({state:'visible'});
     const kind=webgl?'webgl':id==='rubric'?'assessment':'model';
     assert.equal(await lab.getAttribute('data-lab-kind'),kind);
     const identity=lab.locator('.lab-identity');
     assert.equal(await identity.count(),1);
     assert.equal(await identity.getAttribute('data-kind'),kind);
     assert.ok((await identity.innerText()).includes(webgl?'Babylon.js '+versions.babylon:'Без WebGL'));
     assert.equal(await lab.locator('.lab-canvas').count(),0,'Identity must not start WebGL');
     row.presentation={kind,identity:await identity.innerText()};
     if(webgl){
      assert.equal(await lab.locator('.lab-viewport[data-viewport-state=stopped]').count(),1);
      assert.equal(await lab.getByRole('group',{name:'Параметры эксперимента',exact:true}).count(),1);
     }
     await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,mode.theme);
     if(id==='camera-projection'){
      const diagram=page.getByRole('img',{name:'Вертикальное поле зрения 60 градусов между крайними лучами, по 30 градусов от оси камеры; высоты H и 2H на глубинах d и 2d',exact:true});
      await diagram.waitFor({state:'visible'});
      assert.equal(await diagram.count(),1);
      row.projectionDiagramVisible=true;
     }
     if(webgl){
      const manual=id==='frame-controller';
      await resourceAudit.installLabObserver(page);
      await lab.getByRole('button',{name:manual?'Создать сцену':'Запустить 3D',exact:true}).click();
      const canvas=lab.locator('.lab-canvas');
      await canvas.waitFor({state:'visible'});
      await lab.locator('.lab-overlay[role=status]').waitFor({state:'hidden',timeout:60000});
      await lab.locator('.lab-viewport[data-viewport-state=ready]').waitFor({state:'visible'});
      assert.equal(await lab.locator('.lab-overlay[role=alert]').count(),0);
      if(manual)await lab.getByRole('button',{name:'Следующий кадр',exact:true}).click();
      await positionCanvas(canvas);
      await lab.locator('.lab-canvas[data-rendered=true]').waitFor({state:'visible',timeout:30000});
      if(manual){
       // A completed callback alone is insufficient: the cube must be visible after pausing.
       await page.waitForFunction(()=>{
        const source=document.querySelector('.lab-canvas[data-rendered=true]');
        if(!source)return false;
        const copy=document.createElement('canvas');copy.width=64;copy.height=64;
        const ctx=copy.getContext('2d');if(!ctx)return false;
        ctx.drawImage(source,0,0,64,64);
        const pixels=ctx.getImageData(0,0,64,64).data;let teal=0;
        for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>200&&pixels[i+1]>65&&pixels[i+1]-pixels[i]>25)teal++;
        return teal>40;
       },{},{timeout:20000});
       row.manualFrameVisible=true;
      }
      if(id==='metrics'){
       await page.waitForFunction(()=>{
        const value=document.querySelector('[aria-label="Metrics Lab"] .academy-stat-grid strong')?.textContent;
        const fps=Number(value);
        return Number.isFinite(fps)&&fps>0;
       },{},{timeout:20000});
       assert.ok(!(await lab.locator('.academy-stat-grid').innerText()).includes('Infinity'));
       row.finiteFps=true;
      }
      const initialRuntime=await resourceAudit.ready(page);
      row.resourceEvidence={initial:initialRuntime};
      row.rendered=true;
      row.canvasSize=await canvas.evaluate(c=>[c.width,c.height]);
      assert.ok(row.canvasSize.every(n=>n>0));
      await canvas.screenshot({path:path.join(output,mode.name+'-'+id+'-canvas.png'),animations:'disabled'});
      await lab.screenshot({path:path.join(output,mode.name+'-'+id+'-lab.png'),animations:'disabled'});
      await canvas.evaluate(node=>{window.__qaPreviousLabCanvas=node;});
      row.resetChecked=await auditReset(lab,id);
      if(id==='first-scene')row.sceneBehavior=await auditFirstScene(lab,canvas);
      if(id==='geometry')row.geometryRuntime=await auditGeometryRuntime({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='transform')row.transformRuntime=await auditTransformRuntime({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='space'||id==='pivot')row.spacePivotResize=await auditSpacePivotResize({kind:id,lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='camera-projection')row.cameraProjectionRuntime=await auditProjection({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='camera-navigation')row.cameraNavigationRuntime=await auditNavigation({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='light')row.lightRuntime=await auditLightRuntime({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='material')row.materialRuntime=await auditMaterialRuntime({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='broken-scene')row.brokenRuntime=await auditBrokenScene({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='metrics')row.metricsRuntime=await auditMetrics({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='relay')row.relayRuntime=await auditRelayRuntime({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(id==='outpost')row.outpostRuntime=await auditOutpostRuntime({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      if(manual)row.manualEvidence=await resourceAudit.auditManualFrames({lab,canvas,id:initialRuntime.id,output,mode:mode.name,positionCanvas});
      // Reset must not replace the live Canvas or silently stop the experiment.
      assert.equal(await canvas.evaluate(node=>node===window.__qaPreviousLabCanvas),true);
      assert.equal(await lab.locator('.lab-overlay[role=alert]').count(),0);
      if(!manual){
       await positionCanvas(canvas);
       await lab.locator('.lab-paused').waitFor({state:'hidden',timeout:30000});
       await lab.locator('.lab-canvas[data-rendered=true]').waitFor({state:'visible',timeout:30000});
      }
      await lab.getByRole('button',{name:manual?'Освободить сцену':'Остановить 3D',exact:true}).click();
      assert.equal(await canvas.count(),0);
      row.resourceEvidence.firstRelease=await resourceAudit.released(page,initialRuntime.id);
      row.unmounted=true;
      // A fresh start must create a different Canvas and render again.
      // Keep the first DOM node in the browser so identity can be checked.
      await lab.getByRole('button',{name:manual?'Создать сцену':'Запустить 3D',exact:true}).click();
      await canvas.waitFor({state:'visible'});
      await lab.locator('.lab-overlay[role=status]').waitFor({state:'hidden',timeout:60000});
      assert.equal(await lab.locator('.lab-overlay[role=alert]').count(),0);
      if(manual)await lab.getByRole('button',{name:'Следующий кадр',exact:true}).click();
      await positionCanvas(canvas);
      await lab.locator('.lab-canvas[data-rendered=true]').waitFor({state:'visible',timeout:30000});
      assert.equal(await canvas.evaluate(node=>node!==window.__qaPreviousLabCanvas),true);
      const restartedRuntime=await resourceAudit.ready(page,initialRuntime.id);
      assert.notEqual(restartedRuntime.id,initialRuntime.id);
      row.resourceEvidence.restarted=restartedRuntime;
      if(manual){const frame=(await resourceAudit.events(page)).filter(e=>e.id===restartedRuntime.id&&e.phase==='frame').at(-1);assert.equal(frame.frames,1);assert.equal(frame.loops,0);}
      row.restarted=true;
      if(id==='first-scene'){
       // Chromium's actual WebGL extension exercises loss/restoration, not a synthetic event.
       const supported=await canvas.evaluate(node=>{
        const gl=node.getContext('webgl2')||node.getContext('webgl');
        const extension=gl?.getExtension('WEBGL_lose_context');
        if(!extension)return false;
        window.__qaLostContext=extension;extension.loseContext();return true;
       });
       assert.equal(supported,true,'WEBGL_lose_context unavailable in the test browser');
       await lab.getByTestId('webgl-context-lost').waitFor({state:'visible',timeout:30000});
       assert.equal(await canvas.getAttribute('data-rendered'),null);
       await page.evaluate(()=>window.__qaLostContext.restoreContext());
       await lab.getByTestId('webgl-context-lost').waitFor({state:'hidden',timeout:60000});
       await lab.locator('.lab-canvas[data-rendered=true]').waitFor({state:'visible',timeout:30000});
       assert.equal(await lab.locator('.lab-overlay[role=alert]').count(),0);
       row.resourceEvidence.context=await resourceAudit.verifyContextRestored(page,restartedRuntime.id);
       row.contextRestored=true;
       await page.evaluate(()=>delete window.__qaLostContext);
      }
      await lab.getByRole('button',{name:manual?'Освободить сцену':'Остановить 3D',exact:true}).click();
      assert.equal(await canvas.count(),0);
      row.resourceEvidence.secondRelease=await resourceAudit.released(page,restartedRuntime.id);
      row.resourceEvidence.events=await resourceAudit.events(page);
      await page.evaluate(()=>delete window.__qaPreviousLabCanvas);
      if(id==='vector')row.vectorModes=await auditVectorModes({page,address,output,mode:mode.name,positionCanvas});
     }else{
      await lab.scrollIntoViewIfNeeded();
      assert.equal(await page.locator('.lab-canvas').count(),0);
      await lab.screenshot({path:path.join(output,mode.name+'-'+id+'-lab.png'),animations:'disabled'});
      row.resetChecked=await auditReset(lab,id);
      if(id==='resize')row.resolutionEvidence=await auditResolution(lab,output,mode.name);
     }
     row.overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
     row.errors=[...errors];
     row.errorStacks=[...errorStacks];
     assert.equal(row.overflow,false);
     assert.deepEqual(row.errors,[]);
    }catch(error){row.failed=true;row.error=error.stack||String(error);row.errors=[...errors];row.errorStacks=[...errorStacks];if(webgl)row.resourceFailureEvents=await resourceAudit.events(page).catch(()=>[]);try{await page.screenshot({path:path.join(output,mode.name+'-'+id+'-error.png')});}catch{}}
    report.push(row);
    console.log(mode.name+' / '+id+': '+(row.failed?'FAIL':'OK'));
    if(row.failed)console.error(row.error);
    // Persist evidence as each scenario finishes, including partial runs.
    await fs.writeFile(path.join(output,'labs.json'),JSON.stringify(report,null,2));
   }
  }finally{await context.close();await fs.writeFile(path.join(output,'labs.json'),JSON.stringify(report,null,2));}
 }
 // Keep the existing array format; a companion identity prevents ambiguity in future evidence reviews.
 await fs.writeFile(path.join(output,'labs-identity.json'),JSON.stringify({sha:process.env.GITHUB_SHA||null,browser:browser.version(),node:process.version,modes:activeModes.map(mode=>mode.name),rows:report.length},null,2));
 assert.equal(report.length,demos.length*modeCount,'Every selected lab scenario must execute');
 const failed=report.filter(r=>r.failed);
 console.log('Lab audit: '+report.length+' checks, '+failed.length+' failures');
 assert.deepEqual(failed,[],'Lab smoke checks failed');
 assert.equal(report.filter(r=>r.sceneBehavior).length,modeCount,'Expected first-scene pixel and resize coverage in each selected mode');
 assert.equal(report.filter(r=>r.resetChecked).length,23*modeCount,'Expected reset coverage: 23 scenarios per selected mode');
 assert.equal(report.filter(r=>r.resolutionEvidence?.length===6).length,modeCount,'Expected all six resolution model states in each selected mode');
 assert.equal(report.filter(r=>r.resourceEvidence?.firstRelease&&r.resourceEvidence?.secondRelease).length,15*modeCount,'Expected actual cleanup evidence for 15 GPU labs per selected mode');
 assert.equal(report.filter(r=>r.manualEvidence?.manualFrames===3).length,modeCount,'Expected manual/continuous/resize frame audit in each selected mode');
 assert.equal(report.filter(r=>r.vectorModes?.length===4).length,modeCount,'Expected all four vector modes in each selected mode');
 assert.equal(report.filter(r=>r.geometryRuntime?.states.length===13).length,modeCount,'Expected geometry ownership and buffer evidence in each selected mode');
 assert.equal(report.filter(r=>r.transformRuntime?.states.length===9).length,modeCount,'Expected world transform and ownership evidence in each selected mode');
 assert.equal(report.filter(r=>r.spacePivotResize?.resize?.restoredFile).length,2*modeCount,'Expected active Space/Pivot resize and reset evidence in each selected mode');
 assert.equal(report.filter(r=>r.cameraProjectionRuntime?.states.length===12).length,modeCount,'Expected actual camera matrices, bounds and resize in each selected mode');
 assert.equal(report.filter(r=>r.cameraNavigationRuntime?.states.length===13).length,modeCount,'Expected real pointer/wheel/keyboard, detached controls and reset in each selected mode');
 assert.equal(report.filter(r=>r.lightRuntime?.states.length===15).length,modeCount,'Expected four light types, SpotLight angle/exponent, guide geometry, resize and reset');
 assert.equal(report.filter(r=>r.materialRuntime?.states.length===14).length,modeCount,'Expected actual material references/properties and resize/reset');
 assert.equal(report.filter(r=>r.brokenRuntime?.states.length===6).length,modeCount,'Expected all six fault/repair pairs, actual depth and resize');
 assert.equal(report.filter(r=>r.metricsRuntime?.states.length===5).length,modeCount,'Expected actual load ownership, journal, resize and reset');
 assert.equal(report.filter(r=>r.relayRuntime?.states.length===7).length,modeCount,'Expected actual relay geometry, reference roundtrip and resize');
 const outpostStates=['initial','front-closed','front-open','top-open','night','beacon-off','wire','resized-restored','wire-day','wire-night-return','night-solid-restored','reset'];
 const outpostRows=report.filter(r=>r.outpostRuntime);
 assert.equal(outpostRows.length,modeCount,'Expected actual reference outpost evidence in each selected mode');
 for(const row of outpostRows)assert.deepEqual(row.outpostRuntime.states.map(state=>state.name),outpostStates,'Expected hinge ray, day/night wireframe, solid restoration, resize and reset evidence');
}
module.exports={auditLabs};
