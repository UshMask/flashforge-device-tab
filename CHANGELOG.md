# Changelog

## 1.22.0

- Added **experimental Linux x86_64 support** alongside Windows x64. Both use the same manual installation file. [Linux Mint setup](docs/connection.md#linux-mint-and-other-linux-desktops)
- Linux discovery now checks active IPv4 adapters even when the hostname resolves only to a loopback address. Manual IP entry remains available.
- Added a Linux WebKitGTK check for telemetry, camera frames and settings before publishing.

## 1.21.0

- Fixed duplicate history entries on Adventurer 5M when the layer number briefly jumps or the printer reports the final layer during warm-up. Existing history is left intact.
- In **Settings → Print History**, optionally record local time-lapses on connected Adventurer 5M and 5M Pro printers with a supported camera. Recording is off by default. **History → Open video** also plays local MP4 or WebM files when the system supports their codecs.
- Modern now colors nozzle and bed readings by actual temperature. Arrows indicate heating or cooling, and a check mark indicates it is within 2 °C. Chart lines keep their usual colors.
- Manual control remembers the last confirmed bed temperature per printer. Added an 85 °C preset and fixed presets closing too early in narrow panels. Heating still requires an explicit command.

- The monitor can suggest a new IP after a connection loss. Review the match and check the connection before saving. OrcaSlicer’s existing print destination stays unchanged.
- Manage printers in **Settings → Connection**. Editing an address clears the old credentials. Duplicate addresses are rejected, and the text editor masks saved CheckCodes.
- Monitor blocks, panel sizes and file view follow printers identified by a unique reported serial number. Resetting appearance keeps printer selection and camera preferences.
- **All printers** respects each camera’s automatic playback settings. File cards can size themselves to the window.
- Saved printer pages on older local ports migrate when selected. Update external bookmarks to use port 18771.

## 1.20.0

- Modern adapts to the window width. During a print, drag the lower edge of the job card to change its height. Double-click to reset. Sizes are saved per printer.
- Select the printer in the job card and check where OrcaSlicer will send the file. The monitor stays available when the addresses differ.
- Scroll through all printer files below the camera in grid or list view. Expand the panel to search or select a file. Press Esc to return.
- Fold or expand panels using the controls on the right. Classic keeps its layout and shares the updated icons.
- Improved translations and reduced the download to about 863 KB while retaining all languages.

## 1.19.1

- Modern keeps familiar control panels in place when the printer goes offline. Controls stay disabled until fresh printer data confirms which actions are available.
- The nozzle and bed now use consistent icons and graph colors in Readings, Manual control and All printers. The Z axis shows which part moves on your model.
- Updated the chamber, calibration and settings icons. Classic retains its existing appearance.

## 1.19.0

- Customize Modern for each printer. Move or hide blocks, adjust column widths and choose which sections start collapsed. Print controls and alerts remain available during a job.
- Expand a reading in place to see its history, time and values. Inspect individual Creator 5 nozzles and the Pro chamber when reported.
- Set nozzle and bed targets together in Manual control. Modern accepts whole-degree nozzle targets from 180 to 280 °C on supported Adventurer 5M and 5M Pro connections. Bed heating remains experimental and simulator-tested only.
- Use Watch when the printer reports a camera stream. Check the destination warning if the monitor and OrcaSlicer profile point to different printers.
- Manual moves now check known travel limits and report unconfirmed positions. Check the printer before trying again.

Classic remains the default. To try the editor, choose **Settings → Appearance → Interface layout → Modern**, save, then open **Customize monitor** next to Settings.

## 1.18.0

- Select the bed temperature in **Monitor** to set a target or turn heating off while the printer is idle. This feature is experimental on Adventurer 5M / 5M Pro, AD5X and Creator 5 / 5 Pro. Tested with simulators only. Check the targets on the printer before relying on them.
- Identify printers by address and serial suffix where available. Print confirmation now recovers when fresh readings return and stays locked if a required material is missing.
- See when the camera is waiting for a frame or has disconnected. Use **Reconnect** to try again.
- The monitor retries offline printers less often and resumes normal updates after reconnecting. It also filters stale layer counts when a new job starts.
- AD5X axis jogs now require a known position. The panel reports failures to release printer control even if the original command also failed.

## 1.17.0

- Set up a new printer or revisit an existing one in Settings → Connection → Setup wizard. Check the IP address, enter a CheckCode and serial number when needed, choose a tab and test the camera.
- Expand nozzle and bed trends to inspect temperatures and times. Adjust the time range on the chart.
- Modern now uses the Classic dark palette. File rows adapt to the window and card size. History totals can be collapsed.
- Import exported preferences or reset the display without changing printer credentials.
- Optionally start the monitor camera during printing. History can expire after 30, 90 or 365 days. Automatic age-based cleanup is off by default. The 500-job limit per address still applies.

## 1.16.0

- Keep a continuous print together across a brief idle reading or a long
  interrupted pause when the printer's observations support it. Keep real
  repeat jobs separate and distinguish missing time from zero.
- Filter history totals and CSV by printer, file, date and outcome. Show how
  many results are known. Inspect the event timeline, open a file search and
  optionally include matching history from a printer's former address.
- Archive model previews locally. Optionally keep a timestamped completion
  frame from a direct printer camera. Images share a 64 MiB limit.
- Show the monitored printer and OrcaSlicer destination when they differ.
  Report transfer and polling state. Restore the original Device page per
  profile and return through Speed Dial.
- Review a redacted capability report before copying it. Access supported
  chamber lights from the camera header and see selected model-specific
  error descriptions.
- Export preferences without connection details and opt into first-layer,
  extended pause and attention reminders.

## 1.15.1

- Choose Classic or Modern once for Monitor, All printers and Print History.
  Keep the existing Camera focus selection and saved panel choices on upgrade.
- Compare printers in a responsive grid with large camera or model previews,
  progress, remaining time and compact readings.
- Review print outcomes, durations and available model previews in Modern
  history. Load previews for visible rows from the matching printer's current
  catalog when file previews are enabled.
- Save the printer's estimated filament weight for new jobs when available.
  Keep older records intact and display a dash for missing estimates.

## 1.15.0

- Choose Classic or Camera focus under Settings → Appearance. Keep existing
  Classic panel preferences and store Camera focus choices separately.
- Give a connected camera more room. Show time left alongside progress,
  add compact five-minute nozzle and bed traces, and retain the full chart.
- Open files by default. Keep manual controls visible while idle and lock
  them during a print or pause in Camera focus.
- Follow OrcaSlicer's reported theme with a system fallback. Both layouts
  also support explicit light, dark and system choices.

## 1.14.6

- Keep native upload destinations unchanged when printers are reordered or removed.
  Bind file operations to the displayed printer and block ambiguous stored file paths.
- Interrupt background TCP reads during native uploads. Recover from missed
  upload completion events and protect history from late writes after reload.
- Recover from lost telemetry and obsolete monitor links. Check the configured
  serial number and resolve diagnostics in the separate FlashForge tab.
- Mark stale fleet readings, preserve confirmed print durations during outages
  and notify once when a job finishes while the printer is still busy.
- Require supported AD5X firmware for motion and handle numeric printer errors.
- Reset the plaintext connection editor on close and improve Save button contrast.
- Limit snapshot reads, handle HTTPS and show snapshot failures in the camera view.
  External streams no longer offer a snapshot from a different camera.

## 1.14.5

- Check that the observed print job is still current before sending pause, resume, or cancel from Monitor or All printers.
- Keep the Home requirement after releasing the motors when a printer changes IP address.
- Let the first-printer wizard retry the same save if writing the tab preference failed.
- Keep a late upload completion from releasing another upload's lock.
- Poll each printer independently so a slow or failed printer does not block the others.

## 1.14.4

- Reduced the size of the single-file plugin by sharing translation keys and compacting the release file.
- Kept all interface languages. Twelve translations remain complete. The other eleven cover the main screens, controls and warnings, with English for some help text and detailed diagnostics.

## 1.14.3

- Resume live printer polling after a successful connection check clears an earlier access failure.
- Preserve the startup error in OrcaSlicer diagnostics when the plugin fails before initialization.

## 1.14.2

- Prevent two Windows instances from serving the FlashForge monitor on the same
  local port. Show the address and a restart hint in OrcaSlicer diagnostics
  when the port is unavailable.
- Enable the taller Print job card by default and let users switch it off in Monitor settings.
- Add a two-step first-printer wizard and let users change tab placement in Monitor settings.
  Use the built-in Printer tab by default.

## 1.14.1

- Connect to the built-in camera on both Creator 5 models even when the printer
  omits the stream URL. Identify the model by product ID and distinguish
  toolheads from material slots.
- Hide Home, jog, extrusion and error-clear controls on AD5X firmware older
  than 1.1.6.
- Show when a print has finished while the printer still reports it is busy.
  Prompt the operator to remove the print and dismiss the completion dialog.

## 1.14.0

- Mark completed jobs as waiting for part removal in All printers. Keep the
  state until the operator confirms the bed is clear. This can be turned off
  in All printers settings.
- Customize temperature plots in Monitor settings. Choose shared or separate
  scales and visible readings and targets. Remember the selected time range.
- Give Monitor, All printers, Printer Files, and Print History independent
  settings pages alongside Appearance and Connection.
- Combine print history across configured and archived printers. Filter by
  printer or open a printer's history directly from Monitor.
- Use the same compact job card in Monitor and All printers, with a model
  preview, camera controls and the print status together.

## 1.13.1

- Correct printer terminology across the translated interface, including axis movement, homing, and heating.
- Fix wording for print jobs, build plates, filament, and sliced .3mf files.
- Translate compact nozzle and bed readings, door status, and the message shown while waiting for readings.

## 1.13.0

- Add **Appearance** settings to the plugin panel. Choose the theme and layout
  density, then customize the Monitor, All printers, Printer Files and Print
  History blocks in their own subsections.
- Localize the monitor, printer list, history, settings and notifications.
  Follow OrcaSlicer's language by default or choose an interface language in Config.
- Combine printers and jobs in a compact **All printers** list. Search by
  printer or file and filter by state. Ready printers offer a shortcut to
  stored files and can repeat their own last completed job.
- Show the print file's preview beside the live camera when available. Camera
  playback in **All printers** can be turned off for the whole list.
- Add icons across the panel, show the chamber light state, keep Settings
  actions visible while scrolling, and compare file and slot colors before a reprint.
- Find modern FlashForge printers on the local network and test the connection
  from the settings form before saving.
- Switch the chamber light from the camera panel and edit reported materials
  and colors on idle AD5X and Creator 5 material stations. Read back the change
  from the printer before confirming it.
- Repeat a stored Creator print with material requirements read from its original
  sliced `.3mf`. Remember linked materials after the printer reports the start.
- Open the monitor in its own FlashForge tab by default. The plugin settings
  still offer the option to use the built-in Printer tab.
- Open the current job from the Monitor header to jump to its row in
  **All printers**. Print totals sit with the job history.
- Group XY, Z and filament controls. Use a clear Home icon and show a Home
  hint if the printer explicitly refuses an axis move because it needs homing.
  Show the nozzle heating requirement beside the filament buttons when needed.
- Show one nozzle for single-nozzle printers, including AD5X. On Creator 5
  models, highlight heads with a heating target and keep the other readings
  visible.
- Keep file cards readable when a preview is missing. After a refresh, newly
  detected files appear above previously seen ones.
- Upload a sliced file to the Adventurer 5M file list without starting a print.
  The plugin checks the file list and the printer's idle state after the transfer.

## 1.12.1

- Arrow keys jog only while the XY pad has focus. Shift increases the step
  from 1 mm to 10 mm. Enter activates Home only when its button has focus.
- Keep Manual control open when readings become unavailable or stale, with
  commands disabled until fresh readings arrive.
- Wrap long connection errors in narrow windows.

## 1.12.0

- Open the printer's web interface in the system browser and recover Device
  tabs left on a connection error by the previous switch behavior.
- Choose the built-in Device tab or a dedicated FlashForge tab in the plugin
  manager. OrcaSlicer applies tab visibility after a restart.
- Reorganized the monitor so the temperature chart and file catalog stay in
  place when Manual control opens on wider screens. Grouped XY, Z and filament
  controls and moved the connection status next to the printer readings.

## 1.11.0

- Added model-specific manual controls. Adventurer 3/4 and 5M-series printers
  use TCP for motion, while AD5X uses its HTTP motion commands. Creator 5 and
  Creator 5 Pro expose calibration and the firmware-reported shutdown timer.
  Available controls follow the detected printer and its current state.
- Adventurer 3/4: Home, XYZ jogging and filament feed/retraction. Adventurer
  5M/5M Pro also support leveling, input shaping and the reported shutdown timer.
- AD5X: Home, XYZ jogging, feed/retraction, leveling, input shaping, clearing
  an active error and the reported shutdown timer. Creator 5/5 Pro: leveling,
  input shaping and the reported timer. Manual commands require an idle printer.
- Tested with simulated printers. Physical verification of manual controls is pending.

## 1.10.0

- Added LAN camera viewing for Creator 5 Pro. Save the displayed frame as a
  JPEG during playback. Hiding or closing the monitor releases the camera.
  Returning reconnects until the user chooses **Disconnect**.
- Verified playback, snapshot continuity and reconnection with a simulated
  Creator 5 Pro in Chrome. Physical printer verification is pending.
- This stable release freezes the feature set and begins maintenance-only support.

## 1.9.1

- Pause, resume and cancel now report the observed printer state. If a transition
  takes time, the panel checks status again and sends the command only once.
- Switching between printer fields and bulk text preserves vertical bars in
  CheckCodes and names. Existing pipe-delimited rows remain supported.
- A late connection-check response can no longer reopen a dismissed dialog or
  replace a newer report.

## 1.9.0

- Navigate between Monitor, All printers and History. The job card shows the
  estimated finishing time. Connection status includes the age of the last
  reading and a check of the saved printer's telemetry and authentication.
- Filter the fleet for printers needing attention. Switch monitored devices
  within the active FlashForge profile. The visible printer gets faster polling.
- Inspect actual and target temperatures on the chart. Creator users can
  select T1–T4. Experimental AD5X support displays reported IFS slots, filament
  and the selected slot from status telemetry.
- Search history, filter errors and cancellations, and open a job for details.
  Observed ending times are recorded for new entries.
- Edit printer settings in individual fields or as a list. Camera and printer
  details remember their expanded state per device.
- Choose which host notifications to receive, including sustained loss of
  connection. Connection reports can be copied without network identifiers.

## 1.8.0

- Read legacy Adventurer-style TCP progress and inline temperature replies.
  Adventurer 3 response samples are covered by the local test suite.
- Preserve one history entry across a monitoring gap when the filename and
  elapsed time identify a continuing job.
- Bring the temperature chart and camera closer to the job. Printer details
  expand on demand, and the fleet view hides single-printer controls.
- Show the configured printer name in the header and hide job controls when
  authenticated status is unavailable. Refresh the panel icon and overview.

## 1.7.2

Privacy scrub of the published material.

- The in-app setup example and the README no longer show a real printer address
  or CheckCode; they use `192.168.1.50 | 1a2b3c4d`.
- The README screenshot is a synthetic demo capture, not a photo of a real
  printer session.

This release also brings the Creator 5 / 5 Pro support and the remembered
Device page from 1.7.1 to the catalogue.

## 1.7.1

### Fixed

- The Device tab opens the plugin panel automatically for configured FlashForge
  profiles after restarting OrcaSlicer or selecting a profile. The page choice is
  kept in plugin storage, so an unsaved printer preset cannot reset it.
- Choosing **Printer Web Interface** is remembered for that profile and address.
  The original native URL remains available when switching back.
- Page restoration runs on a background worker instead of blocking lifecycle
  callbacks on OrcaSlicer's UI thread.

## 1.7.0

Monitoring grows up, and the panel can now stop a job.

### Added

- **Pause, resume and cancel** from the panel header (FlashForge `/control`
  API). Cancel asks for a second click before it sends anything.
- **Printer card** — model, firmware, serial number, MAC, build volume and the
  light state, straight from `M115`/`M119`.
- **Totals** — jobs, print time and success rate from the local print history.
- **Save snapshot** — one JPEG frame from the camera, saved by the browser.
- **Host notifications** — “Print finished”, “Print cancelled” and “Printer
  error” in the 3D view, so a finished job is visible without watching the tab.

## 1.6.6

The release workflow uploads the plugin with the platform suffix the catalogue
requires (`_win_x86_64.py`).

## 1.6.5

- Publishing happens on a published GitHub release through
`publish-orcacloud.yml`, exactly as the catalogue documents it.

## 1.6.4

- One workflow now does everything on a `v*` tag: tests, the GitHub release and
the OrcaCloud publish call (OIDC, no tokens).

## 1.6.3

- The GitHub release now publishes straight to the catalogue through the
`publish-orcacloud.yml` workflow (OIDC trusted publishing, no tokens).

## 1.6.2

- Release check: publishing this tag only through GitHub, without uploading
the file to the catalogue by hand.

## 1.6.1

- The “All printers” view no longer leaves the temperature chart panel behind,
  and the header toggle no longer wraps onto two lines.
- Releases are published from GitHub: pushing a `v*` tag runs the tests and
  creates the release asset the OrcaSlicer catalogue picks up.

## 1.6.0

Several printers in one panel, and a setup screen instead of an empty tab.

### Added

- **Printers in the plugin config**: `address | CheckCode | name`, one per line in
  Settings. Every configured printer is monitored — the open one every five
  seconds, the rest every fifteen (automatic, depending on how many there are).
- **“All printers” toggle** in the panel header: a compact list of every printer
  with state, progress and remaining time; click one to open its full panel.
- **Setup screen**: when no printer is configured, the panel explains what to
  open and where to press instead of showing an empty grid.

### Changed

- The Device tab page now identifies printers by address from the plugin config;
  printer profiles are no longer read to discover printers.
- Settings dialog edits the printer list instead of a single address.

## 1.5.0

Back to a single printer panel, and back to a low risk rating.

### Changed

- Removed the experimental Printers tab and dashboard together with the profile
  discovery they needed. The plugin is again one panel in the Device tab,
  configured by printer address and CheckCode.
- The plugin no longer reads `printhost_apikey` from printer profiles. The
  CheckCode is stored in the plugin config, and the catalogue scan rates the
  plugin **low risk** again.
- On the first load after an upgrade the plugin adopts the address from the
  active printer profile when its own config has none.

### Kept

- The Settings dialog in the panel header (address, CheckCode).
- Redirects from the older loopback ports (18765/18769), so an upgraded Device
  tab never stays on a dead address.

## 1.4.0

Settings for the two things users asked about: what is read from profiles, and
whether the extra tab exists.

### Added

- **вЂњRead CheckCode from printer profilesвЂќ** (on by default). Turning it off keeps
  the plugin from reading `printhost_apikey`; a code typed in the panel is then
  stored in the plugin config instead.
- **вЂњShow the Printers tabвЂќ** (on by default). Turning it off leaves the tab in
  place with a short note instead of the dashboard.
- Both switches are in the panel's Settings and in the dashboard's Settings.

### Fixed

- The Device tab no longer stays broken after an upgrade: a `print_host_webui`
  that points at an older plugin port (18765/18769) is rewritten to the current
  page on plugin load, and the previous value is kept for the вЂњback to native
  pageвЂќ action.

## 1.3.1

Fixes the empty Printers tab.

### Fixed

- The Printers tab renders the same loopback dashboard in an iframe instead of
  relying on the page-to-plugin message bridge, so it works even when the bridge
  is not available.
- Printer discovery no longer depends on a single preset API: named lookup,
  indexed lookup and the merged `full_config_value()` of the active profile are
  combined, so the active printer is always listed even if the collection cannot
  be read from the plugin thread.
- Added `GET /dashboard/debug` returning what discovery sees, for support.

## 1.3.0

The dashboard becomes its own OrcaSlicer tab, and coexistence with other printers
is explicit.

### Added

- **A separate вЂњPrintersвЂќ tab** (plugin `Pages` capability) that is always
  available, whatever printer profile is active. The Device tab keeps its
  per-profile page.
- **A setting for the Device tab**: keep the printer panel (default) or replace it
  with the dashboard for FlashForge profiles.
- The dashboard lists **every printer profile**: FlashForge printers with live
  data, printers with their own web interface (link to it), and printers without
  one (marked as not monitored), plus a short note about the limitation.

### Changed

- Display mode values are now `panel` (default) and `device`; the previous
  `profile`/`dashboard` values are still accepted.
- Only FlashForge profiles are ever rewritten; other vendors keep their own
  Device tab page untouched.

## 1.2.0

Two display modes, chosen by the user, and real multi-printer support.

### Added

- **Display mode.** The panel's Settings dialog and the dashboard both offer
  *one printer (the active OrcaSlicer profile)* or *all printers at once*. The
  choice is stored in the plugin config and rewrites `print_host_webui`, so the
  Device tab shows the page that matches the mode.
- **Dashboard at `/dashboard/`**: a card per FlashForge printer profile with
  state, progress, remaining time, temperatures and a link to its full panel.
- **Printer discovery from OrcaSlicer profiles.** Every printer profile with
  host type FlashForge contributes its address (`print_host`) and CheckCode
  (`printhost_apikey`), so each printer keeps its own settings and no second
  list has to be maintained.
- Per-printer monitors and history files; the active printer is polled every
  5 s, the others every 15 s.

### Changed

- The panel now serves any discovered printer at `/<address>/`, not only the
  configured one.
- `POST /settings` accepts a `mode` field and applies the mode together with the
  address and CheckCode.

### Fixed

- The panel no longer refuses to open when the active profile's address differs
  from the last saved plugin config; the profile is the source of truth.

## 1.1.0

Settings without leaving the Device tab.

### Added

- **A Settings dialog inside the panel.** The header now has a `Settings` button
  that opens a small form with the printer IPv4 address and CheckCode. The
  values are read from the plugin config, validated and written back through
  `save_config`, so the Plugins dialog is only needed for the first install.
- `GET /<endpoint>/settings` returns the current address and code; `POST` with
  the `X-FlashForge-Tab-Action: settings` header applies them. Both are guarded
  by the same Host/Origin/`Sec-Fetch-Site` checks as the "back to native page"
  action, and the body is limited to 4 KB.
- Changing the address also updates the active printer profile
  (`print_host` and, when the Device tab shows this panel, `print_host_webui`),
  so sending files and the panel URL keep pointing at the new printer. The page
  then moves itself to the new URL.

### Changed

- The POST handler now routes by action header instead of assuming "restore",
  so the two write endpoints cannot be confused with each other.

## 1.0.0

First release of **FlashForge Device Tab**. This is the consolidated successor of
`flashforge_monitor` 1.5.0 and `printer_monitor` 0.2.2.

Scope is now fixed: FlashForge only, read-only, one plugin.

### Changed

- Renamed from `Printer Monitor` to `FlashForge Device Tab`; the plugin is
  FlashForge-only and no longer advertises universal printer support.
- **PrusaLink support removed.** OrcaSlicer supports PrusaLink natively, so the
  adapter duplicated built-in functionality while doubling the polling and
  routing code.
- Status API now returns numbers (`nozzle: 205.3`) instead of pre-formatted
  strings (`"205 В°C"`); the page formats units itself. This removes the fragile
  regex parsing of display strings on the client.
- Loopback page moved to port `18771` so it cannot collide with an older
  installed monitor.

### Fixed

- The poll loop is wrapped so that one bad response, or an exception in history
  bookkeeping, can no longer stop the server thread and silently freeze the
  panel.
- A missing `UploadFinished` event no longer blocks FlashForge monitoring
  forever: a stale upload flag expires after 15 minutes.
- Upload start waits for an in-flight printer request for at most 1.5 s instead
  of an unbounded time, so "Send" cannot stall the UI for a whole poll cycle.
- Large file catalogs and previews no longer fail on slow links: the read
  timeout is now per-read (4 s idle) with a 30 s total cap, instead of a single
  3 s budget for the whole transfer.
- `PermissionError` is handled explicitly: if the plugin is not allowed to reach
  the printer, the panel says so instead of showing "no response" forever.
- Preview and file-list failures return 503 ("printer did not respond") instead
  of 409, which is reserved for "the open profile does not match the plugin
  settings".

### Removed

- `flashforge_monitor.py` is retired; its features are covered here.
- The multi-profile routing layer (per-profile monitors, `PRINTER_NAMES`,
  `printer_endpoint` branching) that only existed to serve PrusaLink.

