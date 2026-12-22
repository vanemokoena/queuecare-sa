import { handle, requirePatient } from "@/lib/api";
import { q } from "@/lib/db";
import { clinicQueue } from "@/lib/queue";
import { today } from "@/lib/time";

export const GET = handle(async () => {
  const u = await requirePatient();
  const mine = await q(
    `select t.id, t.clinic_id, t.service_id, t.code, t.status, t.room, t.track_token, c.name as clinic, s.name as service
       from tickets t join clinics c on c.id = t.clinic_id join services s on s.id = t.service_id
      where t.patient_id = $1 and t.day = $2 and t.status in ('waiting','called','serving') order by t.created_at`,
    [u.id, today()]
  );
  const queues = new Map<string, Awaited<ReturnType<typeof clinicQueue>>>();
  for (const t of mine) if (!queues.has(t.clinic_id)) queues.set(t.clinic_id, await clinicQueue(t.clinic_id));
  return mine.map((t) => {
    const s = queues.get(t.clinic_id)!.find((x) => x.id === t.service_id);
    const w = s?.waiting.find((x) => x.id === t.id);
    return { ...t, position: w?.position ?? null, eta: w?.eta_minutes ?? null, nowServing: s?.current?.code ?? null };
  });
});
