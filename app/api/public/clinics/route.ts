import { handle } from "@/lib/api";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = handle(async () =>
  q(`select c.id, c.name, c.slug, c.address, c.phone, c.open_days, c.close_time,
            json_agg(json_build_object('id', s.id, 'name', s.name, 'color', s.color) order by s.prefix) as services
       from clinics c join services s on s.clinic_id = c.id and s.active group by c.id order by c.name`)
);
