Monitor FlashForge prints in OrcaSlicer’s **Printer** tab. See progress, time left, temperatures and live video. Switch between printers, review past jobs and pause or resume supported prints.

**Windows x64 · Linux x86_64 (experimental) · OrcaSlicer 2.5.0 or later · Local network**

![Monitor with camera, readings and manual controls](orca-cloud/01-monitor.png)

## New in 1.22.0

**Linux support is experimental.** We tested the OrcaSlicer 2.5.5 AppImage on Debian 13 under WSL2 with simulated printers. Linux Mint, Flatpak and physical printers on Linux still need testing.

**Find printers** now checks active IPv4 network adapters on Linux. If discovery misses your printer, choose **Enter IP manually** and then **Check connection**. [Linux Mint setup](https://github.com/UshMask/flashforge-device-tab/blob/master/docs/connection.md#linux-mint-and-other-linux-desktops)

## New in 1.21.0

- Keep 5M jobs together in History when a layer number briefly jumps. Existing records stay unchanged.
- Choose **Settings → Print History → Record local time-lapses** to save frames from all supported Adventurer 5M and 5M Pro printer cameras while OrcaSlicer is running. Recording is off by default. [Camera and storage details](https://github.com/UshMask/flashforge-device-tab/blob/master/docs/settings.md#local-time-lapses)
- See actual temperatures at a glance and reuse the last bed target confirmed by each printer. Select **Heat** to start heating.
- Review suggested address changes when a known printer goes offline.

![Temperature badges and manual controls on a simulated 5M](orca-cloud/04-manual-control.png)

## Customize your monitor

- Drag between columns or below the camera to resize panels. Double-click a divider to reset it. Sizes are saved per printer.
- During a print, drag the bottom of the job card to enlarge the preview. Select the printer name to switch monitors.
- Browse files below the camera in grid or list view. Expand **Printer Files** to search and select a file. Press **Esc** to return.

![Enlarged print job with preview and printer selection](orca-cloud/08-resize.png)

## Connect your printer

1. Enable the plugin. Select a FlashForge profile and open **Printer** (called **Device** in some versions). No matching profile? Open **Speed Dial → FlashForge Device Tab**.
2. In the wizard, choose **Find printers** or enter the printer’s IPv4 address. Select **Check connection** and enter credentials if prompted.
3. Choose **Show in the Printer tab** and save. Restart OrcaSlicer if prompted. Select **Check camera** to test video.

![First setup, from discovery to a camera check](orca-cloud/first-run.gif)

**Adventurer 5M / 5M Pro** can show basic status with just an IP address. **Creator 5 / 5 Pro** require LAN-only mode, CheckCode and serial number. AD5X and older Adventurer models have different controls.

Expand a reading to inspect its graph. Use **Manual control** to set supported heater targets while idle. Bed heating is experimental and tested with simulators only.

## Add another printer

Open **Settings → Connection → Setup wizard** to add or check a printer. Change tabs under **Settings → Monitor → Tab placement**.

![All printers with job progress and camera](orca-cloud/02-all-printers.png)

## Security and destination notes

- The monitor runs locally on `127.0.0.1`. Printer credentials come from the plugin settings. A custom camera connects to the address you enter.
- OrcaSlicer uses the active profile for **Send/Print** from Prepare. The plugin warns when the monitored printer and the profile destination differ.

[Model compatibility and troubleshooting](https://github.com/UshMask/flashforge-device-tab#compatibility)

Screenshots use demonstration data and an illustrative camera frame.
