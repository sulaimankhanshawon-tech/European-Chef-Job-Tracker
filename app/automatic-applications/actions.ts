"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function addPortalConnection(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const displayName = String(formData.get("display_name") || "").trim();
  const providerKey = String(formData.get("provider_key") || "").trim().toLowerCase();
  const portalUrl = String(formData.get("portal_url") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  if (!displayName || !/^[a-z0-9][a-z0-9_-]{1,60}$/.test(providerKey)) {
    redirect("/automatic-applications?error=Enter%20a%20portal%20name%20and%20valid%20provider%20key");
  }
  let parsed: URL;
  try { parsed = new URL(portalUrl); } catch {
    redirect("/automatic-applications?error=Enter%20a%20valid%20portal%20URL");
  }
  if (parsed.protocol !== "https:") redirect("/automatic-applications?error=Only%20HTTPS%20portal%20URLs%20are%20accepted");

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
  if (error) redirect("/automatic-applications?error=Portal%20could%20not%20be%20saved");
  revalidatePath("/automatic-applications");
  redirect("/automatic-applications?saved=1");
}
