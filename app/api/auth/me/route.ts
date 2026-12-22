import { handle, requireUser } from "@/lib/api";

export const GET = handle(async () => {
  const { token_version, ...u } = await requireUser();
  return u;
});
