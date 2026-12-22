"use client";
import { use, useEffect, useRef, useState } from "react";
import { ArrowRight, Megaphone, Volume2, VolumeX } from "lucide-react";
import { useLive } from "@/components/ui";
import { LogoMark, APP_NAME } from "@/components/logo";
import { fmtTime, TZ } from "@/lib/time";

type Row = { code: string; room: string; service: string; status: string; eta: number; recall: number };
type Screen = { name: string; announcement: string; rows: Row[] };

export default function Display({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { data, error } = useLive<Screen>(`/api/public/display/${encodeURIComponent(slug)}`, 3000);
  const [now, setNow] = useState<Date | null>(null);
  const [sound, setSound] = useState(false);
  const [page, setPage] = useState(0);
  const seen = useRef<Set<string> | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);

  useEffect(() => { setNow(new Date()); const id = setInterval(() => setNow(new Date()), 5000); return () => clearInterval(id); }, []);
  useEffect(() => { const id = setInterval(() => setPage((p) => p + 1), 10000); return () => clearInterval(id); }, []);

  useEffect(() => {
    if (!data) return;
    const called = data.rows.filter((r) => r.status === "called");
    const keys = called.map((r) => `${r.code}:${r.recall}`);
    const added = seen.current ? called.filter((r) => !seen.current!.has(`${r.code}:${r.recall}`)) : [];
    seen.current = new Set(keys);
    if (!added.length) return;
    setFresh(added.map((r) => r.code));
    setPage(0);
    if (sound && audio.current) {
      const ctx = audio.current;
      [880, 660].forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.25, ctx.currentTime + i * 0.35);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.35 + 0.34);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.35);
        o.stop(ctx.currentTime + i * 0.35 + 0.35);
      });
      for (const r of added) speechSynthesis?.speak(new SpeechSynthesisUtterance(`Number ${r.code.replace("-", " ")}, please go to ${r.room}`));
    }
  }, [data, sound]);

  const perPage = 5;
  const pages = Math.max(1, Math.ceil((data?.rows.length ?? 0) / perPage));
  const rows = data?.rows.slice((page % pages) * perPage, (page % pages) * perPage + perPage) ?? [];
  const wait = (r: Row) => (r.status === "called" ? "Please proceed now" : r.status === "serving" ? "In consultation" : `Estimated ${Math.max(1, r.eta)} min`);
  const cols = "grid grid-cols-[24%_44%_32%] items-center";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#eef4fb] text-[#0b4f9e]" style={{ fontSize: "min(1.35vw, 2.4vh)" }}>
      <header className="flex h-[14%] shrink-0 items-center justify-between bg-[#0b57b0] px-[3.5%] text-white">
        <div className="flex items-center gap-[.8em]">
          <LogoMark size="3em" inverted />
          <div className="max-w-[18em] text-[1.35em] leading-tight font-bold uppercase">{data?.name ?? "Clinic"}</div>
        </div>
        <div className="flex items-center gap-[1.5em]">
          <button aria-pressed={sound} onClick={() => { if (!sound) { audio.current ??= new AudioContext(); audio.current.resume(); } setSound(!sound); }}
            className="flex items-center gap-2 rounded-lg border border-white/40 px-3 py-1.5 text-[.8em]">
            {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}{sound ? "Sound on" : "Turn sound on"}
          </button>
          {now && (
            <div className="text-right">
              <div className="text-[1.8em] leading-tight font-semibold">{fmtTime(now)}</div>
              <div className="text-[.9em]">{new Intl.DateTimeFormat("en-ZA", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(now)}</div>
            </div>
          )}
        </div>
      </header>
      <main className="min-h-0 flex-1 px-[4%] pt-[2.5%]">
        <p className="text-[.9em] tracking-wide">YOUR HEALTH, OUR PRIORITY</p>
        <h1 className="text-[2.5em] leading-tight font-bold">Patient Queue</h1>
        <div className={`${cols} mt-[1.5%] border-y border-[#0b4f9e]/25 px-[1.5%] py-[.8em] text-[.85em] font-semibold`}>
          <span>TOKEN</span><span>ROOM</span><span>ESTIMATED WAIT TIME</span>
        </div>
        {rows.map((r) => (
          <div key={r.code} data-testid="row" className={`${cols} border-b border-[#0b4f9e]/15 px-[1.5%] py-[.75em] ${fresh.includes(r.code) && r.status === "called" ? "flash" : ""}`}>
            <span><span className="inline-block min-w-[4.6em] rounded-md bg-[#0b57b0] px-[.6em] py-[.2em] text-center text-[1.5em] font-bold text-white">{r.code}</span></span>
            <span className="flex items-center gap-[1em] text-[1.45em] font-medium"><ArrowRight style={{ width: "1em" }} />{r.room || r.service}</span>
            <span className={`text-[1.3em] ${r.status === "called" ? "font-bold" : ""}`}>{wait(r)}</span>
          </div>
        ))}
        {data && !rows.length && <p className="py-[3em] text-center text-[1.4em]">No patients are waiting.</p>}
        {!data && <p className="py-[3em] text-center text-[1.4em]">{error ?? "Loading…"}</p>}
      </main>
      <footer className="flex h-[9%] shrink-0 items-center gap-[1em] bg-[#0b57b0] px-[3.5%] text-white">
        <Megaphone style={{ width: "1.5em", height: "1.5em" }} />
        <p className="min-w-0 flex-1 truncate">{data?.announcement ?? ""}</p>
        <p className="max-sm:hidden">{error && data ? "Reconnecting…" : pages > 1 ? `Page ${(page % pages) + 1} of ${pages}` : `Powered by ${APP_NAME}`}</p>
      </footer>
    </div>
  );
}
