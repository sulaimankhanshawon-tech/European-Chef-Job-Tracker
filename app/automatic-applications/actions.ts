"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function addPortalConnection(formData: FormData) {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) return { error: "Please sign in again." };

  const displayName = String(formData.get("display_name") || "").trim();
  const providerKey = String(formData.get("provider_key") || "").trim().toLowerCase();
  const portalUrl = String(formData.get("portal_url") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  if (!displayName || !/^[a-z0-9][a-z0-9_-]{1,60}$/.test(providerKey)) {
    return { error: "Enter a portal name and a provider key using letters, numbers, hyphens or underscores." };
  }
  let parsed: URL;
  try { parsed = new URL(portalUrl); } catch { return { error: "Enter a valid portal URL." }; }
  if (parsed.protocol !== "https:") return { error: "Only HTTPS portal URLs are accepted." };

  const { error } = await supabase.from("application_portal_connections").upsert({
    user_id: userId,
    provider_key: providerKey,
    display_name: displayName,
    portal_url: parsed.toString(),
    connection_method: "browser_profile",
    connection_status: "not_connected",
    notes: notes || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,provider_key" });
  if (error) return { error: error.message };
  revalidatePath("/automatic-applications");
  return { success: "Portal saved. This registers its URL only; it does not sign in or connect an account." };
}
