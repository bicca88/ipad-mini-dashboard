// Cloudflare Worker. Store GARMIN_API_KEY and DASHBOARD_TOKEN as Worker secrets.
const TOKEN_URL = "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token";
const API = "https://personal.connectapi.garmin.com";
let cached = null;
const encoder = new TextEncoder();

async function equalSecret(a, b) {
  const x = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(a)));
  const y = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(b)));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
function json(body, status, origin) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Vary": "Origin", "X-Content-Type-Options": "nosniff" };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}
function expiry(token) {
  try {
    let part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    part += "=".repeat((4 - part.length % 4) % 4);
    return JSON.parse(atob(part)).exp * 1000;
  } catch (_) { return 0; }
}
async function tokenFor(env, force = false) {
  if (!force && cached && cached.key === env.GARMIN_API_KEY && cached.until > Date.now() + 300000) return cached.token;
  const r = await fetch(TOKEN_URL, { method: "POST", headers: { Authorization: "ApiKey " + env.GARMIN_API_KEY, Accept: "*/*" }, redirect: "error" });
  if (!r.ok) throw Error("Garmin authentication failed");
  const token = (await r.text()).trim();
  if (!token || token.split(".").length !== 3) throw Error("Invalid Garmin token");
  cached = { key: env.GARMIN_API_KEY, token, until: expiry(token) };
  return token;
}
function number(v, min, max) {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
}
async function read(path, env) {
  async function attempt(token) {
    return fetch(API + path, { headers: { Authorization: "Bearer " + token, Accept: "*/*" }, redirect: "error" });
  }
  let r = await attempt(await tokenFor(env));
  if (r.status === 401) r = await attempt(await tokenFor(env, true));
  if (!r.ok) return null;
  try { return await r.json(); } catch (_) { return null; }
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const allowed = env.ALLOWED_ORIGIN || "https://bicca88.github.io";
    if (origin !== allowed) return json({ error: "Origin not allowed" }, 403);
    if (new URL(request.url).pathname !== "/v1/garmin") return json({ error: "Not found" }, 404, origin);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Authorization", "Access-Control-Max-Age": "600", "Vary": "Origin"
      } });
    }
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405, origin);
    if (!env.GARMIN_API_KEY || !env.DASHBOARD_TOKEN || env.DASHBOARD_TOKEN.length < 24)
      return json({ error: "Worker not configured" }, 503, origin);
    const auth = request.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ") || !(await equalSecret(auth.slice(7), env.DASHBOARD_TOKEN)))
      return json({ error: "Unauthorized" }, 401, origin);
    const date = new URL(request.url).searchParams.get("date") || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date || Math.abs(Date.parse(date) - Date.now()) > 3 * 86400000)
      return json({ error: "Invalid date" }, 400, origin);
    try {
      const results = await Promise.allSettled([
        read("/usersummary-service/v2/dailysummaries?startDate=" + date + "&endDate=" + date, env),
        read("/sleep-service/sleep/dailySleep?date=" + date, env),
        read("/hrv-service/hrv/" + date, env)
      ]);
      const data = results.map(r => r.status === "fulfilled" ? r.value : null);
      const summary = data[0] && Array.isArray(data[0].data) ? data[0].data.find(x => x.calendarDate === date) : null;
      const sleep = data[1] && data[1].dailySleepDTO ? data[1].dailySleepDTO : data[1];
      const hrv = data[2] && data[2].hrvSummary;
      const battery = summary && summary.bodyBattery;
      const movement = summary && summary.movement;
      const scores = sleep && sleep.sleepScores;
      const score = scores && scores.overall;
      if (!data.some(Boolean)) return json({ error: "Garmin unavailable" }, 502, origin);
      return json({
        date,
        bodyBattery: number(battery && battery.latestValue, 0, 100),
        steps: number(movement && movement.steps && movement.steps.value, 0, 200000),
        restingHR: number(summary && summary.heartRate && summary.heartRate.restingValue, 20, 220),
        stress: number(summary && summary.stress && summary.stress.avgLevel, 0, 100),
        sleepSeconds: number(sleep && sleep.sleepTimeSeconds, 0, 86400),
        sleepScore: number(score && score.value, 0, 100),
        hrv: number(hrv && hrv.lastNightAvg, 1, 300),
        partial: results.some(r => r.status !== "fulfilled" || !r.value)
      }, 200, origin);
    } catch (_) {
      return json({ error: "Garmin unavailable" }, 502, origin);
    }
  }
};
