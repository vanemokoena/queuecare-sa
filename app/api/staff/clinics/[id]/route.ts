import { handle, body, requireOwner, requireClinic } from "@/lib/api";
import { q } from "@/lib/db";
import { clinicSchema } from "@/lib/schemas";

export const PATCH = handle(async (req, { id }) => {
  const u = await requireOwner();
  await requireClinic(u, id);
  const d = await body(req, clinicSchema);
  await q(
    `update clinics set name=$2, slug=$3, address=$4, phone=$5, open_time=$6, close_time=$7, open_days=$8, announcement=$9 where id=$1`,
    [id, d.name, d.slug, d.address, d.phone, d.open_time, d.close_time, d.open_days, d.announcement]
  );
});
