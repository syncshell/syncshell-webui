import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  loadCatalog,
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
  assert.equal(resolveLocale({ search: '?lang=de', saved: 'zh-TW' }), 'zh-TW');
  assert.equal(
    resolveLocale({ saved: 'zh-TW', languages: ['en-US'] }),
    'zh-TW',
  );
  assert.equal(resolveLocale({ languages: ['en-US', 'zh-CN'] }), 'en');
  assert.equal(resolveLocale({ languages: ['de-DE'] }), 'en');
});

test('Chinese browser tags map to the shipped Chinese catalogs', () => {
  for (const tag of ['zh', 'zh-CN', 'zh_CN', 'zh-SG', 'zh-Hans-CN'])
    assert.equal(resolveLocale({ languages: [tag] }), 'zh-CN');
  for (const tag of ['zh-TW', 'zh_HK', 'zh-MO', 'zh-Hant-TW'])
    assert.equal(resolveLocale({ languages: [tag] }), 'zh-TW');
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

test('the shipped Chinese catalogs cover every English key', () => {
  const read = (name) =>
    JSON.parse(
      readFileSync(
        new URL(`../static/assets/lang/${name}`, import.meta.url),
        'utf8',
      ),
    );
  const flatten = (value, path = [], out = []) => {
    for (const [key, child] of Object.entries(value)) {
      if (child && typeof child === 'object')
        flatten(child, [...path, key], out);
      else out.push([...path, key]);
    }
    return out;
  };
  const paths = flatten(read('lang-en.json'));
  for (const name of ['lang-zh-CN.json', 'lang-zh-TW.json']) {
    const catalog = read(name);
    for (const path of paths) {
      const value = path.reduce((current, part) => current?.[part], catalog);
      const key = path.join('.');
      assert.equal(typeof value, 'string', `${name}: missing ${key}`);
      assert.ok(value.length > 0, `${name}: empty ${key}`);
    }
  }
});
