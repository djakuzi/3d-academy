import test from 'node:test';
import assert from 'node:assert/strict';
import review from '../tests/review-independent-outpost.cjs';
const {evaluateReview}=review;
const sha='a'.repeat(40),other='b'.repeat(40),hasFile=()=>true;
test('missing runtime evidence cannot pass',()=>{
 const r=evaluateReview({report:{sha,cases:[]},expectedSha:sha,hasFile});
 assert.equal(r.score,0);assert.equal(r.accepted,false);assert.equal(r.technicalGate,false);
});
test('mismatched SHA cannot be evidence',()=>{
 const r=evaluateReview({report:{sha:other,cases:[{id:'independent-lunar-outpost',errors:[]}]},expectedSha:sha,hasFile});
 assert.equal(r.gates.find(g=>g.id==='identity').status,'unverified');assert.equal(r.accepted,false);
});
test('perfect self-ratings without runtime remain partial',()=>{
 const criteria=Object.fromEntries(['geometry','transforms','camera','light','material','lifecycle','diagnostics'].map(id=>[id,{rating:2,fact:'Claim',files:['proof'],recheck:'Claim'}]));
 const r=evaluateReview({report:{sha,cases:[]},expectedSha:sha,manifest:{sha,reviewer:'Reviewer',criteria},hasFile});
 assert.equal(r.score,50);assert.equal(r.numericThreshold,false);assert.equal(r.accepted,false);
});
test('missing files or stale review have no credit',()=>{
 const manifest={sha,reviewer:'Reviewer',criteria:{geometry:{rating:2,fact:'Claim',files:['missing'],recheck:'Claim'}}};
 assert.equal(evaluateReview({report:{sha,cases:[]},expectedSha:sha,manifest,hasFile:()=>false}).score,0);
 assert.equal(evaluateReview({report:{sha,cases:[]},expectedSha:sha,manifest:{...manifest,sha:other},hasFile}).score,0);
});
test('failed case cannot satisfy production',()=>{
 const row={id:'independent-lunar-outpost',failed:true,errors:[],buildFiles:['index.js'],productionBuild:'ok',cleanInstall:'ok',sourceArtifact:'source'};
 const r=evaluateReview({report:{sha,typechecked:[row.id],cases:[row]},expectedSha:sha,hasFile});
 assert.equal(r.gates.find(g=>g.id==='production').status,'unverified');assert.equal(r.accepted,false);
});

// Synthetic unit fixture: a passing test does NOT prove Babylon runtime or
// existence of an actual reviewer manifest.
function completeFixture(){
 const id='independent-lunar-outpost',source=id+'-source',file=state=>id+'-'+state+'.png';
 const cleanup={disposed:true,sceneDisposals:1,engineDisposals:1,loops:0};
 const views=['overview','facade','above'].map(name=>({name,file:file(name),state:{materials:[{alpha:.5,emissive:[0,0,0]},{alpha:1,emissive:[1,0,0]}]}}));
 const door=['closed','half','open','open-above'].map((name,i)=>({file:file('door-'+name),state:{pivot:{angle:[0,Math.PI/4,Math.PI/2,Math.PI/2][i],apertureHit:i===0?'door':'habitat-back'}}}));
 const transitions=[
  ['night',true,false,true,false],['door',true,true,true,false],['beacon',true,true,false,false],['wire',true,true,false,true],
  ['night',false,true,false,true],['door',false,false,false,true],['beacon',false,false,true,true],['wire',false,false,true,false]
 ];
 const cycle=transitions.map(([button,night,open,lit,wire])=>({button,state:{identities:true,sceneCount:1,meshCount:23,loops:1,lights:{same:true,spot:night?2:0},ui:{night,open,lit,wire}}}));
 const names=['overview','facade','above','overview-restored','facade-restored','above-restored','door-closed','door-half','door-open','door-open-above','resized','reopened','wrong-pivot','correct-pivot','dev','empty-bootstrap','empty-bootstrap-resized',...transitions.map(([button],i)=>'cycle-'+(i+1)+'-'+button)];
 const row={id,errors:[],files:names.map(name=>({file:file(name)})),buildFiles:['index.js'],cleanInstall:'synthetic install log',productionBuild:'synthetic build log',sourceArtifact:source,
  devEvidence:{success:true,errors:[],state:{meshCount:23,loops:1},cleanup,file:file('dev')},
  bootstrapEvidence:{success:true,errors:[],meshCount:0,initial:{loops:1},resized:{meshCount:0},cleanup,after:cleanup,file:file('empty-bootstrap'),resizeFile:file('empty-bootstrap-resized')},
  disposeEvidence:{before:{disposeCalls:0,cleanupRuns:0,renderEntries:12,resizeCalls:2,ownEvents:40},first:{...cleanup,disposeCalls:1,cleanupRuns:1,renderEntries:12,completed:12,resizeCalls:2,ownEvents:40},closed:{...cleanup,disposeCalls:2,cleanupRuns:1,renderEntries:12,completed:12,resizeCalls:2,ownEvents:40},after:{...cleanup,disposeCalls:2,cleanupRuns:1,renderEntries:12,completed:12,resizeCalls:2,ownEvents:40},directCalls:2,postCleanupFrames:2},
  outpost:{views,door,cycles:Array.from({length:5},()=>JSON.parse(JSON.stringify(cycle))),resize:[{file:file('resized'),before:{buffer:[1000,800]},after:{buffer:[820,650]}}],
   reopen:{file:file('reopened'),pagehide:cleanup},diagnosis:{files:[file('wrong-pivot'),file('correct-pivot')],measurement:{wrong:true},recheck:{wrong:false}},metrics:[{fps:59.9},{fps:60},{fps:60.1}]}
 };
 const available=new Set([...row.files.map(x=>x.file),...['package.json','package-lock.json','tsconfig.json','index.html','README.md','src/plan.ts','src/main.ts','src/world.ts','src/geometry.ts','src/materials.ts','src/view.ts','bootstrap.html','src/bootstrap.ts','src/bootstrap-world.ts','outpost-build-report.json'].map(n=>source+'/'+n)]);
 const manifest={sha,reviewer:'Synthetic unit fixture',criteria:Object.fromEntries(['geometry','transforms','camera','light','material','lifecycle','diagnostics'].map(k=>[k,{rating:2,fact:'Synthetic fact',files:[file('overview')],recheck:'Synthetic recheck'}])),
  visual:Object.fromEntries(Object.entries(review.visualFrames).map(([k,states])=>[k,{status:'confirmed',observation:'Synthetic observation',files:states.map(file)}]))};
 return {report:{sha,typechecked:[id],cases:[row]},expectedSha:sha,manifest,hasFile:name=>available.has(name),available,row,file};
}
test('synthetic full contract passes all three gates',()=>{
 const r=evaluateReview(completeFixture());
 assert.equal(r.score,100);assert.equal(r.numericThreshold,true);assert.equal(r.technicalGate,true);assert.equal(r.evidenceGate,true);assert.equal(r.accepted,true);
});
test('synthetic full score cannot compensate for missing technical gate',()=>{
 const f=completeFixture();f.row.outpost.cycles[4].pop();const r=evaluateReview(f);
 assert.equal(r.technicalGate,false);assert.equal(r.accepted,false);
});
test('generic overview cannot replace paired visual evidence',()=>{
 const f=completeFixture();f.manifest.visual.door.files=[f.file('overview')];const r=evaluateReview(f);
 assert.equal(r.score,100);assert.equal(r.technicalGate,true);assert.equal(r.evidenceGate,false);assert.equal(r.accepted,false);
});
test('missing beacon-off PNG prevents acceptance',()=>{
 const f=completeFixture();f.available.delete(f.file('cycle-3-beacon'));const r=evaluateReview(f);
 assert.equal(r.visual.find(v=>v.id==='beacon').confirmed,false);assert.equal(r.accepted,false);
});
test('dev and empty bootstrap cannot be inferred from production',()=>{
 for(const key of ['devEvidence','bootstrapEvidence']){
  const f=completeFixture();delete f.row[key];const r=evaluateReview(f);assert.equal(r.technicalGate,false);assert.equal(r.accepted,false);
 }
});

test('cleanup gate requires actual repeated function calls and callback entry evidence',()=>{
 for(const mutate of [
  e=>{delete e.first;},
  e=>{e.directCalls=1;},
  e=>{e.closed.cleanupRuns=2;},
  e=>{e.after.renderEntries++;},
  e=>{e.after.resizeCalls++;},
  e=>{e.after.ownEvents++;},
  e=>{e.postCleanupFrames=0;}
 ]){
  const f=completeFixture();mutate(f.row.disposeEvidence);
  const r=evaluateReview(f);assert.equal(r.gates.find(g=>g.id==='lifecycle').status,'unverified');assert.equal(r.accepted,false);
 }
});

// A report must describe the real sequence, not merely contain forty rows.
test('cycle evidence rejects duplicate states, wrong actions and failed independent transitions',()=>{
 for(const mutate of [
  f=>{const c=f.row.outpost.cycles[0];c[1]=JSON.parse(JSON.stringify(c[0]));},
  f=>{f.row.outpost.cycles[2][4].button='wrong';},
  f=>{f.row.outpost.cycles[2][1].state.ui.open=false;},
  f=>{f.row.outpost.cycles[1][2].state.ui.lit=true;},
  f=>{f.row.outpost.cycles[4][3].state.ui.wire=false;},
  f=>{f.row.outpost.cycles[4][4].state.lights.spot=2;}
 ]){
  const f=completeFixture();mutate(f);const r=evaluateReview(f);
  assert.equal(r.gates.find(g=>g.id==='cycles').status,'unverified');assert.equal(r.technicalGate,false);assert.equal(r.accepted,false);
 }
});
test('production evidence rejects empty or whitespace-only build logs',()=>{
 for(const key of ['cleanInstall','productionBuild'])for(const value of ['', ' \n ']){
  const f=completeFixture();f.row[key]=value;const r=evaluateReview(f);
  assert.equal(r.gates.find(g=>g.id==='production').status,'unverified');assert.equal(r.accepted,false);
 }
});
test('named camera and door records cannot reuse unrelated frames',()=>{
 for(const [mutate,key] of [
  [f=>{f.row.outpost.views[1].file=f.row.outpost.views[0].file;},'camera'],
  [f=>{f.row.outpost.door[2].file=f.row.outpost.door[0].file;},'pivot'],
  [f=>{f.row.outpost.door[3].state.pivot.angle=0;},'pivot'],
  [f=>{f.row.outpost.door[3].state.pivot.apertureHit='door';},'pivot']
 ]){
  const f=completeFixture();mutate(f);const r=evaluateReview(f);
  assert.equal(r.gates.find(g=>g.id===key).status,'unverified');assert.equal(r.accepted,false);
 }
});
