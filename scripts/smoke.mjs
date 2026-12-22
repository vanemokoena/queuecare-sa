// End-to-end API test. Run against a SEEDED TEST database only (it creates data):
//   SEED_PASSWORD=... BASE_URL=http://localhost:3000 npm run test:e2e
const BASE = process.env.BASE_URL || "http://localhost:3000";
const PASSWORD = process.env.SEED_PASSWORD;
if (!PASSWORD) throw new Error("Set SEED_PASSWORD to the password used when seeding");
let passed = 0, failed = 0;
const check = (name, ok, extra = "") => { ok ? passed++ : failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + extra}`); };

function client() {
  let cookie = "";
  return async (path, method = "GET", data, headers = {}) => {
    const res = await fetch(BASE + path, {
      method, redirect: "manual",
      headers: { ...(data ? { "Content-Type": "application/json" } : {}), cookie, ...headers },
      body: data ? JSON.stringify(data) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return { status: res.status, body: await res.json().catch(() => null) };
  };
}
const anon = client(), owner = client(), staff = client(), patient = client(), other = client();
const run = Date.now().toString(36);

check("wrong password rejected", (await anon("/api/auth/login", "POST", { email: "owner@demo.co.za", password: "nope" })).status === 401);
for (const [c, e] of [[owner, "owner"], [staff, "staff"], [patient, "patient"]])
  check(`${e} signs in`, (await c("/api/auth/login", "POST", { email: `${e}@demo.co.za`, password: PASSWORD })).status === 200);

check("anonymous blocked from staff data", (await anon("/api/staff/context")).status === 401);
check("patient blocked from staff data", (await patient("/api/staff/context")).status === 403);
check("cross-site POST blocked", (await owner("/api/staff/next", "POST", {}, { origin: "https://evil.example" })).status === 403);

const ctx = (await owner("/api/staff/context")).body;
const clinic = ctx.clinics.find((c) => c.slug === "queuecare"), dental = ctx.clinics.find((c) => c.slug === "smile-dental");
const general = clinic.services.find((s) => s.prefix === "A");
check("owner sees both clinics", ctx.clinics.length >= 2);
check("staff sees only own clinic", (await staff("/api/staff/context")).body.clinics.length === 1);
check("staff cannot read other clinic", (await staff(`/api/staff/queue?clinic=${dental.id}`)).status === 404);
check("staff cannot manage team", (await staff("/api/staff/users")).status === 403);

const walkins = await Promise.all(Array.from({ length: 8 }, (_, i) =>
  staff("/api/staff/queue", "POST", { clinicId: clinic.id, serviceId: general.id, name: `Walk In ${i}`, phone: i === 0 ? "082 111 2222" : "", consent: i === 0 })));
check("8 simultaneous walk-ins registered", walkins.every((r) => r.status === 200), JSON.stringify(walkins.find((r) => r.status !== 200)));
check("queue numbers are unique", new Set(walkins.map((r) => r.body.code)).size === 8);
check("SMS needs consent", (await staff("/api/staff/queue", "POST", { clinicId: clinic.id, serviceId: general.id, name: "No Consent", phone: "0821112222" })).status === 400);

const queue = async () => (await staff(`/api/staff/queue?clinic=${clinic.id}`)).body.services.find((s) => s.id === general.id);
let q = await queue();
check("positions are sequential", q.waiting.every((t, i) => t.position === i + 1));
check("wait estimate increases", q.waiting.at(-1).eta_minutes > q.waiting[0].eta_minutes);
const vip = await staff("/api/staff/queue", "POST", { clinicId: clinic.id, serviceId: general.id, name: "Priority Person", priority: true });
check("priority patient goes first", vip.body.position === 1);
const called = await staff("/api/staff/next", "POST", { clinicId: clinic.id, serviceId: general.id });
check("call next picks priority patient", called.body.ticket?.code === vip.body.code);
const id = called.body.ticket.id;
const act = (action) => staff(`/api/staff/tickets/${id}`, "PATCH", { clinicId: clinic.id, action });
check("recall", (await act("recall")).status === 200);
check("start consultation", (await act("start")).status === 200);
check("complete", (await act("done")).status === 200);
check("cannot complete twice", (await act("done")).status === 409);

const screen = (await anon("/api/public/display/queuecare")).body;
check("public screen has rows", screen.rows.length > 0);
check("public screen leaks no names or phones", !/Walk In|Phoebe|\+27821/.test(JSON.stringify(screen)));
const track = (await anon(`/api/public/track/${walkins[0].body.token}`)).body;
check("tracking link shows position", track.code === walkins[0].body.code && (track.position > 0 || track.status !== "waiting"));

check("register patient", (await other("/api/auth/register", "POST", { type: "patient", name: "Test Person", email: `t${run}@example.com`, password: "password-123", phone: "0831234567", consent: true })).status === 200);
check("registration needs consent", (await anon("/api/auth/register", "POST", { type: "patient", name: "X Y", email: `n${run}@example.com`, password: "password-123", phone: "0831234567", consent: false })).status === 400);

// Find a future open day with free slots.
let day, free;
for (let i = 8; i < 40 && !day; i++) {
  const d = new Date(Date.now() + i * 86400000).toISOString().slice(0, 10);
  const s = (await anon(`/api/public/slots?service=${general.id}&day=${d}`)).body.filter((x) => x.left === 2);
  if (s.length >= 4) { day = d; free = s; }
}
const bookAs = (c, time) => c("/api/patient/appointments", "POST", { clinicId: clinic.id, serviceId: general.id, day, time });
const third = client();
await third("/api/auth/register", "POST", { type: "patient", name: "Third Person", email: `u${run}@example.com`, password: "password-123", phone: "0837654321", consent: true });
const race = await Promise.all([patient, other, third].map((c) => bookAs(c, free[0].time)));
check("capacity enforced under concurrency", race.filter((r) => r.status === 200).length === 2 && race.filter((r) => r.status === 409).length === 1, race.map((r) => r.status).join());
const mine = await bookAs(patient, free[1].time);
check("patient books", mine.status === 200, JSON.stringify(mine.body));
check("no double booking for one patient", (await bookAs(patient, free[1].time)).status === 409);
const listed = (await staff(`/api/staff/appointments?clinic=${clinic.id}`)).body;
check("patient booking shows on the clinic side", listed.some((a) => a.id === mine.body.id));
const appt = `/api/patient/appointments/${mine.body.id}`;
check("another patient cannot cancel it", (await other(appt, "PATCH", { action: "cancel" })).status === 404);
check("reschedule", (await patient(appt, "PATCH", { action: "reschedule", day, time: free[2].time })).status === 200);
check("toggle reminder", (await patient(appt, "PATCH", { action: "reminder", on: false })).status === 200);
check("cannot check in early", (await patient(appt + "/checkin", "POST")).status === 409);
check("cancel", (await patient(appt, "PATCH", { action: "cancel" })).status === 200);
check("cannot cancel twice", (await patient(appt, "PATCH", { action: "cancel" })).status === 409);
check("past date has no slots", (await anon(`/api/public/slots?service=${general.id}&day=2020-01-01`)).body.length === 0);

// Staff books for today if a slot remains, then checks the patient in.
const today = new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 10);
const left = (await anon(`/api/public/slots?service=${general.id}&day=${today}`)).body.find((s) => s.left > 0);
if (left) {
  const a = await staff("/api/staff/appointments", "POST", { clinicId: clinic.id, serviceId: general.id, day: today, time: left.time, name: "Today Person", phone: "0820001111" });
  const c = await staff(`/api/staff/appointments/${a.body.id}`, "PATCH", { action: "checkin" });
  const c2 = await staff(`/api/staff/appointments/${a.body.id}`, "PATCH", { action: "checkin" });
  check("check-in issues one ticket", c.status === 200 && c2.body.code === c.body.code, JSON.stringify([a.body, c.body]));
} else console.log("SKIP  same-day check-in (clinic closed or full right now)");

check("cron needs secret", (await anon("/api/cron/reminders")).status === 401);
if (process.env.CRON_SECRET) {
  const auth = { authorization: `Bearer ${process.env.CRON_SECRET}` };
  const first = await anon("/api/cron/reminders", "GET", null, auth), second = await anon("/api/cron/reminders", "GET", null, auth);
  check("cron sends reminders once", first.status === 200 && second.body.reminders === 0, JSON.stringify([first.body, second.body]));
}

const report = (await owner(`/api/staff/reports?clinic=${clinic.id}&days=7`)).body;
check("daily report", report.daily.length === 7 && report.daily.at(-1).patients > 8);
check("history", (await staff(`/api/staff/history?clinic=${clinic.id}`)).body.length > 8);
check("SMS log", (await staff(`/api/staff/messages?clinic=${clinic.id}`)).body.rows.length > 0);

const nc = await owner("/api/staff/clinics", "POST", { name: "Branch " + run, slug: "branch-" + run, open_time: "08:00", close_time: "16:00", open_days: [1, 2, 3] });
check("owner adds a clinic", nc.status === 200, JSON.stringify(nc.body));
const svc = { name: "Physio", prefix: "F", room: "Room 3", color: "rose", avg_minutes: 30, slot_minutes: 30, slot_capacity: 1, active: true };
const ns = await owner("/api/staff/services", "POST", { ...svc, clinicId: nc.body.id });
check("owner adds a service", ns.status === 200, JSON.stringify(ns.body));
check("owner edits a service", (await owner(`/api/staff/services/${ns.body.id}`, "PATCH", { ...svc, name: "Physiotherapy" })).status === 200);
check("owner adds staff", (await owner("/api/staff/users", "POST", { name: "New Staff", email: `s${run}@example.com`, title: "Nurse", clinicId: nc.body.id, password: "password-123" })).status === 200);

const rival = client();
await rival("/api/auth/register", "POST", { type: "practice", practice: "Rival " + run, name: "Rival Owner", email: `r${run}@example.com`, password: "password-123", consent: true });
check("new practice registers", (await rival("/api/staff/context")).body.clinics.length === 1);
check("practices are isolated (queue)", (await rival(`/api/staff/queue?clinic=${clinic.id}`)).status === 404);
check("practices are isolated (service)", (await rival(`/api/staff/services/${general.id}`, "PATCH", svc)).status === 404);

check("data download", (await other("/api/patient/profile")).body.account.email === `t${run}@example.com`);
check("account deletion", (await other("/api/patient/profile", "DELETE")).status === 200 && (await other("/api/auth/me")).status === 401);
await third("/api/patient/profile", "DELETE");

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
