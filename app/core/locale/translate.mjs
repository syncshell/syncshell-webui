// Copyright (C) 2014 The Syncthing Authors.
// SPDX-License-Identifier: MPL-2.0

export const DEFAULT_LOCALE = 'en';

export const locales = [
  { id: 'en', name: 'English' },
  { id: 'zh-CN', name: '简体中文' },
  { id: 'zh-TW', name: '繁體中文' },
];

const availableLocales = locales.map(({ id }) => id);

export function translator(messages) {
  return (key, values = {}) => {
    let text;
    if (Object.hasOwn(messages, key) && typeof messages[key] === 'string') {
      text = messages[key];
    } else {
      const value = String(key)
        .split('.')
        .reduce(
          (current, part) =>
            current && Object.hasOwn(current, part) ? current[part] : undefined,
          messages,
        );
      text = typeof value === 'string' ? value : (key ?? '');
    }
    // Syncthing strings use both catalog and source placeholder forms.
    return text.replace(
      /{{\s*(\w+)\s*}}|{%\s*(\w+)\s*%}/g,
      (_, catalogName, sourceName) => values[catalogName || sourceName] ?? '',
    );
  };
}

function normalizeLocale(tag) {
  return String(tag ?? '')
    .trim()
    .replaceAll('_', '-')
    .toLowerCase();
}

function matchLocale(tag) {
  const value = normalizeLocale(tag);
  if (!value) return null;
  if (
    value === 'zh' ||
    value.startsWith('zh-cn') ||
    value.startsWith('zh-sg') ||
    value.startsWith('zh-hans')
  )
    return 'zh-CN';
  if (
    value.startsWith('zh-tw') ||
    value.startsWith('zh-hk') ||
    value.startsWith('zh-mo') ||
    value.startsWith('zh-hant')
  )
    return 'zh-TW';
  for (const id of availableLocales) {
    const key = normalizeLocale(id);
    if (
      value === key ||
      value.startsWith(key + '-') ||
      key.startsWith(value + '-')
    )
      return id;
  }
  return null;
}

export function resolveLocale({
  search = '',
  saved = '',
  languages = [],
} = {}) {
  const query = new URLSearchParams(search).get('lang');
  const preferred = Array.isArray(languages) ? languages : [languages];
  for (const candidate of [query, saved, ...preferred]) {
    const locale = matchLocale(candidate);
    if (locale) return locale;
  }
  return DEFAULT_LOCALE;
}

export async function loadCatalog({
  locale = DEFAULT_LOCALE,
  pageUrl = location.href,
  fetch: fetcher = globalThis.fetch,
} = {}) {
  const selected = matchLocale(locale) || DEFAULT_LOCALE;
  const candidates =
    selected === DEFAULT_LOCALE ? [DEFAULT_LOCALE] : [selected, DEFAULT_LOCALE];
  for (const candidate of candidates) {
    try {
      const response = await fetcher(
        new URL(`assets/lang/lang-${candidate}.json`, pageUrl),
      );
      if (!response.ok) continue;
      return { locale: candidate, t: translator(await response.json()) };
    } catch {
      // Try the next candidate; English is the final fallback.
    }
  }
  throw new Error('Could not load English interface text');
}
