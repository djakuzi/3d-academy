// Sidebar document IDs follow source ownership and physical paths.
// Explicit public slugs remain stable when document IDs change.
const category=(label,items)=>({type:'category',label,items});
module.exports={
 project:[
  'index',
  {type:'link',label:'Поиск по документации',href:'/search/'},
  category('Платформа',[
   'project/architecture/index',
   'project/curriculum/index',
   'project/content/lesson-standard',
  ]),
  category('Приложения',[
   category('Образовательная платформа Academy',[
    'apps/academy/index',
    'apps/academy/sections/setup',
    'apps/academy/sections/navigation',
    'apps/academy/rules/generated-sources',
    'apps/academy/sections/progress',
    'apps/academy/sections/verification',
   ]),
   {type:'doc',id:'apps/documentation/index',label:'Техническое приложение Documentation'},
  ]),
  category('Курс Babylon.js',[
   'project/curriculum/advanced-roadmap',
   'courses/babylon/sections/runtime',
   'courses/babylon/sections/laboratories',
   {type:'doc',id:'examples/index',label:'Самостоятельные примеры'},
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
