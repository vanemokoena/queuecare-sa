"use client";
import { Empty, useLive } from "@/components/ui";
import { fmtShort, fmtTime } from "@/lib/time";

export default function Messages() {
  const { data } = useLive<any>("/api/patient/profile", 15000);
  const list = [...(data?.messages ?? [])].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
  return (
    <div className="space-y-5">
      <h1 className="text-[28px] font-bold">Messages</h1>
      <div className="card divide-y divide-line">
        {list.map((m, i) => (
          <div key={i} className="px-5 py-3"><p className="text-xs text-muted">{fmtShort(m.created_at)} {fmtTime(m.created_at)}</p><p className="text-sm break-words">{m.body}</p></div>
        ))}
        {data && !list.length && <Empty>No messages yet.</Empty>}
      </div>
    </div>
  );
}
