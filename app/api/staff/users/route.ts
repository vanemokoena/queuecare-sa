import { z } from "zod";
import bcrypt from "bcryptjs";
import { handle, body, requireOwner, requireClinic, fail } from "@/lib/api";
import { q, one } from "@/lib/db";

export const GET = handle(async () => {
  const u = await requireOwner();
  return q(
    `select u.id, u.name, u.email, u.title, u.role, u.active, c.name as clinic
       from users u left join clinics c on c.id = u.clinic_id where u.org_id = $1 order by u.created_at`,
    [u.org_id]
  );
});

export const POST = handle(async (req) => {
  const u = await requireOwner();
  const d = await body(req, z.object({
    name: z.string().trim().min(2).max(80), email: z.string().trim().toLowerCase().pipe(z.email()),
    title: z.string().trim().max(40), clinicId: z.uuid(), password: z.string().min(8).max(72),
  }));
  await requireClinic(u, d.clinicId);
  if (await one(`select 1 from users where email = $1`, [d.email])) fail(409, "That email is already in use");
  await q(
    `insert into users (role,name,email,title,clinic_id,org_id,password_hash) values ('staff',$1,$2,$3,$4,$5,$6)`,
    [d.name, d.email, d.title, d.clinicId, u.org_id, await bcrypt.hash(d.password, 11)]
  );
});
