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

## Releasing

1. Bump `# version` in `flashforge_device_tab.py` and add a `CHANGELOG.md` entry.
2. Update the English listing in [docs/orca-cloud.md](orca-cloud.md) and
   the screenshots in [docs/orca-cloud](orca-cloud). Use demonstration data.
3. Create the `dist` directory and build the release asset with
   `python tools/build_release.py flashforge_device_tab.py dist/flashforge_device_tab.py`.
   Commit, tag `vX.Y.Z`, and push the tag.
4. Publish a GitHub release for the tag with the compact asset. `.github/workflows/publish-orcacloud.yml`
   checks the compact build with Python, Node and Chrome before uploading
   the plugin to the OrcaSlicer catalogue through GitHub OIDC. The tag
   becomes the published version and the release notes become the changelog.
   The workflow also updates the catalogue description and its inline screenshots.
5. In Orca Cloud, open **Plugins → Shared → FlashForge Device Tab → Edit**.
   Replace the separate media gallery with the same screenshots. Keep the
   current version and plugin file when editing only the gallery.
6. Check the [public listing](https://cloud.orcaslicer.com/p/32eab7181ea9)
   for the correct version, changelog, description, inline images and attachments.

The catalogue requires a platform suffix in the uploaded file name, so the
workflow sends `flashforge_device_tab_win_x86_64.py`.
