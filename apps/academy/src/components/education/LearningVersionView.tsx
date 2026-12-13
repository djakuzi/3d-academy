import Link from '@docusaurus/Link';

import type { LearningVersionData } from '../../integrations/courseContextModel';

export function LearningVersionView({ technology, version, language, languageVersion, href, verified, legacyAttributes }: LearningVersionData) {
  return (
    <div className="academy-learning-version" aria-label="Версия обучения" {...legacyAttributes}>
      <Link to={href} className="academy-version-link">{technology} {version}</Link>
      <span>{language} {languageVersion}</span>
      <span>{verified ? 'Проверенная основа курса' : 'Целевая версия — проверка не завершена'}</span>
    </div>
  );
}
