"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { Bell, CalendarDays, ChevronDown, HeartHandshake, LayoutGrid, ListOrdered, Menu, MessageSquare, Search, Settings } from "lucide-react";
import { api, Avatar, useLive } from "./ui";

export type Me = { id: string; name: string; email: string; phone: string; role: string; sms_opt_in: boolean };
const Ctx = createContext<{ me: Me; reload: () => void; search: string } | null>(null);
export const usePatient = () => useContext(Ctx)!;

const nav = [
  ["/portal", "Dashboard", LayoutGrid], ["/portal/appointments", "Appointments", CalendarDays], ["/portal/queue", "Live Queue", ListOrdered],
  ["/portal/messages", "Messages", MessageSquare], ["/portal/settings", "Settings", Settings],
] as const;

export function PortalShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { data: me, status, error, reload } = useLive<Me>("/api/auth/me");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => { if (status === 401) router.replace("/login"); }, [status, router]);
  useEffect(() => { if (me && me.role !== "patient") router.replace("/staff"); }, [me, router]);
  useEffect(() => { setOpen(false); setMenu(false); }, [path]);
  if (!me || me.role !== "patient") return <div className="flex h-screen items-center justify-center text-sm text-muted">{error && status !== 401 ? error : "Loading…"}</div>;

  return (
    <Ctx.Provider value={{ me, reload, search }}>
      <div className="font-portal flex min-h-dvh">
        {open && <button aria-label="Close menu" className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
        <aside className={`fixed inset-y-0 left-0 z-40 w-[232px] shrink-0 border-r border-line bg-white transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex h-[68px] items-center gap-3 px-5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#0b63ce] text-white"><HeartHandshake size={18} /></span>
            <span className="text-base font-bold">QueueCare SA</span>
          </div>
          <nav className="space-y-1 px-2">
            {nav.map(([href, label, Icon]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
                className={`flex h-10 items-center gap-3 rounded-md px-4 text-sm font-medium ${path === href ? "bg-blue-100/70 text-[#0b63ce]" : "hover:bg-slate-50"}`}>
                <Icon size={17} />{label}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="flex h-[68px] items-center gap-3 border-b border-line bg-white px-4 sm:px-6">
            <button className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></button>
            <label className="flex h-9 w-full max-w-[340px] items-center gap-2 rounded-md border border-line bg-slate-50 px-3">
              <Search size={15} className="text-muted" />
              <input aria-label="Search appointments" className="w-full bg-transparent text-sm outline-none" placeholder="Search" value={search}
                onChange={(e) => { setSearch(e.target.value); if (path !== "/portal" && path !== "/portal/appointments") router.push("/portal/appointments"); }} />
            </label>
            <Link href="/portal/messages" aria-label="Notifications" className="ml-auto rounded p-2 hover:bg-slate-50"><Bell size={18} /></Link>
            <div className="relative">
              <button className="flex items-center gap-2" aria-expanded={menu} onClick={() => setMenu(!menu)}>
                <Avatar name={me.name} size={34} /><span className="text-sm font-semibold max-sm:hidden">{me.name}</span><ChevronDown size={14} />
              </button>
              {menu && (
                <div className="card absolute right-0 z-20 mt-2 w-44 !rounded-lg p-1 text-sm">
                  <Link href="/portal/settings" className="block rounded px-3 py-2 hover:bg-slate-50">Account settings</Link>
                  <button className="block w-full rounded px-3 py-2 text-left hover:bg-slate-50" onClick={async () => { await api("/api/auth/logout", "POST"); router.replace("/login"); }}>Sign out</button>
                </div>
              )}
            </div>
          </header>
          <main className="p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </Ctx.Provider>
  );
}
