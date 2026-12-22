import type { PoolClient } from "pg";
import { q, one, tx } from "./db";
import { today } from "./time";
import { sendSms } from "./sms";

export type Ticket = {
  id: string; clinic_id: string; service_id: string; appointment_id: string | null; patient_id: string | null;
  patient_name: string; patient_phone: string; day: string; number: number; code: string;
  status: "waiting" | "called" | "serving" | "done" | "skipped" | "cancelled";
  priority: boolean; source: string; room: string; track_token: string; recall_count: number;
  created_at: string; called_at: string | null; started_at: string | null; finished_at: string | null;
};

export const appUrl = () => {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (process.env.APP_URL || (vercel ? `https://${vercel}` : "http://localhost:3000")).replace(/\/$/, "");
};

/** Issues the next number for a service today. The counter row lock makes it race-safe. */
export async function issueTicket(
  c: PoolClient,
  t: { clinicId: string; serviceId: string; name: string; phone: string; patientId?: string | null; appointmentId?: string | null; priority?: boolean }
): Promise<Ticket> {
  const day = today();
  const s = await one<{ prefix: string; room: string }>(
    `select prefix, room from services where id = $1 and clinic_id = $2 and active`,
    [t.serviceId, t.clinicId], c
  );
  if (!s) throw Object.assign(new Error("Service not found"), { code: "NO_SERVICE" });
  const { last } = (await one<{ last: number }>(
    `insert into queue_counters (service_id, day, last) values ($1,$2,1)
     on conflict (service_id, day) do update set last = queue_counters.last + 1 returning last`,
    [t.serviceId, day], c
  ))!;
  const code = `${s.prefix}-${String(last).padStart(3, "0")}`;
  return (await one<Ticket>(
    `insert into tickets (clinic_id, service_id, appointment_id, patient_id, patient_name, patient_phone, day, number, code, priority, source, room)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning *`,
    [t.clinicId, t.serviceId, t.appointmentId ?? null, t.patientId ?? null, t.name, t.phone, day, last, code,
     !!t.priority, t.appointmentId ? "appointment" : "walkin", s.room], c
  ))!;
}

export const queueOrder = "priority desc, created_at, number";

export type Waiting = Ticket & { position: number; eta_minutes: number };

/** Current queue for a clinic with per-ticket position and estimated wait. */
export async function clinicQueue(clinicId: string) {
  const day = today();
  const [services, tickets, averages] = await Promise.all([
    q<{ id: string; name: string; prefix: string; room: string; color: string; avg_minutes: number; active: boolean }>(`select id, name, prefix, room, color, avg_minutes, active from services where clinic_id = $1 order by prefix = 'K', prefix`, [clinicId]),
    q<Ticket>(`select * from tickets where clinic_id = $1 and day = $2 and status in ('waiting','called','serving') order by ${queueOrder}`, [clinicId, day]),
    q<{ service_id: string; minutes: number; n: number }>(
      `select service_id, avg(extract(epoch from finished_at - started_at) / 60)::float as minutes, count(*)::int as n
         from (select *, row_number() over (partition by service_id order by finished_at desc) as rn
                 from tickets where clinic_id = $1 and status = 'done' and started_at is not null
                  and day >= $2::date - 14) x
        where rn <= 20 group by service_id`,
      [clinicId, day]
    ),
  ]);
  const now = Date.now();
  return services
    .filter((s) => s.active || tickets.some((t) => t.service_id === s.id))
    .map((s) => {
      const a = averages.find((x) => x.service_id === s.id);
      // Trust history once there are 5 visits; keep it within sensible bounds.
      const avg = a && a.n >= 5 ? Math.min(Math.max(a.minutes, s.avg_minutes * 0.4), s.avg_minutes * 2.5) : s.avg_minutes;
      const mine = tickets.filter((t) => t.service_id === s.id);
      const active = mine
        .filter((t) => t.status !== "waiting")
        .sort((x, y) => +new Date(y.called_at ?? 0) - +new Date(x.called_at ?? 0));
      const current = active[0] ?? null;
      const remaining = current
        ? Math.max(2, avg - (now - +new Date(current.started_at ?? current.called_at ?? now)) / 60000)
        : 0;
      const waiting: Waiting[] = mine
        .filter((t) => t.status === "waiting")
        .map((t, i) => ({ ...t, position: i + 1, eta_minutes: Math.round(remaining + i * avg) }));
      return { ...s, avg: Math.round(avg), current, active, waiting };
    });
}

export type Action = "call" | "recall" | "start" | "done" | "skip" | "requeue" | "cancel";

const allowed: Record<Action, string[]> = {
  call: ["waiting", "skipped"],
  recall: ["called", "serving"],
  start: ["called"],
  done: ["called", "serving"],
  skip: ["called", "waiting"],
  requeue: ["called", "skipped"],
  cancel: ["waiting", "called", "skipped"],
};

async function afterCall(t: Ticket) {
  const clinic = await one(`select name from clinics where id = $1`, [t.clinic_id]);
  if (t.patient_phone)
    await sendSms({
      clinicId: t.clinic_id, patientId: t.patient_id, phone: t.patient_phone, kind: "called",
      body: `${clinic.name}: ${t.code}, it's your turn. Please go to ${t.room || "the front desk"}.`,
    });
  // Heads-up to the patient who is now two places from the front.
  const next = await one<Ticket>(
    `select * from tickets where service_id = $1 and day = $2 and status = 'waiting' order by ${queueOrder} offset 1 limit 1`,
    [t.service_id, t.day]
  );
  if (next?.patient_phone) {
    const seen = await one(`select 1 from sms_messages where kind = 'queue' and phone = $1 and body like $2 and created_at > now() - interval '1 day'`,
      [next.patient_phone, `%${next.code} is almost%`]);
    if (!seen)
      await sendSms({
        clinicId: t.clinic_id, patientId: next.patient_id, phone: next.patient_phone, kind: "queue",
        body: `${clinic.name}: ${next.code} is almost up (2nd in line). Please stay nearby.`,
      });
  }
}

export async function ticketAction(clinicId: string, ticketId: string, action: Action, userId: string) {
  const t = await tx(async (c) => {
    const row = await one<Ticket>(`select * from tickets where id = $1 and clinic_id = $2 for update`, [ticketId, clinicId], c);
    if (!row) return { error: "Ticket not found" } as const;
    if (!allowed[action].includes(row.status)) return { error: `Cannot ${action} a ticket that is ${row.status}` } as const;
    const sets: Record<Action, string> = {
      call: "status = 'called', called_at = now(), served_by = $2",
      recall: "called_at = now(), recall_count = recall_count + 1, served_by = $2",
      start: "status = 'serving', started_at = now(), served_by = $2",
      done: "status = 'done', started_at = coalesce(started_at, called_at), finished_at = now(), served_by = $2",
      skip: "status = 'skipped', finished_at = now(), served_by = $2",
      requeue: "status = 'waiting', called_at = null, finished_at = null, created_at = now(), served_by = $2",
      cancel: "status = 'cancelled', finished_at = now(), served_by = $2",
    };
    const updated = (await one<Ticket>(`update tickets set ${sets[action]} where id = $1 returning *`, [ticketId, userId], c))!;
    if (updated.appointment_id && (action === "done" || action === "cancel"))
      await q(`update appointments set status = $2 where id = $1`,
        [updated.appointment_id, action === "done" ? "completed" : "cancelled"], c);
    return { ticket: updated } as const;
  });
  if ("ticket" in t && t.ticket && (action === "call" || action === "recall")) await afterCall(t.ticket);
  return t;
}

/** Finishes whoever this staff member has in that service and calls the next person. */
export async function callNext(clinicId: string, serviceId: string, userId: string) {
  const ticket = await tx(async (c) => {
    await q(
      `update tickets set status = 'done', started_at = coalesce(started_at, called_at), finished_at = now()
        where clinic_id = $1 and service_id = $2 and served_by = $3 and status in ('called','serving') and day = $4`,
      [clinicId, serviceId, userId, today()], c
    );
    await q(
      `update appointments set status = 'completed' where status = 'checked_in' and id in
         (select appointment_id from tickets where service_id = $1 and status = 'done' and appointment_id is not null)`,
      [serviceId], c
    );
    const next = await one<Ticket>(
      `select * from tickets where clinic_id = $1 and service_id = $2 and day = $3 and status = 'waiting'
        order by ${queueOrder} limit 1 for update skip locked`,
      [clinicId, serviceId, today()], c
    );
    if (!next) return null;
    return (await one<Ticket>(
      `update tickets set status = 'called', called_at = now(), served_by = $2 where id = $1 returning *`,
      [next.id, userId], c
    ))!;
  });
  if (ticket) await afterCall(ticket);
  return ticket;
}
