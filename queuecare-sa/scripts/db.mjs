import pg from "pg";
import bcrypt from "bcryptjs";
import { readFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in .env.local first");

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const cmd = process.argv[2];
await db.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
console.log("Schema is up to date.");

if (cmd === "seed") {
  const { rows } = await db.query("select count(*)::int as n from organisations");
  if (rows[0].n) {
    console.log("Database already has data, so no demo data was added.");
  } else {
    await seed();
  }
}
await db.end();

async function seed() {
  const password = process.env.SEED_PASSWORD || randomBytes(9).toString("base64url");
  const hash = await bcrypt.hash(password, 11);
  const ins = async (sql, p) => (await db.query(sql + " returning id", p)).rows[0].id;
  const day = new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 10);

  await db.query("begin");
  const org = await ins("insert into organisations (name) values ($1)", ["QueueCare SA Demo Practice"]);
  const clinic = await ins(
    "insert into clinics (org_id, name, slug, address, phone, open_days) values ($1,$2,$3,$4,$5,'{1,2,3,4,5,6}')",
    [org, "QueueCare SA Clinic", "queuecare", "12 Vilakazi Street, Soweto", "+27110000000"]);
  const clinic2 = await ins("insert into clinics (org_id, name, slug, address, phone, created_at) values ($1,$2,$3,$4,$5, now() + interval '1 second')",
    [org, "Smile Dental Centre", "smile-dental", "48 Church Street, Pretoria", "+27120000000"]);

  const services = [];
  for (const [name, prefix, room, color, avg] of [
    ["General", "A", "Room 101", "blue", 12], ["Dental", "B", "Room 205", "cyan", 20],
    ["Pharmacy", "P", "Counter 1", "green", 6], ["Pediatric", "K", "Room 110", "violet", 15]]) {
    services.push({ prefix, room, id: await ins(
      "insert into services (clinic_id, name, prefix, room, color, avg_minutes, slot_capacity) values ($1,$2,$3,$4,$5,$6,2)",
      [clinic, name, prefix, room, color, avg]) });
  }
  await db.query("insert into services (clinic_id, name, prefix, room, color, avg_minutes) values ($1,'Dental Check-up','D','Chair 1','cyan',30)", [clinic2]);

  const user = (role, name, email, title, clinicId, orgId, phone = "") => ins(
    "insert into users (role,name,email,title,clinic_id,org_id,phone,password_hash,consented_at) values ($1,$2,$3,$4,$5,$6,$7,$8,now())",
    [role, name, email, title, clinicId, orgId, phone, hash]);
  await user("owner", "Dr. Sarah L.", "owner@demo.co.za", "Head Nurse", clinic, org);
  await user("staff", "Thabo Nkosi", "staff@demo.co.za", "Reception", clinic, org);
  const patient = await user("patient", "Phoebe Dlamini", "patient@demo.co.za", "", null, null, "+27820000000");

  const names = ["Lerato M.", "Sipho K.", "Anita P.", "Johan V.", "Zanele D.", "Imraan S.", "Kagiso T.", "Maria F."];
  const plan = [[43, 1, 12], [14, 1, 4], [91, 1, 8], [7, 0, 3]];
  for (let i = 0; i < services.length; i++) {
    const s = services[i];
    const [done, current, waiting] = plan[i];
    const total = done + current + waiting;
    for (let n = 1; n <= total; n++) {
      const status = n <= done ? "done" : n <= done + current ? (i === 1 ? "serving" : "called") : "waiting";
      // Spread history over the morning so reports have something real to show.
      const ago = status === "done" ? 20 + (done - n) * (300 / Math.max(done, 1)) : status === "waiting" ? (total - n) * 2 : 3;
      await db.query(
        `insert into tickets (clinic_id,service_id,patient_name,day,number,code,status,room,created_at,called_at,started_at,finished_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,
           now() - make_interval(mins => $9::int),
           case when $7 <> 'waiting' then now() - make_interval(mins => greatest($9::int - 9, 1)) end,
           case when $7 in ('done','serving') then now() - make_interval(mins => greatest($9::int - 10, 1)) end,
           case when $7 = 'done' then now() - make_interval(mins => greatest($9::int - 22, 0)) end)`,
        [clinic, s.id, names[(n + i) % names.length], day, n, `${s.prefix}-${String(n).padStart(3, "0")}`, status, s.room, Math.round(ago)]);
    }
    await db.query("insert into queue_counters (service_id, day, last) values ($1,$2,$3)", [s.id, day, total]);
  }

  // Two weeks of past visits so the reports have something to show.
  for (const s of services) {
    await db.query(
      `insert into tickets (clinic_id,service_id,patient_name,day,number,code,status,source,room,created_at,called_at,started_at,finished_at)
       select $1, $2, 'Demo patient', x.day, x.n, $3::text || '-' || lpad(x.n::text, 3, '0'), 'done',
              case when x.n % 3 = 0 then 'appointment' else 'walkin' end, $4,
              x.at, x.at + make_interval(mins => 5 + x.n % 17), x.at + make_interval(mins => 6 + x.n % 17), x.at + make_interval(mins => 18 + x.n % 23)
         from (select d::date as day, n,
                      (d::date + time '08:00' + make_interval(mins => (n * 37 + n * n * 3) % 480)) at time zone 'Africa/Johannesburg' as at
                 from generate_series($5::date - 13, $5::date - 1, '1 day') d,
                      lateral generate_series(1, 8 + (extract(day from d)::int * 7 + ascii($3)) % 14) n
                where extract(isodow from d) < 7) x`,
      [clinic, s.id, s.prefix, s.room, day]);
  }

  for (const [offset, hhmm, svc] of [[0, "16:30", 0], [1, "10:00", 0], [3, "09:30", 1], [6, "11:00", 3], [-7, "09:00", 0]]) {
    await db.query(
      `insert into appointments (clinic_id,service_id,patient_id,patient_name,patient_phone,starts_at,status)
       values ($1,$2,$3,'Phoebe Dlamini','+27820000000', (($4::date + $5::int) + $6::time) at time zone 'Africa/Johannesburg', $7)`,
      [clinic, services[svc].id, patient, day, offset, hhmm, offset < 0 ? "completed" : "booked"]);
  }
  await db.query("commit");

  console.log("\nDemo data added. Sign-in accounts (change or delete before real use):");
  console.log("  Owner   owner@demo.co.za\n  Staff   staff@demo.co.za\n  Patient patient@demo.co.za");
  console.log(`  Password for all three: ${password}\n`);
}
