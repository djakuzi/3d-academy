import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const sourceRoot = new URL('../../../../courses/engine/', import.meta.url);
const outputRoot = new URL('../../src/generated/engine-runtime/', import.meta.url);

export const engineDemonstrations = Object.freeze([
  'CanvasViewportLab', 'DepthOrderLab', 'FirstFrameLab', 'HierarchyLab', 'InputActionsLab',
  'MeshResourcesLab', 'ProjectionLab', 'SignalBeaconsPreview', 'TimeStepLab', 'VectorLab',
]);

const files = [
  ...engineDemonstrations.map(name => 'demonstrations/' + name + '.tsx'),
  'demonstrations/lab.module.css',
  'examples/signal-beacons/game.ts',
  'examples/signal-beacons/mount.ts',
  'laboratories/fixed-step/model.ts',
  'laboratories/hierarchy/model.ts',
  'laboratories/projection/model.ts',
  'runtime/first-frame/frameLoop.ts',
  'runtime/first-frame/triangle.ts',
  'runtime/input/actions.ts',
  'runtime/math/mat4.ts',
  'runtime/math/vec3.ts',
  'runtime/render/drawingBuffer.ts',
  'runtime/render/geometry.ts',
  'runtime/render/meshRenderer.ts',
  'runtime/render/program.ts',
  'runtime/scene/scene.ts',
  'runtime/time/fixedStep.ts',
];

export function generateEngineRuntime() {
  // Native ES modules retain their .js specifiers in the course. Academy resolves
  // generated TypeScript modules with extensionless imports.
  const projected = files.map(file => {
    const canonical = new URL(file, sourceRoot);
    const target = new URL(file, outputRoot);
    const source = readFileSync(canonical, 'utf8');
    const text = file.endsWith('.css') ? source :
      source.replace(/(\bfrom ['"]\.{1,2}\/[^'"]+)\.js(['"])/g, '$1$2');
    return { target, text };
  });
  rmSync(outputRoot, { recursive: true, force: true });
  for (const { target, text } of projected) {
    mkdirSync(new URL('./', target), { recursive: true });
    writeFileSync(target, text);
  }
  return files.length;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log('Generated ' + generateEngineRuntime() + ' Engine runtime files.');
}
