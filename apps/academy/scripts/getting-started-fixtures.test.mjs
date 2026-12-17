import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import fixtures from '../tests/getting-started-fixtures.cjs';

test('Getting Started fixture generator follows current MDX and canonical sources',async()=>{
 const data=await fixtures.variants();
 assert.deepEqual(data.cases.map(c=>c.id),['dev-baseline','dev-title','empty-dark','empty-light','mesh-example','mesh-independent','missing-canvas','disabled-mesh','disabled-light','no-loop','no-input','no-resize','second-mesh','second-mesh-no-loop']);
 const byId=Object.fromEntries(data.cases.map(c=>[c.id,c]));
 const base=byId['dev-baseline'];
 assert.equal(byId['dev-title'].main,base.main);
 assert.equal(byId['dev-title'].world,base.world);
 assert.equal(fixtures.firstSceneTitle,'First Scene — Babylon.js · 3D Academy');
 assert.ok(base.html.includes('<title>'+fixtures.firstSceneTitle+'</title>'));
 assert.equal(byId['dev-title'].html,base.html.replace('<title>'+fixtures.firstSceneTitle+'</title>','<title>QA — Geometry Lab</title>'));
 assert.notEqual(byId['dev-title'].html,base.html);
 assert.ok(!byId['missing-canvas'].html.includes('<canvas'));
 assert.ok(!byId['no-loop'].main.includes('engine.runRenderLoop(render);'));
 assert.ok(!byId['no-input'].world.includes('camera.attachControl(canvas, true);'));
 assert.match(byId['no-resize'].main,/Intentional exercise: omit the application resize subscription/);
 assert.equal(byId['no-resize'].world,base.world);
 assert.ok(byId['disabled-mesh'].world.includes('mesh.setEnabled(false);'));
 assert.ok(byId['disabled-light'].world.includes('light.setEnabled(false);'));
 assert.equal(byId['second-mesh'].main,base.main);
 assert.match(byId['second-mesh'].world,/CreateBox\('second'/);
 assert.match(byId['second-mesh'].world,/second\.material = secondMaterial;/);
 assert.equal(byId['second-mesh-no-loop'].world,byId['second-mesh'].world);
 assert.equal(byId['second-mesh-no-loop'].html,byId['second-mesh'].html);
 assert.equal(byId['second-mesh-no-loop'].main,byId['no-loop'].main);
 assert.equal(byId['second-mesh-no-loop'].extraProbe,byId['second-mesh'].extraProbe);
 assert.match(byId['second-mesh'].extraProbe,/__qaMinimal/);
 assert.match(byId['second-mesh'].extraProbe,/__qaChangeSecondColor/);
 assert.match(byId['second-mesh'].extraProbe,/qaFirst\.material !== qaSecond\.material/);
 assert.match(byId['empty-dark'].main,/new Scene\(engine\)/);
 assert.ok(!byId['empty-dark'].main.includes('MeshBuilder'));
 assert.match(byId['empty-light'].main,/new Color4\(0\.72, 0\.78, 0\.85, 1\)/);
 assert.match(byId['mesh-independent'].main,/a.scaling.setAll\(2\)/);
 assert.match(byId['mesh-example'].main,/box.scaling.setAll\(2\)/);
});

test('Getting Started generated sources and read-only probe transpile without syntax diagnostics',async()=>{
 const data=await fixtures.variants();
 const cases=[...data.cases,...fixtures.engineSceneVariants(data),...fixtures.mathematicsVariants(data),...fixtures.geometryVariants(data),...fixtures.transformationVariants(data),...fixtures.cameraProjectionVariants(data),...fixtures.cameraBoundsVariants(data),...fixtures.cameraViewVariants(data),...fixtures.cameraInputVariants(data),...fixtures.pointLightVariants(data),...fixtures.surfaceLightVariants(data),...fixtures.spotLightVariants(data),...fixtures.materialOwnershipVariants(data),...fixtures.materialColorVariants(data),...fixtures.materialOpticsVariants(data),...fixtures.debuggingVariants(data)];
 assert.equal(cases.length,55);
 assert.equal(new Set(cases.map(c=>c.id)).size,cases.length);
 assert.deepEqual(cases.slice(-32).map(c=>c.id),['transform-layout','transform-rotation','transform-scale','transform-motion','transform-pivot','transform-composition','camera-perspective','camera-orthographic','camera-clipping','camera-fixed-views','camera-target','camera-input-orbit','camera-input-free','camera-input-combined','lighting-point','lighting-color','lighting-light','lighting-hemispheric','lighting-directional','lighting-spot','lighting-combination','materials-material','materials-standard','materials-wireframe','materials-color','materials-diffuse','materials-emissive','materials-specular','materials-alpha','debugging-inspect-objects','debugging-invisible-scene','debugging-debug-transforms']);
 for(const c of cases)for(const [name,source] of [['main.ts',c.main+'\n'+data.probe+'\n'+(c.extraProbe||'')],['world.ts',c.world]]){
  const result=ts.transpileModule(source,{fileName:name,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,isolatedModules:true}});
  const errors=(result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error);
  assert.deepEqual(errors.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[],c.id+'/'+name);
 }
});
