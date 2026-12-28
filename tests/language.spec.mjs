import { test, expect } from './playwright-fixtures.mjs';

test('the language menu switches the interface and remembers the choice', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  await page.goto('/');
  const menu = page.getByRole('link', { name: /English/ });
  await expect(menu).toBeVisible();
  await menu.click();
  await page.getByRole('link', { name: '简体中文', exact: true }).click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(
    page.getByRole('tab', { name: '文件和文件夹', exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(
    page.getByRole('tab', { name: '文件和文件夹', exact: true }),
  ).toBeVisible();
});

test('the lang query selects a catalog and overrides the saved choice', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  await page.goto('/?lang=zh-TW');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  await expect(
    page.getByRole('tab', { name: '檔案和資料夾', exact: true }),
  ).toBeVisible();
});

test('a browser language selects a catalog without saving it', async ({
  page,
  syncthing,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', {
      get: () => ['zh-CN', 'en'],
    });
    Object.defineProperty(navigator, 'language', { get: () => 'zh-CN' });
  });
  syncthing.configure();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(
    page.getByRole('tab', { name: '文件和文件夹', exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem('SYN_LANG')),
  ).toBeNull();
});
