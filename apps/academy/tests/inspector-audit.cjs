// Real Inspector V2, isolated from the website and tracked standalone dependencies.
// Only read-only probes observe the Babylon scene: property edits must go through Inspector DOM.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {substitute}=require('./getting-started-fixtures.cjs');
const source=path.resolve(__dirname,'../../../courses/babylon/examples/first-scene');
const output=path.resolve(process.env.QA_DIR||'test-results/qa');
const version=require('../../../courses/babylon/learning-versions.json').babylon;
const vector=(actual,expected,tolerance=1e-5)=>{assert.equal(actual.length,expected.length);actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<=tolerance,JSON.stringify({actual,expected})));};
async function main(){
 await fs.mkdir(output,{recursive:true});
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'academy-inspector-'));
 const report={sha:process.env.GITHUB_SHA||null,requestedVersion:version,states:[],files:[],errors:[]};
 let browser,page,server;
 const checkpoint=label=>console.log('[inspector-audit] '+label);
 // Node's graceful HTTP close can wait for active Chromium connections.
 // The preview is private to this test, so force-close its sockets after
 // stopping new connections, and bound the wait rather than stall CI.
 const closePreview=async()=>{
  if(!server)return;
  const active=server.httpServer;server=undefined;
  checkpoint('closing preview');
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('Inspector preview close timed out')),10000);
   active.close(error=>{clearTimeout(timer);if(error)reject(error);else resolve();});
   active.closeAllConnections();
  });
  checkpoint('preview closed');
 };
 try{
  for(const name of ['package.json','package-lock.json','tsconfig.json','index.html','src'])await fs.cp(path.join(source,name),path.join(root,name),{recursive:true});
  // npm install intentionally updates only this temporary copy's manifest and lock.
  const npm=args=>{
   checkpoint('npm '+args.join(' '));
   const result=execFileSync('npm',args,{cwd:root,encoding:'utf8',timeout:300000,maxBuffer:16*1024*1024});
   checkpoint('npm finished: '+args.join(' '));return result;
  };
  report.install=npm(['install','--save-exact','@babylonjs/inspector@'+version]);
  report.reinstall=npm(['ci']);
  const manifest=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
  const lock=JSON.parse(await fs.readFile(path.join(root,'package-lock.json'),'utf8'));
  assert.equal(manifest.dependencies['@babylonjs/inspector'],version);
  for(const name of ['@babylonjs/core','@babylonjs/inspector'])assert.equal(lock.packages['node_modules/'+name].version,version);
  report.versions=Object.fromEntries(['@babylonjs/core','@babylonjs/inspector'].map(name=>[name,lock.packages['node_modules/'+name].version]));
  report.lockSha256=require('node:crypto').createHash('sha256').update(await fs.readFile(path.join(root,'package-lock.json'))).digest('hex');
  await fs.copyFile(path.join(root,'package-lock.json'),path.join(output,'inspector-package-lock.json'));
  let main=await fs.readFile(path.join(root,'src/main.ts'),'utf8');
  main=substitute(main,"import { Engine } from '@babylonjs/core';","import { Engine } from '@babylonjs/core';\nimport { ShowInspector, type InspectorToken } from '@babylonjs/inspector';");
  main=substitute(main,'let disposed = false;',[
   'let disposed = false;',
   'let completed=0,sceneDisposals=0,engineDisposals=0,inspectorDisposals=0;',
   'let shutdown:Promise<void>|undefined;const disposalOrder:string[]=[];',
   'let inspector:InspectorToken|undefined;',
   'const abort=new AbortController();',
   'scene.onDisposeObservable.add(()=>{sceneDisposals++;disposalOrder.push("scene");});',
   'engine.onDisposeObservable.add(()=>{engineDisposals++;disposalOrder.push("engine");});',
   'const show=()=>{if(disposed||inspector&&!inspector.isDisposed)return;inspector=ShowInspector(scene,{layoutMode:"overlay"});inspector.onDisposed.add(()=>{inspectorDisposals++;disposalOrder.push("inspector");});};',
   'const hide=async()=>{if(inspector&&!inspector.isDisposed)await inspector.dispose();};',
   'Object.assign(window,{__qaInspector:()=>({version:Engine.Version,completed,position:world.mesh.position.asArray(),scaling:world.mesh.scaling.asArray(),meshId:world.mesh.uniqueId,geometryId:world.mesh.geometry?.uniqueId,materialId:world.mesh.material?.uniqueId,vertices:world.mesh.getTotalVertices(),indices:world.mesh.getTotalIndices(),width:world.mesh.getBoundingInfo().boundingBox.maximumWorld.x-world.mesh.getBoundingInfo().boundingBox.minimumWorld.x,diffuse:world.material.diffuseColor.asArray(),material:world.mesh.material?.name,mesh:world.mesh.name,camera:scene.activeCamera?.name,near:world.camera.minZ,far:world.camera.maxZ,orbit:[world.camera.alpha,world.camera.beta,world.camera.radius],inspectorDisposed:inspector?.isDisposed??true,inspectorDisposals,sceneDisposals,engineDisposals,disposed,disposalOrder:[...disposalOrder],loops:engine.activeRenderLoops.length})});'
  ].join('\n'));
  main=substitute(main,'const render = () => { if (!disposed) scene.render(); };','const render = () => { if (!disposed) {scene.render();completed++;} };');
  // InspectorToken.dispose() is asynchronous; await its full teardown before Scene.
  main=substitute(main,"function dispose() {\n  if (disposed) return;\n  disposed = true;\n  window.removeEventListener('pagehide', onPageHide);\n  window.removeEventListener('resize', resize);\n  try {\n    engine.stopRenderLoop(render);\n  } finally {\n    try { scene.dispose(); } finally { engine.dispose(); }\n  }\n}","function dispose(): Promise<void> {\n  if (shutdown) return shutdown;\n  disposed = true;\n  abort.abort();\n  window.removeEventListener('pagehide', onPageHide);\n  window.removeEventListener('resize', resize);\n  engine.stopRenderLoop(render);\n  shutdown = (async () => {\n    try {\n      await hide();\n    } finally {\n      try { scene.dispose(); }\n      finally { engine.dispose(); }\n    }\n  })();\n  return shutdown;\n}\nconst reportCleanupError = (error: unknown) => console.error('Application cleanup failed', error);\nconst disposeTwice = () => {\n  const first = dispose();\n  if (dispose() !== first) throw new Error('Cleanup must share one Promise');\n  return first;\n};");
  main=substitute(main,'  if (!event.persisted) dispose();','  if (!event.persisted) void dispose().catch(reportCleanupError);');
  main=substitute(main,'if (import.meta.hot) import.meta.hot.dispose(dispose);','if (import.meta.hot) import.meta.hot.dispose(()=>dispose());');
  main=substitute(main,"  try { dispose(); }\n  catch (cleanupError) { throw new AggregateError([error, cleanupError], 'Startup and cleanup failed'); }\n  throw error;","  void dispose().catch(reportCleanupError);\n  throw error;");
  main=substitute(main,"  window.addEventListener('resize', resize);",[
   '  for(const [id,action] of [["qa-show",show],["qa-hide",hide],["qa-dispose",disposeTwice]] as const){',
   '    const button=document.getElementById(id);if(!button)throw new Error("Missing "+id);button.addEventListener("click",()=>{void Promise.resolve().then(action).catch(reportCleanupError);},{signal:abort.signal});',
   '  }',
   "  window.addEventListener('resize', resize);"
  ].join('\n'));
  await fs.writeFile(path.join(root,'src/main.ts'),main);
  const html=await fs.readFile(path.join(root,'index.html'),'utf8');
  await fs.writeFile(path.join(root,'index.html'),substitute(html,'<canvas id="renderCanvas"','<div id="qa-toolbar" style="position:relative;z-index:10000"><button id="qa-show">Open official Inspector</button><button id="qa-hide">Close official Inspector</button><button id="qa-dispose">Dispose app</button></div>\n<canvas style="height:600px" id="renderCanvas"'));
  report.build=npm(['run','build']);
  assert.ok((await fs.readdir(path.join(root,'dist','assets'))).some(name=>name.endsWith('.js')));
  const {preview}=await import(pathToFileURL(require.resolve('vite',{paths:[root]})).href);
  server=await preview({root,configFile:false,preview:{host:'127.0.0.1',port:0,strictPort:true}});
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.on('pageerror',error=>report.errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')report.errors.push(message.text());});
  await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
  const read=()=>page.evaluate(()=>window.__qaInspector());
  const ready=async()=>page.waitForFunction(()=>window.__qaInspector?.().completed>=5,undefined,{timeout:60000});
  const capture=async(name)=>{checkpoint('capture '+name);const file='inspector-'+name+'.png';await page.screenshot({path:path.join(output,file),animations:'disabled'});report.files.push(file);const state=await read();report.states.push({name,state});return state;};
  const wait=async(key,expected,tolerance=1e-5)=>page.waitForFunction(({key,expected,tolerance})=>{const value=window.__qaInspector()[key];return Array.isArray(expected)?value.every((n,i)=>Math.abs(n-expected[i])<=tolerance):value===expected;},{key,expected,tolerance},{timeout:20000});
  const initialCheck=async()=>{const s=await read();assert.equal(s.version,version);vector(s.position,[0,0,0]);vector(s.scaling,[1,1,1]);vector(s.diffuse,[.22,.72,.63]);assert.equal(s.mesh,'box');assert.equal(s.material,'surface');assert.equal(s.camera,'camera');assert.ok(s.near>0&&s.far>s.near);assert.equal(s.loops,1);return s;};
  assert.equal((await page.goto(url,{waitUntil:'load'})).status(),200);await ready();const baseline=await initialCheck();
  await capture('baseline');
  // Run 273 shows actual treeitem box in Explorer, outside the first tree locator.
  // Match the observed DOM treeitem, even when excluded by the computed ARIA role query.
  const item=name=>page.locator('[role="treeitem"]:visible').filter({hasText:new RegExp('^\\s*'+name+'\\s*$')});
  const open=async()=>{
   await page.locator('#qa-show').click();await wait('inspectorDisposed',false);
   await item('Scene').waitFor({state:'visible',timeout:60000});
   const dismiss=page.getByRole('button',{name:'dismiss',exact:true});
   if(await dismiss.count()===1&&await dismiss.isVisible())await dismiss.click();
  };
  const select=async name=>{
   const target=item(name);
   if(!(await target.isVisible())){
    const group=item(name==='surface'?'Materials':'Nodes');
    await group.waitFor({state:'visible'});
    await group.focus();await group.press('ArrowRight');
    if(!(await target.isVisible())){
     const expander=group.locator('[class*="expandIcon"]:visible');
     if(await expander.count()===1)await expander.click();else await group.click();
    }
   }
   await target.waitFor({state:'visible',timeout:20000});assert.equal(await target.count(),1);
   await target.click();report.selections??=[];report.selections.push({name,selected:await target.getAttribute('aria-selected')});
  };
  // PropertyLine in pinned Inspector v2 renders its expand button in the base
  // row; the parent contains the expanded NumberInputPropertyLine controls.
  const property=label=>page.getByText(label,{exact:true}).locator('xpath=ancestor::div[.//button[@aria-label="Expand/Collapse property" or @title="Expand/Collapse property"]][1]/..');
  const expand=async label=>{
   const text=page.getByText(label,{exact:true});
   // Accordion sections can initially be collapsed.
   if(!(await text.isVisible())){
    for(const section of ['Transform','Transforms','Lighting & Colors']){
     const button=page.getByRole('button',{name:section,exact:true});
     if(await button.count()===1&&await button.getAttribute('aria-expanded')==='false')await button.click();
    }
   }
   const row=property(label);await row.waitFor({state:'visible',timeout:15000});
   if(!(await row.locator('input:visible').count()))await row.getByRole('button',{name:'Expand/Collapse property',exact:true}).click();
   await row.locator('input:visible').first().waitFor({state:'visible'});
   return row;
  };
  const setComponent=async(row,index,value)=>{const fields=row.locator('input:visible:not([type="range"])');assert.ok(await fields.count()>=3,'Expected editable vector or color channels');const input=fields.nth(index);await input.fill(String(value));await input.press('Enter');await input.press('Tab');};
  await open();await select('box');
  const position=await expand('Position');await setComponent(position,0,2);await wait('position',[2,0,0]);await capture('position-x2');
  await setComponent(position,0,0);await wait('position',[0,0,0]);
  const scaling=await expand('Scaling');for(let i=0;i<3;i++)await setComponent(scaling,i,1.5);
  await wait('scaling',[1.5,1.5,1.5]);await capture('scaling-1-5');
  for(let i=0;i<3;i++)await setComponent(scaling,i,1);await wait('scaling',[1,1,1]);
  await select('surface');const diffuse=await expand('Diffuse Color');
  for(const [i,n] of [255,0,0].entries())await setComponent(diffuse,i,n);
  await wait('diffuse',[1,0,0]);await capture('diffuse-red');
  for(const [i,n] of baseline.diffuse.map(v=>v*255).entries())await setComponent(diffuse,i,n);
  await wait('diffuse',baseline.diffuse,.005);await capture('diffuse-restored');
  await select('camera');const camera=await capture('camera-properties');assert.equal(camera.camera,'camera');assert.equal(camera.near,baseline.near);assert.equal(camera.far,baseline.far);
  await page.locator('#qa-hide').click();await wait('inspectorDisposed',true);await item('Scene').waitFor({state:'hidden',timeout:20000});
  const closed=await capture('closed');assert.equal(closed.inspectorDisposals,1);assert.equal(closed.sceneDisposals,0);assert.equal(closed.engineDisposals,0);assert.equal(closed.loops,1);assert.deepEqual(closed.disposalOrder,['inspector']);
  await page.waitForFunction(n=>window.__qaInspector().completed>n,closed.completed);
  const canvas=page.locator('#renderCanvas');const b=await canvas.boundingBox();assert.ok(b);
  await page.mouse.move(b.x+b.width*.5,b.y+b.height*.5);await page.mouse.down();await page.mouse.move(b.x+b.width*.65,b.y+b.height*.58,{steps:10});await page.mouse.up();
  await page.waitForFunction(orbit=>window.__qaInspector().orbit.some((n,i)=>Math.abs(n-orbit[i])>.001),closed.orbit);await capture('camera-input-after-close');
  // Leave a transient edit, await Inspector-only close, reload unchanged source.
  // pagehide cannot guarantee completion of asynchronous Inspector cleanup.
  await open();await select('box');await setComponent(await expand('Position'),0,2);await wait('position',[2,0,0]);await capture('before-reload');
  await page.locator('#qa-hide').click();await wait('inspectorDisposed',true);await item('Scene').waitFor({state:'hidden',timeout:20000});
  const beforeReload=await read();assert.equal(beforeReload.inspectorDisposals,2);assert.equal(beforeReload.sceneDisposals,0);assert.equal(beforeReload.loops,1);vector(beforeReload.position,[2,0,0]);report.beforeReload=beforeReload;
  await page.reload({waitUntil:'load'});await ready();await initialCheck();await capture('after-reload');
  await open();await page.locator('#qa-dispose').click();await wait('disposed',true);await wait('sceneDisposals',1);await wait('engineDisposals',1);await item('Scene').waitFor({state:'hidden',timeout:20000});
  const disposed=await capture('app-disposed');assert.equal(disposed.inspectorDisposals,1);assert.equal(disposed.sceneDisposals,1);assert.equal(disposed.engineDisposals,1);assert.equal(disposed.loops,0);assert.deepEqual(disposed.disposalOrder,['inspector','scene','engine']);
  await page.locator('#qa-show').click();await page.locator('#qa-dispose').click();await page.waitForTimeout(300);assert.deepEqual(await read(),disposed);
  // Separate transfer scenario: reproduce a source fault, repair only through
  // Inspector, reload unchanged faulty source, then repair and rebuild source.
  // Never modify tracked files or write Babylon properties through page.evaluate.
  const worldPath=path.join(root,'src/world.ts');
  const originalWorld=await fs.readFile(worldPath,'utf8');
  const faultyWorld=substitute(originalWorld,'    mesh.material = material;', '    mesh.material = material;\n    mesh.scaling.x = 2;');
  assert.notEqual(faultyWorld,originalWorld);
  const restartPreview=async()=>{
   checkpoint('restart preview');
   await page.goto('about:blank');
   await closePreview();
   server=await preview({root,configFile:false,preview:{host:'127.0.0.1',port:0,strictPort:true}});
   const address='http://127.0.0.1:'+server.httpServer.address().port+'/';
   assert.equal((await page.goto(address,{waitUntil:'load'})).status(),200);
   await ready();
  };
  await fs.writeFile(worldPath,faultyWorld);
  report.transferFaultBuild=npm(['run','build']);
  await restartPreview();
  const fault=await capture('transfer-scale-source-fault');
  vector(fault.scaling,[2,1,1]);vector(fault.position,[0,0,0]);vector([fault.width],[3]);
  assert.equal(fault.vertices,24);assert.equal(fault.indices,36);assert.equal(fault.loops,1);
  await open();await select('box');await setComponent(await expand('Scaling'),0,1);await wait('scaling',[1,1,1]);await page.waitForFunction(()=>Math.abs(window.__qaInspector().width-1.5)<1e-5);
  const temporary=await capture('transfer-scale-temporary-fix');
  vector([temporary.width],[1.5]);vector(temporary.position,fault.position);vector(temporary.orbit,fault.orbit);
  for(const key of ['meshId','geometryId','materialId','vertices','indices','material','camera','near','far'])assert.equal(temporary[key],fault[key],key);
  await page.locator('#qa-hide').click();await wait('inspectorDisposed',true);await item('Scene').waitFor({state:'hidden',timeout:20000});
  const transferClosed=await read();assert.equal(transferClosed.loops,1);assert.equal(transferClosed.sceneDisposals,0);
  await page.waitForFunction(n=>window.__qaInspector().completed>n,transferClosed.completed);
  await page.reload({waitUntil:'load'});await ready();
  const returned=await capture('transfer-scale-fault-after-reload');vector(returned.scaling,[2,1,1]);vector([returned.width],[3]);
  assert.equal(await fs.readFile(worldPath,'utf8'),faultyWorld);
  await page.locator('#qa-dispose').click();await wait('engineDisposals',1);
  await fs.writeFile(worldPath,originalWorld);
  report.transferRepairBuild=npm(['run','build']);
  await restartPreview();await initialCheck();
  const repaired=await capture('transfer-scale-source-repaired');vector([repaired.width],[1.5]);
  await page.reload({waitUntil:'load'});await ready();await initialCheck();
  const persisted=await capture('transfer-scale-repair-after-reload');vector([persisted.width],[1.5]);
  report.scaleTransfer={fault,temporary,returned,repaired,persisted,sourceRestored:(await fs.readFile(worldPath,'utf8'))===originalWorld};
  assert.equal(report.scaleTransfer.sourceRestored,true);
  await page.locator('#qa-dispose').click();await wait('engineDisposals',1);
  assert.deepEqual(report.errors,[]);report.success=true;
 }catch(error){report.success=false;report.failure=String(error);report.stack=error.stack;
  if(page){await page.screenshot({path:path.join(output,'inspector-failure.png')}).catch(()=>{});report.dom=await page.locator('body').innerText().catch(()=>null);report.explorerHtml=await page.locator('[role="treeitem"]').evaluateAll(nodes=>nodes.map(el=>el.outerHTML.slice(0,12000))).catch(()=>null);report.controls=await page.locator('input,button,[role="treeitem"]').evaluateAll(nodes=>nodes.map(el=>({tag:el.tagName,role:el.getAttribute('role'),title:el.getAttribute('title'),aria:el.getAttribute('aria-label'),text:el.textContent?.slice(0,200),value:el.value}))).catch(()=>null);}
  throw error;
 }finally{
  checkpoint('cleanup');
  // Persist the test evidence before teardown, even if a cleanup operation fails.
  const reportPath=path.join(output,'inspector.json');
  await fs.writeFile(reportPath,JSON.stringify(report,null,2));
  try{
   try{await browser?.close();}finally{await closePreview();}
  }catch(error){
   report.success=false;report.cleanupFailure=String(error);throw error;
  }finally{
   await fs.writeFile(reportPath,JSON.stringify(report,null,2));
   await fs.rm(root,{recursive:true,force:true});
  }
  checkpoint('cleanup completed');
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
