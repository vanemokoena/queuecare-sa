import { z } from "zod";
import { handle, body, requirePatient, fail, rateLimit } from "@/lib/api";
import { q, one } from "@/lib/db";
import { book, cancelAppointment } from "@/lib/booking";

export const PATCH = handle(async (req, { id }) => {
  const u = await requirePatient();
  const a = await one(`select * from appointments where id = $1 and patient_id = $2`, [id, u.id]);
  if (!a) fail(404, "Appointment not found");
  const d = await body(req, z.discriminatedUnion("action", [
    z.object({ action: z.literal("cancel") }),
    z.object({ action: z.literal("reminder"), on: z.boolean() }),
    z.object({ action: z.literal("reschedule"), day: z.iso.date(), time: z.string().regex(/^\d\d:\d\d$/) }),
  ]));
  if (d.action === "cancel") return cancelAppointment(id);
  if (d.action === "reminder") {
    await q(`update appointments set reminder = $2 where id = $1`, [id, d.on]);
    return;
  }
  await rateLimit(req, "book", 15, 3600, u.id);
  return book({
    clinicId: a.clinic_id, serviceId: a.service_id, day: d.day, time: d.time,
    who: { name: u.name, phone: u.phone, patientId: u.id }, rescheduleId: id,
  });
});
