import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./config";

/** Creates a browser-side Supabase client using only public anon credentials. */
export function createClient() {
  const { url, anonKey } = getSupabaseConfig();
  return createBrowserClient(url, anonKey);
}
