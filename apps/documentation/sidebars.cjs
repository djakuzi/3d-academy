// Ownership, not physical file paths, determines the technical navigation.
// Existing doc IDs and public slugs remain unchanged during architecture evolution.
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
    'apps/documentation/index',
    'apps/documentation/sections/setup',
    'apps/documentation/sections/navigation',
    'apps/documentation/rules/generated-sources',
    'apps/documentation/sections/progress',
    'apps/documentation/sections/verification',
   ]),
   {type:'doc',id:'apps/technical-documentation/index',label:'Техническое приложение Documentation'},
  ]),
  category('Курс Babylon.js',[
   'project/curriculum/advanced-roadmap',
   'apps/documentation/sections/runtime',
   'apps/documentation/sections/laboratories',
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
