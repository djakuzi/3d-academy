// Registry lessons already render LessonNavigation. Never show a second,
// sidebar-ordered paginator there; retain the Docusaurus default elsewhere.
import React from 'react';
import Paginator from '@theme-original/DocItem/Paginator';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useOptionalCourseContext} from '../../../integrations/useCourseContext';
import {normalizeCourseRoute} from '../../../core/courseRouteScope';

export default function PaginatorWrapper(props){
  const {pathname}=useLocation();
  const {siteConfig:{baseUrl}}=useDocusaurusContext();
  const route=normalizeCourseRoute(pathname,baseUrl);
  const course=useOptionalCourseContext();
  if(route&&course?.lessonPaths.has(route))return null;
  return React.createElement(Paginator,props);
}
