// Sidebar document IDs follow source ownership and physical paths.
// Explicit public slugs remain stable when document IDs change.
const category=(label,items)=>({type:'category',label,items});
module.exports={
 project:[
  'index',
  {type:'link',label:'Поиск по документации',href:'/search/'},
  category('Платформа',[
   'project/architecture/index',
  ]),
  category('Приложения',[
   category('Образовательная платформа Academy',[
    'apps/academy/index',
    'apps/academy/sections/setup',
    'apps/academy/sections/navigation',
    'apps/academy/rules/generated-sources',
    'apps/academy/sections/progress',
    'apps/academy/sections/pwa',
    'apps/academy/sections/verification',
   ]),
   {type:'doc',id:'apps/documentation/index',label:'Техническое приложение Documentation'},
  ]),
  category('Образовательные стандарты',[
   'education/index',
   'education/curriculum/index',
   'education/lessons/rules/lesson-standard',
   'education/practice/rules/practice-standard',
   'education/laboratories/rules/laboratory-standard',
   'education/visualization/rules/visualization-standard',
   'education/assessment/rules/assessment-standard',
  ]),
  {type:'doc',id:'packages/index',label:'Общие пакеты'},
  category('Курс Babylon.js',[
   'courses/babylon/index',
   'courses/babylon/sections/advanced-roadmap',
   'courses/babylon/sections/version-monitor',
   'courses/babylon/levels/beginner',
   'courses/babylon/levels/junior',
   'courses/babylon/levels/middle',
   'courses/babylon/levels/senior',
   'courses/babylon/levels/expert',
   'courses/babylon/levels/boss',
   'courses/babylon/sections/runtime',
   'courses/babylon/sections/laboratories',
   {type:'doc',id:'courses/babylon/sections/examples',label:'Самостоятельные примеры'},
  ]),
  category('Правила кода',[
   'project/code/index',
   category('Правила',[
    'project/code/rules/typescript',
    'project/code/rules/dependencies',
    'project/code/rules/css-and-interaction',
    'project/code/rules/verification',
   ]),
  ]),
  category('AI-агенты и Skills',['project/agents/index','project/agents/setup']),
  category('Разработка и приёмка',[
    'project/workflow/index',
    'project/workflow/rules/documentation',
    'project/workflow/rules/git-and-release',
    'project/workflow/release-history',
  ]),
 ],
};
