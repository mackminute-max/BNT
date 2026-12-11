import { readFileSync } from 'node:fs';

/** Returns the Arcade race viewer that the management build embeds as a string literal. */
export function extractViewer(managementHtml) {
  const marker = 'globalThis.__BNT_ARCADE_VIEWER_HTML__=';
  const start = managementHtml.indexOf(marker) + marker.length;
  if (start < marker.length || managementHtml[start] !== '"') throw new Error('No embedded race viewer found.');
  let end = start + 1;
  while (managementHtml[end] !== '"') end += managementHtml[end] === '\\' ? 2 : 1;
  const literal = managementHtml.slice(start, end + 1);
  // The exporter uses JS identity escapes such as \! to protect embedded markup.
  return JSON.parse(literal.replace(/\\(x[\da-f]{2}|[^])/gi, (match, escape) => {
    if (escape.length === 3) return '\\u00' + escape.slice(1);
    return '"\\/bfnrtu'.includes(escape) ? match : escape;
  }));
}

export const managementPath = new URL('./web/management.html', import.meta.url);
export const readManagement = () => readFileSync(managementPath, 'utf8');
