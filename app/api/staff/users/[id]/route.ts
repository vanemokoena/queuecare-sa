import { z } from "zod";
import { handle, body, requireOwner, fail } from "@/lib/api";
import { one } from "@/lib/db";

export const PATCH = handle(async (req, { id }) => {
  const u = await requireOwner();
  const d = await body(req, z.object({ active: z.boolean() }));
  if (id === u.id) fail(400, "You cannot disable your own account");
  const r = await one(
    `update users set active = $3, token_version = token_version + 1 where id = $1 and org_id = $2 and role = 'staff' returning id`,
    [id, u.org_id, d.active]
  );
  if (!r) fail(404, "Staff member not found");
});
