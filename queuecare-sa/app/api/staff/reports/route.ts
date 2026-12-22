import { z } from "zod";
import { handle, requireStaff, requireClinic } from "@/lib/api";
import { q, one } from "@/lib/db";
import { addDays, atSast, today } from "@/lib/time";

export const GET = handle(async (req) => {
  const u = await requireStaff();
  const p = new URL(req.url).searchParams;
  const clinic = await requireClinic(u, p.get("clinic"));
  const to = z.iso.date().catch(today()).parse(p.get("to"));
  const days = z.coerce.number().int().min(1).max(90).catch(7).parse(p.get("days"));
  const from = addDays(to, 1 - days);

  const daily = await q(
    `with d as (select generate_series($2::date, $3::date, '1 day')::date as day)
     select d.day::text,
            count(t.id) filter (where t.status <> 'cancelled')::int as patients,
            count(t.id) filter (where t.source = 'walkin' and t.status <> 'cancelled')::int as walkins,
            count(t.id) filter (where t.source = 'appointment' and t.status <> 'cancelled')::int as booked,
            count(t.id) filter (where t.status = 'done')::int as served,
            count(t.id) filter (where t.status = 'skipped')::int as skipped,
            round(avg(extract(epoch from t.called_at - t.created_at) / 60) filter (where t.called_at is not null))::int as avg_wait
       from d left join tickets t on t.day = d.day and t.clinic_id = $1 group by d.day order by d.day`,
    [clinic.id, from, to]
  );
  const range = [clinic.id, atSast(from, "00:00"), atSast(addDays(to, 1), "00:00")];
  const appts = await one(
    `select count(*)::int as total,
            count(*) filter (where status = 'missed')::int as missed,
            count(*) filter (where status = 'cancelled')::int as cancelled
       from appointments where clinic_id = $1 and starts_at >= $2 and starts_at < $3`, range);
  const services = await q(
    `select s.name, count(t.id)::int as patients,
            round(avg(extract(epoch from t.finished_at - t.started_at) / 60) filter (where t.status = 'done'))::int as avg_visit
       from services s left join tickets t on t.service_id = s.id and t.day between $2 and $3 and t.status <> 'cancelled'
      where s.clinic_id = $1 group by s.id order by patients desc`, [clinic.id, from, to]);
  const hours = await q(
    `select extract(hour from created_at at time zone 'Africa/Johannesburg')::int as hour, count(*)::int as patients
       from tickets where clinic_id = $1 and day between $2 and $3 and status <> 'cancelled' group by 1 order by 1`,
    [clinic.id, from, to]);
  return { from, to, daily, appts, services, hours };
});
