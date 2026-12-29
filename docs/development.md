# Development and releases

[Quick start](../README.md#quick-start)

Run these commands from the repository root.

## Development

```powershell
python -m unittest discover -s tests
node --test tests/panel-regressions.test.cjs tests/ux-fixes.test.cjs
node tests/context-monitor-browser.cjs
node tests/fleet-upload-browser.cjs
node tests/camera-browser.cjs
```

The browser scripts require Playwright and Chrome. The context test renders the
real panel with intercepted requests for all recognized models and an unknown device.
The tests use an Adventurer fixture with both transports and a Creator fixture
with HTTP only. They exercise status, files, thumbnails, job controls, LAN mode
and credential errors, history, settings and the Device page bridge.

With Chrome installed and the Playwright Node package available, run
`node tests/camera-browser.cjs` for the Creator 5 Pro camera lifecycle test.
It starts its own local printer simulator, compares the saved JPEG with the
displayed frame and checks the camera commands across closing and reopening
the browser tab.
Run `node tests/fleet-upload-browser.cjs` to verify that switching printers
keeps the catalog, dialog and upload request on the same simulated device.

On Ubuntu 24.04, install the test packages `webkit2gtk-driver`, `xvfb` and
`xauth`. Run `xvfb-run -a python3 -B tests/linux_webkit.py` to check the
monitor, a decoded camera frame and the settings dialog in WebKitGTK. This
uses the local Creator simulator. Plugin users need none of these test tools.

## Translation size

Run `python tools/build_release.py flashforge_device_tab.py --sizes` to compare
the plain and packed tables, total file sizes and remaining bytes below
1,000,000. This command writes no files. Keep button text short, but preserve
units, placeholders, printer names, action targets and safety instructions.

The release uses `--optimized` to compact Python indentation, JavaScript and
CSS. English keys remain readable. Only translated values are stored as UTF-8
JSON grouped by language and compressed with zlib. Use `--pack-translations`
for translation packing alone. Omit both flags for a plain build.

## Releasing

1. Bump `# version` in `flashforge_device_tab.py` and add a `CHANGELOG.md` entry.
2. Update the English listing in [docs/orca-cloud.md](orca-cloud.md) and
   the screenshots in [docs/orca-cloud](orca-cloud). Use demonstration data.
3. Use Python 3.12 and Node 22. Run `npm ci --prefix tools --ignore-scripts`,
   create the `dist` directory and build the release asset with
   `python tools/build_release.py flashforge_device_tab.py dist/flashforge_device_tab.py --optimized --sizes`.
   Commit, tag `vX.Y.Z`, and push the tag.
4. Publish a GitHub release for the tag with the compact asset. `.github/workflows/publish-orcacloud.yml`
   runs Python, Node and Chrome tests on Windows. The Linux job checks the
   release asset against the Windows build's SHA-256, runs the Python tests
   and checks the panel in WebKitGTK. Both jobs must pass before uploading
   the plugin to the OrcaSlicer catalogue through GitHub OIDC. The tag
   becomes the published version and the release notes become the changelog.
   The workflow also updates the catalogue description and its inline screenshots.
5. In Orca Cloud, open **Plugins → Shared → FlashForge Device Tab → Edit**.
   Replace the separate media gallery with the same screenshots. Keep the
   current version and plugin file when editing only the gallery.
6. Check the [public listing](https://cloud.orcaslicer.com/p/32eab7181ea9)
   for the correct version, changelog, description, inline images and attachments.

GitHub carries one manual installation file, `flashforge_device_tab.py`.
The workflow sends the same verified bytes twice in a single
[Orca Cloud release](https://cloud.orcaslicer.com/wiki/#publish-from-github),
with the filenames `flashforge_device_tab_win_x86_64.py` and
`flashforge_device_tab_linux_x86_64.py`. Check both targets in the listing.
