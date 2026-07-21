import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv, requireServerEnv } from "@/lib/env";

export function createAdminClient() {
  const env = getPublicEnv();
  const serviceRoleKey = requireServerEnv("SUPABASE_SERVICE_ROLE_KEY");

  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}
