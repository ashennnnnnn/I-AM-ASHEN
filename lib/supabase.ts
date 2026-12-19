import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { projectUrl, projectPublishableKey } from "./project-config";
let client: SupabaseClient<any> | null = null;
export function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || projectUrl,
    key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || projectPublishableKey;
  if (!url || !key) return null;
  if (!client) client = createClient<any>(url, key);
  return client;
}
