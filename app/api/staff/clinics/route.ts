import { handle, body, requireOwner } from "@/lib/api";
import { one, q, tx } from "@/lib/db";
import { clinicSchema } from "@/lib/schemas";

export const POST = handle(async (req) => {
  const u = await requireOwner();
  const d = await body(req, clinicSchema);
  return tx(async (c) => {
    const clinic = await one(
      `insert into clinics (org_id,name,slug,address,phone,open_time,close_time,open_days,announcement)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
      [u.org_id, d.name, d.slug, d.address, d.phone, d.open_time, d.close_time, d.open_days, d.announcement], c
    );
    await q(`insert into services (clinic_id,name,prefix,room,color) values ($1,'General','A','Room 1','blue')`, [clinic.id], c);
    return clinic;
  });
});
