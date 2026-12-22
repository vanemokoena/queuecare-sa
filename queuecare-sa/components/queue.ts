import { Baby, Pill, Smile, Stethoscope, Activity } from "lucide-react";

export const tones: Record<string, { border: string; chip: string; bell: string; mark: string }> = {
  blue: { border: "border-l-[#007bff]", chip: "bg-blue-100 text-blue-700", bell: "bg-[#007bff]", mark: "text-blue-600" },
  cyan: { border: "border-l-cyan-500", chip: "bg-cyan-50 text-cyan-700", bell: "bg-cyan-500", mark: "text-cyan-600" },
  green: { border: "border-l-emerald-500", chip: "bg-emerald-50 text-emerald-700", bell: "bg-emerald-500", mark: "text-emerald-600" },
  violet: { border: "border-l-violet-500", chip: "bg-violet-50 text-violet-700", bell: "bg-violet-500", mark: "text-violet-600" },
  amber: { border: "border-l-amber-500", chip: "bg-amber-50 text-amber-800", bell: "bg-amber-500", mark: "text-amber-600" },
  rose: { border: "border-l-rose-500", chip: "bg-rose-50 text-rose-700", bell: "bg-rose-500", mark: "text-rose-600" },
};
export const serviceIcon = (name: string) =>
  /dent/i.test(name) ? Smile : /pharm/i.test(name) ? Pill : /pa?ediatric|child|baby/i.test(name) ? Baby : /general|doctor|gp/i.test(name) ? Stethoscope : Activity;

export type QTicket = {
  id: string; code: string; patient_name: string; status: string; room: string; position: number; eta_minutes: number;
  priority: boolean; source: string; track_token: string;
};
export type QService = {
  id: string; name: string; prefix: string; room: string; color: string; avg: number;
  current: QTicket | null; active: QTicket[]; waiting: QTicket[];
};
export type Queue = { services: QService[]; skipped: { id: string; code: string; patient_name: string; service_id: string }[] };
