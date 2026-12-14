import {readFileSync} from 'node:fs';

// Frozen inventory of the last pre-migration release. New lessons never had old URLs.
const snapshot=JSON.parse(readFileSync(new URL('./published-legacy-routes.json',import.meta.url),'utf8'));
if(snapshot.schemaVersion!==1||!(/^[a-f0-9]{40}$/).test(snapshot.sourceSha)||!Array.isArray(snapshot.paths)||
 snapshot.paths.length!==77||new Set(snapshot.paths).size!==77||
 snapshot.paths.some(path=>typeof path!=='string'||!(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)+$/).test(path)))
 throw Error('Invalid published legacy route inventory');
const paths=new Set(snapshot.paths);
export const publishedLegacyPaths=Object.freeze([...paths]);
export const hasPublishedLegacyRoute=url=>paths.has(url);

export function selectPublishedLegacyRoutes(routes){
 const selected=routes.filter(route=>hasPublishedLegacyRoute(route.url));
 if(selected.length!==paths.size||new Set(selected.map(route=>route.url)).size!==paths.size)
  throw Error('Published legacy route missing or duplicated in current curriculum');
 return selected;
}
