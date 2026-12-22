import { handle, requireStaff } from "@/lib/api";
import { q, one } from "@/lib/db";

export const GET = handle(async () => {
  const u = await requireStaff();
  const clinics = await q(
    `select id, name, slug, address, phone, open_time, close_time, open_days, announcement
       from clinics where org_id = $1 and ($2::uuid is null or id = $2) order by created_at`,
    [u.org_id, u.role === "staff" ? u.clinic_id : null]
  );
  const services = await q(`select * from services where clinic_id = any($1) order by prefix`, [clinics.map((c) => c.id)]);
  const usage = await one(
    `select (select name from organisations where id = $1) as org,
            (select count(*)::int from users where org_id = $1 and active) as staff,
            ((select count(*) from appointments a join clinics c on c.id = a.clinic_id
                where c.org_id = $1 and a.created_at >= date_trunc('month', now()))::int) as appointments`,
    [u.org_id]
  );
  return {
    user: { id: u.id, name: u.name, title: u.title, role: u.role, email: u.email },
    clinics: clinics.map((c) => ({ ...c, services: services.filter((s) => s.clinic_id === c.id) })),
    usage,
  };
});
