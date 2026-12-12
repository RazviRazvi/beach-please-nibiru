import { useMemo } from "react";
import { app } from "../data/app.ts";
import { hash } from "../sim/rng.ts";
import { reports } from "../sim/reports.ts";
import { hhmm, dateInfo } from "../sim/time.ts";
import { ROLES, SECTIONS, useApp, type AuditEntry, type Role } from "../store.ts";
import { Icon } from "../ui/icons.tsx";
import { Note, TablePanel, type TableDef } from "../ui/kit.tsx";

const TEAM: { handle: string; role: Role; shift: string }[] = [
  { handle: "admin.reef", role: "admin", shift: "18:00 to 02:00" }, { handle: "ops.lagoon", role: "operations", shift: "16:00 to 00:00" }, { handle: "ops.harbor", role: "operations", shift: "00:00 to 06:00" },
  { handle: "mod.tide", role: "moderator", shift: "18:00 to 02:00" }, { handle: "mod.ember", role: "moderator", shift: "20:00 to 04:00" }, { handle: "mod.dune", role: "moderator", shift: "02:00 to 10:00" },
];
const PAST: [string, Role, string, string][] = [
  ["ops.lagoon", "operations", "Exported a table", "Products"], ["admin.reef", "admin", "Switched role", "Admin to Moderator"], ["ops.lagoon", "operations", "Saved an announcement (not sent)", "“Time for water” for the whole festival"], ["admin.reef", "admin", "Exported a table", "Audit log"],
];
type Row = AuditEntry & { label: string; order: string };
export function Admin() {
  const { id, m, clock, saved } = useApp();
  const rows = useMemo((): Row[] => {
    const own = saved.audit.filter((a) => a.festival === id).map((a): Row => ({ ...a, order: `z${a.at}`, label: new Date(a.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" }) }));
    const entry = (n: string, date: string, min: number, who: string, role: Role, action: string, detail: string): Row =>
      ({ id: n, at: "", who, role, action, detail, festival: id, demo: true, order: `a${date}${String(min).padStart(4, "0")}`, label: `${dateInfo(date, m.f).tick}, ${hhmm(min)}` });
    // the example entries about reports follow the reports in the Safety queue
    const handled = reports(m, { from: m.f.days[0].date, to: clock.date }, clock, {}).filter((r) => r.owner).slice(0, 14)
      .map((r) => entry(`r${r.id}`, r.date, Math.min(r.date === clock.date ? clock.min : 1799, r.min + 6 + (hash(`audit|${id}|${r.id}`) % 45)), r.owner!, "moderator", r.status === "review" ? "Started a review" : "Resolved a report", r.outcome ? `${r.id}: ${r.outcome.charAt(0).toLowerCase()}${r.outcome.slice(1)}` : r.id));
    const past = [...handled, ...PAST.map(([who, role, action, detail], i) => entry(`p${i}`, clock.date, Math.max(370, clock.min - 25 - i * 70 - (hash(`audit|${id}|${i}`) % 38)), who, role, action, detail))];
    return [...own, ...past];
  }, [saved.audit, id, clock, m]);
  const auditDef: TableDef<Row> = { name: "Audit log", rows, id: (r) => r.id, cols: [
    { key: "t", head: "When", value: (r) => (r.demo ? r.label : r.at), sort: (r) => r.order, cell: (r) => r.label }, { key: "w", head: "Who", value: (r) => r.who, cell: (r) => <code>{r.who}</code> }, { key: "r", head: "Role", value: (r) => ROLES[r.role].name }, { key: "a", head: "Action", value: (r) => r.action, cell: (r) => <b>{r.action}</b> }, { key: "d", head: "Detail", value: (r) => r.detail },
    { key: "s", head: "Entry", value: (r) => (r.demo ? "Demo example" : "Done in this browser"), cell: (r) => <span className={`tag ${r.demo ? "none" : "accent"}`}>{r.demo ? "Demo example" : "This browser"}</span> }] };
  const teamDef: TableDef<(typeof TEAM)[number]> = { name: "Team", rows: TEAM, id: (t) => t.handle, cols: [{ key: "h", head: "Handle (made up)", value: (t) => t.handle, cell: (t) => <code>{t.handle}</code> }, { key: "r", head: "Role", value: (t) => ROLES[t.role].name }, { key: "s", head: "Shift", value: (t) => t.shift }] };
  const roles = Object.keys(ROLES) as Role[];
  const accessDef: TableDef<(typeof SECTIONS)[number]> = { name: "Who can open what", rows: [...SECTIONS], id: (s) => s.id, cols: [{ key: "s", head: "Section", noSort: true, value: (s) => s.name, cell: (s) => <b>{s.name}</b> }, ...roles.map((r) => ({ key: r, head: ROLES[r].name, noSort: true, value: (s: (typeof SECTIONS)[number]) => (ROLES[r].sections.includes(s.id) ? "Yes" : "No"), cell: (s: (typeof SECTIONS)[number]) => (ROLES[r].sections.includes(s.id) ? <span className="yes"><Icon name="check" /><span className="sr">Yes</span></span> : <span className="no">–<span className="sr">No</span></span>) }))] };
  return (
    <>
      <div className="grid two top-gap">
        <TablePanel title="Who can open what" note="Switch “Viewing as” in the sidebar to see each role" def={accessDef} page={20} />
        <div className="stack">
          <TablePanel title="Team" note="Invented people, for the demo" def={teamDef} page={10} />
          <Note icon="lock"><b>Roles are a demonstration, not security.</b> There is no sign-in, and the checks run in the browser. A real launch needs accounts and the same checks on a server.</Note>
          <Note><b>App data.</b> Version {app.version} of the app sketch: {app.festivals.bp.sets.length} Beach, Please! sets and {app.festivals.nb.sets.length} NIBIRU sets. It is read again each time the dashboard starts.</Note>
        </div>
      </div>
      <TablePanel title="Audit log" note="Every role switch, report decision, saved announcement and export" def={auditDef} sort={{ key: "t", desc: true }} page={15} />
    </>
  );
}
