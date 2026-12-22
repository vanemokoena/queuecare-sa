"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { BarChart3, Building2, CalendarDays, ClipboardList, History, LogOut, Maximize, Menu, MessageSquare, Monitor, MonitorCheck, Plus, Settings, Tv, X } from "lucide-react";
import { api, Avatar, useLive } from "./ui";
import { fmtTime, TZ } from "@/lib/time";

export type Service = {
  id: string; clinic_id: string; name: string; prefix: string; room: string; color: string;
  avg_minutes: number; slot_minutes: number; slot_capacity: number; active: boolean;
};
export type ClinicInfo = {
  id: string; name: string; slug: string; address: string; phone: string; open_time: string; close_time: string;
  open_days: number[]; announcement: string; services: Service[];
};
type Context = {
  user: { id: string; name: string; title: string; role: "owner" | "staff"; email: string };
  clinics: ClinicInfo[];
  usage: { org: string; staff: number; appointments: number };
};

const Ctx = createContext<(Context & { clinic: ClinicInfo; reload: () => void }) | null>(null);
export const useStaff = () => useContext(Ctx)!;

const main = [
  ["/staff", "Overview", Monitor], ["/staff/registration", "Registration", ClipboardList], ["/staff/counter", "Counter", MonitorCheck],
  ["/staff/appointments", "Appointments", CalendarDays], ["/staff/history", "History", History], ["/staff/reports", "Reports", BarChart3],
] as const;
const system = [
  ["/staff/clinics", "Clinics", Building2], ["/staff/messages", "SMS log", MessageSquare], ["/staff/settings", "Settings", Settings],
] as const;

const titles: Record<string, [string, string]> = {
  "/staff": ["Live Monitor", "Central Hall Display"],
  "/staff/registration": ["Registration", "Walk-in patients"],
  "/staff/counter": ["Counter", "Call and serve patients"],
  "/staff/appointments": ["Appointments", "Daily schedule"],
  "/staff/history": ["History", "Every ticket for the day"],
  "/staff/reports": ["Reports", "Daily patient volumes"],
  "/staff/clinics": ["Clinics", "Locations and services"],
  "/staff/messages": ["SMS log", "Confirmations, reminders and queue alerts"],
  "/staff/settings": ["Settings", "Team, plan and account"],
};

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const id = setInterval(() => setNow(new Date()), 5000); return () => clearInterval(id); }, []);
  if (!now) return <div className="w-28" />;
  return (
    <div className="text-right">
      <div className="text-2xl leading-7 font-bold tracking-wide tabular-nums">{fmtTime(now)}</div>
      <div className="text-[11px] font-semibold tracking-[.12em] text-muted uppercase">
        {new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "long", month: "short", day: "numeric" }).format(now)}
      </div>
    </div>
  );
}

export function StaffShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { data, error, status, reload } = useLive<Context>("/api/staff/context");
  const [clinicId, setClinicId] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => { try { setClinicId(localStorage.getItem("qc.clinic") || ""); } catch {} }, []);
  useEffect(() => { if (status === 401 || status === 403) router.replace("/login"); }, [status, router]);
  useEffect(() => setOpen(false), [path]);

  if (!data) return <div className="flex h-screen items-center justify-center text-sm text-muted">{error ?? "Loading…"}</div>;
  const clinic = data.clinics.find((c) => c.id === clinicId) ?? data.clinics[0];
  if (!clinic) return <div className="p-10 text-center text-sm">No clinic is assigned to your account. Ask your practice owner.</div>;
  const [title, sub] = titles[path] ?? titles["/staff"];

  const item = ([href, label, Icon]: (typeof main)[number] | (typeof system)[number]) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
      className={`flex h-[46px] items-center gap-3 rounded-lg border px-3.5 text-sm font-semibold ${path === href ? "border-blue-200 bg-blue-50 text-brand" : "border-transparent text-slate-500 hover:bg-slate-50"}`}>
      <Icon size={17} />{label}
    </Link>
  );

  return (
    <Ctx.Provider value={{ ...data, clinic, reload }}>
      <div className="flex h-dvh overflow-hidden">
        {open && <button aria-label="Close menu" className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-[244px] shrink-0 flex-col border-r border-line bg-white transition-transform lg:static lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex h-[78px] shrink-0 items-center gap-3 border-b border-line px-5">
            <span className="flex size-[35px] items-center justify-center rounded-[10px] bg-brand text-white"><Plus size={20} strokeWidth={3} /></span>
            <div>
              <div className="text-base leading-5 font-bold text-brand">QueueCare SA</div>
              <div className="text-[11px] text-muted">Clinic System</div>
            </div>
            <button className="ml-auto lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
          </div>
          <nav className="flex-1 overflow-y-auto px-3.5 py-4">
            <p className="mb-3 px-3.5 text-[11px] font-semibold tracking-[.12em] text-slate-400 uppercase">Main menu</p>
            <div className="space-y-1.5">{main.map(item)}</div>
            <p className="mt-6 mb-3 px-3.5 text-[11px] font-semibold tracking-[.12em] text-slate-400 uppercase">System</p>
            <div className="space-y-1.5">{system.map(item)}</div>
          </nav>
          <div className="border-t border-line p-3.5">
            <div className="flex items-center gap-3 rounded-xl border border-line bg-slate-50 p-2.5">
              <Avatar name={data.user.name} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-bold">{data.user.name}</div>
                <div className="truncate text-[11px] text-muted">{data.user.title || data.user.role}</div>
              </div>
              <button aria-label="Sign out" title="Sign out" className="rounded p-1.5 text-muted hover:bg-white"
                onClick={async () => { await api("/api/auth/logout", "POST"); router.replace("/login"); }}>
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-[78px] shrink-0 items-center gap-3 border-b border-line bg-white px-4 sm:px-[21px]">
            <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
            <div className="min-w-0">
              <h1 className="truncate text-[21px] leading-7 font-bold">{title}</h1>
              <p className="truncate text-xs text-muted">{sub} • {path === "/staff" ? `Terminal ID: ${clinic.name.slice(0, 2).toUpperCase()}-01` : clinic.name}</p>
            </div>
            <div className="ml-auto flex items-center gap-3 sm:gap-5">
              {data.clinics.length > 1 && (
                <select aria-label="Clinic" className="input !w-44 max-sm:!w-28" value={clinic.id}
                  onChange={(e) => { setClinicId(e.target.value); try { localStorage.setItem("qc.clinic", e.target.value); } catch {} }}>
                  {data.clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              )}
              <a href={`/display/${clinic.slug}`} target="_blank" className="btn-ghost max-md:!hidden"><Tv size={16} />TV screen</a>
              <div className="max-sm:hidden"><Clock /></div>
              <div className="h-9 w-px bg-line max-sm:hidden" />
              <button aria-label="Toggle full screen" className="flex size-[38px] items-center justify-center rounded-lg border border-line text-muted hover:bg-slate-50"
                onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>
                <Maximize size={16} />
              </button>
            </div>
          </header>
          <main key={clinic.id} className="min-h-0 flex-1 overflow-auto bg-canvas">{children}</main>
        </div>
      </div>
    </Ctx.Provider>
  );
}
