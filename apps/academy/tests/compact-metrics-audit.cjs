const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const cases=[
 {id:'camera',suffix:'cameras-fov',name:'Camera Simulator',count:6},
 {id:'material',suffix:'materials-diffuse',name:'Material Studio',count:6},
 {id:'relay',suffix:'practice-reproduce',name:'Relay Workshop',count:4}
];
const modes=[
 {width:320,height:720,theme:'light',mobile:true},
 {width:320,height:720,theme:'dark',mobile:true},
 {width:390,height:844,theme:'light',mobile:true},
 {width:390,height:844,theme:'dark',mobile:true},
 {width:1440,height:1000,theme:'light',mobile:false},
 {width:1440,height:1000,theme:'dark',mobile:false}
];
async function auditCompactMetrics(browser,address,output){
 await fs.mkdir(output,{recursive:true});
 const report={sha:process.env.GITHUB_SHA||null,rows:[]};
 try{
  for(const mode of modes){
   const context=await browser.newContext({viewport:{width:mode.width,height:mode.height},deviceScaleFactor:1,isMobile:mode.mobile,hasTouch:mode.mobile,colorScheme:mode.theme,reducedMotion:'reduce'});
   await context.addInitScript(theme=>localStorage.setItem('theme',theme),mode.theme);
   const page=await context.newPage();let errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   try{
    for(const entry of cases){
     errors=[];
     const row={...mode,case:entry.id};report.rows.push(row);
     const prefix=mode.width+'-'+mode.theme+'-'+entry.id;
     try{
      assert.equal((await page.goto(address+'courses/babylon/learn/beginner/beginner-'+entry.suffix+'/',{waitUntil:'load',timeout:45000})).status(),200);
      await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,mode.theme);
      await page.evaluate(()=>document.fonts.ready);
      const lab=page.getByRole('region',{name:entry.name,exact:true});
      await lab.waitFor({state:'visible'});
      assert.equal(await lab.getAttribute('data-lab-layout'),'compact-metrics');
      assert.equal(await lab.locator('.lab-canvas').count(),0,'No GPU startup for readout checks');
      const cards=lab.locator('.academy-stat-grid > div');
      assert.equal(await cards.count(),entry.count,'All numeric readouts must remain present');
      row.layout=await lab.evaluate(el=>{
       const bounds=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
       const detail=node=>({text:node.textContent.trim(),...bounds(node),overflow:node.scrollWidth>node.clientWidth+1,visible:getComputedStyle(node).visibility==='visible',font:parseFloat(getComputedStyle(node).fontSize)});
       const groups=[...el.querySelectorAll('.academy-stat-grid')];
       return {height:bounds(el).height,readoutHeight:groups.reduce((sum,node)=>sum+bounds(node).height,0),
        overflow:document.documentElement.scrollWidth>innerWidth+1,
        controls:[...el.querySelectorAll('.lab-controls input[type=range]')].map(node=>bounds(node).height),
        cards:groups.flatMap(group=>[...group.children].map(card=>{
         const value=card.querySelector(':scope > strong'),label=card.querySelector(':scope > span');
         return {display:getComputedStyle(card).display,...bounds(card),value:detail(value),label:detail(label)};
        }))};
      });
      assert.equal(row.layout.overflow,false);
      assert.equal(row.layout.cards.length,entry.count);
      for(const card of row.layout.cards){
       assert.ok(card.width>0&&card.height>0);
       for(const part of [card.value,card.label]){
        assert.ok(part.text&&part.visible&&part.width>0&&part.height>0&&!part.overflow,'A readout is clipped or missing: '+part.text);
        assert.ok(part.left>=card.left-1&&part.right<=card.right+1&&part.top>=card.top-1&&part.bottom<=card.bottom+1,'Readout outside card');
       }
       if(mode.mobile){
        assert.equal(card.display,'grid');
        assert.ok(card.value.right<=card.label.left+1,'Metric value overlaps its description');
        assert.ok(card.value.font>=16&&card.label.font>=14,'Keep readable numeric values and labels');
       }else{
        assert.equal(card.display,'block','Desktop readout layout must remain unchanged');
       }
      }
      assert.ok(row.layout.controls.length>0);
      if(mode.mobile)assert.ok(row.layout.controls.every(height=>height>=43.5),'Preserve 44px range controls');
      const group=lab.locator('.academy-stat-grid').first();
      await group.evaluate(el=>{
       const nav=document.querySelector('.navbar');
       window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-Math.max(0,nav?.getBoundingClientRect().bottom||0)-12,behavior:'instant'});
      });
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      row.file=prefix+'-readouts.png';
      await page.screenshot({path:path.join(output,row.file),animations:'disabled'});
      assert.deepEqual(errors,[]);
      row.success=true;
     }catch(error){
      row.error=String(error.stack||error);
      try{row.failure=prefix+'-failure.png';await page.screenshot({path:path.join(output,row.failure)});}catch{}
      throw error;
     }
    }
   }finally{await context.close();}
  }
 }finally{await fs.writeFile(path.join(output,'compact-metrics.json'),JSON.stringify(report,null,2)+'\n');}
 assert.equal(report.rows.filter(row=>row.success).length,cases.length*modes.length);
 console.log('Compact laboratory metrics: '+report.rows.length+' layout cases passed.');
}
module.exports={auditCompactMetrics};
