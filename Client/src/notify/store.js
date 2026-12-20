// One notification store for the whole site, so the bell's count and the corner toasts survive
// moving between pages (every page mounts its own navbar).
//
// It asks the server for anything newer than the last notification it has: on start, every 20 s
// while the tab is visible, when the tab comes back, and when the push service worker says one
// arrived. Only notifications that arrive while you're on the site become corner toasts; the ones
// waiting for you when you open it are in the bell.
import { useSyncExternalStore } from "react";
import { api } from "../Helpers/api";

const POLL_MS = 20000;
const TOAST_MS = 7000;
const MAX_TOASTS = 3;

let state = { items: [], unread: 0, loaded: false, toasts: [] };
let running = false;
let timer = null;
let inflight = null;
const subs = new Set();

const set = (patch) => {
  state = { ...state, ...patch };
  subs.forEach((fn) => fn());
};
const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};

const newestId = () => (state.items[0] ? state.items[0]._id : "");

const fetchNew = () => {
  if (inflight) return inflight;
  const first = !state.loaded;
  inflight = api("GET", first ? "/notifications" : `/notifications?after=${newestId()}`, undefined, { timeout: 15000 })
    .then((r) => {
      if (!r.ok || !r.data) return;
      const fresh = r.data.items || [];
      const seen = new Set(state.items.map((n) => n._id));
      const added = fresh.filter((n) => !seen.has(n._id));
      const items = first ? fresh : [...added, ...state.items].slice(0, 50);
      // toasts only for news that lands while you're here, never the backlog on page load
      const toasts = first ? state.toasts : [...added.filter((n) => !n.read).map((n) => ({ ...n, until: Date.now() + TOAST_MS })), ...state.toasts].slice(0, MAX_TOASTS);
      set({ items, unread: r.data.unread, loaded: true, toasts });
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
};

const onVisible = () => !document.hidden && fetchNew();
const onWorkerMessage = (e) => e.data && e.data.type === "workhive-notification" && fetchNew();

export const start = () => {
  if (running) return;
  running = true;
  fetchNew();
  timer = setInterval(() => !document.hidden && fetchNew(), POLL_MS);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", onWorkerMessage);
};

// signed out: forget everything
export const stop = () => {
  if (!running) return;
  running = false;
  clearInterval(timer);
  document.removeEventListener("visibilitychange", onVisible);
  window.removeEventListener("focus", onVisible);
  if (navigator.serviceWorker) navigator.serviceWorker.removeEventListener("message", onWorkerMessage);
  set({ items: [], unread: 0, loaded: false, toasts: [] });
};

export const refresh = () => fetchNew();

export const markRead = async (ids) => {
  const all = !ids;
  const want = new Set(ids || []);
  const before = state;
  set({
    items: state.items.map((n) => (all || want.has(n._id) ? { ...n, read: true } : n)),
    unread: all ? 0 : Math.max(0, state.unread - state.items.filter((n) => want.has(n._id) && !n.read).length),
  });
  const r = await api("POST", "/notifications/read", all ? {} : { ids: [...want] });
  if (r.ok) set({ unread: r.data.unread });
  else set({ items: before.items, unread: before.unread });
};

export const dismissToast = (id) => set({ toasts: state.toasts.filter((t) => t._id !== id) });
export const holdToast = (id, hold) =>
  set({ toasts: state.toasts.map((t) => (t._id === id ? { ...t, held: hold, until: hold ? t.until : Date.now() + TOAST_MS / 2 } : t)) });

// expire toasts that aren't being read (hover or focus holds them)
setInterval(() => {
  if (!state.toasts.length) return;
  const now = Date.now();
  const keep = state.toasts.filter((t) => t.held || t.until > now);
  if (keep.length !== state.toasts.length) set({ toasts: keep });
}, 500);

export const useNotifications = () => useSyncExternalStore(subscribe, () => state);
