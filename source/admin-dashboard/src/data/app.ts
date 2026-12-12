import raw from "./app-data.json";
import type { AppData } from "./types.ts";
/** Names, times, tickets and activities, read from the BANDA mockup (see tools/app-data.ts). */
export const app = raw as unknown as AppData;
