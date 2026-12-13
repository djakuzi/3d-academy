type LevelCopy = { kicker?: string; intro?: string; note?: string };
export type CourseCopy = { searchPlaceholder: string; levels: Record<string, LevelCopy> };
export type CatalogPresentation = {title: string; description: string; kicker: string; intro: string; note?: string; searchPlaceholder: string};

export function catalogPresentation(courseTitle: string, level: {id: string; title: string; description: string}, copy: CourseCopy): CatalogPresentation {
  const override=copy.levels[level.id];
  return {title:courseTitle+' — '+level.title,
    description:level.description+': учебная программа '+courseTitle+', поиск, предварительные знания и прогресс',
    kicker:override?.kicker??level.title.toUpperCase(),intro:override?.intro??level.description,
    note:override?.note,searchPlaceholder:copy.searchPlaceholder};
}
