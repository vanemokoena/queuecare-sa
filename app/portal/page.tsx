"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { BellRing, CalendarDays, Clock, ListOrdered, MessageSquare, Plus } from "lucide-react";
import { AppointmentCards, useAppointments, useBooking } from "@/components/appointments";
import { Avatar, Badge, Empty } from "@/components/ui";
import { fmtDate, fmtLong, fmtTime } from "@/lib/time";

export default function Dashboard() {
  const { upcoming, past, reload, loaded } = useAppointments();
  const booking = useBooking(reload);
  const [tab, setTab] = useState<"Upcoming" | "Past">("Upcoming");
  const book = useRef<HTMLDivElement>(null);
  const toBook = () => book.current?.scrollIntoView({ behavior: "smooth" });
  const list = tab === "Upcoming" ? upcoming : past;

  const cards = [
    [CalendarDays, "bg-blue-100 text-[#0b63ce]", "Book Appointments", "Schedule a visit with a clinic near you", "Get started", null],
    [Clock, "bg-green-100 text-green-700", "Upcoming Visits", `You have ${upcoming.length} upcoming appointment${upcoming.length === 1 ? "" : "s"}`, "View all", "/portal/appointments"],
    [ListOrdered, "bg-pink-100 text-pink-700", "Live Queue", "See your position and estimated waiting time", "View queue", "/portal/queue"],
    [MessageSquare, "bg-amber-100 text-amber-700", "SMS Reminders", "Confirmations, reminders and queue alerts", "View messages", "/portal/messages"],
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-[28px] font-bold">Dashboard</h1><p className="text-sm text-muted">{fmtLong(new Date())}</p></div>
        <button className="btn !rounded-md bg-[#0b63ce] !px-5 !py-3 text-white hover:bg-[#0954ae]" onClick={toBook}><Plus size={17} />New Appointment</button>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([Icon, tone, title, text, cta, href]) => (
          <div key={title} className="card flex min-h-[176px] flex-col p-5">
            <span className={`flex size-9 items-center justify-center rounded-full ${tone}`}><Icon size={17} /></span>
            <h2 className="mt-3 text-sm font-semibold">{title}</h2>
            <p className="mt-1 flex-1 text-xs leading-5 text-muted">{text}</p>
            {href ? <Link href={href} className="text-xs font-semibold text-[#0b63ce]">{cta} →</Link>
              : <button onClick={toBook} className="self-start text-xs font-semibold text-[#0b63ce]">{cta} →</button>}
          </div>
        ))}
      </div>
      <div ref={book} className="grid gap-5 xl:grid-cols-3">
        <section className="card min-h-[320px] p-5">{booking.calendar}</section>
        <section className="card space-y-3 p-5">
          <h2 className="text-center text-base font-semibold">Available Time Slots</h2>
          {booking.pickers}
          {booking.slots}
        </section>
        <section className="card flex flex-col p-4">
          <h2 className="text-center text-base font-semibold">Your Appointments</h2>
          <p className="text-center text-xs text-muted">Manage your upcoming and past appointments</p>
          <div className="my-3 flex justify-center gap-1">
            {(["Upcoming", "Past"] as const).map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)} className={`rounded-md border px-5 py-1.5 text-xs font-medium ${tab === t ? "border-line bg-slate-100" : "border-transparent"}`}>{t}</button>
            ))}
          </div>
          <ul className="max-h-44 flex-1 space-y-2 overflow-auto">
            {list.map((a) => (
              <li key={a.id} className="flex gap-3 rounded-lg border border-line p-2.5">
                <Avatar name={a.clinic} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2"><p className="truncate text-xs font-semibold">{a.clinic}</p><Badge status={a.status} /></div>
                  <p className="text-[11px] text-muted">{a.service}</p>
                  <p className="mt-1 flex gap-4 text-xs"><span>{fmtDate(a.starts_at)}</span><span>{fmtTime(a.starts_at)}</span></p>
                </div>
              </li>
            ))}
            {loaded && !list.length && <Empty>No {tab.toLowerCase()} appointments.</Empty>}
          </ul>
          <button className="btn mt-3 w-full !rounded-md bg-[#0b63ce] text-white" onClick={toBook}><BellRing size={15} />Book New Appointment</button>
        </section>
      </div>
      <AppointmentCards items={upcoming.slice(0, 3)} reload={reload} />
      {booking.dialog}
    </div>
  );
}
