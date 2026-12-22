import Link from "next/link";
import { Plus } from "lucide-react";

export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-4">
      <div className="card w-full max-w-md p-7">
        <Link href="/" className="mb-5 flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-[10px] bg-brand text-white"><Plus size={20} strokeWidth={3} /></span>
          <span className="font-bold text-brand">QueueCare SA</span>
        </Link>
        <h1 className="mb-4 text-xl font-bold">{title}</h1>
        {children}
      </div>
    </main>
  );
}
