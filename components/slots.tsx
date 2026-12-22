"use client";
import { useLive } from "./ui";

export type Slot = { time: string; left: number };

export function SlotGrid({ serviceId, day, value, onPick, exclude }: {
  serviceId: string; day: string; value?: string; onPick: (t: string) => void; exclude?: string;
}) {
  const { data, error } = useLive<Slot[]>(serviceId && day ? `/api/public/slots?service=${serviceId}&day=${day}${exclude ? `&exclude=${exclude}` : ""}` : null, 15000);
  if (error) return <p className="py-6 text-center text-sm text-red-600">{error}</p>;
  if (!data) return <p className="py-6 text-center text-sm text-muted">Loading times…</p>;
  if (!data.length) return <p className="py-6 text-center text-sm text-muted">No times on this day. Try another date.</p>;
  return (
    <div className="grid max-h-56 grid-cols-3 gap-2.5 overflow-auto p-0.5">
      {data.map((s) => (
        <button type="button" key={s.time} disabled={!s.left} aria-pressed={value === s.time} onClick={() => onPick(s.time)}
          className={`rounded-lg border py-2 text-xs font-medium ${value === s.time ? "border-[#0b63ce] bg-[#0b63ce] text-white" : "border-line hover:border-[#0b63ce]"} ${!s.left ? "line-through" : ""}`}>
          {s.time}
        </button>
      ))}
    </div>
  );
}
