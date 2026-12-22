import { q, one, tx, type Db } from "./db";
import { addDays, atSast, fmtShort, fmtTime, today, weekday } from "./time";
import { ApiError } from "./api";
import { sendSms } from "./sms";

export const BOOKING_DAYS = 60;

/** Bookable slots for a service on a day, with the number of places left. */
export async function slots(serviceId: string, day: string, excludeId?: string, db?: Db) {
  const s = await one(
    `select s.slot_minutes, s.slot_capacity, c.open_time, c.close_time, c.open_days, c.id as clinic_id
       from services s join clinics c on c.id = s.clinic_id where s.id = $1 and s.active`,
    [serviceId], db
  );
  if (!s) throw new ApiError(404, "Service not found");
  if (day < today() || day > addDays(today(), BOOKING_DAYS) || !s.open_days.includes(weekday(day))) return [];
  const taken = await q<{ starts_at: Date; n: number }>(
    `select starts_at, count(*)::int as n from appointments
      where service_id = $1 and starts_at >= $2 and starts_at < $3 and status <> 'cancelled' and id is distinct from $4
      group by starts_at`,
    [serviceId, atSast(day, "00:00"), atSast(addDays(day, 1), "00:00"), excludeId ?? null], db
  );
  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const out: { time: string; iso: string; left: number }[] = [];
  for (let m = mins(s.open_time); m + s.slot_minutes <= mins(s.close_time); m += s.slot_minutes) {
    const time = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const at = atSast(day, time);
    const used = taken.find((t) => +t.starts_at === +at)?.n ?? 0;
    if (+at > Date.now()) out.push({ time, iso: at.toISOString(), left: Math.max(0, s.slot_capacity - used) });
  }
  return out;
}

type Who = { name: string; phone: string; patientId?: string | null };

/** Creates or moves an appointment. An advisory lock per service prevents double booking. */
export async function book(o: {
  clinicId: string; serviceId: string; day: string; time: string; who: Who; reminder?: boolean; rescheduleId?: string;
}) {
  const appt = await tx(async (c) => {
    await q(`select pg_advisory_xact_lock(hashtext($1))`, [o.serviceId], c);
    const svc = await one(`select 1 from services where id = $1 and clinic_id = $2 and active`, [o.serviceId, o.clinicId], c);
    if (!svc) throw new ApiError(404, "Service not found");
    const slot = (await slots(o.serviceId, o.day, o.rescheduleId, c)).find((s) => s.time === o.time);
    if (!slot) throw new ApiError(400, "That time is not available");
    if (slot.left < 1) throw new ApiError(409, "That time was just taken. Please choose another.");
    if (o.who.patientId) {
      const clash = await one(
        `select 1 from appointments where patient_id = $1 and starts_at = $2 and status in ('booked','checked_in') and id is distinct from $3`,
        [o.who.patientId, slot.iso, o.rescheduleId ?? null], c
      );
      if (clash) throw new ApiError(409, "You already have an appointment at that time");
    }
    if (o.rescheduleId) {
      const a = await one(
        `update appointments set starts_at = $2, status = 'booked', reminded_at = null
          where id = $1 and status in ('booked','missed') returning *`,
        [o.rescheduleId, slot.iso], c
      );
      if (!a) throw new ApiError(409, "This appointment can no longer be rescheduled");
      return a;
    }
    return one(
      `insert into appointments (clinic_id, service_id, patient_id, patient_name, patient_phone, starts_at, reminder)
       values ($1,$2,$3,$4,$5,$6,$7) returning *`,
      [o.clinicId, o.serviceId, o.who.patientId ?? null, o.who.name, o.who.phone, slot.iso, o.reminder ?? true], c
    );
  });
  await notify(appt, o.rescheduleId ? "rescheduled" : "confirmation");
  return appt;
}

export async function notify(appt: any, kind: "confirmation" | "rescheduled" | "cancelled" | "reminder" | "missed") {
  const info = await one(
    `select c.name as clinic, c.phone as clinic_phone, s.name as service from services s join clinics c on c.id = s.clinic_id where s.id = $1`,
    [appt.service_id]
  );
  const when = `${fmtShort(appt.starts_at)} at ${fmtTime(appt.starts_at)}`;
  const text = {
    confirmation: `your ${info.service} appointment is booked for ${when}.`,
    rescheduled: `your ${info.service} appointment has moved to ${when}.`,
    cancelled: `your ${info.service} appointment on ${when} has been cancelled.`,
    reminder: `reminder of your ${info.service} appointment on ${when}. Please arrive 10 minutes early.`,
    missed: `we missed you for your ${info.service} appointment on ${when}. Please rebook when convenient.`,
  }[kind];
  return sendSms({
    clinicId: appt.clinic_id, appointmentId: appt.id, patientId: appt.patient_id, phone: appt.patient_phone, kind,
    body: `${info.clinic}: ${text}${info.clinic_phone ? ` Queries: ${info.clinic_phone}` : ""}`,
  });
}

export async function cancelAppointment(id: string) {
  const a = await one(`update appointments set status = 'cancelled' where id = $1 and status in ('booked','missed') returning *`, [id]);
  if (!a) throw new ApiError(409, "This appointment can no longer be cancelled");
  await notify(a, "cancelled");
  return a;
}
