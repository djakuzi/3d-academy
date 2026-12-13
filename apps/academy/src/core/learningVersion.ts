export type LearningVersionData = {
  technology: string; version: string; language: string; languageVersion: string;
  href: string; verified: boolean; legacyAttributes?: Record<`data-${string}`, string>;
};

// Each caller supplies its own course's already validated history and version
// selector. Exact equality is intentional: a newer patch is not evidence.
export function selectLearningVersionEvidence<T extends {levels: readonly string[]}>(
  version: string, history: readonly T[], versionOf: (entry: T) => string,
) {
  const entries=history.filter(entry=>versionOf(entry)===version);
  return {
    entries,
    verifiedLevels:Array.from(new Set(entries.flatMap(entry=>entry.levels))),
    hasEvidence:entries.length>0,
  };
}
