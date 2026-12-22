import { timingSafeEqual } from "node:crypto";
import { handle, fail } from "@/lib/api";
import { q, one } from "@/lib/db";
import { notify } from "@/lib/booking";
import { addDays, atSast, today } from "@/lib/time";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Daily job: remind tomorrow's patients, mark no-shows, expire stale tickets. */
export const GET = handle(async (req) => {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want)) fail(401, "Unauthorised");

  const missed = await q(
    `update appointments set status = 'missed' where status = 'booked' and starts_at < $1 returning *`,
    [atSast(today(), "00:00")]
  );
  for (const a of missed.slice(0, 100)) if (+a.starts_at > Date.now() - 3 * 86400_000) await notify(a, "missed");

  await q(`update tickets set status = 'cancelled' where status in ('waiting','called','serving') and day < $1`, [today()]);
  await q(`delete from rate_limits where expires_at < now()`);

  const due = await q(
    `select a.* from appointments a left join users u on u.id = a.patient_id
      where a.status = 'booked' and a.reminder and a.reminded_at is null and coalesce(u.sms_opt_in, true)
        and a.starts_at > now() and a.starts_at < $1 order by a.starts_at limit 500`,
    [atSast(addDays(today(), 2), "00:00")]
  );
  let sent = 0;
  for (const a of due) {
    // Claim first so two overlapping runs never double-send.
    const claimed = await one(`update appointments set reminded_at = now() where id = $1 and reminded_at is null returning id`, [a.id]);
    if (!claimed) continue;
    if (await notify(a, "reminder")) sent++;
    else await q(`update appointments set reminded_at = null where id = $1`, [a.id]);
  }
  return { reminders: sent, missed: missed.length };
});
