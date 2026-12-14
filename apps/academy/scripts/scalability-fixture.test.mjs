import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createScalabilityFixture} from './scalability-fixture.mjs';
import {createCatalog, lessonSlug, lessonSource, validateAcademy} from '../../../packages/learning-core/core.mjs';
import {loadCurriculum} from '../../../packages/learning-core/load.mjs';
import {loadRegisteredCourse} from '../../../courses/load.mjs';
import {availableSearchIds, buildRouteManifest} from './routes/route-manifest.mjs';
import {extractLessonText} from '../../../packages/learning-core/search.mjs';
import {publicationErrors, releaseErrors, releasePolicy} from './release-gate.mjs';

test('F10 isolated 572-topic fixture preserves Beginner and blocks publication', t => {
  const {curriculumRoot,curriculum:original}=loadRegisteredCourse('babylon');
  const originalManifest = readFileSync(new URL('levels.json', curriculumRoot));
  const fixture = createScalabilityFixture();
  t.after(() => rmSync(fixture.workspace, {recursive:true, force:true}));
  const loaded = loadCurriculum(pathToFileURL(fixture.root + '/'));
  const catalog = createCatalog(loaded.manifest, loaded.registries);
  assert.equal(fixture.syntheticLessons, 500);
  assert.equal(catalog.lessons.length, 572);
  assert.equal(catalog.readyIds.size, 572);
  assert.deepEqual([...catalog.levels.values()].map(l => l.lessons.length), [72,100,100,100,100,100]);
  assert.deepEqual(loaded.registries[0], original.registries[0]);
  assert.deepEqual(readFileSync(new URL('levels.json', curriculumRoot)), originalManifest);
  assert.deepEqual(loadRegisteredCourse('babylon').curriculum, original);
  const originalIds = new Set(createCatalog(original.manifest,original.registries).readyIds);
  const routes = buildRouteManifest(loaded.manifest, loaded.registries);
  assert.equal(routes.length, 583); // 5 fixed learner routes + 6 catalogs + 572 lessons.
  assert.ok(routes.every(r=>!r.url.startsWith('docs/')&&r.scope!=='project'));
  assert.deepEqual(availableSearchIds(routes), [...catalog.readyIds].sort());
  for (const lesson of catalog.lessons) {
    const source = readFileSync(join(fixture.root, lessonSource(lesson)), 'utf8');
    assert.ok(source.includes('slug: ' + lessonSlug(lesson)));
    if (!originalIds.has(lesson.id)) {
      assert.ok(!existsSync(new URL(lessonSource(lesson), curriculumRoot)));
      assert.ok(extractLessonText(source).includes('f10marker' + lesson.id.replaceAll('-', '')));
      assert.ok(source.includes('<LessonProgress id="' + lesson.id + '" />'));
    }
  }
  assert.equal(validateAcademy(loaded.manifest, loaded.registries).length, 0);
  assert.equal(loaded.registries[2].modules[0].lessons[0].prerequisites[0],
    loaded.registries[1].modules.at(-1).lessons.at(-1).id);
  const scoped=[{...loadRegisteredCourse('babylon'),curriculum:loaded}];
  assert.match(releaseErrors(scoped).join('\n'), /Available level outside release scope/);
  const denied = publicationErrors(scoped,{...releasePolicy,publicationApproved:false});
  assert.match(denied.join('\n'), /Publication not approved/);
  const approved = publicationErrors(scoped,{...releasePolicy,publicationApproved:true});
  assert.match(approved.join('\n'), /Available level outside release scope/);
  assert.ok(!approved.some(e=>e.includes('Publication not approved')));
  assert.match(publicationErrors(scoped).join('\n'), /Available level outside release scope/);
  const invalid = structuredClone(loaded.registries);
  invalid[0].modules[0].lessons[0].prerequisites = [invalid.at(-1).modules.at(-1).lessons.at(-1).id];
  assert.match(validateAcademy(loaded.manifest,invalid).join('\n'), /forward|cyclic/);
});
