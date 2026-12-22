import { z } from "zod";
import { handle, body, requireStaff, requireClinic, fail } from "@/lib/api";
import { q } from "@/lib/db";
import { book } from "@/lib/booking";
import { normalisePhone } from "@/lib/phone";
import { addDays, atSast, today } from "@/lib/time";

export const GET = handle(async (req) => {
  const u = await requireStaff();
  const p = new URL(req.url).searchParams;
  const clinic = await requireClinic(u, p.get("clinic"));
  // No day given: every booking from today onwards.
  const day = z.iso.date().safeParse(p.get("day")).data;
  return q(
    `select a.id, a.patient_name, a.patient_phone, a.starts_at, a.status, a.service_id, s.name as service, t.code
       from appointments a join services s on s.id = a.service_id
       left join tickets t on t.appointment_id = a.id and t.status <> 'cancelled'
      where a.clinic_id = $1 and a.starts_at >= $2 and ($3::timestamptz is null or a.starts_at < $3)
      order by a.starts_at limit 300`,
    [clinic.id, atSast(day ?? today(), "00:00"), day ? atSast(addDays(day, 1), "00:00") : null]
  );
});

export const POST = handle(async (req) => {
  const u = await requireStaff();
  const d = await body(req, z.object({
    clinicId: z.uuid(), serviceId: z.uuid(), day: z.iso.date(), time: z.string().regex(/^\d\d:\d\d$/),
    name: z.string().trim().min(2).max(80), phone: z.string().max(30),
  }));
  await requireClinic(u, d.clinicId);
  const phone = normalisePhone(d.phone) ?? fail(400, "Enter a valid cellphone number");
  return book({ ...d, who: { name: d.name, phone } });
});
