import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from 'cheerio';
import { createCatalog } from '../../../packages/learning-core/core.mjs';
import { loadRegisteredCourse } from '../../../courses/load.mjs';
import { learningVersions } from './curriculum/learning-versions.mjs';

import { courseLessonRoute } from '../../../courses/course-core.mjs';
import { deployment } from '../../../scripts/platform/deployment.mjs';

const base = deployment.previewBasePath.slice(0,-1);
const moduleLabel = (module, index) => String(index + 1).padStart(2, '0') + ' / ' + module.title;
const modulesOf = level => level.modules.map((module, index) => ({
  label: moduleLabel(module, index), lessons: module.lessons.filter(lesson => lesson.status !== 'planned'),
})).filter(module => module.lessons.length);
const levelsOf = catalog => Array.from(catalog.levels.values()).filter(level => level.status === 'available' && level.availableLessons.length);
const href = lesson => base + courseLessonRoute('babylon',lesson);

// Verify rendered HTML, not just the input data. Docusaurus omits collapsed
// categories' children from SSR, so inspect the active module on every lesson.
export function verifyLearningPage(html, catalog, lesson) {
  const $ = load(html);
  const version = $('.academy-learning-version');
  assert.equal(version.length, 1, 'Missing learning version: ' + lesson.id);
  assert.equal(version.attr('data-babylon-version'), learningVersions.babylon, 'Learning version mismatch: ' + lesson.id);
  const levels = levelsOf(catalog);
  const levelIndex = levels.findIndex(level => level.id === lesson.level);
  assert.ok(levelIndex >= 0, 'Unknown available lesson: ' + lesson.id);
  const level = levels[levelIndex], modules = modulesOf(level);
  const context = $('.academy-lesson-context');
  assert.equal(context.length, 1, 'Missing lesson context: ' + lesson.id);
  assert.equal(context.attr('data-lesson-id'), lesson.id);
  assert.equal(context.attr('data-module-index'), String(level.modules.findIndex(module => module.id === lesson.module)+1));
  assert.equal(context.attr('data-lesson-index'), String(level.lessons.findIndex(item => item.id === lesson.id)+1));
  assert.equal(context.attr('data-lesson-total'), String(level.lessons.length));
  const moduleIndex = modules.findIndex(module => module.lessons.some(item => item.id === lesson.id));
  assert.ok(moduleIndex >= 0, 'Missing module: ' + lesson.id);
  const menu = $('.theme-doc-sidebar-menu').first();
  const levelItems = menu.children('.theme-doc-sidebar-item-category-level-1');
  const label = item => $(item).children('.menu__list-item-collapsible').children('a').text().trim();
  assert.equal(menu.length, 1, 'Missing sidebar: ' + lesson.id);
  assert.equal(levelItems.filter('.academy-sidebar-level').length, levels.length, 'Level progress metadata: ' + lesson.id);
  assert.deepEqual(levelItems.toArray().map(label), levels.map(item => item.title), 'Level order: ' + lesson.id);
  const moduleItems = levelItems.eq(levelIndex).children('ul').children('.theme-doc-sidebar-item-category-level-2');
  assert.deepEqual(moduleItems.toArray().map(label), modules.map(item => item.label), 'Module order: ' + lesson.id);
  const links = moduleItems.eq(moduleIndex).children('ul').children('li').children('a');
  const expected = modules[moduleIndex].lessons;
  assert.deepEqual(links.toArray().map(a => $(a).attr('href')), expected.map(href), 'Lesson order: ' + lesson.id);
  assert.deepEqual(links.toArray().map(a => $(a).text().trim()), expected.map(item => item.title), 'Lesson labels: ' + lesson.id);
  assert.deepEqual(links.filter('[aria-current="page"]').toArray().map(a => $(a).attr('href')), [href(lesson)], 'Active lesson: ' + lesson.id);
  const ordinal = level.availableLessons.findIndex(item => item.id === lesson.id);
  const previous = level.availableLessons[ordinal - 1], next = level.availableLessons[ordinal + 1];
  assert.deepEqual($('.academy-lesson-nav-grid > a').toArray().map(a => $(a).attr('href')),
    [previous ? href(previous) : base + '/courses/babylon/' + level.id + '/', next ? href(next) : base + '/courses/babylon/roadmap/'],
    'Previous/next order: ' + lesson.id);
}

export function checkLearningNavigation(build = new URL('../build/', import.meta.url), source = loadRegisteredCourse('babylon').curriculum) {
  const catalog = createCatalog(source.manifest, source.registries);
  let count = 0;
  for (const level of levelsOf(catalog)) for (const lesson of level.availableLessons) {
    verifyLearningPage(readFileSync(new URL(courseLessonRoute('babylon',lesson).slice(1) + 'index.html', build), 'utf8'), catalog, lesson);
    count++;
  }
  return count;
}
