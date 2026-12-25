# <img src="docs/icon.png" width="36" height="36" alt=""> FlashForge Device Tab

Follow a FlashForge print from OrcaSlicer's **Device** or **FlashForge** tab. See how much time
is left, check nozzle and bed temperatures, or open the printer camera.
Switch between your local printers and review completed jobs after a restart.
Printers with a working authenticated control API also offer pause, resume and cancel.

**Version 1.17.0** adds a reusable setup wizard in **Settings → Connection**.
Expand a temperature trend for a time scale and precise readings. Import your
preferences or reset the display without re-entering printer credentials.

Choose Classic or Modern for all three views in **Settings → Appearance → Interface layout**.
Classic remains the default. The former Camera focus choice carries over.

[![Monitor with a print in progress](docs/orca-cloud/01-monitor.png)](docs/orca-cloud/01-monitor.png)

| All printers | Print history |
| --- | --- |
| [![All printers with active, idle and disconnected rows](docs/orca-cloud/02-all-printers.png)](docs/orca-cloud/02-all-printers.png) | [![Print history with totals, durations and outcomes](docs/orca-cloud/03-history.png)](docs/orca-cloud/03-history.png) |

The screenshots show the plugin with demonstration data and an illustrative camera frame.
Select an image for a closer look.

[Monitor settings for temperature plots and readings](docs/orca-cloud/06-monitor-settings.png)

## Manual control by model

![Manual control on a simulated idle Adventurer 5M](docs/orca-cloud/04-manual-control.png)

| Printer | Commands in the manual panel |
| --- | --- |
| Adventurer 3, 3 Lite, 3 Pro, 3 Pro 2, 4, 4 Pro and 4 Lite | Home, XYZ jogs (1 or 10 mm) via TCP. |
| Adventurer 5M and 5M Pro | Home, XYZ jogs, nozzle target (180–280 °C in 20 °C steps or off), and 10 mm feed/retract at a measured 180 °C or higher via TCP with authenticated telemetry. Level bed, input shaper and the firmware-reported shutdown timer via HTTP. |
| AD5X | Level bed, input shaper and the reported shutdown timer. Home, XYZ jogs, feed/retract and error clearing require firmware 1.1.6 or later and any applicable capability reported by the printer. |
| Creator 5 and Creator 5 Pro | Level bed, input shaper and the firmware-reported shutdown timer via HTTP. Stock firmware has no manual motion or extrusion API. |

Manual commands require an idle printer. Where available, the shutdown timer offers Off, 30, 60
and 120 minutes. The manual controls were verified with simulated printers.
TCP axis jogs check the current position against the model's print envelope
before sending a move. On AD5X, the plugin also checks the target when the
printer reports its position over TCP. HTTP-only AD5X setups keep the existing
jog controls and report when the plugin could not check the limits.
On the Adventurer 5M and 5M Pro, **Release motors** removes motor holding torque
while the printer is idle. The axes can move by hand. Manual movement stays
locked, including after reconnecting, until **Home** completes in the plugin.
Focus the XY pad to jog by 1 mm with the arrow keys or by 10 mm with Shift.
Press Enter on the Home button to home the printer. If readings become
unavailable, the panel stays open and commands are disabled until fresh readings arrive.

## What it does

- **Print job card** — file name, progress, remaining and elapsed time, layer.
- **Printer readings** — nozzle and bed temperature against their targets, fan
  and speed.
- **Temperatures chart** — the last 30 minutes, sampled every five seconds.
- **Camera** — the printer's MJPEG stream, if the printer exposes one.
- **Chamber light** — switch it from the Camera panel on authenticated Creator 5,
  Creator 5 Pro, and Adventurer 5M Pro printers that report its state.
- **Printer files** — the on-printer file list with optional previews. The grid fits one to six rows to the window and card size.
  Select a file and choose **Print** to start it while the printer is idle.
  On an authenticated Adventurer 5M, **Upload file** saves prepared G-code or
  a sliced single-plate 3MF without starting a print. Newly detected files
  appear first, and the catalog remembers that order across restarts.
- **Material station** — view, then edit a slot's material and color while the
  printer and station are idle on supported AD5X and Creator 5 models.
- **Print history** — jobs from all configured printers and archived printers
  with local history files. Filter by printer or open a printer's own history
  from **Monitor**. Open a file name to see captured events and available measurements.
- **Several printers** — **All printers** shows every configured printer,
  including idle and disconnected printers. Search by printer or job and
  filter by status. See progress, the model preview and the live camera for
  active jobs. Control camera playback for the whole list. On a ready printer,
  browse files or open print confirmation for its last completed job.
- **Pause, resume, cancel** — from the panel header. Cancel asks for a second
  click; nothing is sent until you confirm.
- **Printer card** — model, firmware, serial number, MAC, build volume and light
  when available.
- **Totals** — job count, recorded time and success rate for the visible selection.
- **Save snapshot** — save a frame from a supported printer camera. External
  MJPEG feeds support live viewing only.
- **Host notifications** — “Print finished”, “Print cancelled”, “Printer error”
  appear in the 3D view, so you notice without watching the tab. Use the bell to
  opt into first-layer, five-minute pause and attention reminders. The first-layer
  reminder requires an observed transition from layer 1 to 2 on the same job.
  On compatible hosts, select **Monitor** in a reminder to open the corresponding
  printer in a window without changing the active sending profile.
- **Settings** — **Appearance** offers interface layout and theme. Open
  **Monitor**, **All printers**, **Printer Files** or **Print History** directly
  for settings specific to that area. **Connection** holds printer addresses
  and credentials. Use **Connection → Setup wizard** to check an existing
  printer or select **Add printer**. Check the address and credentials,
  choose tab placement and select **Save all settings**. This also applies
  pending edits in Settings. Cancel returns to the editor. The camera check
  uses the selected printer. A tab change takes effect after a restart.

## Choosing an interface layout

**Classic** keeps the familiar dashboard. In **Monitor**, **Modern** gives a connected
camera most of the available width. With no stream, the Camera button takes
one row. Job progress, time left and readings stay together. The short
temperature traces cover the last five minutes. Expand **Temperatures** for
the full chart and range controls.

**Printer Files** starts open. On supported printers, manual controls start
open above the files when idle. While printing or paused, Modern folds
and locks manual controls. Your previous choice returns when the job ends.
Each layout remembers its own expanded sections on this device.

In **All printers**, Modern puts each printer on a card with a large camera
or model preview, progress, time left and compact readings. The status filters,
search, camera settings and job actions work in both layouts.

In **Print History**, Modern shows the model, duration and outcome together.
When available during a job, the plugin saves the printer's estimate in grams
for the entire file. This estimate can exceed actual use for a cancelled job.
Older records without an estimate show a dash.

Both layouts share a dark palette. Choose **Light**, **Dark** or **Match
OrcaSlicer**. The last option follows the system when the host does not
report its theme. The former system-only preference now follows OrcaSlicer.

## Reading the history

The plugin records jobs while OrcaSlicer is running. It keeps up to 500 records
per address and the most recent 32 events per job. A short idle reading or a
pause across a disconnect can belong to the same job when the printer, file,
timer and layer readings agree. Uncertain endings stay unknown. Previously
recorded jobs stay separate.

By default, history has no age limit. Under **Settings → Print History**,
choose 30, 90 or 365 days to remove older finished entries and their locally
archived images. A shorter retention period requires confirmation. Cleanup
runs on successful printer polling, so offline printers retain data until they
reconnect. The 500-entry limit still applies. Fold **Totals** to hide the summary.

- Filter by printer, file, result or start date. Choose the last 7, 30 or 365 days
  or a custom local date range. **Export CSV** saves the filtered rows with UTC
  timestamps, printer labels and file names. Review these before sharing.
- Success rate uses completed jobs divided by all known outcomes, including
  errors and cancellations. The summary shows the counts and lists unknown
  outcomes separately. Total time adds the durations available in the selection,
  including partial observations. A dash means no duration was reported.
- Click a file name to see pauses, resumptions and connection changes.
  **Find in printer files** opens a search on that printer. Check the file before
  starting it, as names can be reused. Opening the search never starts a print.
- After an address change, select the current printer and enable **Previous
  addresses** to include matching records from retired addresses. This option
  requires matching identifiers derived from a reported serial number. It does
  not merge old records or change the address used for uploads.

In **Settings → Print History**, **Save model previews** is on by default.
The plugin tries to archive a unique matching model preview during a job.
When no saved image exists, Modern can show a current catalog preview if the
file name is unique. Replacing that file can change this fallback image.
**Photo at completion** is off by default. It requires a directly accessible
stream reported by the printer at its own address and an observed completion.
Manually supplied external URLs and managed Creator streams are excluded.
The capture time appears with the photo. The local image archive shares a
64 MiB limit across printers and removes the oldest images first.

## Install

1. Download `flashforge_device_tab.py` from the latest release.
2. In OrcaSlicer open **Plugins → Install from file** and pick the file.
3. Enable **FlashForge Device Tab**.
4. With a FlashForge profile selected, open **Device** (also called **Printer**).
   Without a FlashForge profile, use **Speed Dial → FlashForge Device Tab**.
5. Add your first printer in the setup wizard. If you choose a separate
   **FlashForge** tab, restart OrcaSlicer to open it.

[![Printer connection settings with a sample address](docs/orca-cloud/05-connect-printer.png)](docs/orca-cloud/05-connect-printer.png)

OrcaSlicer 2.5.0 or newer, Windows x64. The plugin needs no extra software: no
Node, no Docker, no Raspberry Pi, no second application.

## Returning to the original Device page

With the active FlashForge profile open in **Device**, choose **Settings →
Monitor → Restore printer page** and confirm. Do this before disabling the
plugin if you want to keep the printer's page. The plugin remembers the choice
for that profile and address. The original page can still show a connection
error on printers without a web interface. Use **Speed Dial → FlashForge Device Tab**
to reopen the monitor, even from an error page. The separate browser link keeps
the monitor open in OrcaSlicer.

Switching the monitored printer leaves the existing OrcaSlicer destination
unchanged. If they differ, the banner shows both. Check the profile before
sending when the destination is unconfirmed. Printer file actions apply to the
printer selected in the monitor. During an OrcaSlicer transfer the plugin pauses
printer reads. “Monitoring resumed” only confirms that polling can continue.
Check the printer catalog for the uploaded file and the job card for a print start.

## Settings

**Appearance → Export preferences** saves layout, camera display preferences,
tab placement and notification choices as JSON. It excludes connection details,
camera URLs and history. **Import preferences** loads the JSON into the
settings form. Save to apply, or cancel to discard. Import never changes
retention. **Reset appearance** restores display defaults while keeping
printers, camera connections, history and part-removal rules.

The monitor's connection report shows available readings, controls, light and
camera information. A reported camera URL alone cannot confirm video playback.
Review the report before copying it. It omits network addresses, CheckCodes,
serial numbers and personal file and printer names. If the local port is busy,
check plugin diagnostics in OrcaSlicer and close any duplicate instance.

Short descriptions cover selected codes in the FlashForge lists for
[Adventurer 5M and 5M Pro](https://flashforge.jp/faq/adventurer5m-error-code-list-2/)
and [Creator 5 series](https://wiki.flashforge.com/en/creator-series/creator-5-series/error_code_creator_5).
For other codes, consult the printer display.

The plugin includes 24 interface languages and follows OrcaSlicer by default.
Full translations are available in Simplified and Traditional Chinese, French,
German, Italian, Japanese, Korean, Polish, Brazilian Portuguese, Russian,
Spanish, and Ukrainian. The other translated languages cover the main screens
and controls, with English used for some help text and detailed diagnostics.
Use **Plugins → FlashForge Device Tab → Config → Interface language** to choose
a language explicitly. Save and reopen the monitor. Some OrcaSlicer 2.5.x builds
report a reduced set of languages through the plugin API, so an explicit
selection can be needed for languages such as Euskara or Traditional Chinese.

FlashForge uses the built-in **Printer** tab for FlashForge profiles by default.
Choose the separate **FlashForge** tab in **Settings → Monitor → Tab placement**,
save, then restart OrcaSlicer. Turn on **Temperatures** to choose scales and
visible lines. Set the time range directly on the expanded chart. The
plugin remembers the range when you turn the chart off.

On the first visit, find the printer or enter its IPv4 address and check the
connection. The form shows where to find the CheckCode and serial number when
you open those fields. Choose the **Printer** tab or the separate **FlashForge**
tab after the connection check. If the monitor is ready to open, the final
screen offers **Check camera**. If the tab choice needs a restart, open
**Camera** after restarting.

Open **FlashForge Device Tab** from Speed Dial when you have no matching
FlashForge profile selected. With a printer already configured, the setup
window lets you change the tab placement.

Open **Settings** and enter the printer address, optional display name, CheckCode
and serial number. **Find printers** can fill the model, address, and reported
serial number for the 5M series, AD5X, and Creator 5 series on the local network.
**Check connection** tests the values in the form before saving. If discovery is
unavailable, enter the address manually. **Edit as text** accepts one printer per line:

```
192.168.1.50 | 1a2b3c4d | Adventurer 5M
192.168.1.51 | 2b3c4d5e | Creator 5 Pro | YOUR-SERIAL-NUMBER
```

`address | CheckCode | name | serial number`. The name is optional and falls
back to the address. Use the CheckCode from the printer's network settings.

- **Adventurer 5M / 5M Pro** reads the serial number over TCP. Basic monitoring
  and the file catalog work without a CheckCode. Extra telemetry and job
  controls use the CheckCode.
- **Creator 5 / 5 Pro** requires the serial number and CheckCode. Enable LAN-only
  mode on stock firmware. The Device tab can read print status, temperatures,
  available progress and time fields, file names and thumbnails. It also uses
  the existing pause, resume and cancel controls. Creator support has been
  tested with a simulated printer.

In the monitor's **Camera** dialog, enable **Only during an active print**
to start the configured stream during a job and stop it when the printer
returns to idle. The preference is per printer. Camera playback in **All
printers** has a separate setting.

On **Creator 5 and Creator 5 Pro**, open **Camera → Connect** to view the built-in camera.
**Save snapshot** downloads the displayed JPEG while video continues. Closing
the Device tab closes the stream connection. Returning to the monitor reconnects when
the Camera panel is open. Choose **Disconnect** to turn off automatic reopening.

Creator stock firmware returns file names and serves thumbnails separately. It
does not report the active tool, TCP endstops, or per-file material and time
estimates. The temperature chart compares the selected tool and the bed. The
readings panel also shows T2–T4 and the Pro chamber temperature when available.

### Repeat a Creator print

1. Select the stored `.3mf` in **Printer Files**, then choose **Print**.
2. Choose the original sliced, single-plate `.3mf` with the same name. The
   plugin reads the material, color, and filament number from its slice metadata.
3. Choose a loaded slot for each filament and confirm. The panel reports the
   start when it observes that file active on the printer.

If the printer supplies a thumbnail, the plugin links the materials to the
stored file after it observes the start. Use **Use linked materials** the next
time you print the same file, after checking that it has not been replaced.
A changed thumbnail or a new transfer through OrcaSlicer requires linking the
source again. The source file is only read locally. Use OrcaSlicer's normal
**Upload and Print** workflow to send a new plate to the printer.

## Other FlashForge models

| Family | Compatibility evidence and scope |
| --- | --- |
| Adventurer 3 / 4 families | Experimental TCP control for recognized models: Home, XYZ jogging. [Adventurer 3 protocol](https://github.com/Parallel-7/flashforge-api-docs/blob/main/endpoints/networkserver_commands_adventurer3.yaml) · [Adventurer 4 protocol](https://github.com/Parallel-7/flashforge-api-docs/wiki/Adventurer-4-Series) |
| Adventurer 5M / 5M Pro | TCP motion controls plus leveling and input shaping with authenticated HTTP telemetry. [5M protocol](https://github.com/Parallel-7/flashforge-api-docs/wiki/Adventurer-5M-Series) |
| Creator 5 / 5 Pro | Leveling and input shaping over HTTP. The stock API has no manual motion, Home, extrusion or error-clear command. [Creator protocol](https://github.com/Parallel-7/flashforge-api-docs/wiki/Creator-5-Series) |
| AD5X | IFS slot monitoring, Home, XYZ jogging, leveling, input shaping and clearing an active error. [AD5X protocol](https://github.com/Parallel-7/flashforge-api-docs/wiki/AD5X) |
| Guider 3 Ultra | FlashForge lists this printer in Flash Studio Desktop. Compatibility with this plugin's LAN requests still needs sample responses. [Vendor software page](https://www.flashforge.com/pages/flash-studio-desktop) |
| Finder | An existing Cura integration provides a starting point for research. Identify the specific Finder generation and capture its monitoring responses before adding it here. [Finder integration](https://github.com/ronoaldo/FlashforgeFinderIntegration) |

For a compatibility report, include the exact model and firmware, which readings
appeared while idle and printing, and what the panel showed when the job ended.
Remove addresses, serial numbers and CheckCodes from any shared screenshots or logs.

## How it works

OrcaSlicer shows the monitor in the Device tab when the printer profile's
`print_host_webui` points at it. The plugin runs a loopback HTTP server on
`127.0.0.1:18771` and serves the same monitor to the FlashForge tab via OrcaSlicer's
Pages capability. It tries FlashForge TCP on
port 8899 first. When that fails and the serial number and CheckCode are set,
it checks the HTTP API on port 8898 and keeps using it after a successful
status read. Creator cameras use a separate MJPEG stream on port 8080.

The first-run wizard can fill an empty FlashForge host in a profile showing
the setup page. Editing the monitored printers leaves an existing native
print destination unchanged. To change it, edit the printer profile in OrcaSlicer.

## Security

- Manual commands require a fresh idle-state check on the selected printer.
  Modern printers use authenticated telemetry. Legacy Adventurer motion uses
  the printer's TCP control session. The shutdown timer appears on supported
  HTTP models when the firmware reports the setting. Manual controls have been
  tested against simulated printers. Physical verification is pending.
- Reads the active profile to identify the destination and preserve the original
  Device URL. Connection credentials come from the plugin's own settings.
- Talks to the local network: the printers you configure, nothing else.
- Serves one page on `127.0.0.1`, checks `Host`, `Origin` and `Sec-Fetch-Site`,
  refuses framing from other origins and sends `no-store`.
- See the [Orca Cloud listing](https://cloud.orcaslicer.com/p/32eab7181ea9)
  for the catalogue's automated security assessment of the current release.

## Development

```powershell
python -m unittest discover -s tests
node --test tests/panel-regressions.test.cjs tests/ux-fixes.test.cjs
node tests/fleet-upload-browser.cjs
node tests/camera-browser.cjs
```

The two browser scripts require Playwright and Chrome.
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
2. Update the English listing in [docs/orca-cloud.md](docs/orca-cloud.md) and
   the screenshots in [docs/orca-cloud](docs/orca-cloud). Use demonstration data.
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

## License

MIT. Community plugin, not affiliated with FlashForge or OrcaSlicer.
