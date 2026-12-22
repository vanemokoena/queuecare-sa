import { handle, fail } from "@/lib/api";
import { one } from "@/lib/db";
import { clinicQueue } from "@/lib/queue";

// Public screen data: queue numbers and rooms only, never names or phone numbers (POPIA).
export const GET = handle(async (_req, { slug }) => {
  const clinic = await one(`select id, name, announcement from clinics where slug = $1`, [slug]);
  if (!clinic) fail(404, "Clinic not found");
  const services = await clinicQueue(clinic.id);
  const rows = [
    ...services.flatMap((s) => s.active.map((t: any) => ({
      code: t.code, room: t.room, service: s.name, status: t.status, eta: 0, calledAt: t.called_at, recall: t.recall_count,
    }))).sort((a, b) => +new Date(b.calledAt) - +new Date(a.calledAt)),
    ...services.flatMap((s) => s.waiting.slice(0, 4).map((t) => ({
      code: t.code, room: t.room, service: s.name, status: "waiting", eta: t.eta_minutes, calledAt: null, recall: 0,
    }))).sort((a, b) => a.eta - b.eta),
  ];
  return { name: clinic.name, announcement: clinic.announcement, rows };
});
