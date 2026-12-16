// Smoke-test the actual production build after removing all audit instrumentation.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {execFileSync}=require('node:child_process');

async function auditCleanOutpost({browser,preview,dir,row,c,data,output,identity,sample,bg}){
 const cleanDir=path.join(path.dirname(dir),'independent-outpost-clean');
 const sourceDir=path.join(output,'independent-outpost-clean-source');
 const evidence=row.cleanBuild={sha:identity.sha,source:'independent-outpost-clean-source',errors:[],states:[],success:false};
 const sources={'main.ts':c.clean.main,...c.clean.sources,'style.css':data.css};
 for(const [name,content] of Object.entries(sources)){
  assert.doesNotMatch(content,/__qa|qa-outpost-pagehide|ownEvents|renderEntries|wrongPivot|restorePivot/,'Audit-only source in '+name);
 }
 assert.doesNotMatch(c.clean.html,/qa-|Wrong pivot|Restore pivot|Door 45/);
 await fs.mkdir(path.join(cleanDir,'src'),{recursive:true});
 for(const [name,content] of Object.entries(sources))await fs.writeFile(path.join(cleanDir,'src',name),content);
 for(const name of ['package.json','package-lock.json','tsconfig.json'])await fs.copyFile(path.join(dir,name),path.join(cleanDir,name));
 await fs.writeFile(path.join(cleanDir,'index.html'),c.clean.html);
 await fs.writeFile(path.join(cleanDir,'README.md'),'# Independent Lunar Outpost — clean build\n\nRun npm ci, npm run dev, npm run build, npm run preview. Use Overview, Facade, Above, Day / Night, Door, Beacon and Wireframe. Dispose releases the application; reload starts again. No diagnostic globals or counters are needed. Wireframe uses a temporary emissive tint for legibility and restores original emission when disabled.\n');
 await fs.mkdir(sourceDir,{recursive:true});
 for(const name of ['src','index.html','README.md','package.json','package-lock.json','tsconfig.json'])await fs.cp(path.join(cleanDir,name),path.join(sourceDir,name),{recursive:true});
 evidence.install=execFileSync('npm',['ci'],{cwd:cleanDir,encoding:'utf8',timeout:300000,maxBuffer:16*1024*1024});
 evidence.build=execFileSync('npm',['run','build'],{cwd:cleanDir,encoding:'utf8',timeout:300000,maxBuffer:16*1024*1024});
 evidence.buildFiles=(await fs.readdir(path.join(cleanDir,'dist','assets'))).filter(name=>name.endsWith('.js'));assert.ok(evidence.buildFiles.length);
 let server,page;
 try{
  server=await preview({root:cleanDir,configFile:false,preview:{host:'127.0.0.1',port:0,strictPort:true}});
  page=await browser.newPage({viewport:{width:1000,height:800}});
  page.on('pageerror',error=>evidence.errors.push(error.message));page.on('console',message=>{if(message.type()==='error')evidence.errors.push(message.text());});
  await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
  assert.equal((await page.goto(url,{waitUntil:'load'})).status(),200);
  const canvas=page.locator('#renderCanvas');await canvas.waitFor();
  const click=id=>page.locator('#'+id).click();
  async function capture(name){
   const file='independent-outpost-clean-'+name+'.png';let previous,shot;
   // Compare rendered output instead of adding a read-only probe to clean code.
   for(let i=0;i<60;i++){
    await page.waitForTimeout(200);shot=await sample(page,canvas,file,bg);
    const bytes=await fs.readFile(path.join(output,file));
    if(shot.foreground>50&&shot.colors>5&&previous?.equals(bytes)){
     const dimensions=await canvas.evaluate(el=>({css:[el.clientWidth,el.clientHeight],buffer:[el.width,el.height]}));
     const auditGlobals=await page.evaluate(()=>Object.keys(window).filter(key=>key.startsWith('__qa')));
     assert.deepEqual(auditGlobals,[]);
     const record={name,...shot,dimensions};evidence.states.push(record);row.files.push(shot);return {record,bytes};
    }
    previous=bytes;
   }
   throw new Error('No stable rendered frame for clean '+name);
  }
  const initial=await capture('overview');
  await click('facade');const facade=await capture('facade');assert.notDeepEqual(facade.bytes,initial.bytes);
  await click('door');const opened=await capture('door-open');assert.notDeepEqual(opened.bytes,facade.bytes);
  await click('door');const closed=await capture('door-restored');assert.deepEqual(closed.bytes,facade.bytes);
  await click('above');await capture('above');await click('overview');await click('night');
  const night=await capture('night');assert.notDeepEqual(night.bytes,initial.bytes);
  await click('wire');const wire=await capture('night-wire');assert.notDeepEqual(wire.bytes,night.bytes);
  await click('wire');assert.deepEqual((await capture('night-solid-restored')).bytes,night.bytes);
  await click('beacon');const off=await capture('beacon-off');assert.notDeepEqual(off.bytes,night.bytes);
  await click('beacon');await click('night');assert.deepEqual((await capture('day-restored')).bytes,initial.bytes);
  await page.setViewportSize({width:820,height:650});const resized=await capture('resized');assert.notDeepEqual(resized.record.dimensions.css,initial.record.dimensions.css);assert.deepEqual(resized.record.dimensions.css,resized.record.dimensions.buffer);
  await page.reload({waitUntil:'load'});assert.deepEqual((await capture('reopened')).bytes,resized.bytes);
  await click('close');await click('night');await page.evaluate(()=>window.dispatchEvent(new Event('resize')));await page.waitForTimeout(300);
  assert.deepEqual(evidence.errors,[]);evidence.success=true;
 }finally{await page?.close();if(server)await new Promise(resolve=>server.httpServer.close(resolve));await fs.writeFile(path.join(sourceDir,'clean-build-report.json'),JSON.stringify(evidence,null,2));}
}
module.exports={auditCleanOutpost};
