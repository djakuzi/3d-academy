import { useLocation } from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import DefaultNavbarItem from '@theme/NavbarItem/DefaultNavbarItem';
import DropdownNavbarItem from '@theme/NavbarItem/DropdownNavbarItem';
import type { ComponentProps } from 'react';
import {courseNavigation,type CourseNavSection} from '../../core/courseNavModel';
import navigation from '../../curriculum/generated/course-navigation.json';

// Forward native navbar props (including the mobile close handler).
type NavbarProps=Omit<ComponentProps<typeof DefaultNavbarItem>,'to'|'href'|'label'|'className'>;

function useNavigation(){
 const {pathname}=useLocation();
 const {siteConfig:{baseUrl}}=useDocusaurusContext();
 return courseNavigation(navigation.courses,pathname,baseUrl);
}

export function CourseSwitcherNavbarItem(props:NavbarProps){
 const {active,switcherLabel,switcherItems}=useNavigation();
 if(!active)return <DefaultNavbarItem {...props} to="/courses/" label="Курсы" className="academy-course-directory-nav"/>;
 return <DropdownNavbarItem {...props} label={switcherLabel} items={switcherItems} className="academy-course-switcher"/>;
}

export function CourseSectionNavbarItem({section,...props}:NavbarProps&{section:CourseNavSection}){
 const {active}=useNavigation();
 const link=active?.[section];
 if(!link)return null;
 return <DefaultNavbarItem {...props} {...link} className={'academy-course-section academy-course-section--'+section+(section==='version'?' academy-navbar-version':'')}/>;
}
