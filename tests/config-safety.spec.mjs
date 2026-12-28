import {
  keepConfig,
  showDevices,
  test,
  expect,
} from './playwright-fixtures.mjs';

test('nothing that needs the configuration opens before it is there', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/rest/system/error', async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto('/');

  const addFolder = page.getByRole('button', { name: /Add Folder/ });
  const addDevice = page.getByRole('button', { name: /Add Remote Device/ });
  await expect(addFolder).toBeDisabled();
  await showDevices(page);
  await expect(addDevice).toBeDisabled();
  await page.getByRole('link', { name: /Actions/ }).click();
  for (const name of ['Settings', 'Advanced', 'Show ID']) {
    const entry = page.getByRole('link', { name, exact: true });
    await expect(entry).toHaveAttribute('aria-disabled', 'true');
    await entry.dispatchEvent('click');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }

  release();
  await expect(addDevice).toBeEnabled();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
});

test('a folder shared meanwhile shows in the open device editor and stays shared', async ({
  page,
  syncthing,
}) => {
  syncthing.configure();
  const config = await keepConfig(page);
  await page.goto('/');
  await showDevices(page);
  const remote = page.locator('.dashboard-remotes .panel').first();
  await remote.locator('.panel-heading').click();
  await remote.getByRole('button', { name: /Edit/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit Device', exact: true });
  await expect(dialog).toBeVisible();

  const late = {
    ...structuredClone(config.current().folders[0]),
    id: 'late',
    label: 'Late folder',
    paused: true,
    devices: config
      .current()
      .devices.map(({ deviceID }) => ({ deviceID, encryptionPassword: '' })),
  };
  config.current().folders.push(late);
  await syncthing.emitEvent({
    id: 3,
    type: 'ConfigSaved',
    data: structuredClone(config.current()),
  });

  await dialog.getByRole('tab', { name: 'Sharing', exact: true }).click();
  await expect(
    dialog.getByRole('checkbox', { name: 'Late folder', exact: true }),
  ).toBeChecked();
  await dialog.getByRole('tab', { name: 'Advanced', exact: true }).click();
  await dialog
    .getByRole('combobox', { name: 'Compression', exact: true })
    .selectOption('never');
  await dialog.getByRole('button', { name: /Save/ }).click();
  await expect(dialog).toHaveCount(0);

  expect(config.writes).toEqual([
    {
      method: 'PATCH',
      path: expect.stringMatching(/^devices\/[\w-]+$/),
      body: { compression: 'never' },
    },
  ]);
});
