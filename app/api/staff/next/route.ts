import { z } from "zod";
import { handle, body, requireStaff, requireClinic } from "@/lib/api";
import { callNext } from "@/lib/queue";

export const POST = handle(async (req) => {
  const u = await requireStaff();
  const d = await body(req, z.object({ clinicId: z.uuid(), serviceId: z.uuid() }));
  await requireClinic(u, d.clinicId);
  return { ticket: await callNext(d.clinicId, d.serviceId, u.id) };
});
