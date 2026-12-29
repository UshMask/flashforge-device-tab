# FlashForge Device Tab

Watch the camera, track temperatures and control supported FlashForge printers from OrcaSlicer’s **Printer** tab. No FlashForge cloud account required.

**Windows x64 · Linux x86_64 (experimental) · OrcaSlicer 2.5.0 or later · Local network**

[Get it on Orca Cloud](https://cloud.orcaslicer.com/p/32eab7181ea9) · [Download the plugin](https://github.com/UshMask/flashforge-device-tab/releases/latest/download/flashforge_device_tab.py) · [Release notes](CHANGELOG.md)

[![20-second tour of charts, resizing, printer files, the job preview, multiple printers and history](docs/orca-cloud/monitor-tour.gif)](docs/orca-cloud/monitor-tour.gif)

*20-second monitor tour · [Static screenshot](docs/orca-cloud/01-monitor.png)*

## Quick start

[Watch first setup in 24 seconds](docs/orca-cloud/first-run.gif) · [If the printer changes IP](docs/connection.md#when-the-printer-changes-ip)

1. Enable the plugin in OrcaSlicer. For a manual install, open **Plugins → Install plugin**, select `flashforge_device_tab.py` and check **Activate**. [Linux Mint setup and test coverage](docs/connection.md#linux-mint-and-other-linux-desktops)
2. Connect your computer and printer to the same network. Select a FlashForge profile and open **Printer** (called **Device** in some versions). Without a matching profile, open **Speed Dial → FlashForge Device Tab**.
3. In the wizard, select **Find printers** or enter the printer’s IPv4 address. Click **Check connection** and supply the credentials your model needs.
4. Choose **Show in the Printer tab** and save. Restart OrcaSlicer if prompted. Use **Check camera** to verify the stream.

## Customize your monitor

- **Resize** · Drag between columns or below the camera. During a print, drag the bottom of the job card to enlarge the preview. Double-click a divider to reset it.
- **Rearrange** · Open **Customize monitor** and turn off **Adaptive layout** to move or hide blocks. Each printer remembers its layout on this computer.
- **Browse files** · Scroll through the grid or list below the camera. Expand [Printer Files](docs/orca-cloud/09-files.png) to search and select a file. Press **Esc** to return.

[![Enlarged job card with preview, progress and selected printer](docs/orca-cloud/08-resize.png)](docs/orca-cloud/08-resize.png)

[See the layout editor](docs/settings.md#customize-monitor) · [Connect a camera](docs/camera.md)

## Compatibility

| Printer | What to expect |
| --- | --- |
| Adventurer 5M / 5M Pro | IP address for basic monitoring. Add CheckCode for extra readings and supported controls. |
| Creator 5 / 5 Pro | Enable LAN-only mode. Enter CheckCode and serial number. |
| AD5X | Material station monitoring and supported motion and calibration controls. |
| Adventurer 3 / 4 families | Experimental motion controls on recognized models. |

Features vary by firmware. On supported idle printers, set the bed target in **Manual control**. [Bed heating is experimental and tested with simulators only](docs/compatibility.md#bed-temperature).

## New in 1.22.0

**Linux support is experimental.** Linux x86_64 uses the same Python file as Windows. **Find printers** now checks active LAN adapters even when the computer name resolves only to the loopback address. [Linux Mint setup and test coverage](docs/connection.md#linux-mint-and-other-linux-desktops)

## New in 1.21.0

- **History** keeps a 5M print together when the reported layer briefly jumps. Earlier records stay as they were.
- **[Local time-lapses](docs/settings.md#local-time-lapses)** are available for the Adventurer 5M and 5M Pro. Enable recording in Print History settings or open an existing video from your computer.
- **Manual control** remembers each printer’s last confirmed bed target. In Modern, temperature badges distinguish warming up, holding a target and cooling down.
- **Connection** can suggest a new address when a known printer goes offline. Check the match before saving.

## During a print

- Expand a reading and hover over the graph to see the exact time and value.
- Use **All printers** to compare jobs and cameras. Switching monitors leaves the existing OrcaSlicer print destination unchanged. Check the profile before sending a plate.
- Pause, resume or cancel on supported printers. Review jobs recorded while OrcaSlicer was open and export filtered history to CSV.

| All printers | Print history |
| --- | --- |
| [![All printers with active, idle and disconnected rows](docs/orca-cloud/02-all-printers.png)](docs/orca-cloud/02-all-printers.png) | [![Print history with totals, durations and outcomes](docs/orca-cloud/03-history.png)](docs/orca-cloud/03-history.png) |

Screenshots use demonstration data and an illustrative camera frame.

## Common questions

<details>
<summary>How do I add another printer?</summary>

Open **Settings → Connection → Setup wizard** and select **Add printer**. You can also check an existing printer here.

</details>

<details>
<summary>Where can I find the CheckCode?</summary>

Look in the printer’s network settings. Find the serial number in device information or on the printer label. [Connection guide](docs/connection.md)

</details>

<details>
<summary>How do I switch tabs or restore the original page?</summary>

Use **Settings → Monitor → Tab placement** and restart after changing tabs. To restore the profile’s own page, choose **Restore printer page** before disabling the plugin.

</details>

<details>
<summary>Why is there no video?</summary>

Choose **Watch** in the camera panel. Check for a frame even if the printer reports its camera address. [Camera guide](docs/camera.md)

</details>

<details>
<summary>How do I get the layout in the screenshot?</summary>

Open **Settings → Appearance → Compatibility**, select **Modern** and save.

</details>

## Guides

[Troubleshooting](docs/troubleshooting.md) · [Settings and history](docs/settings.md) · [Network and security](docs/security.md) · [Development and releases](docs/development.md)

[MIT license](LICENSE). Community plugin, unaffiliated with FlashForge or OrcaSlicer.
