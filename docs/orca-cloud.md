Monitor FlashForge prints in OrcaSlicer’s **Printer** tab. See progress, time left, temperatures and live video. Switch between printers, review past jobs and pause or resume supported prints.

**Windows x64 · OrcaSlicer 2.5.0 or later · Local network**

![Modern monitor with camera, readings and manual controls](orca-cloud/01-monitor.png)

## Set up the Modern monitor

Choose **Settings → Appearance → Interface layout → Modern** and save. Classic is the default.

- Drag between columns or below the camera to resize panels. Double-click a divider to reset it. Sizes are saved per printer.
- During a print, drag the bottom of the job card to enlarge the preview. Select the printer name to switch monitors.
- Browse files below the camera in grid or list view. Expand **Printer Files** to search and select a file. Press **Esc** to return.

![Enlarged print job with preview and printer selection](orca-cloud/08-resize.png)

## Connect your printer

1. Enable the plugin. Select a FlashForge profile and open **Printer** (called **Device** in some versions). No matching profile? Open **Speed Dial → FlashForge Device Tab**.
2. In the wizard, choose **Find printers** or enter the printer’s IPv4 address. Select **Check connection** and enter credentials if prompted.
3. Choose **Show in the Printer tab** and save. Restart OrcaSlicer if prompted. Select **Check camera** to test video.

![Setup wizard](orca-cloud/05-connect-printer.png)

**Adventurer 5M / 5M Pro** can show basic status with just an IP address. **Creator 5 / 5 Pro** require LAN-only mode, CheckCode and serial number. AD5X and older Adventurer models have different controls.

In Modern, expand a reading to inspect its graph. Use **Manual control** to set supported heater targets while idle. Bed heating is experimental and tested with simulators only.

## Add another printer

Open **Settings → Connection → Setup wizard** to add or check a printer. Change tabs under **Settings → Monitor → Tab placement**.

![All printers with job progress and camera](orca-cloud/02-all-printers.png)

## Security and destination notes

- The monitor runs locally on `127.0.0.1`. Printer credentials come from the plugin settings. A custom camera connects to the address you enter.
- OrcaSlicer uses the active profile for **Send/Print** from Prepare. The plugin warns when the monitored printer and the profile destination differ.

[Model compatibility and troubleshooting](https://github.com/UshMask/flashforge-device-tab#compatibility)

Screenshots use demonstration data and an illustrative camera frame.
