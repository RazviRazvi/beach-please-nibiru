/* A live safety report: sent from "Report a problem" in the BANDA app, answered in the Safety section. No name or handle is ever sent. */
import type { FestivalId } from "./types.ts";

export const LIVE_KINDS = {
  hurt: "Hurt or ill",
  someone: "Someone needs medical help",
  unsafe: "Feels unsafe or harassed",
  danger: "Fire, crowd crush or other danger",
  lost: "Separated from a child, friend or family",
  guardian: "Guardian AI · Chat stopped",
  chat_report: "Chat user reported",
  other: "Something else is wrong",
} as const;
export type LiveKind = keyof typeof LIVE_KINDS;
export type LiveStatus = "open" | "seen" | "coming" | "resolved" | "safe";
export const TEAMS = ["Medical team", "Security team", "Help team", "Child-safety lead"] as const;
export interface LiveReport {
  id: string; code: string; festival: FestivalId; u18: boolean; kind: LiveKind; place: string; note: string;
  at: number; status: LiveStatus; team: string | null; called112: boolean; changed: number;
}
export const isDone = (r: LiveReport) => r.status === "resolved" || r.status === "safe";
