# Camera and snapshots

[Quick start](../README.md#quick-start)

In **Modern**, choose **Watch** when the printer reports its camera address.
On a 5M with a USB camera, enable the camera on the printer and configure
CheckCode in the plugin. **Printer camera · Auto** follows the current printer.
Wait for a picture to confirm playback.

For an external MJPEG camera, choose **Camera → Other source**, enter the
HTTP or HTTPS address and select **Connect**. This overrides automatic
detection for this printer. Switching back to Auto keeps the custom address
available. Older saved addresses ending in `:8080/?action=stream` start in Auto.

In **Classic**, **Camera → Connect** uses the prefilled printer address.
Type a different address to use an external camera, or clear the field to
return to the detected source.

In the monitor's **Camera** dialog, enable **Only during an active print**
to start the configured stream during a job and stop it when the printer
returns to idle. The preference is per printer. Camera playback in **All
printers** has a separate setting.

On **Creator 5 and Creator 5 Pro**, open **Camera → Connect** to view the built-in camera.
**Save snapshot** downloads the displayed JPEG while video continues. Closing
the Printer tab closes the stream connection. Returning to the monitor reconnects when
the Camera panel is open. Choose **Disconnect** to turn off automatic reopening.

- **Chamber light** — switch it from the Camera panel on authenticated Creator 5,
  Creator 5 Pro, and Adventurer 5M Pro printers that report its state.

External MJPEG feeds support live viewing only.

## Multiple printers

- **Several printers** — **All printers** shows every configured printer,
  including idle and disconnected printers. Search by printer or job and
  filter by status. See progress, the model preview and the live camera for
  active jobs. Control camera playback for the whole list. On a ready printer,
  browse files or open print confirmation for its last completed job.
