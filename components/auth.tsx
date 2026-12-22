import Link from "next/link";
import { LogoMark, APP_NAME } from "./logo";

export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-4">
      <div className="card grid w-full max-w-4xl overflow-hidden md:grid-cols-2">
        <div className="relative h-40 md:h-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/clinic-room.png" alt="A consulting room" className="absolute inset-0 size-full object-cover" />
        </div>
        <div className="p-7">
          <Link href="/" className="mb-5 flex items-center gap-2.5">
            <LogoMark /><span className="font-bold text-brand">{APP_NAME}</span>
          </Link>
          <h1 className="mb-4 text-xl font-bold">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
