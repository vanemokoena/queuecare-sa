import { z } from "zod";
import { handle, requireStaff, requireClinic } from "@/lib/api";
import { q } from "@/lib/db";
import { today } from "@/lib/time";

export const GET = handle(async (req) => {
  const u = await requireStaff();
  const p = new URL(req.url).searchParams;
  const clinic = await requireClinic(u, p.get("clinic"));
  const day = z.iso.date().catch(today()).parse(p.get("day"));
  return q(
    `select t.id, t.code, t.patient_name, t.source, t.status, t.created_at, t.called_at, t.finished_at, s.name as service, x.name as staff
       from tickets t join services s on s.id = t.service_id left join users x on x.id = t.served_by
      where t.clinic_id = $1 and t.day = $2 order by t.created_at desc limit 1000`,
    [clinic.id, day]
  );
});
