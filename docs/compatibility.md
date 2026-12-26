# Compatibility and controls

[Quick start](../README.md#quick-start)

## Bed temperature

On an idle printer, check the printer name and address. In Modern, choose a bed target in **Manual control** and select **Heat** or **Off**. In Classic, select the bed reading and use **Apply** or **Turn off**.

The plugin accepts 30–100 °C on Adventurer 5M / 5M Pro and AD5X, and 30–110 °C on Creator 5 / 5 Pro. It requires authenticated readings. If the result is unconfirmed, check the bed, nozzle and chamber targets on the printer before retrying. This feature has only been tested with simulators.

## Manual control by model

![Manual control on a simulated idle Adventurer 5M](orca-cloud/04-manual-control.png)

| Printer | Commands in the manual panel |
| --- | --- |
| Adventurer 3, 3 Lite, 3 Pro, 3 Pro 2, 4, 4 Pro and 4 Lite | Home, XYZ jogs (1 or 10 mm) via TCP. |
| Adventurer 5M and 5M Pro | Home, XYZ jogs, nozzle target (180–280 °C in 1 °C steps in Modern, 20 °C steps in Classic, or off), and 10 mm feed/retract at a measured 180 °C or higher via TCP with authenticated telemetry. Level bed, input shaper and the firmware-reported shutdown timer via HTTP. |
| AD5X | Level bed, input shaper and the reported shutdown timer. Home, XYZ jogs, feed/retract and error clearing require firmware 1.1.6 or later and any applicable capability reported by the printer. |
| Creator 5 and Creator 5 Pro | Level bed, input shaper and the firmware-reported shutdown timer via HTTP. Stock firmware has no manual motion or extrusion API. |

Manual commands require an idle printer. Where available, the shutdown timer offers Off, 30, 60
and 120 minutes. The manual controls were verified with simulated printers.
TCP axis jogs check the current position against the model's print envelope
before sending a move. On AD5X, the plugin blocks axis jogs when it cannot
read the position over TCP to check the travel limits.
On the Adventurer 5M and 5M Pro, **Release motors** removes motor holding torque
while the printer is idle. The axes can move by hand. Manual movement stays
locked, including after reconnecting, until **Home** completes in the plugin.
Focus the XY pad to jog by 1 mm with the arrow keys or by 10 mm with Shift.
Press Enter on the Home button to home the printer. If readings become
unavailable, the panel stays open and commands are disabled until fresh readings arrive.

## Files and materials

- **Printer files** — the on-printer file list with optional previews. The grid fits one to six rows to the window and card size.
  Select a file and choose **Print** to start it while the printer is idle.
  On an authenticated Adventurer 5M, **Upload file** saves prepared G-code or
  a sliced single-plate 3MF without starting a print. Newly detected files
  appear first, and the catalog remembers that order across restarts.
- **Material station** — view, then edit a slot's material and color while the
  printer and station are idle on supported AD5X and Creator 5 models.

- **Pause, resume, cancel** — from the panel header. Cancel asks for a second
  click; nothing is sent until you confirm.
- **Printer card** — model, firmware, serial number, MAC, build volume and light
  when available.

## Creator series

Creator stock firmware returns file names and serves thumbnails separately. It
does not report the active tool, TCP endstops, or per-file material and time
estimates. In Modern, select a nozzle to see its graph under T1–T4. Expand
the bed or Pro chamber separately. Classic keeps the combined temperature panel.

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

## Protocol references and experimental models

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
