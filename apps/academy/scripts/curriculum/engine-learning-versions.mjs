import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const root = new URL('../../../../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
export const engineLearningVersions = read('courses/engine/learning-versions.json');

export function checkEngineLearningVersions() {
  const packageJson = read('apps/academy/package.json');
  const lock = read('apps/academy/package-lock.json');
  const policy = engineLearningVersions;
  assert.equal(policy.version, '2.0.0', 'Engine learning API must match WebGL2 2.0.0');
  assert.match(policy.typescript, /^\d+\.\d+\.\d+$/, 'Engine TypeScript must be an exact stable version');
  assert.equal(packageJson.devDependencies?.typescript, policy.typescript, 'Academy TypeScript package version');
  assert.equal(lock.packages?.['']?.devDependencies?.typescript, policy.typescript, 'Academy TypeScript lock root');
  assert.equal(lock.packages?.['node_modules/typescript']?.version, policy.typescript, 'Academy TypeScript resolved version');
  return policy.version;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log('Engine learning versions: WebGL2 ' + checkEngineLearningVersions() + '; Academy TypeScript ' + engineLearningVersions.typescript + '.');
}
