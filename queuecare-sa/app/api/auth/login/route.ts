import { z } from "zod";
import bcrypt from "bcryptjs";
import { handle, body, fail, rateLimit } from "@/lib/api";
import { one } from "@/lib/db";
import { startSession } from "@/lib/auth";

const DUMMY = bcrypt.hashSync("not-a-real-password", 11);

export const POST = handle(async (req) => {
  const d = await body(req, z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200) }));
  await rateLimit(req, "login-ip", 40, 900);
  await rateLimit(req, "login-email", 10, 900, d.email);
  const u = await one(`select id, role, password_hash, token_version from users where email = $1 and active`, [d.email]);
  const ok = await bcrypt.compare(d.password, u?.password_hash ?? DUMMY);
  if (!u || !ok) fail(401, "Incorrect email or password");
  await startSession(u.id, u.token_version);
  return { role: u.role };
});
