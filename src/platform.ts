import { app, screen } from "electron";
export const onMac = process.platform === "darwin";
export const platform = onMac
  ? { label: process.arch === "arm64" ? "mac-arm64" : "mac-x64", tray: 20 }
  : { label: "win-x64", tray: 32 };
export function startup(enabled: boolean) {
  if (!app.isPackaged) throw Error("packaged only");
  const portable = process.env.PORTABLE_EXECUTABLE_FILE;
  if (!onMac && portable)
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: portable,
      args: [],
      // Preserve the original Run entry when replacing the portable EXE.
      name: "Pipnori",
    });
  else app.setLoginItemSettings({ openAtLogin: enabled });
}
export function primaryArea() {
  return screen.getPrimaryDisplay().workArea;
}
