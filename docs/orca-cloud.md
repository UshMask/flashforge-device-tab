Monitor FlashForge prints in OrcaSlicer’s **Printer** tab. See progress, time left, temperatures, independent bed heating and live video. Switch between printers, review past jobs and pause or resume supported prints.

**Windows x64 · OrcaSlicer 2.5.0 or later · Local network**

Tags: `creator-5`, `creator-5-pro`, `ad5x`, `lan`, `local`, `no-cloud`, `camera`, `multi-printer`

![Monitor with camera and temperature chart](orca-cloud/01-monitor.png)

## Connect your printer

1. Enable the plugin. Select a FlashForge profile and open **Printer** (called **Device** in some versions). No matching profile? Open **Speed Dial → FlashForge Device Tab**.
2. In the wizard, choose **Find printers** or enter the printer’s IPv4 address. Select **Check connection** and enter credentials if prompted.
3. Choose **Show in the Printer tab** and save. Restart OrcaSlicer if prompted. Select **Check camera** to test video.

![Setup wizard](orca-cloud/05-connect-printer.png)

**Adventurer 5M / 5M Pro** can show basic status with just an IP address. **Creator 5 / 5 Pro** require LAN-only mode, CheckCode and serial number. AD5X and older Adventurer models have different controls.

## Already configured?

Open **Settings → Connection → Setup wizard** to add or check a printer. Change tabs under **Settings → Monitor → Tab placement**.

![Tab placement and temperature settings](orca-cloud/06-monitor-settings.png)

## Security and destination notes

- Runs strictly on your local network (`127.0.0.1` loopback UI). No cloud account, no external telemetry, and no reading of OrcaSlicer profile API keys.
- OrcaSlicer chooses which printer profile receives **Send/Print** from Prepare; this plugin warns if the monitored printer differs from the active OrcaSlicer destination.

[Model compatibility and troubleshooting](https://github.com/UshMask/flashforge-device-tab#compatibility)

Screenshots use demonstration data.
