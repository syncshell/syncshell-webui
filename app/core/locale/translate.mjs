// Copyright (C) 2014 The Syncthing Authors.
// SPDX-License-Identifier: MPL-2.0

export const DEFAULT_LOCALE = 'en';

export const locales = [
  { id: 'en', name: 'English' },
  { id: 'ar', name: 'العربية', rightToLeft: true },
  { id: 'be', name: 'Беларуская' },
  { id: 'bn', name: 'বাংলা' },
  { id: 'de', name: 'Deutsch' },
  { id: 'es', name: 'Español' },
  { id: 'fr', name: 'Français' },
  { id: 'hi', name: 'हिन्दी' },
  { id: 'id', name: 'Bahasa Indonesia' },
  { id: 'it', name: 'Italiano' },
  { id: 'pt-BR', name: 'Português (Brasil)' },
  { id: 'ru', name: 'Русский' },
  { id: 'tr', name: 'Türkçe' },
  { id: 'uk', name: 'Українська' },
  { id: 'ur', name: 'اردو', rightToLeft: true },
  { id: 'zh-CN', name: '简体中文' },
  { id: 'zh-TW', name: '繁體中文' },
];

const availableLocales = locales.map(({ id }) => id);

export const directionOf = (locale) =>
  locales.find(({ id }) => id === locale)?.rightToLeft ? 'rtl' : 'ltr';

// Some languages have more than two forms for numbers. Such an entry has one
// text for each form of the language.
function pluralForm(entry, values, locale) {
  const form = new Intl.PluralRules(locale).select(Number(values.count));
  return entry[form] ?? entry.other;
}

export function translator(messages, locale = DEFAULT_LOCALE) {
  return (key, values = {}) => {
    let text;
    if (
      Object.hasOwn(messages, key) &&
      typeof messages[key]?.other === 'string'
    ) {
      text = pluralForm(messages[key], values, locale);
    } else if (
      Object.hasOwn(messages, key) &&
      typeof messages[key] === 'string'
    ) {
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
      (_, catalogName, sourceName) => {
        const value = values[catalogName || sourceName] ?? '';
        return typeof value === 'number' ? value.toLocaleString() : value;
      },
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
  // Portuguese from Portugal is closer to the Brazilian text than English is.
  if (value === 'pt' || value.startsWith('pt-')) return 'pt-BR';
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
      return {
        locale: candidate,
        t: translator(await response.json(), candidate),
      };
    } catch {
      // Try the next candidate; English is the final fallback.
    }
  }
  throw new Error('Could not load English interface text');
}
