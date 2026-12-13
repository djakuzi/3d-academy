// Accept both deployment-prefixed and application-relative router paths.
// Do not extract course IDs from arbitrary nested paths or legacy aliases.
export function normalizeCourseRoute(pathname: string, baseUrl: string): string | null {
  const base=baseUrl.endsWith('/')?baseUrl:baseUrl+'/';
  if(pathname==='/'||pathname===base||pathname===base.slice(0,-1))return '/';
  const relative=pathname.startsWith(base)?'/'+pathname.slice(base.length):pathname;
  if(!/^\/courses\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/|$)/.test(relative)||/[\r\n]/.test(relative))return null;
  return relative.endsWith('/')?relative:relative+'/';
}

// Platform pages never implicitly select a course.
export function routeCourseId(pathname: string, baseUrl: string): string | null {
  const route=normalizeCourseRoute(pathname,baseUrl);
  return route&&route!=='/'?(route.split('/')[2]??null):null;
}
