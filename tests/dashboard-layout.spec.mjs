import { showDevices, test, expect } from './playwright-fixtures.mjs';

async function box(locator) {
  const value = await locator.boundingBox();
  expect(value).not.toBeNull();
  return value;
}

test('dashboard cards keep useful widths across viewports', async ({
  page,
  syncthing,
}) => {
  syncthing.configure({
    folder: {
      label: 'project omarchy-dropbox-selective-sync-widget',
    },
  });
  await page.goto('/');

  const primary = page.locator('.dashboard-primary.active');
  const files = page.locator('.dashboard-files');
  const folders = page.locator('.dashboard-folders');
  const local = page.locator('.dashboard-devices > .panel');
  const remote = page.locator('.dashboard-remotes .panel').first();
  const filesTab = page.getByRole('tab', { name: 'Files and Folders' });

  await page.setViewportSize({ width: 1908, height: 954 });
  const desktopFiles = await box(files);
  const desktopFolders = await box(folders);
  expect((await box(primary)).width).toBeGreaterThan(1800);
  expect(desktopFolders.width).toBeGreaterThan(580);
  expect(desktopFiles.width).toBeGreaterThan(1180);
  expect(desktopFiles.x).toBeLessThan(desktopFolders.x);
  const tree = await box(files.getByLabel('Search all files'));
  const card = await box(folders.locator('.panel').first());
  expect(Math.abs(tree.y - card.y)).toBeLessThan(1);

  await showDevices(page);
  const desktopLocal = await box(local);
  const desktopRemote = await box(remote);
  expect(desktopLocal.width).toBeGreaterThan(560);
  expect(desktopRemote.width).toBeGreaterThan(560);
  expect(Math.abs(desktopLocal.y - desktopRemote.y)).toBeLessThan(1);
  expect(desktopLocal.x).toBeLessThan(desktopRemote.x);

  await page.setViewportSize({ width: 900, height: 954 });
  const tabletLocal = await box(local);
  expect(tabletLocal.width).toBeGreaterThan(600);
  expect((await box(remote)).y).toBeGreaterThan(tabletLocal.y);
  await filesTab.click();
  expect((await box(folders)).y).toBeGreaterThan((await box(files)).y);

  await page.setViewportSize({ width: 390, height: 954 });
  await expect(primary).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  const title = page
    .locator('.dashboard-folders .panel-title-text')
    .filter({ hasText: 'project omarchy-dropbox-selective-sync-widget' });
  expect(
    await title.evaluate((node) => node.scrollWidth > node.clientWidth),
  ).toBe(true);
});
