// One way to talk to the server: JSON in and out, the login cookie always sent, a 20 s limit, and
// the server's own { error } message surfaced so the UI can show it as is.
const BASE = process.env.REACT_APP_BACKEND_URL || "";

export async function api(method, path, body, { timeout = 20000, slowError } = {}) {
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctl.abort();
  }, timeout);
  try {
    const res = await fetch(BASE + path, {
      method,
      credentials: "include",
      headers: { Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctl.signal,
    });
    let data = null;
    const text = await res.text();
    try {
      data = text ? JSON.parse(text) : null;
    } catch (e) {
      data = { error: text };
    }
    return {
      ok: res.ok,
      status: res.status,
      data,
      error: res.ok ? null : (data && data.error) || (res.status === 401 ? "Please log in first." : "Something went wrong. Please try again."),
    };
  } catch (err) {
    const error = timedOut && slowError ? slowError : "We couldn't reach WorkHive. Check your connection and try again.";
    return { ok: false, status: 0, data: null, error };
  } finally {
    clearTimeout(timer);
  }
}

// ₹ amounts are stored in paise on the server
export const rupees = (paise) => "₹" + (Number(paise || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
