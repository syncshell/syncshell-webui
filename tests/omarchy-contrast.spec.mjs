import { readFile } from 'node:fs/promises';
import { test, expect } from './playwright-fixtures.mjs';

const catppuccin = {
  mode: 'dark',
  background: '#1e1e2e',
  foreground: '#cdd6f4',
  surface: '#313244',
  surface_dark: '#101019',
  foreground_dark: '#6c7086',
  foreground_light: '#bac2de',
  accent: '#89b4fa',
  muted: '#585b70',
  selection: '#45475a',
  green: '#a6e3a1',
  yellow: '#f9e2af',
  red: '#f38ba8',
  cyan: '#94e2d5',
  blue: '#89b4fa',
  magenta: '#f5c2e7',
  orange: '#f6b6ab',
};
const template = await readFile(
  new URL('../integration/omarchy-theme.css.in', import.meta.url),
  'utf8',
);
const refresh = await readFile(
  new URL('../integration/omarchy-theme-refresh.js', import.meta.url),
  'utf8',
);
const palettes = {
  catppuccin,
  'catppuccin-latte': {
    mode: 'light',
    background: '#eff1f5',
    foreground: '#4c4f69',
    surface: '#dce0e8',
    surface_dark: '#d7d8dc',
    foreground_dark: '#9ca0b0',
    foreground_light: '#5c5f77',
    accent: '#1e66f5',
    muted: '#acb0be',
    selection: '#ccd0da',
    green: '#40a02b',
    yellow: '#df8e1d',
    red: '#d20f39',
    cyan: '#179299',
    blue: '#1e66f5',
    magenta: '#ea76cb',
    orange: '#d84e2b',
  },
  ethereal: {
    mode: 'dark',
    background: '#060b1e',
    foreground: '#ffcead',
    surface: '#131a3a',
    surface_dark: '#030610',
    foreground_dark: '#6d7db6',
    foreground_light: '#c9b8a6',
    accent: '#7d82d9',
    muted: '#6d7db6',
    selection: '#252e56',
    green: '#92a593',
    yellow: '#e9bb4f',
    red: '#ed5b5a',
    cyan: '#a3bfd1',
    blue: '#7d82d9',
    magenta: '#c89dc1',
    orange: '#eb8b54',
  },
  everforest: {
    mode: 'dark',
    background: '#2d353b',
    foreground: '#d3c6aa',
    surface: '#343f44',
    surface_dark: '#181d20',
    foreground_dark: '#4f585e',
    foreground_light: '#9da9a0',
    accent: '#7fbbb3',
    muted: '#475258',
    selection: '#3d484d',
    green: '#a7c080',
    yellow: '#dbbc7f',
    red: '#e67e80',
    cyan: '#83c092',
    blue: '#7fbbb3',
    magenta: '#d699b6',
    orange: '#e09d7f',
  },
  'flexoki-light': {
    mode: 'light',
    background: '#fffcf0',
    foreground: '#100f0f',
    surface: '#e6e4d9',
    surface_dark: '#e5e2d8',
    foreground_dark: '#878580',
    foreground_light: '#403e3c',
    accent: '#205ea6',
    muted: '#b7b5ac',
    selection: '#cecdc3',
    green: '#879a39',
    yellow: '#d0a215',
    red: '#d14d41',
    cyan: '#3aa99f',
    blue: '#205ea6',
    magenta: '#ce5d97',
    orange: '#d0772b',
  },
  'osaka-jade': {
    mode: 'dark',
    background: '#111c18',
    foreground: '#c1c497',
    surface: '#23372b',
    surface_dark: '#090f0d',
    foreground_dark: '#81b8a8',
    foreground_light: '#d6d5bc',
    accent: '#509475',
    muted: '#53685b',
    selection: '#32473b',
    green: '#549e6a',
    yellow: '#459451',
    bright_yellow: '#e5c736',
    red: '#ff5345',
    cyan: '#2dd5b7',
    blue: '#509475',
    magenta: '#d2689c',
    orange: '#a2734b',
  },
  miasma: {
    mode: 'dark',
    background: '#222222',
    foreground: '#c2c2b0',
    surface: '#2c2c2c',
    surface_dark: '#121212',
    foreground_dark: '#555555',
    foreground_light: '#8a8a7e',
    accent: '#78824b',
    muted: '#666666',
    selection: '#383838',
    green: '#5f875f',
    yellow: '#b36d43',
    red: '#685742',
    cyan: '#c9a554',
    blue: '#78824b',
    magenta: '#bb7744',
    orange: '#8d6242',
  },
  'retro-82': {
    mode: 'dark',
    background: '#05182e',
    foreground: '#f6dcac',
    surface: '#0a2540',
    surface_dark: '#020c17',
    foreground_dark: '#3f8f8a',
    foreground_light: '#a7c9c6',
    accent: '#faa968',
    muted: '#2a6b78',
    selection: '#134e5a',
    green: '#028391',
    yellow: '#e97b3c',
    red: '#f85525',
    cyan: '#8cbfb8',
    blue: '#3f8f8a',
    magenta: '#3f8f8a',
    orange: '#faa968',
  },
  lumon: {
    mode: 'dark',
    background: '#16242d',
    foreground: '#d6e2ee',
    surface: '#1b2d40',
    surface_dark: '#0b1216',
    foreground_dark: '#4d86b0',
    foreground_light: '#d6e2ee',
    accent: '#8bc9eb',
    muted: '#304860',
    selection: '#243d56',
    green: '#5e95bc',
    yellow: '#6fa4c9',
    red: '#4d86b0',
    cyan: '#b4e4f6',
    blue: '#6fb8e3',
    magenta: '#8bc9eb',
    orange: '#8bc9eb',
  },
  lupine: {
    mode: 'light',
    background: '#fafafa',
    foreground: '#212121',
    surface: '#f5f5f5',
    surface_dark: '#dedede',
    foreground_dark: '#757575',
    foreground_light: '#424242',
    accent: '#3264eb',
    muted: '#9e9e9e',
    selection: '#d0d0d0',
    green: '#4a2fd0',
    yellow: '#026fde',
    red: '#c900c4',
    cyan: '#0c67de',
    blue: '#3264eb',
    magenta: '#8a4ad7',
    orange: '#026fde',
  },
  'last-horizon': {
    mode: 'dark',
    background: '#0c0b0c',
    foreground: '#fafcfb',
    surface: '#0c0b0c',
    surface_dark: '#060606',
    foreground_dark: '#584e51',
    foreground_light: '#cfd3cd',
    accent: '#b59790',
    muted: '#584e51',
    selection: '#584e51',
    green: '#87a9b0',
    yellow: '#6b5e73',
    red: '#c38b7b',
    cyan: '#a5a0b6',
    blue: '#b59790',
    magenta: '#c4d8e2',
    orange: '#6b5e73',
  },
  kanagawa: {
    mode: 'dark',
    background: '#1f1f28',
    foreground: '#dcd7ba',
    surface: '#223249',
    surface_dark: '#111116',
    foreground_dark: '#727169',
    foreground_light: '#c8c093',
    accent: '#dcd7ba',
    muted: '#54546d',
    selection: '#363646',
    green: '#76946a',
    yellow: '#c0a36e',
    red: '#c34043',
    cyan: '#6a9589',
    blue: '#7e9cd8',
    magenta: '#957fb8',
    orange: '#c17158',
  },
  gruvbox: {
    mode: 'dark',
    background: '#282828',
    foreground: '#d4be98',
    surface: '#3c3836',
    surface_dark: '#161616',
    foreground_dark: '#7c6f64',
    foreground_light: '#bdae93',
    accent: '#7daea3',
    muted: '#665c54',
    selection: '#504945',
    green: '#a9b665',
    yellow: '#d8a657',
    red: '#ea6962',
    cyan: '#89b482',
    blue: '#7daea3',
    magenta: '#d3869b',
    orange: '#e1875c',
  },
  hackerman: {
    mode: 'dark',
    background: '#0b0c16',
    foreground: '#ddf7ff',
    surface: '#151828',
    surface_dark: '#06060c',
    foreground_dark: '#6a6e95',
    foreground_light: '#b5c5db',
    accent: '#82fb9c',
    muted: '#2d3450',
    selection: '#1f253a',
    green: '#4fe88f',
    yellow: '#50f7d4',
    red: '#50f872',
    cyan: '#7cf8f7',
    blue: '#829dd4',
    magenta: '#86a7df',
    orange: '#50f7a3',
  },
  solitude: {
    mode: 'dark',
    background: '#101315',
    foreground: '#cacccc',
    surface: '#101315',
    surface_dark: '#080a0b',
    foreground_dark: '#4b4e55',
    foreground_light: '#cbc2be',
    accent: '#798186',
    muted: '#4b4e55',
    selection: '#343d41',
    green: '#9fa5a9',
    yellow: '#d9dbdc',
    red: '#565d60',
    cyan: '#707070',
    blue: '#798186',
    magenta: '#aeaeae',
    orange: '#d9dbdc',
  },
  'matte-black': {
    mode: 'dark',
    background: '#121212',
    foreground: '#bebebe',
    surface: '#1e1e1e',
    surface_dark: '#090909',
    foreground_dark: '#555555',
    foreground_light: '#8a8a8d',
    accent: '#e68e0d',
    muted: '#333333',
    selection: '#2a2a2a',
    green: '#ffc107',
    yellow: '#b91c1c',
    red: '#d35f5f',
    cyan: '#bebebe',
    blue: '#e68e0d',
    magenta: '#d35f5f',
    orange: '#c63d3d',
  },
  nord: {
    mode: 'dark',
    background: '#2e3440',
    foreground: '#d8dee9',
    surface: '#3b4252',
    surface_dark: '#191c23',
    foreground_dark: '#667080',
    foreground_light: '#adb5c4',
    accent: '#81a1c1',
    muted: '#4c566a',
    selection: '#434c5e',
    green: '#a3be8c',
    yellow: '#ebcb8b',
    red: '#bf616a',
    cyan: '#88c0d0',
    blue: '#81a1c1',
    magenta: '#b48ead',
    orange: '#d5967a',
  },
  ristretto: {
    mode: 'dark',
    background: '#2c2525',
    foreground: '#e6d9db',
    surface: '#3d2f2a',
    surface_dark: '#181414',
    foreground_dark: '#72696a',
    foreground_light: '#c3b7b8',
    accent: '#f38d70',
    muted: '#72696a',
    selection: '#403e41',
    green: '#adda78',
    yellow: '#f9cc6c',
    red: '#fd6883',
    cyan: '#85dacc',
    blue: '#f38d70',
    magenta: '#a8a9eb',
    orange: '#fb9a77',
  },
  'rose-pine': {
    mode: 'light',
    background: '#faf4ed',
    foreground: '#575279',
    surface: '#f2e9e1',
    surface_dark: '#e1dbd5',
    foreground_dark: '#9893a5',
    foreground_light: '#6e6a86',
    accent: '#56949f',
    muted: '#cecacd',
    selection: '#dfdad9',
    green: '#286983',
    yellow: '#ea9d34',
    red: '#b4637a',
    cyan: '#d7827e',
    blue: '#56949f',
    magenta: '#907aa9',
    orange: '#cf8057',
  },
  'tokyo-night': {
    mode: 'dark',
    background: '#1a1b26',
    foreground: '#a9b1d6',
    surface: '#24283b',
    surface_dark: '#0e0e14',
    foreground_dark: '#565f89',
    foreground_light: '#b4bee6',
    accent: '#7aa2f7',
    muted: '#414868',
    selection: '#292e42',
    green: '#9ece6a',
    yellow: '#e0af68',
    red: '#f7768e',
    cyan: '#449dab',
    blue: '#7aa2f7',
    magenta: '#ad8ee6',
    orange: '#eb927b',
  },
  vantablack: {
    mode: 'dark',
    background: '#000000',
    foreground: '#ffffff',
    surface: '#1a1a1a',
    surface_dark: '#070707',
    foreground_dark: '#505050',
    foreground_light: '#ececec',
    accent: '#8d8d8d',
    muted: '#7a7a7a',
    selection: '#1a1a1a',
    green: '#b6b6b6',
    yellow: '#cecece',
    red: '#a4a4a4',
    cyan: '#b0b0b0',
    blue: '#8d8d8d',
    magenta: '#9b9b9b',
    orange: '#b9b9b9',
  },
  white: {
    mode: 'light',
    background: '#ffffff',
    foreground: '#000000',
    surface: '#c0c0c0',
    surface_dark: '#e8e8e8',
    foreground_dark: '#c0c0c0',
    foreground_light: '#000000',
    accent: '#6e6e6e',
    muted: '#808080',
    selection: '#c0c0c0',
    green: '#3a3a3a',
    yellow: '#4a4a4a',
    red: '#2a2a2a',
    cyan: '#3e3e3e',
    blue: '#1a1a1a',
    magenta: '#2e2e2e',
    orange: '#4a4a4a',
  },
};

const hostPalette = JSON.parse(
  await readFile(
    new URL('../integration/host-palette.json', import.meta.url),
    'utf8',
  ),
);
// Material You shells export semantic roles, not terminal colors; these are
// Dux Shell's default purple theme with its fixed success, warning and info.
const hostPalettes = {
  'dux-purple-dark': {
    mode: 'dark',
    background: '#141218',
    surface: '#211f24',
    surfaceVariant: '#2b292f',
    foreground: '#e6e0e9',
    muted: '#cac4cf',
    accent: '#d0bcff',
    success: '#4caf50',
    warning: '#ff9800',
    danger: '#f2b8b5',
    border: '#948f99',
    info: '#2196f3',
  },
  'dux-purple-light': {
    mode: 'light',
    background: '#fef7ff',
    surface: '#f2ecf4',
    surfaceVariant: '#ece6ee',
    foreground: '#1d1b20',
    muted: '#49454e',
    accent: '#6750a4',
    success: '#4caf50',
    warning: '#ff9800',
    danger: '#f2b8b5',
    border: '#7a757f',
    info: '#2196f3',
  },
};
for (const [name, roles] of Object.entries(hostPalettes))
  palettes[name] = Object.fromEntries(
    Object.entries(hostPalette.tokens).map(([token, role]) => [
      token,
      roles[role],
    ]),
  );
const derivedText = {
  'rose-pine': 'color(srgb 0.102353 0.0964706 0.142353)',
  'catppuccin-latte': 'color(srgb 0.0596078 0.0619608 0.0823529)',
};
const semanticText = {
  'dux-purple-light': {
    success: '#1d1b20',
    warning: '#1d1b20',
    danger: '#1d1b20',
  },
  ethereal: { danger: '#ffcead' },
  gruvbox: { danger: '#d4be98' },
  kanagawa: { success: '#dcd7ba', danger: '#dcd7ba' },
  'last-horizon': { warning: '#fafcfb' },
  lupine: { warning: '#212121', danger: '#212121' },
  lumon: { warning: '#0b1216', danger: '#d6e2ee' },
  'retro-82': { success: '#f6dcac', danger: '#f6dcac' },
  'osaka-jade': {
    success: '#c1c497',
    warning: '#c1c497',
    danger: '#c1c497',
  },
  miasma: {
    success: '#c2c2b0',
    warning: '#c2c2b0',
    danger: '#c2c2b0',
  },
  'flexoki-light': {
    success: '#100f0f',
    warning: '#100f0f',
    danger: '#100f0f',
  },
  solitude: { danger: '#d9dbdc' },
  ristretto: { danger: '#181414' },
  nord: { danger: '#d8dee9' },
  'matte-black': { warning: '#ffc107', danger: '#ffc107' },
};
const semanticFills = {
  'osaka-jade': {
    success: 'color(srgb 0.184902 0.339216 0.238824)',
    warning: 'color(srgb 0.316078 0.31098 0.129412)',
    danger: 'color(srgb 0.486667 0.206863 0.173529)',
  },
  miasma: {
    success: 'color(srgb 0.252941 0.331373 0.252941)',
    warning: 'color(srgb 0.417647 0.280392 0.198039)',
    danger: 'color(srgb 0.352941 0.299608 0.233726)',
  },
  'retro-82': {
    success: 'color(srgb 0.0113725 0.387843 0.452157)',
    danger: 'color(srgb 0.591373 0.237647 0.159216)',
  },
  lumon: {
    success: 'rgb(180, 228, 246)',
    danger: 'color(srgb 0.215686 0.371765 0.484706)',
  },
  'catppuccin-latte': {
    success: 'color(srgb 0.542647 0.762451 0.505294)',
    warning: 'color(srgb 0.898039 0.702451 0.431373)',
    danger: 'color(srgb 0.883235 0.524118 0.610588)',
  },
  'rose-pine': {
    success: 'color(srgb 0.362745 0.548039 0.617647)',
    warning: 'color(srgb 0.933333 0.70098 0.385294)',
    danger: 'color(srgb 0.77451 0.530392 0.591176)',
  },
  ethereal: { danger: 'color(srgb 0.567059 0.231373 0.258824)' },
  gruvbox: { danger: 'color(srgb 0.385098 0.233333 0.225098)' },
  lupine: {
    warning: 'color(srgb 0.202353 0.544314 0.892549)',
    danger: 'color(srgb 0.845882 0.294118 0.832157)',
  },
  kanagawa: {
    success: 'color(srgb 0.292157 0.35098 0.286275)',
    danger: 'color(srgb 0.636078 0.225098 0.241569)',
  },
  'flexoki-light': { danger: 'color(srgb 0.837647 0.370588 0.323529)' },
  nord: { danger: 'color(srgb 0.521569 0.309804 0.349804)' },
  'matte-black': {
    warning: 'color(srgb 0.66 0.105882 0.105882)',
    danger: 'color(srgb 0.524706 0.251765 0.251765)',
  },
};
const rgb = (hex) =>
  `rgb(${hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16))
    .join(', ')})`;

async function contrast(element) {
  return element.evaluate((el) => {
    const luminance = (color) => {
      // These samples are opaque; an 8-bit canvas loses fractional CSS colors.
      if (!/^(rgba?\(|color\(srgb )/.test(color))
        throw new Error(`Unsupported computed color: ${color}`);
      const channels = color.match(/[\d.]+/g).map(Number);
      if (channels.length > 3 && channels[3] !== 1)
        throw new Error(`Expected an opaque color: ${color}`);
      return channels
        .slice(0, 3)
        .map((v) => (color.startsWith('color(srgb ') ? v : v / 255))
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    };
    const style = getComputedStyle(el);
    const [low, high] = [
      luminance(style.color),
      luminance(style.backgroundColor),
    ].sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05);
  });
}

test('contrast measurements preserve fractional sRGB colors', async ({
  page,
}) => {
  await page.setContent(
    '<div style="color:#c2c2b0;background:color-mix(in srgb,#5f875f 50%,#222222)">Sample</div>',
  );
  const sample = page.locator('div');
  expect(await contrast(sample)).toBeCloseTo(4.510219, 4);
  await sample.evaluate((el) => {
    el.style.backgroundColor = 'rgb(64, 85, 64)';
  });
  expect(await contrast(sample)).toBeCloseTo(4.490762, 4);
  expect(await contrast(sample)).toBeLessThan(4.5);
});

for (const [name, palette, scheme] of Object.entries(palettes).flatMap(
  ([name, palette]) =>
    ['dark', 'light'].map((scheme) => [name, palette, scheme]),
)) {
  test(`${name} contrast and native palette refresh with browser ${scheme}`, async ({
    page,
    syncthing,
  }) => {
    syncthing.configure();
    let current = { ...palette, palette: name };
    let version = '1';
    const roundTrip =
      ['everforest', 'lumon', 'retro-82', 'osaka-jade'].includes(name) ||
      name in derivedText;
    const recover = roundTrip && scheme === 'dark';
    if (recover)
      current = Object.fromEntries(
        Object.entries(current).map(([key, value]) => [
          key,
          value.startsWith('#') ? '#808080' : value,
        ]),
      );
    await page.route('**/theme-version.txt', (route) =>
      route.fulfill({ body: version }),
    );
    await page.route('**/assets/js/omarchy_theme_refresh.js', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: refresh }),
    );
    await page.emulateMedia({ colorScheme: scheme });
    await page.route('**/assets/css/theme.css*', (route) =>
      route.fulfill({
        contentType: 'text/css',
        body:
          `@import "syncshell-${current.mode}.css";\n` +
          template.replace(/{{(\w+)}}/g, (_, key) => {
            if (key === 'bright_yellow')
              return current.bright_yellow ?? current.yellow;
            if (!(key in current))
              throw new Error(`Unresolved palette value: ${key}`);
            return current[key];
          }),
      }),
    );
    await page.goto('/');
    await page.getByRole('button', { name: /Folder under test/ }).waitFor();
    await expect(page.locator('html')).toHaveCSS('color-scheme', palette.mode);
    const initialError = recover ? page.waitForEvent('pageerror') : null;
    await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.dataset.themeVersion = '1';
          script.src = 'assets/js/omarchy_theme_refresh.js';
          script.onload = resolve;
          script.onerror = reject;
          document.head.append(script);
        }),
    );
    if (recover) {
      expect((await initialError).message).toBe(
        'No readable Omarchy foreground for success',
      );
      current = { ...palette, palette: name };
      version = '2';
      await page.evaluate(() =>
        document.dispatchEvent(new Event('visibilitychange')),
      );
      await expect(page.locator('html')).toHaveCSS(
        '--color-danger-text',
        derivedText[name]
          ? `color-mix(in srgb, ${palette.foreground} ${name === 'rose-pine' ? 30 : 20}%, black)`
          : (semanticText[name]?.danger ?? palette.background),
      );
    }
    await expect(page.locator('html')).toHaveCSS(
      '--color-success',
      palette.green,
    );
    await expect(page.locator('html')).toHaveCSS(
      '--color-warning',
      palette.yellow,
    );
    await page.evaluate(() => {
      const gallery = document.createElement('section');
      gallery.id = 'omarchy-contrast';
      gallery.style.padding = '24px';
      gallery.innerHTML = ['success', 'warning', 'danger']
        .map(
          (tone) => `
        <article data-tone="${tone}"><button class="btn btn-${tone}">${tone}</button>
        <div class="alert alert-${tone}">Alert <a href="#">Link</a>
          <button class="btn btn-link" aria-label="Close">x</button></div>
        <div class="panel-${tone}"><h2 class="panel-heading">Notification
          <svg class="identicon"><rect width="10" height="10" /></svg></h2></div></article>`,
        )
        .join('');
      document.body.prepend(gallery);
    });
    await page.evaluate(() => {
      const button = document.createElement('button');
      button.className = 'btn btn-primary';
      button.textContent = 'Save';
      document.querySelector('#omarchy-contrast').append(button);
    });
    const main = page.locator('#omarchy-contrast > .btn-primary');
    await expect(main).toHaveCSS('background-color', rgb(palette.accent));
    expect(await contrast(main)).toBeGreaterThanOrEqual(4.5);
    await main.hover();
    expect(await contrast(main)).toBeGreaterThanOrEqual(4.5);
    for (const tone of ['success', 'warning', 'danger']) {
      const card = page.locator(`#omarchy-contrast [data-tone=${tone}]`);
      const button = card.locator(':scope > button');
      const foreground =
        derivedText[name] ??
        rgb(semanticText[name]?.[tone] ?? palette.background);
      const fills = [];
      for (const state of ['normal', 'hover', 'focus', 'active']) {
        await button.evaluate((el) => el.blur());
        await page.mouse.move(0, 0);
        if (state === 'hover' || state === 'active') await button.hover();
        if (state === 'focus') {
          await button.focus();
          await page.keyboard.press('Shift+Tab');
          await page.keyboard.press('Tab');
          await expect(button).toBeFocused();
          if (palette.mode === 'light')
            await expect(button).toHaveCSS('outline-style', 'auto');
          else
            await expect(button).toHaveCSS(
              'outline',
              `${rgb(palette.cyan)} solid 2px`,
            );
        }
        if (state === 'active') await page.mouse.down();
        await expect(button).toHaveCSS('color', foreground);
        if (state === 'normal')
          await expect(button).toHaveCSS(
            'background-color',
            semanticFills[name]?.[tone] ??
              rgb(
                palette[
                  { success: 'green', warning: 'yellow', danger: 'red' }[tone]
                ],
              ),
          );
        if (name === 'everforest' && tone === 'danger' && state !== 'normal')
          await expect(button).toHaveCSS(
            'background-color',
            state === 'active'
              ? 'color(srgb 0.887059 0.550588 0.534902)'
              : 'color(srgb 0.89451 0.522353 0.518431)',
          );
        if (name === 'retro-82' && tone === 'warning' && state === 'active')
          await expect(button).toHaveCSS(
            'background-color',
            'color(srgb 0.779608 0.424118 0.227059)',
          );
        expect(await contrast(button)).toBeGreaterThanOrEqual(4.5);
        fills.push(
          await button.evaluate((el) => getComputedStyle(el).backgroundColor),
        );
        if (state === 'active') await page.mouse.up();
      }
      expect(new Set(fills).size).toBe(3);
      if (name === 'retro-82' && tone === 'warning') {
        await button.evaluate((el) => el.classList.add('active'));
        await expect(button).toHaveCSS(
          'background-color',
          'color(srgb 0.779608 0.424118 0.227059)',
        );
        await button.evaluate((el) => el.classList.remove('active'));
      }
      for (const selector of ['.alert', '.panel-heading']) {
        const element = card.locator(selector);
        await expect(element).toHaveCSS('color', foreground);
        expect(await contrast(element)).toBeGreaterThanOrEqual(4.5);
      }
      await expect(card.locator('.identicon rect')).toHaveCSS(
        'fill',
        foreground,
      );
      for (const control of await card.locator('a, .btn-link').all()) {
        await control.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await expect(control).toBeFocused();
        await expect(control).toHaveCSS('color', foreground);
        await expect(control).toHaveCSS('outline', `${foreground} solid 2px`);
      }
      await expect(card.locator('a')).toHaveCSS(
        'text-decoration-line',
        'underline',
      );
      await button.evaluate((el) => {
        el.disabled = true;
      });
      await expect(button).toHaveCSS('opacity', '0.65');
    }
    const next = palette.mode === 'light' ? 'solitude' : 'white';
    current = { ...palettes[next], palette: next };
    version = '3';
    await page.evaluate(() =>
      document.dispatchEvent(new Event('visibilitychange')),
    );
    await expect(page.locator('html')).toHaveCSS('color-scheme', current.mode);
    await expect(page.locator('#omarchy-contrast .alert-danger')).toHaveCSS(
      'color',
      rgb(semanticText[next]?.danger ?? current.background),
    );
    await expect(page.locator('#omarchy-contrast .alert-danger')).toHaveCSS(
      'background-color',
      rgb(current.red),
    );
    await expect(page.locator('html')).toHaveCSS(
      '--color-danger-mix',
      current.background,
    );
    await expect(page.locator('#omarchy-contrast .alert-success')).toHaveCSS(
      'background-color',
      rgb(current.green),
    );
    await expect(page.locator('html')).toHaveCSS(
      '--color-warning-pressed',
      '80%',
    );
    if (roundTrip) {
      current = { ...palette, palette: name };
      version = '4';
      await page.evaluate(() =>
        document.dispatchEvent(new Event('visibilitychange')),
      );
      for (const tone of ['success', 'warning', 'danger']) {
        const alert = page.locator(`#omarchy-contrast .alert-${tone}`);
        await expect(alert).toHaveCSS(
          'color',
          derivedText[name] ??
            rgb(semanticText[name]?.[tone] ?? palette.background),
        );
        await expect(alert).toHaveCSS(
          'background-color',
          semanticFills[name]?.[tone] ??
            rgb(
              palette[
                { success: 'green', warning: 'yellow', danger: 'red' }[tone]
              ],
            ),
        );
      }
      await expect(page.locator('html')).toHaveCSS(
        '--color-success',
        palette.green,
      );
      await expect(page.locator('html')).toHaveCSS(
        '--color-danger-mix',
        name === 'everforest' ? palette.foreground : palette.background,
      );
      await expect(page.locator('html')).toHaveCSS(
        '--color-warning-pressed',
        name === 'retro-82' ? '85%' : '80%',
      );
      await expect(page.locator('html')).toHaveCSS(
        '--color-warning',
        palette.yellow,
      );
    }
    if (name === 'osaka-jade') {
      current = { ...current, bright_yellow: '#ffcc00' };
      version = '5';
      await page.evaluate(() =>
        document.dispatchEvent(new Event('visibilitychange')),
      );
      await expect(page.locator('html')).toHaveCSS(
        '--color-warning-bright',
        '#ffcc00',
      );
      const warning = page.locator('#omarchy-contrast .alert-warning');
      await expect(warning).not.toHaveCSS(
        'background-color',
        semanticFills[name].warning,
      );
      await expect(warning).toHaveCSS('color', rgb(palette.foreground));
      expect(await contrast(warning)).toBeGreaterThanOrEqual(4.5);
      await expect(page.locator('html')).toHaveCSS(
        '--color-warning',
        palette.yellow,
      );
    }
  });
}
