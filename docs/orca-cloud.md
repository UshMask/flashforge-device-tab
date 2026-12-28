Monitor FlashForge prints in OrcaSlicer’s **Printer** tab. See progress, time left, temperatures and live video. Switch between printers, review past jobs and pause or resume supported prints.

**Windows x64 · OrcaSlicer 2.5.0 or later · Local network**

**New in 1.20** · The Modern monitor adapts to the window width. During a print, drag below the job card to resize it. Double-click to reset. Scroll through all printer files below the camera or expand the panel to search.

![Modern monitor with live video and expanded temperature graphs](orca-cloud/01-monitor.png)

Choose **Settings → Appearance → Interface layout → Modern** and save. Open **Customize monitor** to move or hide blocks for each printer. Classic remains the default.

![Customize monitor for one printer](orca-cloud/07-workspace.png)

## Connect your printer

1. Enable the plugin. Select a FlashForge profile and open **Printer** (called **Device** in some versions). No matching profile? Open **Speed Dial → FlashForge Device Tab**.
2. In the wizard, choose **Find printers** or enter the printer’s IPv4 address. Select **Check connection** and enter credentials if prompted.
3. Choose **Show in the Printer tab** and save. Restart OrcaSlicer if prompted. Select **Check camera** to test video.

![Setup wizard](orca-cloud/05-connect-printer.png)

**Adventurer 5M / 5M Pro** can show basic status with just an IP address. **Creator 5 / 5 Pro** require LAN-only mode, CheckCode and serial number. AD5X and older Adventurer models have different controls.

In Modern, expand a reading to inspect its graph. Use **Manual control** to set supported heater targets while idle. Bed heating is experimental and tested with simulators only.

## Already configured?

Open **Settings → Connection → Setup wizard** to add or check a printer. Change tabs under **Settings → Monitor → Tab placement**.

![Tab placement and temperature settings](orca-cloud/06-monitor-settings.png)

## Security and destination notes

- The monitor runs locally on `127.0.0.1`. Printer credentials come from the plugin settings. A custom camera connects to the address you enter.
- OrcaSlicer uses the active profile for **Send/Print** from Prepare. The plugin warns when the monitored printer and the profile destination differ.

[Model compatibility and troubleshooting](https://github.com/UshMask/flashforge-device-tab#compatibility)

Screenshots use demonstration data and an illustrative camera frame.
