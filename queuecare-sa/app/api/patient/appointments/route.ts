import { z } from "zod";
import { handle, body, requirePatient, rateLimit, fail } from "@/lib/api";
import { q, one } from "@/lib/db";
import { book } from "@/lib/booking";

export const GET = handle(async () => {
  const u = await requirePatient();
  return q(
    `select a.id, a.starts_at, a.status, a.reminder, a.service_id, a.clinic_id, c.name as clinic, c.address,
            s.name as service, s.room, s.color, t.track_token, t.code
       from appointments a join clinics c on c.id = a.clinic_id join services s on s.id = a.service_id
       left join tickets t on t.appointment_id = a.id and t.status <> 'cancelled'
      where a.patient_id = $1 order by a.starts_at desc limit 100`,
    [u.id]
  );
});

export const POST = handle(async (req) => {
  const u = await requirePatient();
  await rateLimit(req, "book", 15, 3600, u.id);
  const d = await body(req, z.object({
    clinicId: z.uuid(), serviceId: z.uuid(), day: z.iso.date(), time: z.string().regex(/^\d\d:\d\d$/), reminder: z.boolean().default(true),
  }));
  const open = await one(`select count(*)::int as n from appointments where patient_id = $1 and status = 'booked' and starts_at > now()`, [u.id]);
  if (open.n >= 10) fail(409, "You already have 10 upcoming appointments");
  return book({ ...d, who: { name: u.name, phone: u.phone, patientId: u.id }, reminder: d.reminder && u.sms_opt_in });
});
