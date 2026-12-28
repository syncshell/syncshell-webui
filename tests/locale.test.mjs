import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  directionOf,
  loadCatalog,
  locales,
  resolveLocale,
  translator,
} from '../app/core/locale/translate.mjs';

test('English text resolves nested keys and keeps substituted values literal', () => {
  const t = translator({
    Folders: 'Folders',
    theme: { name: { dark: 'Dark' } },
    'Remove {%name%}': 'Remove {{name}}',
  });
  assert.equal(t('Folders'), 'Folders');
  assert.equal(t('theme.name.dark'), 'Dark');
  assert.equal(t('theme'), 'theme');
  assert.equal(t('constructor'), 'constructor');
  assert.equal(
    t('Remove {%name%}', { name: '<script>&"' }),
    'Remove <script>&"',
  );
  assert.equal(t('Unknown field'), 'Unknown field');
  assert.equal(t('Remove {%name%}'), 'Remove ');
  assert.equal(
    translator({})('Remove {%name%}', { name: 'folder' }),
    'Remove folder',
  );
});

test('the preferred locale comes from the query, saved choice, or browser', () => {
  assert.equal(resolveLocale({ search: '?lang=zh-CN' }), 'zh-CN');
  assert.equal(
    resolveLocale({
      search: '?lang=zh-CN',
      saved: 'en',
      languages: ['en-US'],
    }),
    'zh-CN',
  );
  assert.equal(resolveLocale({ search: '?lang=sv', saved: 'zh-TW' }), 'zh-TW');
  assert.equal(
    resolveLocale({ saved: 'zh-TW', languages: ['en-US'] }),
    'zh-TW',
  );
  assert.equal(resolveLocale({ languages: ['en-US', 'zh-CN'] }), 'en');
  assert.equal(resolveLocale({ languages: ['sv-SE'] }), 'en');
});

test('Chinese browser tags map to the shipped Chinese catalogs', () => {
  for (const tag of ['zh', 'zh-CN', 'zh_CN', 'zh-SG', 'zh-Hans-CN'])
    assert.equal(resolveLocale({ languages: [tag] }), 'zh-CN');
  for (const tag of ['zh-TW', 'zh_HK', 'zh-MO', 'zh-Hant-TW'])
    assert.equal(resolveLocale({ languages: [tag] }), 'zh-TW');
});

test('regional browser tags find the language', () => {
  for (const [tag, id] of [
    ['de-AT', 'de'],
    ['es-419', 'es'],
    ['pt', 'pt-BR'],
    ['pt-PT', 'pt-BR'],
    ['ar-EG', 'ar'],
  ])
    assert.equal(resolveLocale({ languages: [tag] }), id);
});

test('Arabic and Urdu run from right to left', () => {
  assert.deepEqual(
    locales.map(({ id }) => id).filter((id) => directionOf(id) === 'rtl'),
    ['ar', 'ur'],
  );
  assert.equal(directionOf('en'), 'ltr');
});

test('the selected catalog is loaded and keeps substituted values literal', async () => {
  const requests = [];
  const locale = await loadCatalog({
    locale: 'zh-CN',
    pageUrl: 'https://localhost/sync/',
    fetch: async (url) => {
      requests.push(url.href);
      return new Response(
        '{"Folders":"文件夹","Remove {%name%}":"移除 {{name}}"}',
      );
    },
  });
  assert.equal(locale.locale, 'zh-CN');
  assert.equal(locale.t('Folders'), '文件夹');
  assert.equal(locale.t('Remove {%name%}', { name: 'folder' }), '移除 folder');
  assert.deepEqual(requests, [
    'https://localhost/sync/assets/lang/lang-zh-CN.json',
  ]);
});

test('an unavailable catalog falls back to English', async () => {
  const requests = [];
  const locale = await loadCatalog({
    locale: 'zh-TW',
    pageUrl: 'https://localhost/sync/',
    fetch: async (url) => {
      requests.push(url.href);
      if (url.pathname.endsWith('lang-zh-TW.json'))
        return new Response('', { status: 404 });
      return new Response('{"Folders":"Folders"}');
    },
  });
  assert.equal(locale.locale, 'en');
  assert.equal(locale.t('Folders'), 'Folders');
  assert.deepEqual(requests, [
    'https://localhost/sync/assets/lang/lang-zh-TW.json',
    'https://localhost/sync/assets/lang/lang-en.json',
  ]);
});

test('a missing English catalog reports a clear loading error', async () => {
  await assert.rejects(
    loadCatalog({
      pageUrl: 'https://localhost/',
      fetch: async () => new Response('', { status: 404 }),
    }),
    /Could not load English interface text/,
  );
});

const readCatalog = (id) =>
  JSON.parse(
    readFileSync(
      new URL(`../static/assets/lang/lang-${id}.json`, import.meta.url),
      'utf8',
    ),
  );

const isPlural = (value) => typeof value?.other === 'string';

function flatten(value, path = [], out = []) {
  for (const [key, child] of Object.entries(value)) {
    if (child && typeof child === 'object' && !isPlural(child))
      flatten(child, [...path, key], out);
    else out.push([...path, key]);
  }
  return out;
}

const placeholders = (text) =>
  [...text.matchAll(/{[{%]\s*(\w+)\s*[%}]}/g)].map(([, name]) => name).sort();

for (const { id } of locales.filter(({ id }) => id !== 'en'))
  test(`the ${id} catalog covers every English key`, () => {
    const english = readCatalog('en');
    const catalog = readCatalog(id);
    // Spanish and others have one more form that only millions use.
    const rules = new Intl.PluralRules(id);
    const forms = new Set(
      Array.from({ length: 200 }, (_, count) => rules.select(count)),
    );
    const at = (source, path) =>
      path.reduce((current, part) => current?.[part], source);
    for (const path of flatten(english)) {
      const key = path.join('.');
      const source = at(english, path);
      const value = at(catalog, path);
      if (isPlural(value))
        for (const form of forms)
          assert.ok(value[form], `form ${form} of ${key}`);
      for (const text of isPlural(value) ? Object.values(value) : [value]) {
        assert.equal(typeof text, 'string', `missing ${key}`);
        assert.ok(text.length > 0, `empty ${key}`);
        assert.deepEqual(
          placeholders(text),
          placeholders(isPlural(source) ? source.other : source),
          `placeholders of ${key}`,
        );
      }
    }
  });

test('numbers take the form that the language has for them', () => {
  const key = '{%count%} items failed';
  const t = translator(
    { [key]: { one: '{%count%} A', few: '{%count%} B', other: '{%count%} C' } },
    'ru',
  );
  assert.deepEqual(
    [1, 3, 5, 21].map((count) => t(key, { count })),
    ['1 A', '3 B', '5 C', '21 A'],
  );
});
