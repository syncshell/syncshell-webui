import {
  keepConfig,
  showDevices,
  test,
  expect,
} from './playwright-fixtures.mjs';

async function type(field, text) {
  await field.click();
  await field.press('Control+a');
  await field.press('Delete');
  await field.pressSequentially(text);
}

async function openEditor(page, area, name) {
  const panel = page.locator(area + ' .panel').first();
  await panel.locator('.panel-heading').click();
  await panel.getByRole('button', { name: /Edit/ }).click();
  const dialog = page.getByRole('dialog', { name, exact: true });
  await dialog.getByRole('tab', { name: 'Advanced', exact: true }).click();
  return dialog;
}

test('numbers arrive as they were typed', async ({ page, syncthing }) => {
  syncthing.configure();
  const config = await keepConfig(page);
  await page.goto('/');
  const dialog = await openEditor(page, '.dashboard-folders', 'Edit Folder');
  const space = dialog.getByLabel('Minimum Free Disk Space', { exact: true });
  for (const text of ['0.5', '1.05', '2.50', '10']) {
    await type(space, text);
    await expect(space).toHaveValue(text);
  }
  await type(space, '0.5');
  await dialog.getByRole('button', { name: /Save/ }).click();
  await expect(dialog).toHaveCount(0);

  expect(config.writes.at(-1).body.minDiskFree.value).toBe(0.5);
});

test('an emptied or partly typed number is not saved', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  const config = await keepConfig(page);
  await page.goto('/');
  const dialog = await openEditor(page, '.dashboard-folders', 'Edit Folder');
  const interval = dialog.getByLabel('Full Rescan Interval (s)', {
    exact: true,
  });
  for (const text of ['', '-', '-5']) {
    await type(interval, text);
    await dialog.getByRole('button', { name: /Save/ }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('tab', { name: 'General', exact: true }).click();
    await dialog.getByRole('button', { name: /Save/ }).click();
    await expect(dialog.getByRole('alert')).toContainText('number');
    await dialog.getByRole('tab', { name: 'Advanced', exact: true }).click();
  }

  expect(config.writes).toEqual([]);
});

test('a second address can be typed after a comma', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  const config = await keepConfig(page);
  await page.goto('/');
  await showDevices(page);
  const dialog = await openEditor(page, '.dashboard-remotes', 'Edit Device');
  const addresses = dialog.getByLabel('Addresses', { exact: true });
  await type(addresses, 'tcp://10.0.0.1:22000, tcp://10.0.0.2:22000');
  await expect(addresses).toHaveValue(
    'tcp://10.0.0.1:22000, tcp://10.0.0.2:22000',
  );
  await dialog.getByRole('button', { name: /Save/ }).click();
  await expect(dialog).toHaveCount(0);

  expect(config.writes.at(-1).body).toEqual({
    addresses: ['tcp://10.0.0.1:22000', 'tcp://10.0.0.2:22000'],
  });
});

test('advanced settings take negative numbers', async ({ page, syncthing }) => {
  syncthing.configure();
  const config = await keepConfig(page);
  await page.goto('/');
  await expect(page.locator('.dashboard-folders .panel-heading')).toBeVisible();
  await page.getByRole('link', { name: /Actions/ }).click();
  await page.getByRole('link', { name: 'Advanced', exact: true }).click();
  const dialog = page.getByRole('dialog').first();
  await dialog
    .locator('summary')
    .filter({ hasText: /^Folder: / })
    .first()
    .click();
  const conflicts = dialog.locator('#config-folders\\.0\\.maxConflicts');
  await type(conflicts, '-1');
  await expect(conflicts).toHaveValue('-1');
  await type(conflicts, '-2');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  expect(config.writes.at(-1).body).toEqual({ maxConflicts: -2 });
});

test('removing names what goes and starts on Cancel', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  const config = await keepConfig(page, (value) => {
    value.folders[0].label = 'Holiday photos';
    return value;
  });
  await page.goto('/');
  const editor = await openEditor(page, '.dashboard-folders', 'Edit Folder');
  await editor.getByRole('button', { name: 'Remove', exact: true }).click();
  const question = page.getByRole('dialog', {
    name: 'Remove Folder',
    exact: true,
  });
  await expect(question).toContainText('Holiday photos');
  await expect(
    question.getByRole('button', { name: 'Cancel', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(question).toHaveCount(0);

  expect(config.writes).toEqual([]);
});
