import { Config } from "@remotion/cli/config";
import fs from "fs";

try {
  // Reuse the already-installed Playwright Chromium binary so Remotion renders
  // out-of-the-box without downloading a separate headless browser.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const pw = require("playwright");
  const exe = pw.chromium.executablePath();
  if (exe && fs.existsSync(exe)) {
    Config.setBrowserExecutable(exe);
  }
} catch {
  // Fall back to Remotion default browser discovery
}

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setPixelFormat("yuv420p");
Config.setCodec("h264");
