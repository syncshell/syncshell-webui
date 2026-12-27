import { keepConfig, test, expect } from './playwright-fixtures.mjs';

test('editor enforces folder restrictions and orders attribute rules', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  const config = await keepConfig(page, (value) => {
    Object.assign(value.folders[0], {
      label: 'Folder under test',
      blockIndexing: true,
    });
    return value;
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Folder under test/ }).click();
  await page
    .locator('.dashboard-folders')
    .getByRole('button', { name: /Edit/ })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Edit Folder', exact: true });
  await dialog.getByRole('tab', { name: 'Advanced', exact: true }).click();
  const type = dialog.getByRole('combobox', {
    name: 'Folder Type',
    exact: true,
  });
  await expect(type).toHaveAttribute('aria-describedby', 'editor-type-help');
  await expect(dialog.locator('#editor-type-help')).toContainText(
    'Controls how changes travel',
  );
  await expect(type.locator('option[value=receiveencrypted]')).toHaveCount(0);
  await type.selectOption('sendonly');
  await expect(
    dialog.getByRole('checkbox', { name: 'Sync Ownership', exact: true }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole('combobox', { name: 'File Pull Order', exact: true }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole('checkbox', { name: 'Block Indexing', exact: true }),
  ).toBeChecked();
  await type.selectOption('sendreceive');
  await dialog
    .getByRole('checkbox', { name: 'Sync Extended Attributes', exact: true })
    .check();
  await expect(
    dialog.getByRole('checkbox', {
      name: 'Send Extended Attributes',
      exact: true,
    }),
  ).toBeChecked();
  await expect(
    dialog.getByRole('checkbox', {
      name: 'Send Extended Attributes',
      exact: true,
    }),
  ).toBeDisabled();
  await dialog
    .getByRole('button', { name: 'Add filter entry', exact: true })
    .click();
  await dialog
    .getByRole('textbox', { name: 'Active filter rules 1', exact: true })
    .fill('*');
  await dialog.getByRole('checkbox', { name: 'permit 1', exact: true }).check();
  await dialog
    .getByRole('button', { name: 'Add filter entry', exact: true })
    .click();
  await dialog
    .getByRole('textbox', { name: 'Active filter rules 1', exact: true })
    .fill('user.secret.*');
  await expect(
    dialog.getByRole('textbox', { name: 'Active filter rules 2', exact: true }),
  ).toHaveValue('*');
  await dialog.getByRole('button', { name: /Save/ }).click();
  await expect(dialog).toHaveCount(0);
  expect(config.current().folders[0].xattrFilter.entries).toEqual([
    { match: 'user.secret.*', permit: false },
    { match: '*', permit: true },
  ]);
});

test('a new folder stays paused through ignore load/save failures and retries', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  let ignoreReads = 0,
    ignoreWrites = 0;
  const operations = [];
  const config = await keepConfig(page, (value) => {
    value.defaults.ignores.lines = ['*.tmp', '// default'];
    value.defaults.folder.path = '/test/default';
    return value;
  });
  const isPaused = () =>
    config.current().folders.find((folder) => folder.id === 'editor-new')
      ?.paused;
  await page.route('**/rest/system/browse?*', (route) =>
    route.fulfill({ json: ['/test/folder'] }),
  );
  await page.route('**/rest/db/ignores?*', async (route) => {
    if (route.request().method() === 'GET') {
      ignoreReads++;
      return ignoreReads === 1
        ? route.fulfill({ status: 500, body: 'test ignore load failed' })
        : route.fulfill({ json: { ignore: [] } });
    }
    ignoreWrites++;
    operations.push({
      type: 'ignores',
      lines: route.request().postDataJSON().ignore,
    });
    return ignoreWrites === 1
      ? route.fulfill({ status: 500, body: 'test ignore write failed' })
      : route.fulfill({
          json: { ignore: route.request().postDataJSON().ignore },
        });
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Add Folder/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Folder', exact: true });
  await dialog.getByRole('tab', { name: 'Advanced', exact: true }).click();
  await dialog
    .getByRole('combobox', { name: 'Folder Type', exact: true })
    .selectOption('receiveencrypted');
  await expect(
    dialog.getByRole('tab', { name: 'Ignore Patterns', exact: true }),
  ).toHaveAttribute('aria-disabled', 'true');
  await expect(
    dialog.getByRole('checkbox', { name: 'Watch for Changes', exact: true }),
  ).toBeDisabled();
  await dialog
    .getByRole('combobox', { name: 'Folder Type', exact: true })
    .selectOption('sendreceive');
  await dialog.getByRole('tab', { name: 'General', exact: true }).click();
  await dialog
    .getByRole('textbox', { name: 'Folder ID', exact: true })
    .fill('editor-new');
  await dialog
    .getByRole('textbox', { name: 'Folder Label', exact: true })
    .fill('New label');
  await expect(
    dialog.getByRole('combobox', { name: 'Folder Path', exact: true }),
  ).toHaveValue(/New label$/);
  await dialog
    .getByRole('combobox', { name: 'Folder Path', exact: true })
    .fill('/test/explicit');
  await dialog
    .getByRole('textbox', { name: 'Folder Label', exact: true })
    .fill('Renamed label');
  await expect(
    dialog.getByRole('combobox', { name: 'Folder Path', exact: true }),
  ).toHaveValue('/test/explicit');
  await dialog
    .getByRole('tab', { name: 'Ignore Patterns', exact: true })
    .click();
  const add = dialog.getByRole('checkbox', {
    name: 'Add Ignore Patterns',
    exact: true,
  });
  await expect(add).not.toBeChecked();
  await add.check();
  const save = dialog.getByRole('button', { name: /Save/ });
  await save.click();
  await expect(dialog).toContainText('test ignore load failed');
  await expect(save).toBeDisabled();
  expect(isPaused()).toBe(true);
  expect(operations).toEqual([]);
  await dialog.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(
    dialog.getByRole('textbox', { name: 'Ignore Patterns', exact: true }),
  ).toHaveValue('*.tmp\n// default');
  await save.click();
  await expect(dialog).toContainText('test ignore write failed');
  expect(operations.at(-1).type).toBe('ignores');
  expect(isPaused()).toBe(true);
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(config.writes.at(-1)).toEqual({
    method: 'PATCH',
    path: 'folders/editor-new',
    body: { paused: false },
  });
  expect(ignoreWrites).toBe(2);
});
