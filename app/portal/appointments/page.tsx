"use client";
import { AppointmentCards, useAppointments } from "@/components/appointments";
import { Badge, Empty } from "@/components/ui";
import { fmtDate, fmtTime } from "@/lib/time";
import Link from "next/link";

export default function Appointments() {
  const { upcoming, past, reload, loaded } = useAppointments();
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between"><h1 className="text-[28px] font-bold">Appointments</h1><Link href="/portal" className="btn-primary">Book new</Link></div>
      <h2 className="text-sm font-semibold">Upcoming</h2>
      {loaded && !upcoming.length && <Empty>No upcoming appointments.</Empty>}
      <AppointmentCards items={upcoming} reload={reload} />
      <h2 className="text-sm font-semibold">Past and cancelled</h2>
      <div className="card divide-y divide-line">
        {past.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
            <span className="mr-auto"><b>{a.clinic}</b> • {a.service}<span className="block text-xs text-muted">{fmtDate(a.starts_at)} at {fmtTime(a.starts_at)}</span></span>
            <Badge status={a.status} />
          </div>
        ))}
        {loaded && !past.length && <Empty>Nothing here yet.</Empty>}
      </div>
    </div>
  );
}
