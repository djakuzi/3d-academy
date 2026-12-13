// Registry lessons already render LessonNavigation. Never show a second,
// sidebar-ordered paginator there; retain the Docusaurus default elsewhere.
import React from 'react';
import Paginator from '@theme-original/DocItem/Paginator';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useOptionalCourseContext} from '../../../integrations/useCourseContext';
import {normalizeCourseRoute} from '../../../core/courseRouteScope';
import styles from './MobileBackToTop.module.css';

// Returning to the heading is an explicit navigation action. Keep the
// keyboard position with the reader, rather than at the offscreen button.
function returnToTop(){
  const heading=document.querySelector('main h1');
  if(heading instanceof HTMLElement){
    if(!heading.hasAttribute('tabindex')){
      heading.setAttribute('tabindex','-1');
      heading.addEventListener('blur',()=>{
        if(heading.getAttribute('tabindex')==='-1')heading.removeAttribute('tabindex');
      },{once:true});
    }
    heading.focus({preventScroll:true});
  }
  window.scrollTo({top:0,behavior:'instant'});
}

export default function PaginatorWrapper(props){
  const {pathname}=useLocation();
  const {siteConfig:{baseUrl}}=useDocusaurusContext();
  const route=normalizeCourseRoute(pathname,baseUrl);
  const course=useOptionalCourseContext();
  const registryLesson=route&&course?.lessonPaths.has(route);
  return React.createElement(React.Fragment,null,
    registryLesson?null:React.createElement(Paginator,props),
    React.createElement('div',{className:styles.mobileTop},
      React.createElement('button',{
        className:'button button--secondary button--outline',
        type:'button',
        'data-academy-back-to-top':'inline',
        onClick:returnToTop
      },'↑ К началу страницы')
    )
  );
}
