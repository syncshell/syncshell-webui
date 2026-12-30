import { test, expect } from './playwright-fixtures.mjs';

const FILE = 'FILE_INFO_TYPE_FILE';
const DIRECTORY = 'FILE_INFO_TYPE_DIRECTORY';

async function serveFiles(page) {
  const reads = [];
  const directories = {
    '': [
      { name: 'reports', type: DIRECTORY, size: 128 },
      { name: 'budget.ods', type: FILE, size: 2048 },
      { name: 'debug.log', type: FILE, size: 10 },
      { name: 'letter.odt', type: FILE, size: 6800 },
    ],
    reports: [{ name: 'year.pdf', type: FILE, size: 4096 }],
  };
  await page.route('**/rest/db/browse?*', (route) => {
    const query = new URL(route.request().url()).searchParams;
    // The number of conflicts asks for all names, the tree never does.
    if (!query.has('levels')) return route.fulfill({ json: [] });
    reads.push(query.get('prefix'));
    expect(query.get('levels')).toBe('0');
    return route.fulfill({ json: directories[query.get('prefix')] || [] });
  });
  await page.route('**/rest/db/need?*', (route) =>
    route.fulfill({
      json: {
        progress: [],
        queued: [],
        rest: [{ name: 'letter.odt', type: FILE, size: 6800 }],
      },
    }),
  );
  await page.route('**/rest/db/ignores?*', (route) =>
    route.fulfill({
      json: { ignore: ['*.log'], expanded: ['*.log', '**/*.log'] },
    }),
  );
  await page.route('**/rest/db/file?*', (route) => {
    const version = (size, version) => ({
      name: 'letter.odt',
      type: FILE,
      size,
      version,
      modified: '2026-09-08T12:00:00Z',
      modifiedBy: '',
    });
    return route.fulfill({
      json: {
        local: version(4900, ['A:1']),
        global: version(6800, ['A:1', 'B:1']),
        availability: [],
      },
    });
  });
  return { directories, reads };
}

const out = { needTotalItems: 1, needBytes: 6800, sequence: 5 };

test('the file tree unfolds by mouse and says what each file is', async ({
  page,
  syncthing,
}) => {
  syncthing.configure({ model: out });
  const { reads } = await serveFiles(page);
  await page.goto('/');

  const tree = page.getByRole('tree', { name: 'Files' });
  const row = (name) => tree.getByRole('treeitem', { name });
  await expect(row('Folder under test, Out of Sync')).toBeVisible();
  expect(reads).toEqual([]);

  await tree.getByText('Folder under test').click();
  await expect(row('budget.ods')).toBeVisible();
  await expect(row('debug.log, Ignored')).toBeVisible();
  await expect(row('letter.odt, Out of Sync')).toBeVisible();

  await tree.getByText('reports').click();
  await expect(row('year.pdf')).toBeVisible();
  expect(reads).toEqual(['', 'reports']);

  await tree.getByText('letter.odt').click();
  const letter = row('letter.odt, Out of Sync');
  await expect(letter).toContainText('Another device has the latest version.');
  await expect(letter).toContainText('Local (this device)4.79 KiB');
  await expect(letter).toContainText('Global (all devices)6.64 KiB');
  await letter.getByText('Global').click();
  await expect(letter).toHaveAttribute('aria-expanded', 'true');

  await tree.getByText('Folder under test').click();
  await expect(row('budget.ods')).toHaveCount(0);
});

test('a file on its way shows how much of it is here and where that came from', async ({
  page,
  syncthing,
}) => {
  syncthing.configure({ model: out });
  await serveFiles(page);
  await page.goto('/');
  const tree = page.getByRole('tree', { name: 'Files' });
  await tree.getByText('Folder under test').click();
  await tree.getByText('letter.odt').click();
  await expect(tree.getByText('Global')).toBeVisible();
  const bar = tree.getByRole('progressbar', { name: 'Syncing' });
  await expect(bar).toHaveCount(0);

  await syncthing.emitEvent({
    id: 2,
    type: 'DownloadProgress',
    data: {
      'test-folder': {
        'letter.odt': {
          total: 10,
          reused: 0,
          copiedFromOrigin: 3,
          copiedFromElsewhere: 0,
          pulled: 2,
          pulling: 1,
          bytesTotal: 6800,
          bytesDone: 3400,
        },
      },
    },
  });
  await expect(bar).toHaveAttribute('aria-valuenow', '50');
  await bar.hover();
  const tip = page.getByRole('tooltip').filter({ hasText: 'Downloaded' });
  await expect(tip).toContainText('Copied from original30%');
  await expect(tip).toContainText('Downloaded20%');
  await expect(tip).not.toContainText('Reused');

  await syncthing.emitEvent({ id: 3, type: 'DownloadProgress', data: {} });
  await expect(bar).toHaveCount(0);
});

test('the file tree works from the keyboard with one tab stop', async ({
  page,
  syncthing,
}) => {
  syncthing.configure({ model: out });
  await serveFiles(page);
  await page.goto('/');

  const tree = page.getByRole('tree', { name: 'Files' });
  const row = (name) => tree.getByRole('treeitem', { name });
  const folder = row('Folder under test');
  await expect(folder).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search all files' });
  await search.focus();
  await page.keyboard.press('Tab');
  await expect(folder).toBeFocused();

  await page.keyboard.press('ArrowRight');
  await expect(row('reports')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(row('reports')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(row('year.pdf')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(row('year.pdf')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(row('reports')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(row('year.pdf')).toHaveCount(0);
  await page.keyboard.press('End');
  await expect(row('letter.odt')).toBeFocused();
  await expect(tree.locator('[tabindex="0"].file-item')).toHaveCount(1);

  await page.keyboard.press('Shift+Tab');
  await expect(search).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(row('letter.odt')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(folder).toBeFocused();
});

test('new files appear, and a hidden tree asks for nothing', async ({
  page,
  syncthing,
}) => {
  syncthing.configure({ model: { sequence: 1 } });
  const { directories, reads } = await serveFiles(page);
  await page.goto('/');
  const tree = page.getByRole('tree', { name: 'Files' });
  await tree.getByText('Folder under test').click();
  await expect(tree.getByText('budget.ods')).toBeVisible();

  // Without a gap in the numbers, which would mean that events were missed.
  const summary = (id, sequence) =>
    syncthing.emitEvent({
      id,
      type: 'FolderSummary',
      data: {
        folder: 'test-folder',
        summary: {
          state: 'idle',
          errors: 0,
          pullErrors: 0,
          needTotalItems: 0,
          receiveOnlyTotalItems: 0,
          globalFiles: 1,
          localFiles: 1,
          sequence,
        },
      },
    });
  directories[''].push({ name: 'added.txt', type: FILE, size: 1 });
  await summary(2, 2);
  await expect(tree.getByText('added.txt')).toBeVisible();
  await summary(3, 2);

  await page.getByRole('tab', { name: 'Devices', exact: true }).click();
  const before = reads.length;
  directories[''].push({ name: 'later.txt', type: FILE, size: 1 });
  await summary(4, 3);
  await page.waitForTimeout(2500);
  expect(reads.length).toBe(before);
  await page.getByRole('tab', { name: 'Files and Folders' }).click();
  await expect(tree.getByText('later.txt')).toBeVisible();
});

test('the header names the device, and the logo moves only with data', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  let step = 2;
  let total = 1000;
  const started = Date.now();
  await page.route('**/rest/system/connections', async (route) => {
    const answer = await (await route.fetch()).json();
    total += step;
    for (const connection of Object.values(answer.connections))
      connection.connected = true;
    await route.fulfill({
      json: {
        ...answer,
        total: {
          ...answer.total,
          at: new Date().toISOString(),
          inBytesTotal: total,
          outBytesTotal: 0,
        },
      },
    });
  });
  await page.route('**/rest/system/status', async (route) => {
    const answer = await (await route.fetch()).json();
    await route.fulfill({ json: { ...answer, uptime: 200000 } });
  });
  await page.goto('/');

  const header = page.getByRole('navigation', { name: 'Main' });
  await expect(header.getByRole('img', { name: /Syncshell/ })).toBeVisible();
  await expect(header).toContainText('(BACKEND: SYNCTHING)');
  await expect(header).toContainText('(6.8 GiB)');
  await expect(header).toContainText('Uptime: 2d 7h');
  const uptime = await header.locator('.syncshell-uptime').boundingBox();
  const device = await header.locator('.syncshell-device').boundingBox();
  const menus = await header.locator('.navbar-right').boundingBox();
  const left = uptime.x - (device.x + device.width);
  const right = menus.x - (uptime.x + uptime.width);
  expect(Math.abs(left - right)).toBeLessThan(3);

  const mark = header.locator('.syncshell-mark');
  await page.waitForTimeout(Math.max(0, 7000 - (Date.now() - started)));
  await expect(mark).toHaveAttribute('data-state', 'still');
  const still = await mark.boundingBox();
  step = 500000;
  await expect(mark).toHaveAttribute('data-state', 'moving', {
    timeout: 8000,
  });
  expect(await mark.boundingBox()).toEqual(still);
  step = 0;
  await expect(mark).toHaveAttribute('data-state', 'still', { timeout: 8000 });
});

test('the logo stays still for those who asked for less motion', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let total = 0;
  await page.route('**/rest/system/connections', async (route) => {
    const answer = await (await route.fetch()).json();
    total += 500000;
    const connections = Object.fromEntries(
      Object.entries(answer.connections).map(([id, value]) => [
        id,
        { ...value, connected: true },
      ]),
    );
    await route.fulfill({
      json: {
        connections,
        total: { at: new Date().toISOString(), inBytesTotal: total },
      },
    });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Devices', exact: true }).click();
  const rate = page.locator('.dashboard-devices > .panel [href="#units"]');
  await expect(rate.first()).toContainText('KiB/s', { timeout: 8000 });
  await expect(page.locator('.syncshell-mark')).toHaveAttribute(
    'data-state',
    'still',
  );
});
