import { z } from "zod";
import { handle, body, requireStaff, requireClinic, fail } from "@/lib/api";
import { ticketAction } from "@/lib/queue";

export const PATCH = handle(async (req, { id }) => {
  const u = await requireStaff();
  const d = await body(req, z.object({ clinicId: z.uuid(), action: z.enum(["call", "recall", "start", "done", "skip", "requeue", "cancel"]) }));
  await requireClinic(u, d.clinicId);
  const r = await ticketAction(d.clinicId, id, d.action, u.id);
  if ("error" in r) fail(409, r.error!);
  return r;
});
