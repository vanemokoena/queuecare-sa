import { z } from "zod";
import { handle, body, requireStaff, requireClinic, fail } from "@/lib/api";
import { tx, q } from "@/lib/db";
import { clinicQueue, issueTicket, appUrl } from "@/lib/queue";
import { normalisePhone } from "@/lib/phone";
import { sendSms } from "@/lib/sms";
import { today } from "@/lib/time";

export const GET = handle(async (req) => {
  const u = await requireStaff();
  const clinic = await requireClinic(u, new URL(req.url).searchParams.get("clinic"));
  const [services, skipped] = await Promise.all([
    clinicQueue(clinic.id),
    q(`select id, code, patient_name, service_id from tickets where clinic_id = $1 and day = $2 and status = 'skipped' order by finished_at desc`, [clinic.id, today()]),
  ]);
  return { services, skipped };
});

// Walk-in registration.
export const POST = handle(async (req) => {
  const u = await requireStaff();
  const d = await body(req, z.object({
    clinicId: z.uuid(), serviceId: z.uuid(), name: z.string().trim().min(2).max(80),
    phone: z.string().max(30).default(""), priority: z.boolean().default(false), consent: z.boolean().default(false),
  }));
  const clinic = await requireClinic(u, d.clinicId);
  let phone = "";
  if (d.phone.trim()) {
    phone = normalisePhone(d.phone) ?? fail(400, "Enter a valid cellphone number");
    if (!d.consent) fail(400, "Confirm the patient agreed to receive SMS updates");
  }
  const ticket = await tx((c) => issueTicket(c, { clinicId: clinic.id, serviceId: d.serviceId, name: d.name, phone, priority: d.priority }))
    .catch((e) => { if (e.code === "NO_SERVICE") fail(404, "Service not found"); throw e; });
  const svc = (await clinicQueue(clinic.id)).find((s) => s.id === d.serviceId)!;
  const w = svc.waiting.find((x) => x.id === ticket.id);
  if (phone)
    await sendSms({
      clinicId: clinic.id, phone, kind: "queue",
      body: `${clinic.name}: your number is ${ticket.code}. Track your place: ${appUrl()}/track/${ticket.track_token}`,
    });
  return { code: ticket.code, token: ticket.track_token, position: w?.position ?? 1, eta: w?.eta_minutes ?? 0, service: svc.name, room: ticket.room };
});
