import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';
import { lessonSource, type AcademyCatalog } from '../../../../packages/learning-core/core.mjs';
import { courseRoute } from '../../../../courses/course-core.mjs';

// Explicit document IDs preserve public slugs and pedagogical order.
// Each docs plugin supplies its own catalog and course identity.
export function createCourseSidebar(courseId: string, catalog: AcademyCatalog): SidebarsConfig {
  courseRoute(courseId); // Validate identity before emitting metadata.
  return {
  learning: [
    'index',
    ...Array.from(catalog.levels.values())
      .filter(level => level.status === 'available' && level.availableLessons.length > 0)
      .map(level => ({
        type: 'category' as const,
        label: level.title,
        customProps: { academyProgress: { courseId, kind: 'level', levelId: level.id } },
        items: level.modules.flatMap((module, index) => {
          const items = module.lessons
            .filter(lesson => lesson.status !== 'planned')
            .map(lesson => ({
              type: 'doc' as const,
              id: lessonSource(lesson).replace(/\.mdx$/, ''),
              customProps: { academyProgress: { courseId, kind: 'lesson', lessonId: lesson.id } },
            }));
          return items.length ? [{
            type: 'category' as const,
            label: String(index + 1).padStart(2, '0') + ' / ' + module.title,
            customProps: { academyProgress: { courseId, kind: 'module', levelId: level.id, moduleId: module.id } },
            items,
          }] : [];
        }),
      })),
  ],
};
}
