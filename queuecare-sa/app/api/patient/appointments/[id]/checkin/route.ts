import { handle, requirePatient, fail } from "@/lib/api";
import { checkIn } from "@/lib/checkin";

export const POST = handle(async (_req, { id }) => {
  const u = await requirePatient();
  const t = await checkIn(id, { patientId: u.id });
  if (!t) fail(404, "Appointment not found");
  return { token: t!.track_token, code: t!.code };
});
