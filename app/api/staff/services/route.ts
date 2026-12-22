import { z } from "zod";
import { handle, body, requireOwner, requireClinic } from "@/lib/api";
import { one } from "@/lib/db";
import { serviceSchema } from "@/lib/schemas";

export const POST = handle(async (req) => {
  const u = await requireOwner();
  const d = await body(req, serviceSchema.extend({ clinicId: z.uuid() }));
  await requireClinic(u, d.clinicId);
  return one(
    `insert into services (clinic_id,name,prefix,room,color,avg_minutes,slot_minutes,slot_capacity,active)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [d.clinicId, d.name, d.prefix, d.room, d.color, d.avg_minutes, d.slot_minutes, d.slot_capacity, d.active]
  );
});
