# Syncshell Web

A Preact interface served by Syncthing itself. Use it independently or through
the Syncshell Quickshell plugin. Syncthing supplies authentication, REST, events
and synchronization; the release carries all frontend assets.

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

The pictures show invented data in the Nord theme of Omarchy.

## Install a release

Download the archive and its `.sha256` file from this repository's releases.
Verify and unpack them in a working directory:

```sh
sha256sum --check syncshell-webui-v0.1.2.tar.gz.sha256
tar -xzf syncshell-webui-v0.1.2.tar.gz
syncthing paths
bash syncshell-webui-v0.1.2/install.sh /absolute/gui-override-directory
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

This is a third-party Syncthing interface. Original authors and dependency
licenses remain credited in About and in the release.
