// Compact build-time projections consumed by the directory and navbar.
import {mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {loadPlatformCatalog} from '../../../../courses/load.mjs';
import {createLegacyAliases,courseDirectoryCards,courseNavigationEntries} from '../../../../courses/platform-catalog.mjs';
import {loadLegacyRouteManifest} from '../routes/route-manifest.mjs';
import {selectPublishedLegacyRoutes} from '../routes/published-legacy-routes.mjs';

export function generatePlatformCatalog({output=new URL('../../src/curriculum/generated/',import.meta.url),platform=loadPlatformCatalog(),legacyRoutes=loadLegacyRouteManifest()}={}){
 const published=selectPublishedLegacyRoutes(legacyRoutes);
 const aliases=createLegacyAliases(platform,'babylon',published);
 if(aliases.length!==published.length)throw Error('Missing published legacy destination');
 const directory={schemaVersion:1,courses:courseDirectoryCards(platform)};
 const navigation={schemaVersion:1,courses:courseNavigationEntries(platform)};
 mkdirSync(output,{recursive:true});
 writeFileSync(new URL('course-directory.json',output),JSON.stringify(directory)+'\n');
 writeFileSync(new URL('course-navigation.json',output),JSON.stringify(navigation)+'\n');
 // An older checkout may still contain the retired full migration snapshot.
 rmSync(new URL('platform-catalog.json',output),{force:true});
 return {aliases,directory,navigation};
}
