import Link from '@docusaurus/Link';

import type { LearningVersionData } from '../core/learningVersion';
import styles from './LearningVersionView.module.css';

export function LearningVersionView({ technology, version, language, languageVersion, href, verified, legacyAttributes }: LearningVersionData) {
  return (
    <div className={`academy-learning-version ${styles.version}`} aria-label="Версия обучения" {...legacyAttributes}>
      <Link to={href} className={`academy-version-link ${styles.link}`}>{technology} {version}</Link>
      <span>{language} {languageVersion}</span>
      <span>{verified ? 'Проверенная основа курса' : 'Целевая версия — проверка не завершена'}</span>
    </div>
  );
}
