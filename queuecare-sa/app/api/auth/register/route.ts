import { z } from "zod";
import bcrypt from "bcryptjs";
import { handle, body, fail, rateLimit } from "@/lib/api";
import { one, tx, q } from "@/lib/db";
import { startSession, authConfigured } from "@/lib/auth";
import { normalisePhone } from "@/lib/phone";

const base = {
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8, "Use at least 8 characters").max(72),
  consent: z.literal(true, { error: "You need to accept the privacy notice" }),
};
const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("patient"), phone: z.string(), ...base }),
  z.object({ type: z.literal("practice"), practice: z.string().trim().min(2).max(80), ...base }),
]);

export const POST = handle(async (req) => {
  if (!authConfigured()) fail(503, "Server setup incomplete: AUTH_SECRET is missing. See /api/health");
  await rateLimit(req, "register", 10, 3600);
  const d = await body(req, schema);
  if (await one(`select 1 from users where email = $1`, [d.email])) fail(409, "An account with that email already exists");
  const hash = await bcrypt.hash(d.password, 11);

  const user = await tx(async (c) => {
    if (d.type === "patient") {
      const phone = normalisePhone(d.phone) ?? fail(400, "Enter a valid cellphone number");
      return one(
        `insert into users (role,name,email,phone,password_hash,consented_at) values ('patient',$1,$2,$3,$4,now()) returning id, role`,
        [d.name, d.email, phone, hash], c
      );
    }
    const org = await one(`insert into organisations (name) values ($1) returning id`, [d.practice], c);
    const slug = (d.practice.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "clinic") + "-" + org.id.slice(0, 4);
    const clinic = await one(`insert into clinics (org_id,name,slug) values ($1,$2,$3) returning id`, [org.id, d.practice, slug], c);
    await q(`insert into services (clinic_id,name,prefix,room,color) values ($1,'General','A','Room 1','blue')`, [clinic.id], c);
    return one(
      `insert into users (role,name,title,email,password_hash,org_id,clinic_id,consented_at)
       values ('owner',$1,'Owner',$2,$3,$4,$5,now()) returning id, role`,
      [d.name, d.email, hash, org.id, clinic.id], c
    );
  });
  await startSession(user.id, 0);
  return { role: user.role };
});
