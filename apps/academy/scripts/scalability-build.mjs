import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, cpSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, realpathSync} from 'node:fs';
import {join, relative, resolve, isAbsolute, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {createScalabilityFixture} from './scalability-fixture.mjs';
import {loadRouteManifest, availableSearchIds} from './routes/route-manifest.mjs';
import {inspectBuildRoutes,assertNoProjectAssets} from './routes/check-build-routes.mjs';
import {loadRegisteredCourse} from '../../../courses/load.mjs';
import {createCatalog} from '../../../packages/learning-core/core.mjs';
import {courseSearchPath,readCourseSearchIndex} from '../../../packages/learning-core/search.mjs';
import {publicationErrors, releasePolicy} from './release-gate.mjs';
import {evaluateBudgets} from './scalability-budgets.mjs';
import {publishedLegacyPaths} from './routes/published-legacy-routes.mjs';

const repo = realpathSync(fileURLToPath(new URL('../../../', import.meta.url)));
const app = join(repo,'apps/academy');
const build = join(app,'build');
const runnerTemp = realpathSync(process.env.RUNNER_TEMP || '/');
const sub = relative(runnerTemp,repo);
assert.ok(process.env.RUNNER_TEMP && sub && !isAbsolute(sub) && sub !== '..' && !sub.startsWith('..'+sep));
assert.equal(realpathSync(process.env.F10_ISOLATED_ROOT || '/'),repo,'Run only in isolated exported repository');
assert.ok(!existsSync(join(repo,'.git')), 'Do not mutate a Git checkout');
assert.match(process.env.GITHUB_SHA || '',/^[a-f0-9]{40}$/);
const reportDir = resolve(process.env.F10_REPORT_DIR || join(repo,'f10-report'));
assert.ok(!existsSync(reportDir),'Use a fresh report directory');
mkdirSync(reportDir,{recursive:true});
const report = {schemaVersion:1,sha:process.env.GITHUB_SHA,node:process.version,mode:'isolated-cold-builds',baseline:null,synthetic:null};
function save() {writeFileSync(join(reportDir,'build-metrics.json'),JSON.stringify(report,null,2)+'\n');}
function run(command,args) {
  const start = performance.now();
  const r = spawnSync(command,args,{cwd:app,stdio:'inherit',timeout:20*60*1000});
  if(r.error) throw r.error;
  assert.equal(r.status,0,command+' '+args.join(' ')+' failed');
  return Math.round(performance.now()-start);
}
function walk(dir) {
  return readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
    const p=join(dir,e.name);
    if(e.isDirectory())return walk(p);
    assert.ok(e.isFile(),'Unexpected build entry: '+p);
    return [p];
  });
}
function measureFile(path) {
  const bytes=readFileSync(path);
  return {bytes:bytes.length,gzipBytes:gzipSync(bytes).length,sha256:createHash('sha256').update(bytes).digest('hex')};
}
function buildAndMeasure(expectedLessons,expectedLevels) {
  // Clear only generated build caches in this disposable export; keep the exact locked install.
  for(const path of [build,join(app,'.docusaurus'),join(app,'node_modules','.cache')])rmSync(path,{recursive:true,force:true});
  const validationMs=run('npm',['run','validate:curriculum']);
  run('node',['scripts/curriculum/lesson-links.mjs']);
  const buildMs=run('npm',['run','build']);
  const {manifest,registries}=loadRegisteredCourse('babylon').curriculum;
  const catalog=createCatalog(manifest,registries);
  assert.equal(catalog.readyIds.size,expectedLessons);
  assert.equal(manifest.levels.filter(l=>l.status==='available').length,expectedLevels);
  const routes=loadRouteManifest();
  assert.deepEqual(routes.filter(r=>r.redirectTo).map(r=>r.url).sort(),[...publishedLegacyPaths].sort(),'Historical aliases must remain constant in both builds');
  assertNoProjectAssets(build);
  const checked=inspectBuildRoutes(build,routes);
  assert.deepEqual(checked,{missing:[],unexpected:[],count:routes.length});
  const indexPath=join(build,courseSearchPath('babylon').slice(1));
  const index=JSON.parse(readFileSync(indexPath,'utf8'));
  assert.deepEqual(readCourseSearchIndex(index,'babylon'),index.lessons);
  assert.deepEqual(JSON.parse(readFileSync(join(build,'search-index.json'),'utf8')),{version:1,lessons:index.lessons},'Legacy index must match canonical Babylon index');
  const babylonRoutes=routes.filter(route=>!route.id.startsWith('course:engine:'));
  assert.deepEqual(Object.keys(index.lessons).sort(),availableSearchIds(babylonRoutes));
  const engineRoutes=routes.filter(route=>route.id.startsWith('course:engine:'));
  if(engineRoutes.length){
    const enginePath=join(build,courseSearchPath('engine').slice(1));
    const engine=JSON.parse(readFileSync(enginePath,'utf8'));
    assert.deepEqual(readCourseSearchIndex(engine,'engine'),engine.lessons);
    const engineLessonIds=engineRoutes.filter(route=>route.source?.endsWith('.mdx')).map(route=>route.id.slice('course:engine:lesson:'.length)).sort();
    assert.deepEqual(Object.keys(engine.lessons).sort(),engineLessonIds);
    assert.ok(Object.values(engine.lessons).every(s=>typeof s==='string'&&s.length>0));
  }
  assert.equal(Object.keys(index.lessons).length,expectedLessons);
  assert.ok(Object.values(index.lessons).every(s=>typeof s==='string'&&s.length>0));
  const browserReport=join(reportDir,expectedLessons===72?'browser-baseline.json':'browser-synthetic.json');
  const browserResult=spawnSync(process.execPath,['tests/scalability-browser.cjs'],{
    cwd:app,stdio:'inherit',timeout:10*60*1000,
    env:{...process.env,F10_BUILD_DIR:build,F10_BROWSER_REPORT:browserReport,F10_EXPECTED_LESSONS:String(expectedLessons)}
  });
  if(browserResult.error)throw browserResult.error;
  assert.equal(browserResult.status,0,'Scalability browser audit failed');
  const browserEvidence=JSON.parse(readFileSync(browserReport,'utf8'));
  assert.equal(browserEvidence.success,true);
  assert.equal(browserEvidence.lessons,expectedLessons);
  const files=walk(build);
  const scripts=files.filter(p=>p.endsWith('.js'));
  return {levels:expectedLevels,lessons:expectedLessons,routeCount:routes.length,validationMs,buildMs,
    fileCount:files.length,buildBytes:files.reduce((sum,p)=>sum+statSync(p).size,0),
    javascript:{files:scripts.length,bytes:scripts.reduce((sum,p)=>sum+statSync(p).size,0),
      gzipBytes:scripts.reduce((sum,p)=>sum+gzipSync(readFileSync(p)).length,0)},
    learnerSearch:measureFile(indexPath),
    catalogSnapshot:measureFile(join(app,'src/curriculum/generated/courses/babylon.json'))};
}
let fixture;
try {
  // Only this disposable, non-Git export is modified. Always deny publication here,
  // even when the canonical Foundation policy has already been approved.
  assert.equal(typeof releasePolicy.publicationApproved,'boolean');
  const isolatedPolicy={...releasePolicy,publicationApproved:false};
  const policyPath=join(app,'release/manifest.json');
  writeFileSync(policyPath,JSON.stringify(isolatedPolicy,null,2)+'\n');
  assert.equal(JSON.parse(readFileSync(policyPath,'utf8')).publicationApproved,false);
  report.sourcePublicationApproved=releasePolicy.publicationApproved;
  report.installMs=run('npm',['ci']);
  report.baseline=buildAndMeasure(72,1);
  save();
  fixture=createScalabilityFixture();
  const backup=join(repo,'curriculum-baseline-f10');
  renameSync(join(repo,'courses/babylon/curriculum'),backup);
  cpSync(fixture.root,join(repo,'courses/babylon/curriculum'),{recursive:true,errorOnExist:true,force:false});
  // Ensure the same real release policy rejects the synthetic six-level curriculum.
  const scaled=[loadRegisteredCourse('babylon')];
  const blocked=publicationErrors(scaled,isolatedPolicy);
  assert.ok(blocked.some(e=>e.includes('Available level outside release scope')));
  assert.ok(blocked.some(e=>e.includes('Publication not approved')));
  const approvedScope=publicationErrors(scaled,{...releasePolicy,publicationApproved:true});
  assert.ok(approvedScope.some(e=>e.includes('Available level outside release scope')));
  assert.ok(!approvedScope.some(e=>e.includes('Publication not approved')));
  report.synthetic=buildAndMeasure(572,6);
  // 500 new canonical lessons + five catalogs; the 77 historical aliases do not grow.
  assert.equal(report.synthetic.routeCount,report.baseline.routeCount+505);
  report.ratios={buildTime:report.synthetic.buildMs/report.baseline.buildMs,
    searchGzip:report.synthetic.learnerSearch.gzipBytes/report.baseline.learnerSearch.gzipBytes,
    totalBuild:report.synthetic.buildBytes/report.baseline.buildBytes};
  report.publicationBlocked=true;
  report.success=true;
  const baselineBrowser=JSON.parse(readFileSync(join(reportDir,'browser-baseline.json'),'utf8'));
  const syntheticBrowser=JSON.parse(readFileSync(join(reportDir,'browser-synthetic.json'),'utf8'));
  const budgets=evaluateBudgets(report,baselineBrowser,syntheticBrowser);
  writeFileSync(join(reportDir,'budget-results.json'),JSON.stringify(budgets,null,2)+'\n');
  report.budgetsPassed=budgets.success;
  // Preserve actual measured values in the job log as well as the artifact.
  for(const [name,evidence] of [['baseline',baselineBrowser],['synthetic',syntheticBrowser]]){
   for(const sample of evidence.initial)console.log('F10 initial '+name+' '+sample.mode+'/'+sample.page+' '+JSON.stringify({readyMs:sample.readyMs,gzipBytes:sample.javascript.gzipBytes,files:sample.javascript.files}));
  }
  for(const check of budgets.checks.filter(c=>!c.pass))console.error('F10 failed check '+JSON.stringify(check));
  assert.ok(budgets.success,'F10 budgets failed: '+budgets.checks.filter(c=>!c.pass).map(c=>c.id).join(', '));
} catch(error) {
  report.success=false;
  report.error=String(error.stack || error);
  throw error;
} finally {
  if(fixture)rmSync(fixture.workspace,{recursive:true,force:true});
  save();
}
