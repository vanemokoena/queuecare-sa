import { z } from "zod";

const time = z.string().regex(/^\d\d:\d\d(:\d\d)?$/);
export const clinicSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,50}$/, "3-50 letters, numbers or dashes"),
  address: z.string().trim().max(200).default(""),
  phone: z.string().trim().max(30).default(""),
  open_time: time,
  close_time: time,
  open_days: z.array(z.number().int().min(1).max(7)).min(1),
  announcement: z.string().trim().max(300).default(""),
}).refine((c) => c.close_time > c.open_time, { message: "Closing time must be after opening time", path: ["close_time"] });

export const serviceSchema = z.object({
  name: z.string().trim().min(2).max(40),
  prefix: z.string().trim().toUpperCase().regex(/^[A-Z]{1,2}$/, "1-2 letters"),
  room: z.string().trim().max(30),
  color: z.enum(["blue", "cyan", "green", "violet", "amber", "rose"]),
  avg_minutes: z.coerce.number().int().min(1).max(240),
  slot_minutes: z.coerce.number().int().min(5).max(240),
  slot_capacity: z.coerce.number().int().min(1).max(50),
  active: z.boolean(),
});
