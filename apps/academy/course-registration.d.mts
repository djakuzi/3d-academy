export type CourseRegistration = Readonly<{courseId:string;docsPluginId:string;sidebarPath:string;overviewComponent?:string}>;
export const courseRegistrations: readonly CourseRegistration[];
export function buildCourseDocsOptions(course: {id:string;status:string;curriculumRoot:string},registration: CourseRegistration,repositoryUrl:string): {
 id:string; path:string; routeBasePath:string; exclude:string[]; sidebarPath:string;
 sidebarCollapsible:boolean; sidebarCollapsed:boolean; editUrl:(args:{docPath:string})=>string;
};
export function createCourseRendererRegistry(registrations: readonly CourseRegistration[],availableCourseIds: readonly string[]): ReadonlyMap<string,CourseRegistration>;
export function buildCourseDocsConfiguration(
 descriptors: readonly {id:string;status:string;curriculumRoot:string}[],
 registrations: readonly CourseRegistration[],
 repositoryUrl:string
): {
 defaultDocs: Omit<ReturnType<typeof buildCourseDocsOptions>,'id'>;
 additionalDocsPlugins: ['@docusaurus/plugin-content-docs',ReturnType<typeof buildCourseDocsOptions>][];
};
