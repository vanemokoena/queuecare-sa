import { handle, body, requireOwner, requireClinic, fail } from "@/lib/api";
import { one, q } from "@/lib/db";
import { serviceSchema } from "@/lib/schemas";

export const PATCH = handle(async (req, { id }) => {
  const u = await requireOwner();
  const s = await one(`select clinic_id from services where id = $1`, [id]);
  if (!s) fail(404, "Service not found");
  await requireClinic(u, s.clinic_id);
  const d = await body(req, serviceSchema);
  await q(
    `update services set name=$2, prefix=$3, room=$4, color=$5, avg_minutes=$6, slot_minutes=$7, slot_capacity=$8, active=$9 where id=$1`,
    [id, d.name, d.prefix, d.room, d.color, d.avg_minutes, d.slot_minutes, d.slot_capacity, d.active]
  );
});
