const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

module.exports = function curriculumRoutes(context) {
  return {
    name: 'academy-curriculum-routes',
    async loadContent() {
      const { assertImplementedCourseScope } = await import(pathToFileURL(resolve(__dirname, '../scripts/implemented-course-scope.mjs')).href);
      const { loadRegisteredCourse } = await import(pathToFileURL(resolve(__dirname, '../../../courses/load.mjs')).href);
      const ids=assertImplementedCourseScope();
      return ids.map(id=>{const course=loadRegisteredCourse(id);return {...course.curriculum,courseId:course.descriptor.id};});
    },
    async contentLoaded({ content, actions }) {
      const {courseLevelRoute}=await import(pathToFileURL(resolve(__dirname,'../../../courses/platform-catalog.mjs')).href);
      const {hasPublishedLegacyRoute}=await import(pathToFileURL(resolve(__dirname,'../scripts/routes/published-legacy-routes.mjs')).href);
      for (const course of content) {
      const scope=await actions.createData(course.courseId+'-scope.json',JSON.stringify(course.courseId));
      for (const level of course.manifest.levels) {
        if (level.status !== 'available') continue;
        const target=courseLevelRoute(course.courseId,level.id);
        const levelId = await actions.createData(course.courseId+'-'+level.id + '.json', JSON.stringify(level.id));
        actions.addRoute({
          path: context.baseUrl + target.slice(1),
          component: '@site/src/features/catalog/LevelCatalogPage.tsx',
          modules: { levelId, courseId:scope },
          exact: true,
        });
        if(course.courseId==='babylon'&&hasPublishedLegacyRoute(level.id+'/')){
          const to=await actions.createData(course.courseId+'-'+level.id+'-redirect.json',JSON.stringify(target));
          actions.addRoute({path:context.baseUrl+level.id+'/',component:'@site/src/components/platform/LegacyRedirect.tsx',modules:{to},exact:true});
        }
      }
      }
    },
  };
};
