import { handle, fail } from "@/lib/api";
import { one } from "@/lib/db";
import { clinicQueue, type Ticket } from "@/lib/queue";

export const GET = handle(async (_req, { token }) => {
  const t = await one<Ticket & { clinic: string; service: string }>(
    `select t.*, c.name as clinic, s.name as service from tickets t
       join clinics c on c.id = t.clinic_id join services s on s.id = t.service_id where t.track_token = $1`,
    [token]
  );
  if (!t) fail(404, "Ticket not found");
  const svc = (await clinicQueue(t!.clinic_id)).find((s) => s.id === t!.service_id);
  const w = svc?.waiting.find((x) => x.id === t!.id);
  return {
    code: t!.code, status: t!.status, clinic: t!.clinic, service: t!.service, room: t!.room, day: t!.day,
    position: w?.position ?? null, eta: w?.eta_minutes ?? null,
    nowServing: svc?.current?.code ?? null,
  };
});
