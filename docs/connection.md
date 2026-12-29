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

[![First setup in 24 seconds, from discovery to a camera check with sample data](orca-cloud/first-run.gif)](orca-cloud/first-run.gif)

## Linux Mint and other Linux desktops

1. Start a Linux **x86_64** build of [OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer/releases) with the Plugins menu. The 2.5.5 AppImage was used for testing.
2. Open the menu beside **File** and choose **Plugins → Install plugin** (or **Install from file**). Select the downloaded `flashforge_device_tab.py` and check **Activate**. If the plugin is already active through Orca Cloud, keep just one installation.
3. Allow the local monitor at `127.0.0.1:18771` and its worker threads. Select a FlashForge profile, open **Device** or **Printer**, then choose **Find printers**. You can also use **Enter IP manually** and **Check connection**.

OrcaSlicer runs the plugin with its bundled Python. No terminal commands or separate Python installation are needed. Discovery uses IPv4 on the local network. If Wi-Fi isolation, a VPN or firewall blocks discovery, try the printer's IP address directly.

**Linux support is experimental.** We tested OrcaSlicer 2.5.5 on Debian 13 under WSL2 with simulated printers. Linux Mint itself, Flatpak and discovery on a physical LAN still need confirmation. If reporting a problem, include the distribution, OrcaSlicer version, package type and whether manual IP entry worked. Remove addresses, serial numbers and CheckCodes.

## When the printer changes IP

Leave **Monitor** open. After repeated connection failures it can look for a
known printer on the LAN. If exactly one new address matches the full serial
number, select **New IP address** to review both addresses. Check the address
on the printer, re-enter your CheckCode if previously configured, then
**Check connection** and save. This updates the existing monitor entry.

Check the send address separately in **Prepare → Printer → Wi-Fi**.
If there is no unique match or discovery is blocked, select **Check connection**
for details and edit the existing address under **Settings → Connection**.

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

Use the monitor’s **Settings → Connection** to manage printers. OrcaSlicer’s plugin
configuration window only changes the language and tab placement.

Enter the printer address, optional display name, CheckCode
and serial number. **Find printers** can fill the model, address, and reported
serial number for the 5M series, AD5X, and Creator 5 series on the local network.
The search sends local FlashForge UDP requests (broadcast on 48899 and multicast
on 19000). OrcaSlicer may ask separately for `255.255.255.255`, `225.0.0.9`
and a lookup of your computer's own name to select network adapters. After
allowing discovery, repeat the search. Manual IP entry works without these grants.
Selecting an **Already added** result in Connection takes you to the
existing address without creating a duplicate. Discovery does not verify credentials.
**Check connection** tests the values in the form before saving. If discovery is
unavailable, enter the address manually. Changing an existing address in the form
clears its CheckCode and serial number. Check the new connection before saving.
Each address can appear only once.

**Edit as text** accepts one printer per line. Leave the masked code unchanged to
keep it for the same address. Enter a new code when changing the address.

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
