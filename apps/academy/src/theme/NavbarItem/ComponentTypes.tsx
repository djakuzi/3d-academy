import React from 'react';
import ComponentTypes from '@theme-original/NavbarItem/ComponentTypes';
import {useAcademyPwa} from '../Root';
import {CourseSwitcherNavbarItem,CourseSectionNavbarItem} from './CourseNavbarItems';
import styles from './InstallNavbarItem.module.css';

function InstallNavbarItem({mobile=false}:{mobile?:boolean}){
  const pwa=useAcademyPwa();
  if(!pwa?.installMethod)return null;
  const button=<button type="button" className={(mobile?'menu__link academy-install-nav':'navbar__item navbar__link academy-install-nav')+' '+styles.install} onClick={pwa.openInstallOffer} aria-haspopup="dialog">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
    <span>Установить</span>
  </button>;
  return mobile?<li className="menu__list-item">{button}</li>:button;
}
export default {...ComponentTypes,'custom-pwaInstall':InstallNavbarItem,'custom-courseSwitcher':CourseSwitcherNavbarItem,'custom-courseSection':CourseSectionNavbarItem};
