import { z } from "zod";
import bcrypt from "bcryptjs";
import { handle, body, requireUser, fail, rateLimit } from "@/lib/api";
import { q, one, tx } from "@/lib/db";
import { startSession, endSession } from "@/lib/auth";
import { normalisePhone } from "@/lib/phone";

// GET = POPIA access request (download your data); DELETE = erasure.
export const GET = handle(async () => {
  const u = await requireUser();
  const [appointments, tickets, messages] = await Promise.all([
    q(`select starts_at, status, patient_name, patient_phone, created_at from appointments where patient_id = $1`, [u.id]),
    q(`select code, day, status, created_at from tickets where patient_id = $1`, [u.id]),
    q(`select phone, body, status, created_at from sms_messages where patient_id = $1`, [u.id]),
  ]);
  const { token_version, ...account } = u;
  return { account, appointments, tickets, messages };
});

export const PATCH = handle(async (req) => {
  const u = await requireUser();
  const d = await body(req, z.object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().max(30).optional(),
    smsOptIn: z.boolean().optional(),
    currentPassword: z.string().max(200).optional(),
    newPassword: z.string().min(8).max(72).optional(),
  }));
  let phone: string | null = null;
  if (d.phone) phone = normalisePhone(d.phone) ?? fail(400, "Enter a valid cellphone number");
  await q(`update users set name = coalesce($2,name), phone = coalesce($3,phone), sms_opt_in = coalesce($4,sms_opt_in) where id = $1`,
    [u.id, d.name ?? null, phone, d.smsOptIn ?? null]);
  if (phone || d.name)
    await q(`update appointments set patient_phone = coalesce($2,patient_phone), patient_name = coalesce($3,patient_name)
              where patient_id = $1 and status = 'booked'`, [u.id, phone, d.name ?? null]);
  if (d.smsOptIn === false) await q(`update appointments set reminder = false where patient_id = $1`, [u.id]);
  if (d.newPassword) {
    await rateLimit(req, "password", 8, 900, u.id);
    const row = await one(`select password_hash from users where id = $1`, [u.id]);
    if (!(await bcrypt.compare(d.currentPassword ?? "", row.password_hash))) fail(400, "Current password is incorrect");
    const next = await one(`update users set password_hash = $2, token_version = token_version + 1 where id = $1 returning token_version`,
      [u.id, await bcrypt.hash(d.newPassword, 11)]);
    await startSession(u.id, next.token_version);
  }
});

export const DELETE = handle(async () => {
  const u = await requireUser();
  if (u.role !== "patient") fail(403, "Ask your practice owner to remove staff accounts");
  await tx(async (c) => {
    await q(`update appointments set status = 'cancelled' where patient_id = $1 and status = 'booked'`, [u.id], c);
    await q(`update appointments set patient_name = 'Deleted patient', patient_phone = '' where patient_id = $1`, [u.id], c);
    await q(`update tickets set patient_name = 'Deleted patient', patient_phone = '' where patient_id = $1`, [u.id], c);
    await q(`delete from sms_messages where patient_id = $1`, [u.id], c);
    await q(`delete from users where id = $1`, [u.id], c);
  });
  await endSession();
});
