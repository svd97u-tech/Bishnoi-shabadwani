import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.bishnoi.shabadwani",
  appName: "बिश्नोई शब्दवाणी",
  webDir: "capacitor-www",
  server: {
    cleartext: false,
    androidScheme: "https",
  },
  android: {
    backgroundColor: "#000000",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
