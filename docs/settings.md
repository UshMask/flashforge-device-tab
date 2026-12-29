# Display and history

[Quick start](../README.md#quick-start)

## Adaptive layout

To match these screenshots, open **Settings → Appearance → Compatibility** and select **Modern**.
The monitor uses one, two or three columns depending on the window width.
The job spans the top. On wide screens, the camera, materials and printer files
are on the left, readings in the center and controls on the right. Fold the
camera to give files more room. Closing a graph enlarges the remaining graphs.

Drag the gaps between columns or between the camera and files. During a print
in a window at least 821 pixels wide, drag below the job card to adjust its
height, or beside the preview and printer to adjust their widths. The card
always leaves room for controls. Double-click a gap to restore its default.
You can also tab to a divider and use the arrow keys or Home. Proportions are
saved for each printer and adapt to the window size.

![Job card after dragging its lower edge](orca-cloud/08-resize.png)

The small lines beside nozzle and bed show the last three minutes of readings.

The job card shows the printer name, status and address. Select the name to
switch monitors when several printers are configured. This does not change
OrcaSlicer's print destination. Click the IP address to copy it. The history
icon opens records for this printer only.

When the two addresses differ, an amber warning shows where OrcaSlicer will
send the file. Click it or the info icon to compare addresses, check the
serial number and see where to change the destination. If OrcaSlicer has
no confirmed address, the details show **Not confirmed**.

Scroll through all **Printer Files** below the camera in grid or list view.
Use the chevron to collapse the panel or the expand icon to open the searchable catalog.
Selecting a file opens the same dialog with that file selected. Check the printer in its
header before printing. Press Esc, click the close button or click outside
the dialog to return.

To restore your custom arrangement, turn off **Customize monitor → Adaptive layout**
and save. The choice is stored per printer.

The button next to file search switches between list and grid without clearing the
search or selected file. The monitor opens a detected printer stream automatically
when the camera is visible. **Disconnect** stops automatic viewing for that printer.
Choose **Watch** to resume or **Only during an active print** to limit streaming.

### Customize monitor

Use the layout icon next to **Settings**. Drag a block by its name or use
the arrows. The eye toggles visibility. The fold button sets the opening
state for collapsible sections. Drag the divider or slider to resize columns.
**Save** applies the layout to the selected printer on this computer.
Reset here and save to restore this printer’s default blocks, folds and proportions.
When the printer reports a unique serial number, its layout follows it to a new IP
on this computer. Otherwise, the plugin uses the address.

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

When the bed is off, the editor can recall the last positive bed target confirmed
by that printer. It uses the reported serial number to distinguish printers.
A new printer defaults to 60 °C. Opening the monitor or changing presets never
starts a heater. In Modern, the temperature badge reflects the actual reading.
An up or down arrow shows which way it needs to move to reach the target.
A check mark means the reading is within 2 °C of the target. A down arrow
also marks residual heat above 38 °C with heating off. Always check the
actual temperature before handling a print.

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

**All printers** shows each printer on a card with a large camera
or model preview, progress, time left and compact readings. The status filters,
search, camera settings and job actions work in both layouts.

**Print History** shows the model, duration and outcome together.
When available during a job, the plugin saves the printer's estimate in grams
for the entire file. This estimate can exceed actual use for a cancelled job.
Older records without an estimate show a dash.

Choose **Light**, **Dark** or **Match
OrcaSlicer**. The last option follows the system when the host does not
report its theme. The former system-only preference now follows OrcaSlicer.

FlashForge uses the built-in **Printer** tab for FlashForge profiles by default.
**Settings → Connection → Follow the printer selected in Prepare** opens a matching saved printer by
default. Select another printer in the monitor or **All printers** to override
it until the next profile change. Turn following off to keep your last choice.
If the destination is missing or not listed, the monitor uses a saved printer.
Leave **Web UI** blank for automatic setup. Sending from OrcaSlicer still uses
the profile address. Check the destination before sending.
Choose the separate **FlashForge** tab in **Settings → Monitor → Tab placement**,
save, then restart OrcaSlicer. **Reading charts** controls the graphs and
visible temperature lines.

[Monitor settings for temperature plots and readings](orca-cloud/06-monitor-settings.png)

## Preferences

In **Printer Files**, **Automatic** sizes cards to the available space.
**Show file previews** also controls previews in **Print History**.

**Appearance → Export preferences** saves display, profile following, fleet camera mode,
tab placement and notification choices as JSON. It excludes individual printer layouts,
addresses, credentials, camera URLs and history. **Import preferences** fills the form.
Save to apply or cancel to discard. Import leaves history retention unchanged.

**Reset appearance** keeps your interface layout, printer selection rules, fleet camera mode
and part-removal settings. Use **Customize monitor** to reset an individual printer’s layout.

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
When no saved image exists, the monitor can show a current catalog preview if the
file name is unique. Replacing that file can change this fallback image.
**Photo at completion** is off by default. It requires a directly accessible
stream reported by the printer at its own address and an observed completion.
Manually supplied external URLs and managed Creator streams are excluded.
The capture time appears with the photo. The local image archive shares a
64 MiB limit across printers and removes the oldest images first.

## Local time-lapses

1. On an Adventurer 5M or 5M Pro, check that the printer reports its own camera stream on port 8080.
2. Enable **Settings → Print History → Record local time-lapses** and save. This applies to **all connected compatible 5M and 5M Pro cameras**. It is off by default and independent of the live camera view.
3. Keep OrcaSlicer open during the print. In **History**, select **Time-lapse** beside a recorded job. Reopen the recording to see newer frames.

The plugin saves one JPEG about every 20 seconds during printing. Connection
losses can leave gaps. Recording stops at 64 MiB per job. The separate 256 MiB
recording budget removes the oldest recordings first. Turning recording off
keeps existing frames. The player shows these frames locally and does not
export an MP4.

Use **History → Open video** to play an existing MP4 or WebM file on this
computer. Playback depends on the system WebView and codec support. The file
stays local and is not attached to the job.
