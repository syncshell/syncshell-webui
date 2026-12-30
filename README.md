<h1 align="center">Syncshell Web UI</h1>

<p align="center">
  <a href="https://github.com/syncshell/syncshell-webui/actions/workflows/release.yml">
    <img
      alt="CI"
      src="https://img.shields.io/github/actions/workflow/status/syncshell/syncshell-webui/release.yml?branch=main&amp;style=flat-square&amp;logo=github&amp;logoColor=white&amp;label=CI&amp;labelColor=2e3440"
    ></a>
  <a href="https://github.com/syncshell/syncshell-webui/releases">
    <img
      alt="Latest version"
      src="https://img.shields.io/github/v/tag/syncshell/syncshell-webui?sort=semver&amp;style=flat-square&amp;label=version&amp;logo=git&amp;logoColor=white&amp;labelColor=2e3440&amp;color=5e81ac"
    ></a>
  <a href="#language">
    <img
      alt="17 languages"
      src="https://img.shields.io/badge/languages-17-9ece6a?style=flat-square&amp;logo=googletranslate&amp;logoColor=white&amp;labelColor=2e3440"
    ></a>
  <a href="https://github.com/syncthing/syncthing/releases/tag/v2.1.3">
    <img
      alt="Tested with Syncthing ≥ v2.1.3"
      src="https://img.shields.io/badge/tested%20Syncthing-%E2%89%A5%20v2.1.3-26b6db?style=flat-square&amp;logo=syncthing&amp;logoColor=white&amp;labelColor=2e3440"
    ></a>
  <a href="LICENSE">
    <img
      alt="License"
      src="https://img.shields.io/github/license/syncshell/syncshell-webui?label=license&amp;style=flat-square&amp;logo=opensourceinitiative&amp;logoColor=white&amp;labelColor=2e3440&amp;color=ebcb8b"
    ></a>
</p>

Syncshell Web UI is a web interface for
[Syncthing](https://github.com/syncthing/syncthing), served by Syncthing itself.
It shows every file with its state, finds sync conflicts, answers notifications,
and manages folders, devices, and settings. It works with any Syncthing, on its
own or with the [Syncshell plugin](https://github.com/syncshell/syncshell).

It belongs to the [Syncshell family](https://syncshell.io), like the
[desktop app](https://github.com/syncshell/syncshell-gui) and the
[TUI](https://github.com/syncshell/syncshell-tui), but does not need them.
Syncthing supplies the login and the synchronization, and the release carries
everything else: no other server, no CDN.

![Files with their sync state on the left, folders with their activity on the right](assets/overview.png)

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>Files and folders</h4>
      <a href="assets/files.png">
        <img src="assets/files.png" width="100%"
          alt="The local and the latest version of a file side by side">
      </a>
    </td>
    <td width="50%" valign="top">
      <h4>Devices</h4>
      <a href="assets/devices.png">
        <img src="assets/devices.png" width="100%"
          alt="This device and the remote ones with rates and connections">
      </a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>Notifications</h4>
      <a href="assets/notifications.png">
        <img src="assets/notifications.png" width="100%"
          alt="A new device and an offered folder, each with its actions">
      </a>
    </td>
    <td width="50%" valign="top">
      <h4>Resolve sync conflicts (beta)</h4>
      <a href="assets/conflicts.png">
        <img src="assets/conflicts.png" width="100%"
          alt="Current files beside their conflict copies">
      </a>
    </td>
  </tr>
</table>

## Demo video

Files, a sync conflict, a new folder, devices, themes and languages.

https://github.com/user-attachments/assets/682cdc81-91f2-418d-b400-4072d350cd71

## What you get

- **Every file with its state:** browse and search all folders, see the version
  here beside the latest one, and how much of it has arrived
- **Sync conflicts (beta):** current files beside their conflict copies, and
  their number on the tab. With the plugin, open them, or get a lost file back
  from its copy
- **Notifications:** new devices, offered folders, and messages in one place
- **Careful:** saves only what you changed, and asks before it removes a folder
  or drops what you typed
- **Dark and light themes:** with the plugin, also the colors of your desktop
- **Your language:** 17 of them, see [below](#language)

## Flavors

One Web UI in many looks. It has its own, called modern, in light and dark.
Opened through the [Syncshell plugin](https://github.com/syncshell/syncshell),
it also takes the colors of your desktop. The third picture is Syncthing's own
page for comparison.

<table>
  <tr>
    <td width="33%" valign="top">
      <h4>Modern, light</h4>
      <a href="assets/flavors/modern-light.png">
        <img src="assets/flavors/modern-light.png" width="100%"
          alt="The Web UI in its own light look">
      </a>
    </td>
    <td width="33%" valign="top">
      <h4>Modern, dark</h4>
      <a href="assets/flavors/modern-dark.png">
        <img src="assets/flavors/modern-dark.png" width="100%"
          alt="The Web UI in its own dark look">
      </a>
    </td>
    <td width="33%" valign="top">
      <h4>Syncthing's own</h4>
      <a href="assets/flavors/syncthing.png">
        <img src="assets/flavors/syncthing.png" width="100%"
          alt="Syncthing's Web UI with folders on the left and devices on the right">
      </a>
    </td>
  </tr>
</table>

More flavors are on the
[website](https://syncshell.io/docs/web/comparison/#flavors).

## Compared with Syncthing's Web UI

Both use the same API of Syncthing. What is different here:

- **Clearer layout:** files and folders sit side by side on wide screens and
  stack on smaller ones. Current activity stays visible; configuration and
  details fold away.
- **Resolve sync conflicts (beta):** a tab lists the conflict files of all
  folders. Autoresolve gives a conflict copy its original name back if that name
  is free, and never overwrites a file.
- **Notifications:** a tab of their own instead of boxes above everything. Its
  dot has the color of the most urgent message and goes when all are answered.
- **Smaller frontend:** the small [Preact](https://github.com/preactjs/preact)
  replaces [AngularJS, whose support ended in 2022](https://angularjs.org/), and
  most of the old JavaScript libraries are gone.

In numbers, next to the Web UI of
[Syncthing v2.1.3](https://github.com/syncthing/syncthing/releases/tag/v2.1.3):

| Measure                        | Syncthing v2.1.3 | Syncshell 0.2.1 | Reduction |
| ------------------------------ | ---------------- | --------------- | --------- |
| Readable source + vendor (LOC) | 53,096           | 20,285          | 62%       |
| HTML/CSS/JS assets             | 2.79 MB          | 0.39 MB         | 86%       |
| Whole Web UI assets            | 6.58 MB          | 1.98 MB         | 70%       |

Lines are counted without blanks, comments and translations, sizes are
uncompressed. The whole Web UI includes translations, fonts and images.

## Install a release

Download the archive and its `.sha256` file from this repository's releases.
Verify and unpack them in a working directory:

```sh
sha256sum --check syncshell-webui-v0.2.1.tar.gz.sha256
tar -xzf syncshell-webui-v0.2.1.tar.gz
syncthing paths
bash syncshell-webui-v0.2.1/install.sh /absolute/gui-override-directory
```

Use the **GUI override directory** reported for the Syncthing instance you
intend to customize. Pass its usual `--home` or `--config` options to
`syncthing paths` if needed. An instance using `STGUIASSETS` uses that override
instead.

After first installation, restart that instance and select `syncshell-modern` in
its GUI theme setting. Open its usual GUI address, normally
`http://127.0.0.1:8384/`. No Node server, CDN or plugin is required.

For updates, repeat verification and installation, then reload the browser.
Installation stages the new directory and restores the previous one if the
replacement fails. Other themes remain intact. To return to Syncthing's original
interface, select `default`; then the `syncshell-modern` directory can be
removed if desired.

Tested with Syncthing **2.1.3**. The installer uses Bash, standard Unix file
utilities and `sha256sum`. On other platforms, copy `gui/syncshell-modern/` into
the reported GUI override directory, then select the theme using the same
procedure.

## Language

The Web UI follows the browser's preferred language and comes in 17: Arabic,
Belarusian, Bengali, Chinese (simplified and traditional), English, French,
German, Hindi, Indonesian, Italian, Portuguese (Brazil), Russian, Spanish,
Turkish, Ukrainian, and Urdu. Pick one from the globe menu in the navigation
bar, or add `?lang=de` to the GUI URL. The choice is remembered in the browser.

The translations build on those of the Syncthing community, and the Chinese ones
are by [Infinifar](https://github.com/Infinifar). Corrections by native speakers
are welcome, see [static/assets/lang](static/assets/lang/README.txt).

## Develop

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run test:integration
```

The build writes only `dist/`. Browser integration tests additionally require Go
1.23+ and Syncthing 2.1.3. They create disposable peers on loopback, with
discovery and relays disabled, and stop them on exit. Set
`SYNCSHELL_CHROMIUM=/path/to/chromium` to use an existing browser.

`app/` and `client/` own the application; `static/` owns its external assets;
`themes/` owns base palettes; `integration/` owns the optional Omarchy CSS
template, its browser refresh helper and `host-palette.json`, which maps a
shell's semantic colors onto that template. Tests assert the current API,
rendering and formatting contracts directly.

## Plugin integration

The plugin imports the same compiled archive, pins its checksum, and supplies
Omarchy palette values to the included template. Material You shells such as Dux
Shell export semantic roles instead (background, surfaces, foreground, muted,
border, accent, success, warning, danger, info); `host-palette.json` defines how
those fill the template, and the contrast suite covers Dux Shell's default
theme. The plugin's Go bridge provides optional local file actions. Without a
plugin grant, ordinary Syncthing operations remain available and local file
actions report unavailable access.

Open the page through the plugin's **Web UI** button to use them. Syncthing and
the desktop have to run as the same user. Containers, tunnels, relative paths
and symlinked paths are not supported, and permission errors leave files
unchanged. If the buttons stop working, open the page through the plugin again.

This is a third-party Syncthing interface. Original authors and dependency
licenses remain credited in About and in the release.
