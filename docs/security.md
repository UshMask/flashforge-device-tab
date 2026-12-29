# Network and security

[Quick start](../README.md#quick-start)

## How it works

OrcaSlicer shows the monitor in the Printer tab when the printer profile's
`print_host_webui` points at it. The plugin runs a loopback HTTP server on
`127.0.0.1:18771` and serves the same monitor to the FlashForge tab via OrcaSlicer's
Pages capability. It tries FlashForge TCP on
port 8899 first. When that fails and the serial number and CheckCode are set,
it checks the HTTP API on port 8898 and keeps using it after a successful
status read. Creator cameras use a separate MJPEG stream on port 8080.

The first-run wizard can fill an empty FlashForge host in a profile showing
the setup page. Editing the monitored printers leaves an existing native
print destination unchanged. To change it, edit the printer profile in OrcaSlicer.

Older FlashForge profiles pointing to local ports `18765` or `18769` are updated
when the plugin restores the monitor for that profile. These ports no longer
redirect traffic. Replace old browser bookmarks with the current monitor link.

## Local storage and camera privacy

The monitor remembers a confirmed bed target in local browser storage using the
printer serial number. Camera recording is opt-in. When enabled, it saves
frames from all compatible Adventurer 5M and 5M Pro printer cameras to the
plugin’s local history folder, even when the camera panel is closed. Review
the [scope and storage limits](settings.md#local-time-lapses) before enabling it.
Keep history, printer settings and recordings out of public support reports.

## Security

- Manual commands require a fresh idle-state check on the selected printer.
  Modern printers use authenticated telemetry. Legacy Adventurer motion uses
  the printer's TCP control session. The shutdown timer appears on supported
  HTTP models when the firmware reports the setting. Manual controls have been
  tested against simulated printers. Physical verification is pending.
- Reads the active profile to identify the destination and preserve the original
  Device URL. Connection credentials come from the plugin's own settings.
- Uses the local network for printer discovery and monitoring. A custom camera URL connects to the address you provide.
- When a known printer becomes unreachable, the visible monitor can repeat local
  discovery at most once every 90 seconds automatically. Discovery sends no
  CheckCode. A serial match only suggests an address. Verify it on the printer
  before entering credentials. The existing OrcaSlicer send address stays unchanged.
- Serves one page on `127.0.0.1`, checks `Host`, `Origin` and `Sec-Fetch-Site`,
  refuses framing from other origins and sends `no-store`.
