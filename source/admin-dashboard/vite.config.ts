import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { refresh } from "./tools/app-data.ts";
import { liveReports } from "./tools/live-reports.ts";
import { ugcBridge } from "./tools/ugc-bridge.ts";

refresh(); // reads the line-up, tickets and activity names from the mockup before anything is served or built

export default defineConfig({
  plugins: [react(), liveReports(), ugcBridge()],
  server: { port: 5180, strictPort: true, watch: { ignored: ["**/data/live-reports.json*"] } },
  preview: { port: 5180, strictPort: true },
});
