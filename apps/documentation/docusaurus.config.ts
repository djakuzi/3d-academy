import type { Config } from '@docusaurus/types';
import type { Options, ThemeConfig } from '@docusaurus/preset-classic';
import { themes } from 'prism-react-renderer';
import { deployment } from '../../scripts/platform/deployment.cjs';

const config: Config = {
  title: deployment.name + ' — Документация проекта',
  tagline: 'Архитектура, разработка и сопровождение',
  url: deployment.origin,
  baseUrl: deployment.previewDocumentationBasePath,
  organizationName: deployment.owner,
  projectName: deployment.repository,
  trailingSlash: true,
  onBrokenLinks: 'throw',
  i18n: { defaultLocale: 'ru', locales: ['ru'] },
  markdown: {format: 'detect', mermaid: true, hooks: {onBrokenMarkdownLinks: 'throw'}},
  themes: ['@docusaurus/theme-mermaid'],
  plugins: process.env.DOCS_GRAPH_DIR ? ['./scripts/client-graph.cjs'] : [],
  presets: [['classic', {
    docs: {
      path: '../../docs',
      routeBasePath: '/',
      include: ['**/*.md'],
      exclude: ['**/AGENTS.md'],
      sidebarPath: './sidebars.cjs',
      sidebarCollapsible: true,
      sidebarCollapsed: true,
      editUrl: ({docPath}) => `${deployment.repositoryUrl}/edit/main/docs/${docPath}`,
    },
    blog: false,
    theme: {customCss: './src/styles/custom.css'},
  } satisfies Options]],
  themeConfig: {
    colorMode: {defaultMode: 'dark', respectPrefersColorScheme: true},
    navbar: {
      title: deployment.name + ' · Документация',
      items: [
        {to: '/', label: 'Обзор', position: 'left'},
        {to: '/search/', label: 'Поиск', position: 'left'},
        {href: deployment.repositoryUrl, label: 'GitHub', position: 'right'},
        {href: deployment.previewUrl, label: 'Академия', position: 'right'},
      ],
    },
    footer: {style: 'dark', copyright: deployment.name + ' · Техническая документация'},
    prism: {theme: themes.github, darkTheme: themes.dracula, additionalLanguages: ['bash']},
  } satisfies ThemeConfig,
};
export default config;
