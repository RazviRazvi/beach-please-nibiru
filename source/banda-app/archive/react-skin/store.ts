/* One small store for the whole app (useSyncExternalStore, persisted to localStorage). */
import { useSyncExternalStore } from "react";
import { D, L } from "./legacy";

export type Fest = "bp" | "nb";
export type Tab = "today" | "lineup" | "story" | "map" | "social";
export type Msg =
  | { type: "in"; from: string; text: string }
  | { type: "out"; text: string }
  | { type: "system"; text: string }
  | { type: "meetup"; from?: string; place: string; marker: string; line: string; joined: boolean };
export type Chat = { id: string; kind: "crew" | "person" | "mine"; withId?: string; unread: boolean; time: string; messages: Msg[] };

export type State = {
  fest: Fest;
  signedIn: boolean;
  age: "adult" | "minor";
  gender: "m" | "f";
  show: "women" | "men" | "both";
  tab: Tab;
  going: string[];
  hobbies: string[];
  xp: number;
  balance: number;
  claimed: number[];
  tasksDone: string[];
  seen: string[];
  liked: string[];
  crewSent: string[];
  crewMatched: string[];
  chats: Chat[];
  openChat: string | null;
  routeTo: string | null;
  mapFocus: string | null;
  page: null | "me" | "chats";
  toast: { text: string; key: number } | null;
};

const KEY = "banda.v1";
function fresh(fest: Fest = "bp"): State {
  return {
    fest,
    signedIn: false,
    age: "adult",
    gender: "m",
    show: "women",
    tab: "today",
    going: L.defaultPlan("adult"),
    hobbies: D.defaults.hobbies.slice(),
    xp: D.defaults.xp,
    balance: D.defaults.balance,
    claimed: D.defaults.claimed.slice(),
    tasksDone: [],
    seen: [],
    liked: [],
    crewSent: [],
    crewMatched: [],
    chats: JSON.parse(JSON.stringify(D.seedChats.adult)),
    openChat: null,
    routeTo: null,
    mapFocus: null,
    page: null,
    toast: null,
  };
}

let state: State = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s && s.fest) return { ...fresh(s.fest), ...s, toast: null, page: null, openChat: null };
  } catch {
    /* first run */
  }
  return fresh();
})();
const subs = new Set<() => void>();

export function getState() {
  return state;
}
export function set(patch: Partial<State> | ((s: State) => Partial<State>)) {
  const p = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, toast: null }));
  } catch {
    /* private mode */
  }
  subs.forEach((f) => f());
}
export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => pick(state),
  );
}

let toastTimer = 0;
export function toast(text: string) {
  set({ toast: { text, key: Date.now() } });
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => set({ toast: null }), 2600);
}

export function reset(fest: Fest = state.fest) {
  state = fresh(fest);
  set({});
}

/* ── actions ── */
export const act = {
  fest(f: Fest) {
    set({ fest: f });
  },
  signIn(age: "adult" | "minor") {
    set({
      signedIn: true,
      age,
      going: L.defaultPlan(age),
      chats: JSON.parse(JSON.stringify(age === "minor" ? D.seedChats.minor : D.seedChats.adult)),
      tab: "today",
    });
  },
  tab(t: Tab) {
    set({ tab: t, page: null, openChat: null });
  },
  toggleGoing(id: string) {
    const on = state.going.includes(id);
    set({ going: on ? state.going.filter((x) => x !== id) : [...state.going, id] });
    const s = L.setById(id);
    toast(on ? `Removed ${s?.artist}` : `Going to ${s?.artist} · in your plan`);
  },
  addXp(n: number, why: string) {
    const before = L.levelOf(state.xp).level;
    set({ xp: state.xp + n });
    const after = L.levelOf(state.xp).level;
    toast(after > before ? `Level ${after} unlocked · claim your reward` : `+${n} XP · ${why}`);
  },
  doTask(id: string) {
    if (state.tasksDone.includes(id)) return;
    const t = D.tasks.list.find((x: { id: string }) => x.id === id);
    set({ tasksDone: [...state.tasksDone, id] });
    if (t) act.addXp(t.xp, t.title);
  },
  claim(level: number) {
    const lv = L.passLevel(level);
    if (!lv || state.claimed.includes(level) || state.xp < lv.xp) return;
    const reward = L.rewardOf(lv, state);
    set({ claimed: [...state.claimed, level], balance: state.balance + (lv.lei || 0) });
    toast(lv.lei ? `+${lv.lei} lei · wristband balance ${state.balance} lei` : `${reward.short} added to your perks`);
  },
  route(markerId: string | null) {
    set({ routeTo: markerId, mapFocus: markerId, tab: markerId ? "map" : state.tab, page: null, openChat: null });
  },
  openChat(id: string) {
    set({ openChat: id, chats: state.chats.map((c) => (c.id === id ? { ...c, unread: false } : c)) });
  },
  send(chatId: string, m: Msg) {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    set({ chats: state.chats.map((c) => (c.id === chatId ? { ...c, time, messages: [...c.messages, m] } : c)) });
  },
  ensureChat(chat: Chat) {
    if (state.chats.some((c) => c.id === chat.id)) return;
    set({ chats: [chat, ...state.chats] });
  },
};

export function media(key: string): string;
export function media(key?: string | null): string | undefined;
export function media(key?: string | null) {
  return key ? `/media/${key}.webp` : undefined;
}
