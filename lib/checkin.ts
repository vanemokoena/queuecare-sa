import { one, q, tx } from "./db";
import { issueTicket } from "./queue";
import { today } from "./time";
import { ApiError } from "./api";

/** Turns today's booked appointment into a queue ticket (idempotent). */
export async function checkIn(appointmentId: string, scope: { patientId?: string; clinicId?: string }) {
  return tx(async (c) => {
    const a = await one(
      `select * from appointments where id = $1 and ($2::uuid is null or patient_id = $2) and ($3::uuid is null or clinic_id = $3) for update`,
      [appointmentId, scope.patientId ?? null, scope.clinicId ?? null], c
    );
    if (!a) return null;
    const existing = await one(`select * from tickets where appointment_id = $1 and status <> 'cancelled'`, [a.id], c);
    if (existing) return existing;
    if (a.status !== "booked" && a.status !== "missed") throw new ApiError(409, `This appointment is ${a.status}`);
    if (today(a.starts_at) !== today()) throw new ApiError(409, "You can only check in on the day of the appointment");
    const t = await issueTicket(c, {
      clinicId: a.clinic_id, serviceId: a.service_id, name: a.patient_name, phone: a.patient_phone,
      patientId: a.patient_id, appointmentId: a.id,
    });
    await q(`update appointments set status = 'checked_in' where id = $1`, [a.id], c);
    return t;
  });
}
