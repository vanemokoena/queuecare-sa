import { handle, requireStaff, requireClinic } from "@/lib/api";
import { q } from "@/lib/db";

export const GET = handle(async (req) => {
  const u = await requireStaff();
  const clinic = await requireClinic(u, new URL(req.url).searchParams.get("clinic"));
  const rows = await q(
    `select id, phone, body, kind, status, error, created_at from sms_messages where clinic_id = $1 order by created_at desc limit 100`,
    [clinic.id]
  );
  return { provider: process.env.SMS_PROVIDER || "log", rows };
});
