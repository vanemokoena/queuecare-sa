import { z } from "zod";
import { handle } from "@/lib/api";
import { slots } from "@/lib/booking";

export const GET = handle(async (req) => {
  const p = new URL(req.url).searchParams;
  const d = z.object({ service: z.uuid(), day: z.iso.date(), exclude: z.uuid().optional() })
    .parse(Object.fromEntries(p));
  return slots(d.service, d.day, d.exclude);
});
