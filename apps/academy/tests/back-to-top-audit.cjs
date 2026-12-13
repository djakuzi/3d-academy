const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const route='courses/babylon/learn/beginner/beginner-getting-started-first-scene/';
const nativeSelector='.theme-back-to-top-button';
const inlineSelector='[data-academy-back-to-top="inline"]';

async function auditBackToTop(browser,address,output){
  await fs.mkdir(output,{recursive:true});
  const report={sha:process.env.GITHUB_SHA||null,rows:[]};
  const modes=[
    {width:320,height:720,theme:'light',mobile:true},
    {width:320,height:720,theme:'dark',mobile:true},
    {width:390,height:844,theme:'light',mobile:true},
    {width:390,height:844,theme:'dark',mobile:true},
    {width:997,height:900,theme:'light',mobile:false},
    {width:1440,height:1000,theme:'dark',mobile:false}
  ];
  try{
    for(const mode of modes){
      const name=mode.width+'-'+mode.theme;
      const row={...mode};report.rows.push(row);
      const context=await browser.newContext({
        viewport:{width:mode.width,height:mode.height},
        deviceScaleFactor:1,isMobile:mode.mobile,hasTouch:mode.mobile,
        colorScheme:mode.theme,reducedMotion:'reduce'
      });
      const page=await context.newPage();
      const errors=[];page.on('pageerror',error=>errors.push(error.message));
      const capture=async state=>{
        const file=name+'-'+state+'.png';
        await page.screenshot({path:path.join(output,file),animations:'disabled'});
        return file;
      };
      try{
        await context.addInitScript(theme=>localStorage.setItem('theme',theme),mode.theme);
        assert.equal((await page.goto(address+route,{waitUntil:'load',timeout:45000})).status(),200);
        await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,mode.theme);
        await page.evaluate(()=>document.fonts.ready);
        const heading=page.locator('main h1').first();
        await heading.waitFor({state:'visible'});
        const floating=page.locator(nativeSelector);
        const inline=page.locator(inlineSelector);
        assert.equal(await inline.count(),1);
        assert.equal(await page.locator('.pagination-nav').count(),0,'No duplicate lesson paginator');
        if(mode.mobile){
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
          const slider=page.getByRole('region',{name:'Scene Builder',exact:true}).getByRole('slider',{name:'Размер куба',exact:true});
          await slider.waitFor({state:'visible'});
          // Place the range at the bottom of the real viewport, where fixed
          // controls can obscure it. Do not force clicks or modify CSS.
          await slider.evaluate(el=>{
            window.scrollTo({top:scrollY+el.getBoundingClientRect().bottom-innerHeight+20,behavior:'instant'});
          });
          row.hitTest=await slider.evaluate(el=>{
            const r=el.getBoundingClientRect(),y=r.top+r.height/2;
            return {scrollY,top:r.top,bottom:r.bottom,viewportHeight:innerHeight,
              points:[.15,.5,.85].map(fraction=>{
                const x=r.left+r.width*fraction;
                return {x,y,hit:document.elementFromPoint(x,y)===el};
              })};
          });
          assert.ok(row.hitTest.scrollY>0&&row.hitTest.top>=0&&row.hitTest.bottom<=row.hitTest.viewportHeight+1);
          assert.ok(row.hitTest.points.every(point=>point.hit),'A range input is obscured');
          assert.equal(await floating.isVisible(),false,'Floating button must not be visible on mobile');
          row.control=await capture('range-at-bottom');
          const initial=await slider.inputValue(),point=row.hitTest.points.at(-1);
          await page.touchscreen.tap(point.x,point.y);
          await page.waitForFunction(({before})=>{
            const el=document.querySelector('input[type=range][aria-label="Размер куба"]');
            return el&&el.value!==before;
          },{before:initial});
          row.range={before:initial,after:await slider.inputValue()};
          await inline.scrollIntoViewIfNeeded();
          const box=await inline.boundingBox();
          assert.ok(box&&box.width>=43.5&&box.height>=43.5,'Return action must have a touch target');
          assert.equal(await inline.evaluate(el=>getComputedStyle(el.parentElement).position),'static');
          row.footer=await capture('inline-action');
          const url=page.url();
          await inline.tap();
          await page.waitForFunction(()=>scrollY<=1&&document.activeElement===document.querySelector('main h1'));
          assert.equal(page.url(),url,'Return action must not change the route or hash');
          await inline.focus();
          await inline.press('Enter');
          await page.waitForFunction(()=>scrollY<=1&&document.activeElement===document.querySelector('main h1'));
          row.keyboard=true;row.touch=true;
          row.top=await capture('returned-to-heading');
        }else{
          assert.equal(await inline.isVisible(),false);
          await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
          await page.waitForFunction(()=>scrollY>500);
          await page.evaluate(()=>window.scrollBy({top:-200,behavior:'instant'}));
          await floating.waitFor({state:'attached'});
          assert.notEqual(await floating.evaluate(el=>getComputedStyle(el).display),'none','Desktop native return action must be retained');
          row.desktopNative=true;
        }
        assert.deepEqual(errors,[]);
        row.success=true;
      }catch(error){
        row.error=String(error.stack||error);
        try{row.failure=await capture('failure');}catch{}
        throw error;
      }finally{await context.close();}
    }
  }finally{await fs.writeFile(path.join(output,'back-to-top.json'),JSON.stringify(report,null,2)+'\n');}
  assert.equal(report.rows.filter(row=>row.success).length,modes.length);
  console.log('Back-to-top: four mobile hit-test/touch/keyboard cases and two desktop cases passed.');
}
module.exports={auditBackToTop};
