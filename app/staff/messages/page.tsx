"use client";
import { useStaff } from "@/components/staff";
import { Badge, Empty, useLive } from "@/components/ui";
import { fmtShort, fmtTime } from "@/lib/time";

export default function Messages() {
  const { clinic } = useStaff();
  const { data } = useLive<{ provider: string; rows: any[] }>(`/api/staff/messages?clinic=${clinic.id}`, 10000);
  return (
    <div className="space-y-4 p-[21px] max-sm:p-4">
      {data?.provider === "log" && <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Test mode: messages are recorded here but not sent. Set SMS_PROVIDER and its keys to send real SMS.</p>}
      <div className="card divide-y divide-line">
        {data?.rows.map((m) => (
          <div key={m.id} className="px-5 py-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              <b className="text-ink">{m.phone}</b><span className="capitalize">{m.kind}</span><span>{fmtShort(m.created_at)} {fmtTime(m.created_at)}</span><Badge status={m.status} />
            </div>
            <p className="mt-1 text-sm break-words">{m.body}</p>
            {m.error && <p className="text-xs text-red-600">{m.error}</p>}
          </div>
        ))}
        {data && !data.rows.length && <Empty>No messages yet.</Empty>}
      </div>
    </div>
  );
}
