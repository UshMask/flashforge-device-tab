# Connect a printer

[Quick start](../README.md#quick-start)

Connect the printer and computer to the same local network. Open **Settings → Connection → Setup wizard** to edit a printer or select **Add printer**. **Save all settings** also saves pending edits in the settings window.

On the first visit, find the printer or enter its IPv4 address and check the
connection. The form shows where to find the CheckCode and serial number when
you open those fields. Choose the **Printer** tab or the separate **FlashForge**
tab after the connection check. If the monitor is ready to open, the final
screen offers **Check camera**. If the tab choice needs a restart, open
**Camera** after restarting.

Open **FlashForge Device Tab** from Speed Dial when you have no matching
FlashForge profile selected. With a printer already configured, the setup
window lets you change the tab placement.

[![Printer connection settings with a sample address](orca-cloud/05-connect-printer.png)](orca-cloud/05-connect-printer.png)

## Credentials by model

- **Adventurer 5M / 5M Pro** reads the serial number over TCP. Basic monitoring
  and the file catalog work without a CheckCode. Extra telemetry and job
  controls use the CheckCode.
- **Creator 5 / 5 Pro** requires the serial number and CheckCode. Enable LAN-only
  mode on stock firmware. The Printer tab can read print status, temperatures,
  available progress and time fields, file names and thumbnails. It also uses
  the existing pause, resume and cancel controls. Creator support has been
  tested with a simulated printer.

## Discovery and bulk editing

Open **Settings → Connection** and enter the printer address, optional display name, CheckCode
and serial number. **Find printers** can fill the model, address, and reported
serial number for the 5M series, AD5X, and Creator 5 series on the local network.
**Check connection** tests the values in the form before saving. If discovery is
unavailable, enter the address manually. **Edit as text** accepts one printer per line:

```
192.168.1.50 | 1a2b3c4d | Adventurer 5M
192.168.1.51 | 2b3c4d5e | Creator 5 Pro | YOUR-SERIAL-NUMBER
```

`address | CheckCode | name | serial number`. The name is optional and falls
back to the address. Use the CheckCode from the printer's network settings.

## Tab placement

### Restore the original printer page

With the active FlashForge profile open in **Printer**, choose **Settings →
Monitor → Restore printer page** and confirm. Do this before disabling the
plugin if you want to keep the printer's page. The plugin remembers the choice
for that profile and address. The original page can still show a connection
error on printers without a web interface. Use **Speed Dial → FlashForge Device Tab**
to reopen the monitor, even from an error page. The separate browser link keeps
the monitor open in OrcaSlicer.

Switching the monitored printer leaves the existing OrcaSlicer destination
unchanged. If they differ, the banner shows both. Check the profile before
sending when the destination is unconfirmed. Printer file actions apply to the
printer selected in the monitor. During an OrcaSlicer transfer the plugin pauses
printer reads. “Monitoring resumed” only confirms that polling can continue.
Check the printer catalog for the uploaded file and the job card for a print start.
