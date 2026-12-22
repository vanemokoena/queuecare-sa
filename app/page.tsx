import Link from "next/link";
import { LogoMark, APP_NAME } from "@/components/logo";
import { BellRing, CalendarDays, ListOrdered, BarChart3, Building2, UserPlus } from "lucide-react";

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
        <span className="flex items-center gap-2.5 font-bold text-brand"><LogoMark />{APP_NAME}</span>
        <Link href="/login" className="btn-ghost">Sign in</Link>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-14">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <div>
            <h1 className="text-4xl font-bold sm:text-5xl">Less time in the waiting room.</h1>
            <p className="mt-4 max-w-xl text-muted">Appointments and real-time queues for private clinics, dental practices and medical centres.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/register" className="btn-primary !px-6 !py-3">Book an appointment</Link>
              <Link href="/register?type=practice" className="btn-ghost !px-6 !py-3">Register your practice</Link>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/reception.png" alt="Doctors and staff at a clinic reception" className="aspect-[238/138] w-full rounded-2xl object-cover shadow-md" />
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([Icon, t, d]) => (
            <div key={t} className="card p-5"><Icon size={20} className="text-brand" /><h2 className="mt-3 text-sm font-bold">{t}</h2><p className="mt-1 text-sm text-muted">{d}</p></div>
          ))}
        </div>
        <section className="card mt-10 grid items-center overflow-hidden md:grid-cols-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/consultation.png" alt="A doctor talking with a patient" className="aspect-[241/157] w-full object-cover" />
          <div className="p-7">
            <h2 className="text-2xl font-bold">More time with your doctor.</h2>
            <p className="mt-3 text-sm text-muted">Book ahead, get your queue number and follow your place on your phone, so you arrive when it is nearly your turn.</p>
          </div>
        </section>
        <p className="mt-10 text-xs text-muted"><Link href="/privacy" className="underline">Privacy notice</Link></p>
      </main>
    </div>
  );
}
