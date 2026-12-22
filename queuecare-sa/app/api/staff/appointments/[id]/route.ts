import { z } from "zod";
import { handle, body, requireStaff, requireClinic, fail } from "@/lib/api";
import { one } from "@/lib/db";
import { book, cancelAppointment, notify } from "@/lib/booking";
import { checkIn } from "@/lib/checkin";

export const PATCH = handle(async (req, { id }) => {
  const u = await requireStaff();
  const d = await body(req, z.discriminatedUnion("action", [
    z.object({ action: z.literal("checkin") }),
    z.object({ action: z.literal("cancel") }),
    z.object({ action: z.literal("missed") }),
    z.object({ action: z.literal("reschedule"), day: z.iso.date(), time: z.string().regex(/^\d\d:\d\d$/) }),
  ]));
  const a = await one(`select * from appointments where id = $1`, [id]);
  if (!a) fail(404, "Appointment not found");
  await requireClinic(u, a.clinic_id);
  if (d.action === "checkin") {
    const t = await checkIn(id, { clinicId: a.clinic_id });
    return { code: t!.code };
  }
  if (d.action === "cancel") return cancelAppointment(id);
  if (d.action === "missed") {
    const m = await one(`update appointments set status = 'missed' where id = $1 and status = 'booked' and starts_at < now() returning *`, [id]);
    if (!m) fail(409, "Only a past, unattended booking can be marked as missed");
    await notify(m, "missed");
    return;
  }
  return book({
    clinicId: a.clinic_id, serviceId: a.service_id, day: d.day, time: d.time,
    who: { name: a.patient_name, phone: a.patient_phone, patientId: a.patient_id }, rescheduleId: id,
  });
});
