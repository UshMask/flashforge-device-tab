OrcaSlicer can send a plate to your FlashForge even when its Device tab shows a connection error. FlashForge Device Tab gives you a local view of the job, time left, temperatures, camera and printer files in that same tab. Keep using OrcaSlicer to send your plates.

**New in 1.17.0** · Reopen the setup wizard from **Settings → Connection**, inspect temperature readings by time and import your saved preferences.

## Monitor

Choose Classic or Modern in **Settings → Appearance**. Modern puts the camera beside the job and compact readings. Expand a nozzle or bed trend to inspect the chart. Set its time range and point to a sample for the time and temperature. If you watch a different printer from the one selected for sending, check both names in the banner. Use the bell to choose alerts for the first layer, a long pause or a request for attention.

![Modern monitor with camera, job progress, temperature readings and files](orca-cloud/01-monitor.png)

## All printers

Search by printer or job, or filter by status. Compare progress, time left and available live views. Open the printer's stored files or review the last completed job before printing it again.

![All printers with two active jobs, a ready printer and an offline printer](orca-cloud/02-all-printers.png)

## History

Filter by printer, file, dates and outcome, then export the matching rows to CSV. Open a file name to see pauses, lost connections and available previews. Success rate uses known outcomes. Unknown endings are counted separately.

History is recorded locally while OrcaSlicer is open. In **Settings → Print History**, you can turn off saved model previews or opt into a photo when a job finishes. Photos require a supported direct printer camera. Optional cleanup removes older history entries and images after 30, 90 or 365 days. The local image archive is limited to 64 MiB.

![History showing print totals, durations and outcomes](orca-cloud/03-history.png)

## Settings

Use **Settings → Connection → Setup wizard** to check an existing printer or add another. In **Camera**, select **Only during an active print** for automatic playback.

To get the original Device page back, choose **Settings → Monitor → Restore printer page**. To return to the monitor, open **Menu → Open Speed Dial**, search for **FlashForge Device Tab** and press Enter. This works even if the original page cannot load. You can also choose a separate FlashForge tab and restart OrcaSlicer.

![Monitor settings with the Restore printer page button and the return route](orca-cloud/06-monitor-settings.png)

## Manual control

Supported idle printers show Home, XY and Z movement, filament controls or calibration, depending on the model.

![Manual control with Home, XY and Z movement, filament and a shutdown timer](orca-cloud/04-manual-control.png)

## Connect a printer

1. Open the built-in **Printer** tab with a FlashForge printer profile selected. If no FlashForge profile is selected, run **FlashForge Device Tab** from Speed Dial. Choose the tab you want to use in the setup wizard.
2. Find your printer or enter its IPv4 address, then check the connection and save. Creator 5 and 5 Pro require the serial number and CheckCode, with LAN-only mode enabled on the printer. Add more printers later in **Settings → Connection**.

Your printer and computer need to be on the same local network. For basic monitoring of Adventurer 5M and 5M Pro, the address is enough. The CheckCode enables additional readings and supported controls.

![Setup wizard for adding a printer](orca-cloud/05-connect-printer.png)

The connection report lists what your printer has reported and what still needs setup. You can review it before copying it for support. File names, personal printer names, network addresses, serial numbers and CheckCodes are excluded.

Features vary by model and firmware. Screenshots use demonstration data and an illustrative camera frame. Requires OrcaSlicer 2.5.0 or newer on Windows x64.

[Source, installation and model compatibility](https://github.com/UshMask/flashforge-device-tab)
