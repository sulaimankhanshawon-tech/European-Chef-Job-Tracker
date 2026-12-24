import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import OutreachTemplates from "./outreach-templates";

export default async function AgencyOutreachPage() {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getClaims();
  if (error || !auth?.claims?.sub) redirect("/login");
  const { data: agencies, error: agencyError } = await supabase
    .from("recruitment_agencies")
    .select("id,agency_name,country,website_url,careers_url")
    .eq("user_id", auth.claims.sub)
    .eq("agency_verification_status", "Verified")
    .order("country", { ascending: true })
    .order("agency_name", { ascending: true });

  return <main className="shell">
    <header className="topbar">
      <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
      <div className="top-actions"><Link className="quiet-button" href="/agencies">Agency Directory</Link><Link className="quiet-button" href="/agency-contacts">Contact Tracker</Link><Link className="quiet-button" href="/application-centre">AI Application Centre</Link></div>
    </header>
    <section className="page-heading">
      <p className="eyebrow">CHANNEL B / RECRUITER COMMUNICATION</p>
      <h1>Agency Outreach Centre</h1>
      <p className="subheading">Prepare clear, CV-based enquiries for verified agencies. Copy a message, review it, add the official recipient address and send it yourself.</p>
    </section>
    <section className="stats">
      <article className="stat-card"><span>Verified agencies</span><strong>{agencies?.length ?? 0}</strong><small>Only verified directory entries appear here</small></article>
      <article className="stat-card"><span>Message types</span><strong>3</strong><small>Initial enquiry, follow-up, permit and cost clarification</small></article>
      <article className="stat-card"><span>Messages sent</span><strong>0</strong><small>This centre only prepares and copies drafts</small></article>
    </section>
    <section className="panel application-safety-panel">
      <div><p className="eyebrow">CANDIDATE SUMMARY</p><h2>Chef profile included in drafts</h2>
        <p>10+ years' kitchen experience · Sous Chef in Jeddah · previous Junior Sous Chef roles · Lebanese, Mediterranean, Arabic, grill and international cuisine · led 9 kitchen staff · served 400+ guests daily · reduced food costs by 12%.</p>
        <p>Target roles: Chef de Partie, Junior Sous Chef, Appetizer Chef and suitable Sous Chef positions at smaller restaurants.</p>
      </div>
    </section>
    <section className="import-guidance"><h2>Before sending</h2><ul>
      <li>Confirm the agency's official contact address on its own website.</li>
      <li>Attach the latest CV yourself and check that every statement is accurate.</li>
      <li>Ask about the actual employer and vacancy, not just general agency policy.</li>
      <li>Do not pay recruitment or permit-related fees without independently checking the legal requirements and written terms.</li>
      <li>Record any reply in the Agency Contact & Employer Confirmation tracker. A recruiter statement alone is not proof of employer sponsorship.</li>
    </ul></section>
    {agencyError && <section className="panel error-panel"><h2>Could not load verified agencies</h2><p>{agencyError.message}</p></section>}
    {!agencyError && (!agencies || agencies.length===0) ? <section className="empty-state"><h2>No verified agencies available</h2><p>Verify an agency in the Agency Directory before preparing an outreach message.</p><Link className="quiet-button" href="/agencies">Open Agency Directory</Link></section> : <OutreachTemplates agencies={agencies ?? []}/>}
    <footer>Drafts only · No messages sent · Verified agency list · Employer permit evidence required</footer>
  </main>;
}
