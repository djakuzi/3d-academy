import type { CourseRegistration, buildCourseDocsConfiguration } from './course-registration.mjs';
export function loadCourseDocsConfiguration(
 registrations: readonly CourseRegistration[],
 repositoryUrl: string,
 root?: URL
): ReturnType<typeof buildCourseDocsConfiguration>;
