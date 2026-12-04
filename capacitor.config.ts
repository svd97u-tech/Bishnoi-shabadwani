import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.bishnoi.jambhvani",
  appName: "जम्भ वाणी",
  webDir: "capacitor-www",
  server: {
    url: process.env.CAP_SERVER_URL || "https://jambh-vani.vercel.app",
    cleartext: false,
    androidScheme: "https",
    errorPath: "index.html",
  },
  android: {
    backgroundColor: "#e9dfcd",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
