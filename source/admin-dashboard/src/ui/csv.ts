export type Cell = string | number;
/** A cell that starts like a formula would be run by a spreadsheet, so it gets a leading apostrophe. */
const cell = (v: Cell) => {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export const toCsv = (head: string[], rows: Cell[][], source: string) =>
  "﻿" + [[...head, "data_source"], ...rows.map((r) => [...r, source])].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

export function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
