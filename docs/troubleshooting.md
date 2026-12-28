# Troubleshooting

[Quick start](../README.md#quick-start)

## The monitor is missing

Select a FlashForge profile and open **Printer**. If the original page appears, use **Speed Dial → FlashForge Device Tab**. Check **Settings → Monitor → Tab placement** and restart OrcaSlicer after switching tabs.

## The printer is offline

Check the local network and IP address. Run **Settings → Connection → Setup wizard → Check connection**. See [credentials by model](connection.md#credentials-by-model).

If OrcaSlicer asks for network access after an update, allow the saved printer. The monitor retries once after a short delay. Choose **Check connection** to retry manually.

The monitor's connection report shows available readings, controls, light and
camera information. A reported camera URL alone cannot confirm video playback.
Review the report before copying it. It omits network addresses, CheckCodes,
serial numbers and personal file and printer names. If the local port is busy,
check plugin diagnostics in OrcaSlicer and close any duplicate instance.

Short descriptions cover selected codes in the FlashForge lists for
[Adventurer 5M and 5M Pro](https://flashforge.jp/faq/adventurer5m-error-code-list-2/)
and [Creator 5 series](https://wiki.flashforge.com/en/creator-series/creator-5-series/error_code_creator_5).
For other codes, consult the printer display.

## No video

[Check the stream](camera.md) separately from the printer connection.

## Report a problem

For a compatibility report, include the exact model and firmware, which readings
appeared while idle and printing, and what the panel showed when the job ended.
Remove addresses, serial numbers and CheckCodes from any shared screenshots or logs.
