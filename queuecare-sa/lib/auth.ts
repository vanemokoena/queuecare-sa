import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { one } from "./db";

export type User = {
  id: string;
  role: "owner" | "staff" | "patient";
  name: string;
  email: string;
  phone: string;
  title: string;
  org_id: string | null;
  clinic_id: string | null;
  sms_opt_in: boolean;
  token_version: number;
};

const COOKIE = "qc_session";

export const authConfigured = () => (process.env.AUTH_SECRET || "").length >= 32;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
}

export async function startSession(userId: string, version: number) {
  const token = await new SignJWT({ v: version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: !!process.env.VERCEL || (process.env.NODE_ENV === "production" && !(process.env.APP_URL || "").startsWith("http://")),
    path: "/",
    maxAge: 12 * 3600,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const key = secret();
  let sub: string, v: number;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    sub = payload.sub!;
    v = payload.v as number;
  } catch {
    return null;
  }
  const u = await one<User>(
    `select id, role, name, email, phone, title, org_id, clinic_id, sms_opt_in, token_version
       from users where id = $1 and active`,
    [sub]
  );
  return u && u.token_version === v ? u : null;
}
