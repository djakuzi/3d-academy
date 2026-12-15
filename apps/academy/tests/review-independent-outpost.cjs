// Offline gate: self-rating cannot replace actual runtime and visual evidence.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const criteria=[['geometry',20,true],['transforms',15,true],['camera',15,true],['light',10,false],['material',10,false],['lifecycle',20,true],['diagnostics',10,true]];
const lifeOK=l=>l?.disposed===true&&l.sceneDisposals===1&&l.engineDisposals===1&&l.loops===0;
const present=a=>Array.isArray(a)&&a.length>0;
const nonblank=value=>typeof value==='string'&&value.trim().length>0;
const transitions=[
 ['night',true,false,true,false],['door',true,true,true,false],
 ['beacon',true,true,false,false],['wire',true,true,false,true],
 ['night',false,true,false,true],['door',false,false,false,true],
 ['beacon',false,false,true,true],['wire',false,false,true,false]
];
const directCleanupOK=e=>e?.directCalls===2&&e.postCleanupFrames>=2&&e.before?.disposeCalls===0&&e.before.cleanupRuns===0&&e.before.renderEntries>0&&e.before.resizeCalls>0&&e.before.ownEvents>0&&lifeOK(e.first)&&lifeOK(e.closed)&&e.first.disposeCalls===1&&e.first.cleanupRuns===1&&e.closed.disposeCalls===2&&e.closed.cleanupRuns===1&&['renderEntries','resizeCalls','ownEvents','completed','cleanupRuns','sceneDisposals','engineDisposals','loops','disposed'].every(k=>e.first[k]===e.closed[k])&&['renderEntries','resizeCalls','ownEvents','completed'].every(k=>Number.isFinite(e.closed[k]))&&JSON.stringify(e.closed)===JSON.stringify(e.after);
// Match evidence to exact runtime states, not one generic overview.
const visualFrames={
 overview:['overview'],facade:['facade'],above:['above'],
 door:['door-closed','door-open','door-open-above'],
 dayNight:['overview','cycle-1-night'],
 wireframe:['cycle-7-beacon','cycle-8-wire'],
 beacon:['cycle-2-door','cycle-3-beacon'],alpha:['facade']
};
function evaluateReview({report,expectedSha,manifest,hasFile}){
 if(!/^[0-9a-f]{40}$/.test(expectedSha||''))throw Error('Expected exact commit SHA');
 const identity=report?.sha===expectedSha;
 const row=identity?report?.cases?.find(c=>c.id==='independent-lunar-outpost'):undefined;
 const o=row?.outpost,files=new Set(row?.files?.map(f=>f.file)||[]);
 const proof=f=>typeof f==='string'&&files.has(f)&&hasFile(f),frame=r=>proof(r?.file);
 const cycles=o?.cycles||[],steps=cycles.flat(),views=o?.views||[],door=o?.door||[],metrics=o?.metrics||[];
 const allStates=Array.isArray(cycles)&&cycles.length===5&&cycles.every(c=>Array.isArray(c)&&c.length===transitions.length&&c.every((x,i)=>{
  const [button,night,open,lit,wire]=transitions[i],s=x?.state;
  return x?.button===button&&s?.identities===true&&s.sceneCount===1&&s.meshCount===23&&s.loops===1&&s.lights?.same===true&&
   s.ui?.night===night&&s.ui.open===open&&s.ui.lit===lit&&s.ui.wire===wire&&
   Number.isFinite(s.lights.spot)&&(night?s.lights.spot>0:s.lights.spot===0);
 }));
 const namedFrame=(record,name)=>record?.file===row?.id+'-'+name+'.png'&&frame(record);
 const viewFrames=views.length===3&&['overview','facade','above'].every(name=>views.filter(v=>v?.name===name&&namedFrame(v,name)).length===1);
 const runtime=!!row&&row.failed!==true&&Array.isArray(row.errors)&&row.errors.length===0&&report.typechecked?.includes(row.id)===true&&present(row.buildFiles);
 const source=row?.sourceArtifact;
 const sourceOK=typeof source==='string'&&['package.json','package-lock.json','tsconfig.json','index.html','README.md','src/plan.ts','src/main.ts','src/world.ts','src/geometry.ts','src/materials.ts','src/view.ts','bootstrap.html','src/bootstrap.ts','src/bootstrap-world.ts','outpost-build-report.json'].every(f=>hasFile(source+'/'+f));
 const checks={
  identity,
  production:runtime&&nonblank(row.cleanInstall)&&nonblank(row.productionBuild)&&sourceOK,
  dev:runtime&&row.devEvidence?.success===true&&row.devEvidence?.errors?.length===0&&row.devEvidence?.state?.meshCount===23&&row.devEvidence?.state?.loops===1&&lifeOK(row.devEvidence?.cleanup)&&proof(row.devEvidence?.file),
  emptyBootstrap:runtime&&row.bootstrapEvidence?.success===true&&row.bootstrapEvidence?.errors?.length===0&&row.bootstrapEvidence?.meshCount===0&&row.bootstrapEvidence?.initial?.loops===1&&row.bootstrapEvidence?.resized?.meshCount===0&&proof(row.bootstrapEvidence?.file)&&proof(row.bootstrapEvidence?.resizeFile)&&lifeOK(row.bootstrapEvidence?.cleanup)&&JSON.stringify(row.bootstrapEvidence.cleanup)===JSON.stringify(row.bootstrapEvidence.after),
  geometry:runtime&&allStates&&viewFrames,
  pivot:runtime&&door.length===4&&['door-closed','door-half','door-open','door-open-above'].every((name,i)=>namedFrame(door[i],name))&&door[0].state?.pivot?.apertureHit==='door'&&door[2].state?.pivot?.apertureHit==='habitat-back'&&door[3].state?.pivot?.apertureHit==='habitat-back'&&door.every((v,i)=>Math.abs(v.state?.pivot?.angle-[0,Math.PI/4,Math.PI/2,Math.PI/2][i])<1e-5),
  camera:runtime&&viewFrames&&['above','facade','overview'].every(n=>proof(row.id+'-'+n+'-restored.png')),
  lighting:runtime&&allStates&&steps.some(v=>v.state?.ui?.night&&v.state.lights.spot>0)&&steps.some(v=>!v.state?.ui?.night&&v.state.lights.spot===0),
  materials:runtime&&allStates&&steps.some(v=>v.state?.ui?.wire)&&steps.some(v=>!v.state?.ui?.lit)&&views[0]?.state?.materials?.some(m=>m.alpha>0&&m.alpha<1)&&views[0]?.state?.materials?.some(m=>m.emissive?.some(x=>x>0)),
  cycles:runtime&&allStates,
  lifecycle:runtime&&allStates&&present(o?.resize)&&o.resize.every(v=>proof(v.file)&&v.before?.buffer?.[0]!==v.after?.buffer?.[0])&&frame(o.reopen)&&lifeOK(o.reopen?.pagehide)&&directCleanupOK(row.disposeEvidence),
  diagnostics:runtime&&o?.diagnosis?.files?.length===2&&o.diagnosis.files.every(proof)&&!!o.diagnosis.measurement&&!!o.diagnosis.recheck&&metrics.length>=3&&metrics.every(m=>Number.isFinite(m.fps)&&m.fps>0)
 };
 const requirements={geometry:['geometry'],transforms:['pivot'],camera:['camera'],light:['lighting'],material:['materials'],lifecycle:['production','dev','emptyBootstrap','cycles','lifecycle'],diagnostics:['diagnostics']};
 const reviewIdentity=manifest?.sha===expectedSha&&typeof manifest?.reviewer==='string'&&manifest.reviewer.trim().length>0;
 const ratings=criteria.map(([id,points,critical])=>{
  const item=reviewIdentity?manifest.criteria?.[id]:undefined;
  const technical=requirements[id].every(key=>checks[key]===true);
  const valid=!!(item&&[0,1,2].includes(item.rating)&&typeof item.fact==='string'&&item.fact.trim()&&present(item.files)&&item.files.every(hasFile)&&typeof item.recheck==='string'&&item.recheck.trim());
  return {id,points,critical,rating:valid?Math.min(item.rating,technical?2:1):0,technical,reviewed:valid};
 });
 const score=ratings.reduce((sum,r)=>sum+r.points*r.rating/2,0),numeric=score>=80&&ratings.filter(r=>r.critical).every(r=>r.rating===2);
 const visual=Object.entries(visualFrames).map(([id,states])=>{
  const v=reviewIdentity?manifest.visual?.[id]:undefined;
  const required=states.map(state=>'independent-lunar-outpost-'+state+'.png');
  const matched=present(v?.files)&&required.every(file=>v.files.includes(file)&&proof(file));
  return {id,required,confirmed:!!(v?.status==='confirmed'&&typeof v.observation==='string'&&v.observation.trim()&&matched&&v.files.every(proof))};
 });
 const technical=Object.values(checks).every(v=>v===true),evidence=!!reviewIdentity&&ratings.every(r=>r.reviewed)&&visual.every(v=>v.confirmed);
 return {sha:expectedSha,artifactSha:report?.sha??null,score,numericThreshold:numeric,technicalGate:technical,evidenceGate:evidence,accepted:numeric&&technical&&evidence,ratings,gates:Object.entries(checks).map(([id,ok])=>({id,status:ok?'confirmed':'unverified'})),visual};
}
function reviewDirectory(directory,expectedSha,manifestPath){
 const root=fs.realpathSync(directory),report=JSON.parse(fs.readFileSync(path.join(root,'getting-started.json'),'utf8'));
 const manifest=manifestPath?JSON.parse(fs.readFileSync(manifestPath,'utf8')):null,evidence={};
 const hasFile=name=>{
  if(typeof name!=='string'||path.isAbsolute(name))return false;
  const file=path.resolve(root,name);if(!file.startsWith(root+path.sep))return false;
  try{const real=fs.realpathSync(file);if(!real.startsWith(root+path.sep)||!fs.statSync(real).isFile()||fs.statSync(real).size===0)return false;
   evidence[name]=crypto.createHash('sha256').update(fs.readFileSync(real)).digest('hex');return true;
  }catch{return false;}
 };
 return {...evaluateReview({report,expectedSha,manifest,hasFile}),evidenceSha256:evidence};
}
module.exports={evaluateReview,reviewDirectory,visualFrames};
if(require.main===module){
 const [directory,sha,manifest]=process.argv.slice(2);
 if(!directory||!sha){console.error('Usage: node review-independent-outpost.cjs QA_DIR EXPECTED_SHA [review-manifest.json]');process.exitCode=2;}
 else try{const result=reviewDirectory(directory,sha,manifest);console.log(JSON.stringify(result,null,2));if(!result.accepted)process.exitCode=1;}catch(error){console.error(error);process.exitCode=2;}
}
