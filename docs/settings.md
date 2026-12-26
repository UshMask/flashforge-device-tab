# Display and history

[Quick start](../README.md#quick-start)

Choose **Settings → Appearance → Interface layout**. Classic is the default.

## Choosing an interface layout

**Classic** keeps the familiar dashboard. **Modern** starts with the job,
camera and printer files on the left. Readings sit below manual controls on
the right. Expand **Printer Files** or **Readings** to full width and press
Esc to return.

### Customize monitor

Use the layout icon next to **Settings**. Drag a block by its name or use
the arrows. The eye toggles visibility. The fold button sets the opening
state for collapsible sections. Drag the divider or slider to resize columns.
**Save** applies the layout to the selected printer on this computer.
**Reset appearance** followed by **Save** restores the default layout.

![Customize monitor](orca-cloud/07-workspace.png)

Active print controls and alerts stay available even when the job is hidden.
Narrow windows stack the columns. Available blocks depend on the printer.

- **AD5X** shows IFS slots in **Materials** when available.
- **Creator 5 and 5 Pro** show nozzle temperatures separately from material slots.
  Choose T1–T4 to inspect a graph. This does not change tools or identify the active nozzle.

In **Readings**, expand a row to see its history. Solid lines show measurements.
Dashed lines show targets. Hover, tap or use the arrow keys for exact values. Open several rows to compare the same time range.
Change the period for all open graphs in the **Readings** header.

In **Manual control**, choose a nozzle or bed target and select **Heat**.
On 5M and 5M Pro with TCP control, enter a whole number from 180 to 280 °C for the nozzle.
Focus the field to see presets. A preset fills the field. Enter moves focus to **Heat** without sending a command. **Off** switches off the
selected heater. Available controls depend on the printer and firmware.

**Manual control**, **Calibration** and **Auto shutdown** fold independently.
The monitor remembers panel choices per printer, with separate camera, readings
and file views for idle and active jobs. Manual controls lock during printing.

The status card shows calibration and movement even with the controls folded.
Both layouts block steps beyond known travel limits, including arrow shortcuts.
After a jog, wait for a fresh position. If the result is unconfirmed, check the
printer before trying again. The plugin never repeats a move automatically.

If the monitor and OrcaSlicer point to different printers, **Check destination**
shows where to verify the address. Switching the monitor keeps OrcaSlicer's
send profile unchanged.

In **All printers**, Modern puts each printer on a card with a large camera
or model preview, progress, time left and compact readings. The status filters,
search, camera settings and job actions work in both layouts.

In **Print History**, Modern shows the model, duration and outcome together.
When available during a job, the plugin saves the printer's estimate in grams
for the entire file. This estimate can exceed actual use for a cancelled job.
Older records without an estimate show a dash.

Choose **Light**, **Dark** or **Match
OrcaSlicer**. The last option follows the system when the host does not
report its theme. The former system-only preference now follows OrcaSlicer.

FlashForge uses the built-in **Printer** tab for FlashForge profiles by default.
When changing the printer IP in OrcaSlicer, use the same address as in the
plugin settings. Leave **Web UI** blank. The plugin attaches the monitor
automatically without changing the address used for printing.
Choose the separate **FlashForge** tab in **Settings → Monitor → Tab placement**,
save, then restart OrcaSlicer. **Reading charts** controls the graphs and
visible temperature lines. Classic also offers shared or separate scales.

[Monitor settings for temperature plots and readings](orca-cloud/06-monitor-settings.png)

## Preferences

**Appearance → Export preferences** saves the interface style, camera display preferences,
tab placement and notification choices as JSON. It excludes per-printer block arrangements, connection details,
camera URLs and history. **Import preferences** loads the JSON into the
settings form. Save to apply, or cancel to discard. Import never changes
retention. **Reset appearance** restores display defaults while keeping
printers, camera connections, history and part-removal rules.

## Notifications

- **Host notifications** — “Print finished”, “Print cancelled”, “Printer error”
  appear in the 3D view, so you notice without watching the tab. Use the bell to
  opt into first-layer, five-minute pause and attention reminders. The first-layer
  reminder requires an observed transition from layer 1 to 2 on the same job.
  On compatible hosts, select **Monitor** in a reminder to open the corresponding
  printer in a window without changing the active sending profile.

## Language

The plugin includes 24 interface languages and follows OrcaSlicer by default.
Full translations are available in Simplified and Traditional Chinese, French,
German, Italian, Japanese, Korean, Polish, Brazilian Portuguese, Russian,
Spanish, and Ukrainian. The other translated languages cover the main screens
and controls, with English used for some help text and detailed diagnostics.
Use **Plugins → FlashForge Device Tab → Config → Interface language** to choose
a language explicitly. Save and reopen the monitor. Some OrcaSlicer 2.5.x builds
report a reduced set of languages through the plugin API, so an explicit
selection can be needed for languages such as Euskara or Traditional Chinese.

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
