"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const templateTypes = ["initial","followup","permit","other"];
const statuses = ["Draft","Sent","Reply received","Follow-up needed","Closed"];

function value(formData: FormData, key: string, max = 10000) {
  return String(formData.get(key) ?? "").trim().slice(0,max);
}
function dateOrNull(input: string) {
  if (!input) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) throw new Error("Enter a valid date.");
  return input;
}

export async function saveAgencyOutreachMessage(formData: FormData) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const agencyId = value(formData,"agency_id",80);
  const kind = value(formData,"template_type",20);
  const subject = value(formData,"subject",300);
  const body = value(formData,"message_body",12000);
  if (!agencyId || !templateTypes.includes(kind) || !subject || !body) throw new Error("The draft details are incomplete.");
  const { data: agency, error: agencyError } = await supabase.from("recruitment_agencies")
    .select("id").eq("id",agencyId).eq("user_id",userId).eq("agency_verification_status","Verified").maybeSingle();
  if (agencyError || !agency) throw new Error("Only your verified agencies can be added to outreach tracking.");

  const { error } = await supabase.from("agency_outreach_messages").insert({
    user_id:userId, agency_id:agencyId, template_type:kind,
    subject, message_body:body, status:"Draft"
  });
  if (error) throw new Error(error.message);
  revalidatePath("/agency-outreach");
}

export async function updateAgencyOutreachMessage(formData: FormData) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const id = value(formData,"message_id",80);
  const status = value(formData,"status",40);
  if (!id || !statuses.includes(status)) throw new Error("Choose a valid outreach status.");
  const sentAt = dateOrNull(value(formData,"sent_at",10));
  const replyAt = dateOrNull(value(formData,"reply_received_at",10));
  const followUp = dateOrNull(value(formData,"follow_up_date",10));
  if (["Sent","Reply received","Follow-up needed"].includes(status) && !sentAt) throw new Error("Add the date you actually sent the message.");
  if (status === "Reply received" && !replyAt) throw new Error("Add the date the reply arrived.");

  const { error } = await supabase.from("agency_outreach_messages").update({
    status, sent_at:sentAt, reply_received_at:replyAt, follow_up_date:followUp,
    contact_email:value(formData,"contact_email",254) || null,
    response_summary:value(formData,"response_summary",5000) || null,
    contact_notes:value(formData,"contact_notes",5000) || null,
    updated_at:new Date().toISOString()
  }).eq("id",id).eq("user_id",userId);
  if (error) throw new Error(error.message);
  revalidatePath("/agency-outreach");
}
