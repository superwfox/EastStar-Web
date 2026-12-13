import { copy, site, text } from '../site.config.js'

export async function api(path, method = 'GET', data, cache = 'no-store') {
  const response = await fetch(`/api/site/${path}`, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    credentials: 'same-origin',
    cache
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error ?? 'unavailable');
  return result;
}

export function errorMessage(error) {
  return text(`errors.${Object.hasOwn(copy.errors, error.message) ? error.message : 'unavailable'}`);
}

const formatter = new Intl.DateTimeFormat(site.locale,{dateStyle:'medium',timeStyle:'short'})
export function dateLabel(seconds) {
  return seconds ? formatter.format(new Date(seconds*1000)) : '—'
}
