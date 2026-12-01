import { z } from "zod";
import { getSupabase } from "@/lib/supabase/client";

export const ADMIN_ERROR_KEYS = [
  "not_found",
  "is_admin",
  "not_allowed",
] as const;
export type AdminErrorKey = (typeof ADMIN_ERROR_KEYS)[number] | "generic";

export class AdminError extends Error {
  constructor(public readonly key: AdminErrorKey) {
    super(key);
  }
}

export function toAdminErrorKey(message: string | undefined): AdminErrorKey {
  return (ADMIN_ERROR_KEYS as readonly string[]).includes(message ?? "")
    ? (message as AdminErrorKey)
    : "generic";
}

export const moderatorSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  display_name: z.string().nullable(),
  role: z.enum(["moderator", "admin"]),
  regions: z.array(z.string()),
});
export type Moderator = z.infer<typeof moderatorSchema>;

export async function fetchModerators(): Promise<Moderator[]> {
  const { data, error } = await getSupabase().rpc("admin_list_moderators");
  if (error) throw new AdminError(toAdminErrorKey(error.message));
  return z.array(moderatorSchema).parse(data);
}

/** Gives or removes the moderator role. Moderators work everywhere (SPEC 3). */
export async function setModerator(email: string, makeModerator: boolean) {
  const { error } = await getSupabase().rpc("admin_set_moderator", {
    target_email: email,
    make_moderator: makeModerator,
  });
  if (error) throw new AdminError(toAdminErrorKey(error.message));
}
