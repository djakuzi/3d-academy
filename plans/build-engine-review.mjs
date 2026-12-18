import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checkout = fileURLToPath(new URL('../', import.meta.url));

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');

function run(cwd, command, args) {
  execFileSync(command, args, { cwd, stdio: 'inherit' });
}

function prepareReview(root) {
  assert.ok(!existsSync(join(root, '.git')), 'Работайте с экспортом Git, без .git.');
  const policyFile = join(root, 'apps/academy/release/manifest.json');
  const policyContents = readFileSync(policyFile, 'utf8');
  const policy = JSON.parse(policyContents);
  assert.equal(policy.publicationApproved, false, 'Сборка проверки требует закрытого разрешения публикации.');
  assert.ok(!policy.requiredCourses.some(item => item.courseId === 'engine'), 'Engine уже входит в релизный scope.');

  const courseFile = join(root, 'courses/engine/course.json');
  const levelFile = join(root, 'courses/engine/curriculum/levels.json');
  const registryFile = join(root, 'courses/engine/curriculum/beginner/registry.json');
  const descriptor = readJson(courseFile);
  const levels = readJson(levelFile);
  const registry = readJson(registryFile);
  const beginner = levels.levels.find(level => level.id === 'beginner');
  const lessons = registry.modules.flatMap(module => module.lessons);
  assert.equal(descriptor.status, 'planned');
  assert.equal(beginner?.status, 'planned');
  assert.ok(lessons.length && lessons.every(lesson => lesson.status === 'planned'));

  run(root, 'git', ['apply', '--check', 'plans/engine-review-adapters.patch']);
  run(root, 'git', ['apply', 'plans/engine-review-adapters.patch']);
  writeJson(courseFile, { ...descriptor, status: 'available' });
  beginner.status = 'available';
  writeJson(levelFile, levels);
  for (const lesson of lessons) lesson.status = 'review';
  writeJson(registryFile, registry);
  return { policyFile, policyContents };
}

async function buildReview() {
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: checkout, encoding: 'utf8' }).trim();
  const root = mkdtempSync(join(tmpdir(), 'academy-engine-review-'));
  const archive = join(root, 'source.tar');
  const app = join(root, 'apps/academy');
  console.log(`Engine Beginner: ${sha}\nРабочая копия для приёмки: ${root}`);

  run(checkout, 'git', ['archive', '--format=tar', '--output=' + archive, sha]);
  run(root, 'tar', ['-xf', archive]);
  rmSync(archive);
  const { policyFile, policyContents } = prepareReview(root);

  const localImport = path => import(pathToFileURL(join(root, path)).href);
  const { loadRegisteredCourse } = await localImport('courses/load.mjs');
  const { courseLessonRoute } = await localImport('courses/course-core.mjs');
  const { publicationErrors, releasePolicy } = await localImport('apps/academy/scripts/release-gate.mjs');
  const { verifyCourseVersions } = await localImport('apps/academy/scripts/curriculum/course-version-registry.mjs');
  const { checkLearningVersions } = await localImport('apps/academy/scripts/curriculum/learning-versions.mjs');
  const { courseSearchPath, readCourseSearchIndex } = await localImport('packages/learning-core/search.mjs');

  const [babylon, engine] = ['babylon', 'engine'].map(courseId => loadRegisteredCourse(courseId));
  const engineVersions = readJson(join(root, 'courses/engine/learning-versions.json'));
  const lock = readJson(join(app, 'package-lock.json'));
  assert.equal(lock.packages['node_modules/typescript'].version, engineVersions.typescript);
  verifyCourseVersions([babylon, engine], [
    { courseId: 'babylon', verify: () => checkLearningVersions().babylon },
    { courseId: 'engine', verify: () => engineVersions.version },
  ]);
  const publicationBlocks = publicationErrors([babylon, engine], releasePolicy);
  assert.ok(publicationBlocks.some(error => error.includes('Available course outside release scope: engine')));
  assert.ok(publicationBlocks.some(error => error.includes('Publication not approved')));

  run(app, 'npm', ['ci']);
  run(root, process.execPath, ['courses/engine/tests/verify.mjs']);
  for (const check of ['validate:curriculum', 'typecheck', 'build']) run(app, 'npm', ['run', check]);
  assert.equal(readFileSync(policyFile, 'utf8'), policyContents);

  const { loadRouteManifest } = await localImport('apps/academy/scripts/routes/route-manifest.mjs');
  const routes = loadRouteManifest();
  const report = {
    sha,
    kind: 'independent-review',
    publicationBlocks,
    engine: { version: engine.version, typescript: engineVersions.typescript },
    babylon: { version: babylon.version },
    routes: routes.length,
    redirects: routes.filter(route => route.redirectTo).length,
    lessons: [],
  };
  const engineIndex = readCourseSearchIndex(readJson(join(app, 'build', courseSearchPath('engine'))), 'engine');
  for (const registry of engine.curriculum.registries) for (const module of registry.modules) for (const lesson of module.lessons) {
    if (lesson.status !== 'review') continue;
    const url = courseLessonRoute('engine', lesson);
    assert.ok(existsSync(join(app, 'build', url, 'index.html')), url);
    assert.ok(Object.hasOwn(engineIndex, lesson.id), lesson.id);
    report.lessons.push({ lessonId: lesson.id, url, status: 'unverified' });
  }
  assert.equal(report.lessons.length, Object.keys(engineIndex).length);
  assert.ok(report.lessons.length > 0);
  writeJson(join(root, 'engine-review.json'), report);
  console.log(`Протокол: ${join(root, 'engine-review.json')}\nПросмотр: cd ${app} && npm run preview -- --host 127.0.0.1`);
}

buildReview().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
