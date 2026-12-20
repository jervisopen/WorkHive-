// Browser push: lets WorkHive show a notification even when its tab (or the whole browser
// window) is closed, as long as the browser itself is still allowed to run in the background.
// The service worker in /sw.js receives the push and shows it.
import { api } from "../Helpers/api";

export const pushSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const keyBytes = (base64) => {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const registration = () => navigator.serviceWorker.register("/sw.js", { scope: "/" });

// 'unsupported' | 'unavailable' (server not set up) | 'denied' | 'on' | 'off'
export const pushStatus = async () => {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const key = await api("GET", "/notifications/push/key");
  if (!key.ok || !key.data || !key.data.key) return "unavailable";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = reg && (await reg.pushManager.getSubscription());
  return sub && Notification.permission === "granted" ? "on" : "off";
};

export const enablePush = async () => {
  if (!pushSupported()) return { ok: false, status: "unsupported" };
  const key = await api("GET", "/notifications/push/key");
  if (!key.ok || !key.data || !key.data.key) return { ok: false, status: "unavailable" };
  const permission = await Notification.requestPermission();
  if (permission !== "granted")
    return permission === "denied"
      ? { ok: false, status: "denied" }
      : { ok: false, status: "off", error: "Your browser closed the permission question without an answer. Turn the switch on again and choose Allow." };
  const reg = await registration();
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key.data.key) });
  const r = await api("POST", "/notifications/push", { subscription: sub.toJSON() });
  return r.ok ? { ok: true, status: "on" } : { ok: false, status: "off", error: (r.data && r.data.error) || "WorkHive couldn't save this device. Try again in a moment." };
};

export const disablePush = async () => {
  if (!pushSupported()) return { ok: true, status: "unsupported" };
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = reg && (await reg.pushManager.getSubscription());
  if (sub) {
    await api("POST", "/notifications/push/off", { endpoint: sub.endpoint });
    await sub.unsubscribe();
  }
  return { ok: true, status: "off" };
};
