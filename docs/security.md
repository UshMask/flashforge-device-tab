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

## Security

- Manual commands require a fresh idle-state check on the selected printer.
  Modern printers use authenticated telemetry. Legacy Adventurer motion uses
  the printer's TCP control session. The shutdown timer appears on supported
  HTTP models when the firmware reports the setting. Manual controls have been
  tested against simulated printers. Physical verification is pending.
- Reads the active profile to identify the destination and preserve the original
  Device URL. Connection credentials come from the plugin's own settings.
- Uses the local network for printer discovery and monitoring. A custom camera URL connects to the address you provide.
- Serves one page on `127.0.0.1`, checks `Host`, `Origin` and `Sec-Fetch-Site`,
  refuses framing from other origins and sends `no-store`.
