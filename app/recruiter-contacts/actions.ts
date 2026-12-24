"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const channels = ["Channel A","Channel B","Other"];
const methods = ["Email","Phone","LinkedIn","Website form","Other"];
const statuses = ["New","Contacted","Replied","Follow-up due","Positive","Not interested","Closed"];
const eventTypes = ["Contact made","Email sent","Call made","Message sent","Reply received","Follow-up scheduled","Follow-up completed","Meeting","Note"];

function value(fd: FormData, key: string, max = 2000) {
  return String(fd.get(key) ?? "").trim().slice(0,max);
}
function dateOrNull(input: string) {
  if (!input) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) throw new Error("Enter a valid date.");
  return input;
}
function httpsOrNull(input: string) {
  if (!input) return null;
  try {
    const u = new URL(input);
    if (u.protocol !== "https:" || u.username || u.password) throw new Error();
    return u.toString();
  } catch { throw new Error("Links must be valid public HTTPS URLs."); }
}
async function signedIn() {
  const supabase = await createClient();
  const {data,error} = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) redirect("/login");
  return {supabase,userId};
}

export async function createRecruiterContact(fd: FormData) {
  const {supabase,userId} = await signedIn();
  const fullName = value(fd,"full_name",160);
  const company = value(fd,"company_name",200);
  const channel = value(fd,"channel",20);
  const method = value(fd,"contact_method",30);
  if (!fullName || !company) throw new Error("Recruiter name and company are required.");
  if (!channels.includes(channel) || !methods.includes(method)) throw new Error("Choose valid channel and contact method.");

  const applicationId = value(fd,"application_id",80) || null;
  const jobId = value(fd,"job_id",80) || null;
  const agencyId = value(fd,"agency_id",80) || null;
  const vacancyId = value(fd,"agency_vacancy_id",80) || null;
  const checks = [
    applicationId ? supabase.from("applications").select("id").eq("id",applicationId).eq("user_id",userId).maybeSingle() : Promise.resolve({data:null,error:null}),
    jobId ? supabase.from("jobs").select("id").eq("id",jobId).eq("user_id",userId).maybeSingle() : Promise.resolve({data:null,error:null}),
    agencyId ? supabase.from("recruitment_agencies").select("id").eq("id",agencyId).eq("user_id",userId).maybeSingle() : Promise.resolve({data:null,error:null}),
    vacancyId ? supabase.from("agency_vacancies").select("id").eq("id",vacancyId).eq("user_id",userId).maybeSingle() : Promise.resolve({data:null,error:null})
  ];
  const [app,job,agency,vacancy] = await Promise.all(checks);
  if ((applicationId && !app.data) || (jobId && !job.data) || (agencyId && !agency.data) || (vacancyId && !vacancy.data)) {
    throw new Error("One of the linked records was not found in your account.");
  }
  const {error} = await supabase.from("recruiter_contacts").insert({
    user_id:userId, full_name:fullName, job_title:value(fd,"job_title",160) || null,
    company_name:company, channel, country:value(fd,"country",100) || null,
    email:value(fd,"email",254) || null, phone:value(fd,"phone",60) || null,
    linkedin_url:httpsOrNull(value(fd,"linkedin_url",1000)),
    website_url:httpsOrNull(value(fd,"website_url",1000)),
    contact_method:method, contact_status:"New", application_id:applicationId,
    job_id:jobId, agency_id:agencyId, agency_vacancy_id:vacancyId,
    next_follow_up_date:dateOrNull(value(fd,"next_follow_up_date",10)),
    notes:value(fd,"notes",5000) || null
  });
  if (error) throw new Error(error.message);
  revalidatePath("/recruiter-contacts");
  revalidatePath("/");
}

export async function addRecruiterContactEvent(fd: FormData) {
  const {supabase,userId} = await signedIn();
  const contactId = value(fd,"recruiter_contact_id",80);
  const type = value(fd,"event_type",40);
  const method = value(fd,"contact_method",30);
  const details = value(fd,"details",5000);
  if (!contactId || !eventTypes.includes(type) || !details) throw new Error("Choose an activity type and enter the interaction details.");
  if (method && !methods.includes(method)) throw new Error("Choose a valid contact method.");
  const {data:contact,error:contactError} = await supabase.from("recruiter_contacts")
    .select("id").eq("id",contactId).eq("user_id",userId).maybeSingle();
  if (contactError || !contact) throw new Error("Recruiter contact not found in your account.");
  const nextDate = dateOrNull(value(fd,"next_follow_up_date",10));
  const eventDate = value(fd,"event_at",30);
  const at = eventDate ? new Date(eventDate + ":00+03:00") : new Date();
  if (Number.isNaN(at.getTime())) throw new Error("Enter a valid interaction date.");
  const {error} = await supabase.from("recruiter_contact_events").insert({
    user_id:userId,recruiter_contact_id:contactId,event_type:type,event_at:at.toISOString(),
    contact_method:method || null,subject:value(fd,"subject",250) || null,
    details,next_follow_up_date:nextDate,
    evidence_url:httpsOrNull(value(fd,"evidence_url",1000))
  });
  if (error) throw new Error(error.message);
  const status = type === "Reply received" ? "Replied" : type === "Follow-up scheduled" ? "Follow-up due" : type === "Follow-up completed" ? "Contacted" : type === "Contact made" || type === "Email sent" || type === "Call made" || type === "Message sent" ? "Contacted" : null;
  const update: Record<string,unknown> = {updated_at:new Date().toISOString()};
  if (nextDate) update.next_follow_up_date = nextDate;
  if (status) update.contact_status = status;
  if (type === "Follow-up completed" && !nextDate) update.next_follow_up_date = null;
  const {error:updateError} = await supabase.from("recruiter_contacts").update(update).eq("id",contactId).eq("user_id",userId);
  if (updateError) throw new Error("Interaction saved, but contact status did not update: " + updateError.message);
  revalidatePath("/recruiter-contacts");
  revalidatePath("/follow-ups");
}

export async function updateRecruiterContact(fd: FormData) {
  const {supabase,userId} = await signedIn();
  const id = value(fd,"contact_id",80);
  const status = value(fd,"contact_status",30);
  if (!id || !statuses.includes(status)) throw new Error("Choose a valid contact status.");
  const nextDate = dateOrNull(value(fd,"next_follow_up_date",10));
  const {error} = await supabase.from("recruiter_contacts").update({
    contact_status:status,next_follow_up_date:nextDate,
    email:value(fd,"email",254) || null, phone:value(fd,"phone",60) || null,
    notes:value(fd,"notes",5000) || null, updated_at:new Date().toISOString()
  }).eq("id",id).eq("user_id",userId);
  if (error) throw new Error(error.message);
  revalidatePath("/recruiter-contacts");
  revalidatePath("/follow-ups");
}
