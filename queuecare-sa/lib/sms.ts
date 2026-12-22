import { q, one } from "./db";

type Msg = {
  clinicId: string;
  phone: string;
  body: string;
  kind: "confirmation" | "reminder" | "rescheduled" | "cancelled" | "queue" | "called" | "missed";
  appointmentId?: string | null;
  patientId?: string | null;
};

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};

async function deliver(provider: string, to: string, body: string) {
  let res: Response;
  const signal = AbortSignal.timeout(8000);
  if (provider === "clickatell") {
    res = await fetch("https://platform.clickatell.com/v1/message", {
      method: "POST",
      signal,
      headers: { Authorization: env("CLICKATELL_API_KEY"), "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ messages: [{ channel: "sms", to: to.replace("+", ""), content: body }] }),
    });
  } else if (provider === "bulksms") {
    const auth = Buffer.from(`${env("BULKSMS_TOKEN_ID")}:${env("BULKSMS_TOKEN_SECRET")}`).toString("base64");
    res = await fetch("https://api.bulksms.com/v1/messages", {
      method: "POST",
      signal,
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({ to, body }),
    });
  } else if (provider === "twilio") {
    const sid = env("TWILIO_ACCOUNT_SID");
    const auth = Buffer.from(`${sid}:${env("TWILIO_AUTH_TOKEN")}`).toString("base64");
    res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      signal,
      headers: { Authorization: `Basic ${auth}` },
      body: new URLSearchParams({ To: to, From: env("TWILIO_FROM"), Body: body }),
    });
  } else throw new Error(`Unknown SMS_PROVIDER "${provider}"`);
  if (!res.ok) throw new Error(`${provider} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  if (provider === "clickatell") {
    const data: any = await res.json().catch(() => null);
    const err = data?.error || data?.messages?.[0]?.error;
    if (err) throw new Error(`clickatell: ${JSON.stringify(err).slice(0, 200)}`);
  }
}

/** Sends and records an SMS. Never throws: a failed text must not break a booking. */
export async function sendSms(m: Msg): Promise<boolean> {
  if (!m.phone) return false;
  try {
    const provider = (process.env.SMS_PROVIDER || "log").toLowerCase();
    const row = await one<{ id: string }>(
      `insert into sms_messages (clinic_id, appointment_id, patient_id, phone, body, kind, provider)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [m.clinicId, m.appointmentId ?? null, m.patientId ?? null, m.phone, m.body, m.kind, provider]
    );
    try {
      if (provider !== "log") await deliver(provider, m.phone, m.body);
      await q(`update sms_messages set status = $2 where id = $1`, [row!.id, provider === "log" ? "logged" : "sent"]);
      return true;
    } catch (e: any) {
      await q(`update sms_messages set status = 'failed', error = $2 where id = $1`, [row!.id, String(e.message).slice(0, 300)]);
      return false;
    }
  } catch (e: any) {
    console.error("sms error", e.message);
    return false;
  }
}
