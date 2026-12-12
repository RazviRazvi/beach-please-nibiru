import { useMemo, useState } from "react";
import { app } from "../data/app.ts";
import { ranking, winners, type Board, type Player, type Winner } from "../sim/board.ts";
import { daysBetween, dateInfo } from "../sim/time.ts";
import { useApp } from "../store.ts";
import { Icon } from "../ui/icons.tsx";
import { int, plural } from "../ui/format.ts";
import { Note, Seg, TablePanel, type TableDef } from "../ui/kit.tsx";

const STATE = { running: ["none", "clock", "Still open"], collected: ["good", "check", "Collected"], waiting: ["warning", "clock", "Not collected"], hold: ["critical", "flag", "On hold"] } as const;

/** The Games leaderboard for admins: who leads, who won each day, and whether the prize was handed over. */
export function Leaderboard() {
  const { id, m, clock, range, saved, update, log, toast } = useApp();
  const [board, setBoard] = useState<Board>("adult");
  const [span, setSpan] = useState<"day" | "all">("day");
  const f = m.f, until = range.to > clock.date ? clock.date : range.to;
  const at = daysBetween(f.days[0].date, until), over = clock.date === f.days[f.days.length - 1].date && clock.min >= 1800;
  const players = useMemo(() => (at < 0 ? [] : ranking(m, board, span === "day" ? at : 0, at, saved.checked)), [m, board, span, at, saved.checked]);
  const won = useMemo(() => winners(m, board, until, clock, saved.prizes, saved.checked), [m, board, until, clock, saved.prizes, saved.checked]);
  const prize = app.board.prizes[id][board];
  const tag = (d: string) => f.days.find((x) => x.date === d)!.tag;
  const isToday = until === clock.date && !over;
  if (at < 0) return <section className="panel"><header><div><h2>Leaderboard</h2></div></header><p className="empty">The games start on {f.days[0].long}.</p></section>;

  const check = (flag: NonNullable<Player["flag"]>, name: string) => {
    update((s) => ({ ...s, checked: { ...s.checked, [flag.key]: true } }));
    log("Cleared a flagged score", `${name}, ${tag(flag.date)}`);
    toast("Score cleared");
  };
  const collect = (w: Winner, state: "collected" | "waiting") => {
    update((s) => ({ ...s, prizes: { ...s.prizes, [w.key]: state } }));
    log(state === "collected" ? "Marked a prize as collected" : "Marked a prize as not collected", `${w.name}, ${tag(w.date)}`);
    toast(state === "collected" ? "Prize marked as collected" : "Prize marked as not collected");
  };
  const flagCell = (p: { name: string; flag: Player["flag"] }) => p.flag && <span className="flagged"><Icon name="flag" /><span>{p.flag.why}</span><button className="btn sm" aria-label={`Clear the flagged score of ${p.name}`} onClick={() => check(p.flag!, p.name)}>Clear</button></span>;
  const topDef: TableDef<Player> = { name: `Top players${board === "minor" ? " under 18" : ""}`, rows: players, id: (p) => p.name, cols: [
    { key: "r", head: "#", num: true, value: (p) => p.rank, width: "34px" }, { key: "n", head: board === "minor" ? "Player number" : "Nickname (made up)", value: (p) => p.name, cell: (p) => <b className="nw">{p.name}</b> },
    { key: "p", head: "Points", num: true, value: (p) => p.points }, span === "day" ? { key: "g", head: "Games", num: true, value: (p) => p.games } : { key: "g", head: "Days played", num: true, value: (p) => p.days },
    { key: "f", head: "Flag", noSort: true, width: "44%", value: (p) => p.flag?.why ?? "", cell: flagCell }] };
  const winDef: TableDef<Winner> = { name: `Daily winners${board === "minor" ? " under 18" : ""}`, rows: won, id: (w) => w.key, cols: [
    { key: "d", head: "Day", value: (w) => tag(w.date), sort: (w) => w.date, cell: (w) => <span className="nw">{tag(w.date)}</span> },
    { key: "n", head: "First place", value: (w) => w.name, cell: (w) => <><b className="nw">{w.name}</b><small>{int(w.points)} points</small></> },
    { key: "pts", head: "Points", num: true, fileOnly: true, value: (w) => w.points },
    { key: "s", head: "Prize", value: (w) => STATE[w.state][2], cell: (w) => <span className={`tag ${STATE[w.state][0]}`}><Icon name={STATE[w.state][1]} />{STATE[w.state][2]}</span> },
    { key: "why", head: "Flag", fileOnly: true, value: (w) => w.flag?.why ?? "" },
    { key: "a", head: "", noSort: true, value: () => "", cell: (w) => w.state === "waiting" ? <button className="btn sm" aria-label={`Mark the prize of ${tag(w.date)} as collected`} onClick={() => collect(w, "collected")}>Mark collected</button>
      : w.state === "hold" && w.flag ? <button className="btn sm" aria-label={`Clear the score of ${tag(w.date)}`} title={w.flag.why} onClick={() => check(w.flag!, w.name)}>Clear score</button>
      : saved.prizes[w.key] === "collected" ? <button className="btn quiet sm" aria-label={`Undo, ${tag(w.date)}`} onClick={() => collect(w, "waiting")}>Undo</button> : null } ] };
  const hold = won.filter((w) => w.state === "hold").length, waiting = won.filter((w) => w.state === "waiting").length;
  const leader = players[0];

  return (
    <section className="board" aria-label="Leaderboard">
      <div className="bar-row">
        <h2>Leaderboard</h2>
        <Seg label="Board" value={board} onChange={setBoard} options={[{ id: "adult", name: "18+ board" }, { id: "minor", name: "Under 18 board" }]} />
        <Seg label="Period" value={span} onChange={setSpan} options={[{ id: "day", name: isToday ? "Today" : tag(until) }, { id: "all", name: `Whole ${f.word}` }]} />
      </div>
      <div className="prizes">
        <div className={span === "day" ? "on" : ""}><Icon name="trophy" /><p>First place each day wins <b>{prize.day.title}</b><span>{prize.day.line}</span></p></div>
        <div className={span === "all" ? "on" : ""}><Icon name="trophy" /><p>First place of the {f.word} wins <b>{prize.all.title}</b><span>{span === "all" && leader ? `${over ? "Won by" : "Led by"} ${leader.name}, ${int(leader.points)} points` : prize.all.line}</span></p></div>
      </div>
      <div className="grid two">
        <TablePanel title={board === "minor" ? "Top players, under 18" : "Top players"} note={`Best round of each game, once a day. ${span === "day" ? dateInfo(until, f).long : `${f.days[0].tag} to ${tag(until)}`}`} def={topDef} page={10} />
        <TablePanel title="Daily winners" note={[`${plural(won.length, "day")} so far`, waiting ? `${int(waiting)} not collected` : "", hold ? `${int(hold)} on hold` : ""].filter(Boolean).join(", ")} def={winDef} page={8} />
      </div>
      {board === "minor" && <Note icon="shield"><b>The Under 18 board is separate.</b> Players appear as a number, without their nickname, and nobody can be contacted from here. A guardian collects the prize with them.</Note>}
      <p className="fine">Players and points follow the app’s own demo leaderboard. Flags and collected prizes are simulated. The prizes are proposals the festival has not confirmed.</p>
    </section>
  );
}
