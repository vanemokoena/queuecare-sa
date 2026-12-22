"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, RotateCw, CircleX, Ticket } from "lucide-react";
import { api, Avatar, Badge, Field, Modal, useAction, useLive } from "./ui";
import { SlotGrid } from "./slots";
import { usePatient } from "./portal";
import { addDays, atSast, fmtDate, fmtTime, today, weekday } from "@/lib/time";

export type Appt = {
  id: string; starts_at: string; status: string; reminder: boolean; service_id: string; clinic_id: string;
  clinic: string; address: string; service: string; room: string; color: string; track_token: string | null; code: string | null;
};
export type Clinic = { id: string; name: string; address: string; open_days: number[]; close_time: string; services: { id: string; name: string }[] };

export const isUpcoming = (a: Appt) => (a.status === "booked" && +new Date(a.starts_at) > Date.now() - 3600_000) || (a.status === "checked_in" && today(new Date(a.starts_at)) === today());

export function useAppointments() {
  const { data, reload } = useLive<Appt[]>("/api/patient/appointments", 10000);
  const { search } = usePatient();
  const all = (data ?? []).filter((a) => `${a.clinic} ${a.service} ${a.status}`.toLowerCase().includes(search.toLowerCase()));
  const upcoming = all.filter(isUpcoming).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
  return { loaded: !!data, upcoming, past: all.filter((a) => !isUpcoming(a)), reload };
}

export function Calendar({ value, onPick, openDays }: { value: string; onPick: (d: string) => void; openDays: number[] }) {
  const [month, setMonth] = useState(value.slice(0, 7));
  const first = `${month}-01`;
  const start = addDays(first, 1 - weekday(first));
  const move = (n: number) => { const d = new Date(first + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); };
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const rows = cells[35].slice(0, 7) === month ? 42 : 35;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => move(-1)} disabled={month <= today().slice(0, 7)} className="p-1"><ChevronLeft size={18} /></button>
        <span className="text-sm font-medium">{new Intl.DateTimeFormat("en-ZA", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(first + "T00:00:00Z"))}</span>
        <button type="button" aria-label="Next month" onClick={() => move(1)} disabled={month >= addDays(today(), 60).slice(0, 7)} className="p-1"><ChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d} className="py-1.5 text-muted">{d}</span>)}
        {cells.slice(0, rows).map((d) => {
          const off = d < today() || d > addDays(today(), 60) || !openDays.includes(weekday(d));
          return (
            <button type="button" key={d} data-day={d} disabled={off} aria-pressed={d === value} aria-label={fmtDate(atSast(d, "12:00"))} onClick={() => onPick(d)}
              className={`mx-auto size-8 rounded-md !opacity-100 ${d === value ? "bg-[#0b63ce] font-semibold text-white" : off ? "text-slate-300" : "hover:bg-blue-50"} ${d.slice(0, 7) !== month ? "text-slate-300" : ""}`}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function firstOpenDay(c?: Clinic) {
  const now = today();
  if (!c) return now;
  const stillOpen = fmtTime(new Date()) < c.close_time.slice(0, 5);
  for (let i = stillOpen ? 0 : 1; i < 14; i++) if (c.open_days.includes(weekday(addDays(now, i)))) return addDays(now, i);
  return now;
}

/** Clinic + service + date + time picker with confirmation. */
export function useBooking(onBooked: () => void) {
  const { data: clinics } = useLive<Clinic[]>("/api/public/clinics");
  const [clinicId, setClinic] = useState("");
  const [serviceId, setService] = useState("");
  const [picked, setDay] = useState("");
  const [time, setTime] = useState("");
  const [reminder, setReminder] = useState(true);
  const clinic = clinics?.find((c) => c.id === clinicId) ?? clinics?.[0];
  const service = clinic?.services.find((s) => s.id === serviceId) ?? clinic?.services[0];
  const day = picked || firstOpenDay(clinic);
  const { busy, run } = useAction();
  const confirm = () => run(async () => {
    await api("/api/patient/appointments", "POST", { clinicId: clinic!.id, serviceId: service!.id, day, time, reminder });
    setTime("");
    onBooked();
  }, "Appointment booked");

  const pickers = clinic && service && (
    <div className="grid grid-cols-2 gap-2">
      <select aria-label="Clinic" className="input !text-xs" value={clinic.id} onChange={(e) => { setClinic(e.target.value); setService(""); setTime(""); }}>
        {clinics!.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select aria-label="Service" className="input !text-xs" value={service.id} onChange={(e) => { setService(e.target.value); setTime(""); }}>
        {clinic.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </div>
  );
  const dialog = time && clinic && service && (
    <Modal title="Confirm appointment" onClose={() => setTime("")}>
      <p className="text-sm"><b>{service.name}</b> at {clinic.name}</p>
      <p className="text-sm text-muted">{fmtDate(atSast(day, time))} at {time}{clinic.address && ` • ${clinic.address}`}</p>
      <label className="my-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={reminder} onChange={(e) => setReminder(e.target.checked)} />Send me an SMS reminder</label>
      <button className="btn-primary w-full" disabled={busy} onClick={confirm}>Confirm booking</button>
    </Modal>
  );
  return {
    pickers, dialog, loaded: !!clinics,
    calendar: <Calendar key={day.slice(0, 7)} value={day} openDays={clinic?.open_days ?? []} onPick={(d) => { setDay(d); setTime(""); }} />,
    slots: <SlotGrid serviceId={service?.id ?? ""} day={day} value={time} onPick={setTime} />,
  };
}

function useApptActions(reload: () => void) {
  const router = useRouter();
  const { busy, run } = useAction();
  const [moving, setMoving] = useState<Appt | null>(null);
  return {
    busy, moving, setMoving,
    cancel: (a: Appt) => confirm("Cancel this appointment?") && run(async () => { await api(`/api/patient/appointments/${a.id}`, "PATCH", { action: "cancel" }); reload(); }, "Appointment cancelled"),
    remind: (a: Appt) => run(async () => { await api(`/api/patient/appointments/${a.id}`, "PATCH", { action: "reminder", on: !a.reminder }); reload(); }, a.reminder ? "Reminder off" : "Reminder on"),
    checkin: (a: Appt) => run(async () => { await api(`/api/patient/appointments/${a.id}/checkin`, "POST"); reload(); router.push("/portal/queue"); }, "You're checked in"),
  };
}

export function AppointmentCards({ items, reload }: { items: Appt[]; reload: () => void }) {
  const { me } = usePatient();
  const act = useApptActions(reload);
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {items.map((a, i) => {
          const isToday = today(new Date(a.starts_at)) === today();
          return (
            <article key={a.id} data-testid="appt-card" className={`card border-l-[3px] p-5 ${i % 3 === 1 ? "border-l-green-600" : "border-l-[#0b63ce]"}`}>
              <div className="flex items-start gap-3">
                <Avatar name={a.clinic} size={42} />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{a.clinic}</p><p className="text-xs text-muted">{a.service}</p></div>
                <Badge status={a.status} />
              </div>
              <div className="mt-3 flex gap-3">
                <span className="flex size-7 items-center justify-center rounded-md bg-blue-100 text-[#0b63ce]"><CalendarDays size={15} /></span>
                <div><p className="text-[13px] font-medium">{isToday && "Today, "}{fmtDate(a.starts_at)}</p><p className="text-xs text-muted">{fmtTime(a.starts_at)}</p></div>
              </div>
              <div className="mt-2 flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-blue-100 text-[#0b63ce]"><MapPin size={15} /></span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium">In-clinic visit{a.room && ` • ${a.room}`}</p>
                  {a.track_token ? <a className="text-xs text-[#0b63ce] underline" href={`/track/${a.track_token}`}>Track ticket {a.code}</a>
                    : isToday && a.status === "booked" ? <button disabled={act.busy} className="flex items-center gap-1 text-xs font-semibold text-[#0b63ce]" onClick={() => act.checkin(a)}><Ticket size={12} />Check in and get queue number</button>
                    : <p className="truncate text-xs text-muted">{a.address || "Check in on the day"}</p>}
                </div>
              </div>
              {a.status === "booked" && (
                <div className="mt-4 flex items-center justify-between text-xs font-medium">
                  <button disabled={act.busy} className="flex items-center gap-1.5" onClick={() => act.setMoving(a)}><RotateCw size={13} />Reschedule</button>
                  <button disabled={act.busy} className="flex items-center gap-1.5" onClick={() => act.cancel(a)}><CircleX size={13} />Cancel</button>
                  <button role="switch" aria-checked={a.reminder && me.sms_opt_in} disabled={act.busy || !me.sms_opt_in} className="flex items-center gap-1.5" onClick={() => act.remind(a)}>
                    Reminder
                    <i className={`flex h-4 w-7 items-center rounded-full p-0.5 ${a.reminder && me.sms_opt_in ? "justify-end bg-[#0b63ce]" : "justify-start bg-slate-300"}`}><i className="size-3 rounded-full bg-white" /></i>
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {act.moving && <Reschedule a={act.moving} onClose={() => act.setMoving(null)} onDone={() => { act.setMoving(null); reload(); }} />}
    </>
  );
}

function Reschedule({ a, onClose, onDone }: { a: Appt; onClose: () => void; onDone: () => void }) {
  const { data: clinics } = useLive<Clinic[]>("/api/public/clinics");
  const [day, setDay] = useState(today());
  const [time, setTime] = useState("");
  const { busy, run } = useAction();
  return (
    <Modal title="Reschedule appointment" onClose={onClose}>
      <Field label="New date"><input type="date" className="input" min={today()} max={addDays(today(), 60)} value={day} onChange={(e) => { setDay(e.target.value); setTime(""); }} /></Field>
      <div className="my-3"><SlotGrid serviceId={a.service_id} day={day} value={time} exclude={a.id} onPick={setTime} /></div>
      {clinics && <p className="mb-3 text-xs text-muted">{a.clinic} • {a.service}</p>}
      <button className="btn-primary w-full" disabled={busy || !time}
        onClick={() => run(async () => { await api(`/api/patient/appointments/${a.id}`, "PATCH", { action: "reschedule", day, time }); onDone(); }, "Appointment moved")}>
        Move appointment
      </button>
    </Modal>
  );
}
