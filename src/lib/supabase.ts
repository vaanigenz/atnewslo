import { createClient } from "@supabase/supabase-js";

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && anon && !anon.includes("paste_your_"));
}

let browserClient:ReturnType<typeof createClient>|undefined;
export function getSupabaseBrowser() {
  if (!isSupabaseConfigured()) return null;
  return browserClient??=createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service || service.includes("paste_your_")) return null;
  return createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
