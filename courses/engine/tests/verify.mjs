import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCurriculum } from '../../../packages/learning-core/load.mjs';
import { lessonSlug, lessonSource } from '../../../packages/learning-core/core.mjs';

const root = new URL('../', import.meta.url);
const academy = new URL('../../../apps/academy/', import.meta.url);
const compiler = new URL('node_modules/typescript/bin/tsc', academy);
const readJson = async url => JSON.parse(await readFile(url, 'utf8'));
const versions = await readJson(new URL('learning-versions.json', root));
const academyLock = await readJson(new URL('package-lock.json', academy));
const compilerPackage = await readJson(new URL('../package.json', compiler));
assert.equal(compilerPackage.version, versions.typescript, 'Engine TypeScript installation');
assert.equal(academyLock.packages['node_modules/typescript'].version, versions.typescript, 'Engine TypeScript lock');
const { compile } = await import(new URL('node_modules/@mdx-js/mdx/index.js', academy));
const curriculumRoot = new URL('curriculum/', root);
const { registries } = loadCurriculum(curriculumRoot);
let checked = 0;

for (const lesson of registries.flatMap(registry => registry.modules.flatMap(module => module.lessons))) {
  const file = new URL(lessonSource(lesson), curriculumRoot);
  let source;
  try {
    source = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT' && lesson.status === 'planned') continue;
    throw error;
  }
  const frontmatter = source.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(frontmatter?.[1].split('\n').includes('slug: ' + lessonSlug(lesson)), file.pathname);
  await compile(source.slice(frontmatter[0].length));
  checked++;
}
console.log(`Engine: проверено MDX ${checked}, уровней ${registries.length}.`);

const outDir = mkdtempSync(join(tmpdir(), 'academy-engine-'));
try {
  execFileSync(process.execPath, [
    fileURLToPath(compiler), '--strict', '--target', 'ES2022', '--module', 'ES2022',
    '--rootDir', fileURLToPath(root), '--outDir', outDir,
    'examples/first-frame/main.ts', 'examples/signal-beacons/main.ts', 'laboratories/fixed-step/main.ts', 'laboratories/projection/main.ts', 'laboratories/hierarchy/main.ts',
  ], { cwd: root, stdio: 'inherit' });

  execFileSync(process.execPath, ['--experimental-strip-types', '--test', 'examples/first-frame/first-frame.test.mjs', 'tests/spatial-time.test.mjs'], {
    env: { ...process.env, ENGINE_BUILD_URL: pathToFileURL(outDir + sep).href },
    cwd: root,
    stdio: 'inherit',
  });
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
