import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { currentUser, type User } from "./auth";
import { one } from "./db";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
export const fail = (status: number, message: string): never => {
  throw new ApiError(status, message);
};

type Ctx = { params: Promise<Record<string, string>> };

export function handle(fn: (req: Request, params: Record<string, string>) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      // CSRF: state-changing requests must come from our own origin.
      if (req.method !== "GET") {
        const origin = req.headers.get("origin");
        const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
        if (origin && new URL(origin).host !== host) fail(403, "Cross-site request blocked");
      }
      const out = await fn(req, (await ctx?.params) ?? {});
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (e: any) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        const i = e.issues[0];
        return NextResponse.json({ error: `${i.path.join(".") || "input"}: ${i.message}` }, { status: 400 });
      }
      if (e?.code === "23505") return NextResponse.json({ error: "That already exists" }, { status: 409 });
      if (e?.code === "22P02") return NextResponse.json({ error: "Invalid id" }, { status: 400 });
      console.error(e);
      const setup = setupProblem(e);
      if (setup) return NextResponse.json({ error: `Server setup incomplete: ${setup}. See /api/health` }, { status: 503 });
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

/** Names configuration mistakes without exposing any values. */
export function setupProblem(e: any): string | null {
  const message = String(e?.message ?? "");
  if (/DATABASE_URL is not set/.test(message)) return "DATABASE_URL is missing";
  if (/AUTH_SECRET/.test(message)) return "AUTH_SECRET is missing or shorter than 32 characters";
  if (e?.code === "42P01") return "the database tables have not been created (run queuecare_neon.sql)";
  if (e?.code === "28P01" || e?.code === "28000") return "the database password or user in DATABASE_URL is wrong";
  if (e?.code === "3D000") return "the database named in DATABASE_URL does not exist";
  if (["ENOTFOUND", "ECONNREFUSED", "ETIMEDOUT", "ERR_INVALID_URL"].includes(e?.code) || /Invalid URL/.test(message))
    return "DATABASE_URL is not a valid, reachable address";
  return null;
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => fail(400, "Invalid request body"));
  return schema.parse(json);
}

export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? fail(401, "Please sign in");
}
export async function requirePatient() {
  const u = await requireUser();
  if (u.role !== "patient") fail(403, "Patient account required");
  return u;
}
export async function requireStaff() {
  const u = await requireUser();
  if (u.role === "patient") fail(403, "Staff access only");
  return u;
}
export async function requireOwner() {
  const u = await requireUser();
  if (u.role !== "owner") fail(403, "Only the practice owner can do this");
  return u;
}

export type Clinic = {
  id: string; org_id: string; name: string; slug: string; address: string; phone: string;
  open_time: string; close_time: string; open_days: number[]; announcement: string;
};

/** Staff may only touch their own clinic; owners any clinic in their organisation. */
export async function requireClinic(user: User, clinicId: string | null | undefined): Promise<Clinic> {
  if (!clinicId) fail(400, "Clinic is required");
  const c = await one<Clinic>(`select * from clinics where id = $1 and org_id = $2`, [clinicId, user.org_id]);
  if (!c || (user.role === "staff" && user.clinic_id !== c.id)) fail(404, "Clinic not found");
  return c!;
}

export async function rateLimit(req: Request, name: string, max: number, seconds: number, extra = "") {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const row = await one<{ count: number }>(
    `insert into rate_limits (key, count, expires_at) values ($1, 1, now() + make_interval(secs => $2))
     on conflict (key) do update set
       count = case when rate_limits.expires_at < now() then 1 else rate_limits.count + 1 end,
       expires_at = case when rate_limits.expires_at < now() then excluded.expires_at else rate_limits.expires_at end
     returning count`,
    [`${name}:${extra || ip}`, seconds]
  );
  if (row!.count > max) fail(429, "Too many attempts. Please wait a few minutes.");
}
