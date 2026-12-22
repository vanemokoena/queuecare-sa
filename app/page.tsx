import Link from "next/link";
import { BellRing, CalendarDays, ListOrdered, Plus, BarChart3, Building2, UserPlus } from "lucide-react";

const features = [
  [CalendarDays, "Online booking", "Book, move or cancel a visit from your phone."],
  [ListOrdered, "Live queue", "See your number, position and estimated wait."],
  [UserPlus, "Walk-ins", "Reception issues a queue number in seconds."],
  [BellRing, "SMS reminders", "Fewer missed appointments."],
  [BarChart3, "Daily reports", "Patient volumes, waiting times and no-shows."],
  [Building2, "Multiple clinics", "One practice, several locations."],
] as const;

export default function Home() {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="flex items-center justify-between border-b border-line bg-white px-5 py-4">
        <span className="flex items-center gap-2.5 font-bold text-brand"><span className="flex size-9 items-center justify-center rounded-[10px] bg-brand text-white"><Plus size={20} strokeWidth={3} /></span>QueueCare SA</span>
        <Link href="/login" className="btn-ghost">Sign in</Link>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-14">
        <h1 className="max-w-2xl text-4xl font-bold sm:text-5xl">Less time in the waiting room.</h1>
        <p className="mt-4 max-w-xl text-muted">Appointments and real-time queues for private clinics, dental practices and medical centres.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/register" className="btn-primary !px-6 !py-3">Book an appointment</Link>
          <Link href="/register?type=practice" className="btn-ghost !px-6 !py-3">Register your practice</Link>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([Icon, t, d]) => (
            <div key={t} className="card p-5"><Icon size={20} className="text-brand" /><h2 className="mt-3 text-sm font-bold">{t}</h2><p className="mt-1 text-sm text-muted">{d}</p></div>
          ))}
        </div>
        <p className="mt-10 text-xs text-muted"><Link href="/privacy" className="underline">Privacy notice</Link></p>
      </main>
    </div>
  );
}
